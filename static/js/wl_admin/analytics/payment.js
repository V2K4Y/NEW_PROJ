"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
let CURRENCY_SYMBOL = '₹';

var SEARCH_FIELDS = ['transaction_id', 'user_info', 'xda_device', 'package_name', 'coupon_code'];
var TRANSACTION_GRAPH = null;

$('body').on('website_feature_loaded', function() {
    init();
});

function init() {
    initializeDateRangePicker();
    updateFieldsByUrlArguments();
    drawPaymentGraph();
    updatePaymentTable();
    showProductFilter();
    let features_cookie = getCookie('website_features_status');
    if(features_cookie != null) {
        let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
        if ('currency_symbol' in features_cookie_data) {
            CURRENCY_SYMBOL  = features_cookie_data['currency_symbol'];
        }
    }
    $('#currency').text(CURRENCY_SYMBOL);
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#user_info').parent().find('small').html('User Detail : Email, Phone No.');
    }
}

// ######################################### Transactions Table #########################################

function showProductFilter() {
    let features_cookie_value = JSON.parse(getCookie("website_features_status"));
    let html = `<option value="all" selected >All</option>
                <option value="testseries">Test Series</option>
                ${WHITELABEL_PRIVILEDGE_CLIENT ? '<option value="books">Books</option><option value="personal_interview">Personal Interview</option>' : ''}
                ${features_cookie_value['ft_allow_video_course'] ? '<option value="video_course">Video Course</option>' : ''}
                ${features_cookie_value['ft_allow_live_classes'] ? '<option value="live_class_course">Live Class Course</option>' : ''}
                ${features_cookie_value['ft_allow_e_library'] ? '<option value="ebook_course">E-Library</option>' : ''}`;
    $("select[name=purchased_product]").html(html);
    $("select[name=purchased_product]").parent().show();
}

function updatePaymentTable(page_id=1, is_pagination = false) {
    var url = "/wl_admin/analytics/payment?action=get_table_data";
    // Aggregate DS
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    // Update table data
    $.post(url, request_ds, function(response) {
        var json_data = response.result.data;
        var html_table = "", html_footer = "";
        if(json_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results'], page_id, WHITELABEL_PRIVILEDGE_CLIENT);
            // Update pagination numbers with correct URLs
            var no_of_pages = json_data['page_count'];
            if(no_of_pages > 1) {
                // Show Pagination only if "no_of_pages" is more than 1
                var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                $.each(pages_with_pagination, function(_, data){
                    if(isNaN(data)) {
                        html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                    } else {
                        html_footer += `
                            <li onclick="updatePaymentTable(${data}, false);" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                <a class="page-link">${data}</a>
                            </li>`;
                    }
                });
                html_footer = `
                    <nav aria-label="..." style="float:right;">
                        <ul class="pagination flex-wrap">
                            ${html_footer}
                        </ul>
                    </nav>`;
            }
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Activity</div>
                </div>`;
        }
        $('#table_data').html(html_table);                                              // Update table
        $("#card_transactions_table .card-footer").html(html_footer);                   // Update footer
        $('#card_transactions_table').fadeTo(400, 1);                                   // Fade-in card
        $('[data-toggle="tooltip"]').tooltip();                                         // Enable toggle tips for coupon code display
        if (is_pagination) {
            window.scrollTo(0, 600);
        }
    });
}

// Get last 30 days payment data
function getPaymentReport() {
    let report_option_value = $("#report_dropdown").val();
    if (!report_option_value) return;
    let show_zero_transaction = $('#no_money_transaction_checkbox').prop('checked') == true? 1: 0;
    let url = `/wl_admin/analytics/payment?action=get_payment_report&show_zero_transaction=${show_zero_transaction}&duration=${report_option_value}`;
    let filename = `payment_report_${report_option_value}.csv`;
    $.getJSON(url, function(response) {
        if(!response.status) {
            generateAlert(false, response.msg);
            return;
        }
        // Generate payment details CSV file
        let data = response.result.data.data;
        let meta = response.result.data.meta;
        let gatewaytype_fullnames = {
            'payu': 'PayU',
            'razor': 'Razorpay',
            'paytm': 'PayTM',
            'paypl': 'PayPal',
            '-': '-',
            'COD': 'Cash on delivery'
        };
        let extra_column_heading = ",Percentage Sharing,Package Base Price,EduGorilla's Share (As per Revenue Sharing Model),Client Revenue,Payment Gateway Routing Charges (0.295%),Net Commission Transferred to the Client's Bank Account";
        let csvColumnTitle = `Name,Phone,Email,Package Name,TXNID,Date,Payment Gateway,Payment Device,Amount,Payment Gateway Charges (2%),Total Revenue${!WHITELABEL_PRIVILEDGE_CLIENT ? extra_column_heading : ""}\n`;
        let csvData = csvColumnTitle;
        data.forEach(function(row) {
            let gateway_charge = row[4] * 0.02;    // GateWay Charges: 2% of amount
            let overall_revenue = row[4] - gateway_charge.toFixed(2);
            let client_revenue = 0;
            let gateway_routing_charge = 0;
            let base_price = '';
            let percent_sharing = '';
            let extra_column_data = "";
            let product_list = [];
            if (!WHITELABEL_PRIVILEDGE_CLIENT){
                if (row[11] !== null && row[13] !== null){
                    if (meta[row[12]][0] == 1) {
                        // Base Price sharing model
                        let base_price_sharing_model_ds = JSON.parse(meta[row[12]][1]);
                        base_price = base_price_sharing_model_ds[row[13]][String(row[9])];
                    } else {
                        percent_sharing = meta[row[12]][1] + ' %';
                    }
                    client_revenue = row[11];
                }
                gateway_routing_charge = parseFloat((client_revenue * (0.295 / 100)).toFixed(2));
                let eg_revenue = overall_revenue - client_revenue;
                extra_column_data = `,"${percent_sharing}","${base_price}","${eg_revenue}","${client_revenue}","${gateway_routing_charge}","${client_revenue - gateway_routing_charge}"`;
            }
            row[3] != null ? product_list.push(`Test Series: ${row[3]}`) : "";
            row[14] != null ? product_list.push(`Book Title: ${row[14]}`) : "";
            row[15] != null ? product_list.push(`Video Course: ${row[15]}`) : "";
            row[16] != null ? product_list.push(`eBook Course: ${row[16]}`) : "";
            row[17] != null ? product_list.push(`Live Class Course: ${row[17]}`) : "";
            row[18] != null ? product_list.push(`Personal Interview Package: ${row[18]}`) : "";   
            csvData += `"${row[0]}",${row[1]},${row[2]},"${product_list.join('\n')}",${row[5]},"${localDatetimeString(row[6])}","${gatewaytype_fullnames[row[10]]}","${deviceNameInterpret(row[7], row[8])}",${row[4]},"${gateway_charge}","${overall_revenue}"${extra_column_data}\n`;        
        });

        // Check if the element is already in DOM
        if (!document.getElementById("csvHiddenLink")) {
            $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
        }
        var hiddenElement = document.getElementById("csvHiddenLink");
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvData);           // Add the string formated payment data into the href in encoded URI format
        hiddenElement.target = '_blank';
        hiddenElement.download = filename;                                                  // File name
        hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV file
    }).fail(function() {
        generateAlert(false, 'You are not allowed to download!');
    });
}

function generateTableHTML(filter_data, page_id = null, priviledge_client) {
    let html = ``;
    let current_page = page_id || 1;
    $.each(filter_data, function (index, da) {
        let device_name = deviceNameInterpret(da[9], da[10]);
        let items_html = ``;
        let coupon_html = ``;
        let prices = da[14] != null ? JSON.parse(da[14]).packages_price : {};
        let item_count = [da[7], da[12], da[13], da[15], da[17], da[18], da[19]].filter(Boolean).length;
        let client_earning = 0;
        let amount_transferred = 0;
        let client_earning_html = '';
        if(da[14] != null) {
            // Idea is that even when it's priviledge_client we will not show new style for normal orders (orders having only Testseries) because initially we won't have much orders for PI & Book to justify the overall change of UI.
            // Later when multi-type order will pile-up and the UI doesn't looks good we can do something about it.
            items_html += da[12] != null ? `<li><div style="text-align:left;"><strong>Book:</strong> ${da[12]} ${item_count > 1 ? `&nbsp;(<strong>Price:</strong>${CURRENCY_SYMBOL}${prices.book})` : ``}</div></li>` : '';
            items_html += da[13] != null ? `<li><div style="text-align:left;"><strong>P.I:</strong> ${da[13]} ${item_count > 1 ? `&nbsp;(<strong>Price:</strong>${CURRENCY_SYMBOL}${prices.pi})` : ``}</div></li>` : '';
            items_html += da[7] != null ? `<li><div style="text-align:left;"><strong>Test Series:</strong> ${da[7]} ${item_count > 1 ? `&nbsp;(<strong>Price:</strong>${CURRENCY_SYMBOL}${prices.ts})` : ``}</div> <div class="small text-muted" style="text-align:left;">Validity: ${da[8]} days</div></li>` : '';
            items_html += da[15] != null ? `<li><div style="text-align:left;"><strong>Video course:</strong> ${da[15]} ${item_count > 1 ? `&nbsp;(<strong>Price:</strong>${CURRENCY_SYMBOL}${prices.vdco})` : ``}</div>` : '';
            items_html += da[17] != null ? `<li><div style="text-align:left;"><strong>E-Book course:</strong> ${da[17]} ${item_count > 1 ? `&nbsp;(<strong>Price:</strong>${CURRENCY_SYMBOL}${prices.ebco})` : ``}</div>` : '';
            items_html += da[18] != null ? `<li><div style="text-align:left;"><strong>Live class course:</strong> ${da[18]} ${item_count > 1 ? `&nbsp;(<strong>Price:</strong>${CURRENCY_SYMBOL}${prices.lcco})` : ``}</div>` : '';
            items_html += da[19] != null ? `<li><div style="text-align:left;"><strong>School Fees:</strong> ${da[19]} ${item_count > 1 ? `&nbsp;(<strong>Price:</strong>${CURRENCY_SYMBOL}${prices.erpsf})` : ``}</div>` : '';
            items_html = `<ul class="mb-0">${items_html}</ul>`;
        } else {
            items_html = `<div>${da[7]}</div><div class="small text-muted">Validity: ${da[8]} days</div>`;
        }
        if (!priviledge_client){
            if (da[16]) {
                client_earning = da[16];
                let gateway_routing_charge = parseFloat((client_earning * (0.295 / 100)).toFixed(2));
                amount_transferred = da[5] === 'stripe' ? client_earning : client_earning - gateway_routing_charge;
            }
            client_earning_html = `
                <td>${CURRENCY_SYMBOL} ${amount_transferred.toFixed(2)}</td>`
        }

        if(da[11]) {
            coupon_html = `
                <button class="btn btn-square btn-block" type="button" data-toggle="tooltip" data-placement="right" data-original-title="Coupon Used: ${da[11]}" style="background-color:transparent;">
                    <i class="icon-credit-card"></i>
                </button>`;
        }
        html += `
            <tr>
                <td>${index + 1 + (current_page - 1) * 50}</td>
                <td>${da[0]}</td>
                <td>${da[1]}</td>
                <td>${da[2].includes('@random.com') ? '-' : da[2]}</td>
                <td style="min-width: 8em">${items_html}</td>
                <td>
                    <div>${da[4]}</div>
                    <div class="small text-muted">${getGateWayNameFromType(da[5])}</div>
                </td>
                <td style="min-width: 8em;">
                    <div>${localDatetimeString(da[6])}</div>
                    <div class="small text-muted">${getTimeDifferenceFromCurrentTime(da[6])}</div>
                </td>
                <td>${device_name}</td>
                <td>
                    <div>${CURRENCY_SYMBOL} ${da[3]}</div>
                    <div>${coupon_html}</div>
                </td>
                ${client_earning_html}
            </tr>`;
    });
    let items_column_name_html = "<th>Test Series / Book / P.I. / Video / E-Book / Live Classes</th>";
    let client_revenue_columns = "";
    if (!priviledge_client){
        items_column_name_html = "<th>Package Name</th>";
        client_revenue_columns = "<th>My Earning</th>";
    }
    html = `
        <div class="col-12 table-responsive">
            <table class="table table-bordered animated fadeIn text-center">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Email</th>
                        ${items_column_name_html}
                        <th>TXNID</th>
                        <th>Date</th>
                        <th>Payment Device</th>
                        <th>Amount</th>
                        ${client_revenue_columns}
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}

// ######################################### Transactions Graph #########################################

function drawPaymentGraph() {
    var url = "/wl_admin/analytics/payment?action=get_graph_data";
    // Aggregate DS
    var request_ds = generateRequestDS();
    $.post(url, request_ds, function(resp) {
        var json_data = resp.result.data;
        var unit = json_data['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);
        var total_amount = 0, total_volume = 0;
        var sales_graph_ds = {
            'total_amount': 0,
            'total_volume': 0,
            'amount': [],
            'volume': [],
            'date': [],
        };

        // Update sales_graph_ds, this will be used by createGraph
        $.each(json_data['data'], function(_, data) {
            sales_graph_ds['date'].push(data[0]);
            sales_graph_ds['amount'].push(data[1]);
            sales_graph_ds['volume'].push(data[2]);
            total_amount += data[1];
            total_volume += data[2];
        });
        // Draw graph
        createGraph(sales_graph_ds, date_format, unit);
        $("#total_amount").html(CURRENCY_SYMBOL + total_amount.toLocaleString("en-IN"));
        $("#total_volume").html(total_volume.toLocaleString("en-IN"));
   });
}

function createGraph(sales_graph_ds, date_format, unit) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    $('#card_transactions_graph').fadeTo(400, 1);

    if (TRANSACTION_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH.destroy();
    }

    if(!sales_graph_ds['date'].length) {
        // Handler No data case
        $('#card_transactions_graph .canvasAreaWrapper').hide();
        $('#card_transactions_graph .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_transactions_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#card_transactions_graph .no_data').hide();                  // Hide no-data message
    $('.canvasAreaWrapper canvas').prop('height', 200);             // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH = new Chart($('#card_transactions_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [
                {
                    label: "Amount",
                    data: sales_graph_ds['amount'],
                    fill: false,
                    borderColor: "#ff6384",
                    yAxisID: 'y-axis-1'
                },
                {
                    label: "Number of Transactions",
                    data: sales_graph_ds['volume'],
                    fill: false,
                    borderColor: "#36a2eb",
                    yAxisID: 'y-axis-2'
                },
            ]
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: date_format,
                        unit: unit,
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0                          // We don't trust chart.js for this
                    }
                }],
                yAxes: [
                    {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        id: 'y-axis-1',
                        scaleLabel: {
                            display: true,
                            labelString: 'Amount',
                        }
                    },
                    {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        id: 'y-axis-2',
                        gridLines: {
                            drawOnChartArea: false,             // only want the grid lines for one axis to show up
                        },
                        scaleLabel: {
                            display: true,
                            labelString: 'Number of Transactions',
                        }
                    }
                ],
            },
            tooltips: {
                mode: 'index',                  // Show information of all datasets on hover
                intersect: false,               // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                // For showing currency symbol after the label in the case of earnings.
                callbacks: {
                    label: (item, data) => {
                        if (item.datasetIndex === 0) {
                            return `${data.datasets[0].label}: ${CURRENCY_SYMBOL} ${item.yLabel}`;
                        } else {
                            return `${data.datasets[1].label}: ${item.yLabel}`;
                        }
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
}

// ##################################### EVENT LISTENERS ##############################################

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        applyFilters();             // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ################################### UTILITY FUNCTIONS ##############################################

function toggleTransactionOfNoMoney() {
    $("#report_dropdown").val('');          // Reset download payment data dropdown
    applyFilters();
}

function clearDateFilter() {
    $('#date_filter').val('');
    applyFilters();
}

function applyFilters() {
    // If any filter is applied, render graph and table data for that filter
    drawPaymentGraph();
    updatePaymentTable();
}

function resetFilters() {
    // Remove query arguments from URL
    window.history.pushState({}, document.title, window.location.pathname);
    // Reset form values
    $.each(SEARCH_FIELDS, function(_, html_id) {
        $(`#${html_id}`).val('');
    });
    $("select[name=purchased_product]").val('all');
    // Reset no_money_transaction_checkbox
    $('#no_money_transaction_checkbox').prop('checked', false);
    // Reset date filter
    updateDatedaterangepickerValue();
    drawPaymentGraph();
    updatePaymentTable();
};

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};
    $.each(SEARCH_FIELDS, function(_, html_id) {
        var cleaned_val = $(`#${html_id}`).val().trim();
        if(!cleaned_val) {
            // empty should always be null
            cleaned_val = null;
        }
        request_ds[html_id] = cleaned_val;
    });

    var from_date = null, to_date = null;       // empty should always be null
    if($("#date_filter").val() != '') {
        var date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    request_ds['purchased_product'] = $("select[name=purchased_product]").val();
    // Convert show_zero_transaction boolean value to integer which is processed by the server easily
    request_ds['show_zero_transaction'] = +$('#no_money_transaction_checkbox').prop('checked');

    if(request_ds['coupon_code'] != null) {
        // If coupon_code filter is applied make filter independent of zero_transactions.
        request_ds['show_zero_transaction'] = 1;
    }
    return request_ds;
}

function deviceNameInterpret(device_name, package_name) {
    if(package_name == null) {
        return device_name;
    }
    return `${device_name} : ${package_name}`;
}

function updateFieldsByUrlArguments() {
    function getUrlArgument(arg) {
        var vars = {};
        window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
            vars[key] = value;
        });
        if (arg in vars) {
            return decodeURIComponent(vars[arg]);
        }
        return "";
    }

    var user = getUrlArgument('user');
    var device = getUrlArgument('device');
    var days = getUrlArgument('days');
    if(user) {
        $("#user_info").val(user);
    }
    if(device) {
        $("#xda_device").val(device);
    }
    if(days) {
        updateDatedaterangepickerValue(days);
    }
}

function updateDatedaterangepickerValue(days=null) {
    // update daterange in daterangepicker
    if(days == null) {
        days = 29;                          // Set default date range
    }
    var start_date = moment().subtract(days, 'days');
    var end_date = moment();
    $("#date_filter").data('daterangepicker').setStartDate(start_date);
    $("#date_filter").data('daterangepicker').setEndDate(end_date);
}

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
        startDate: moment().subtract(29, 'days'),
        endDate: moment(),
        ranges: {
           'Today': [moment(), moment()],
           'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
           'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
           'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
           'Last 7 days': [moment().subtract(6, 'days'), moment()],
           'Last 30 days': [moment().subtract(29, 'days'), moment()],
           'This Month': [moment().startOf('month'), moment().endOf('month')],
           'This Year': [moment().startOf('year'), moment().endOf('year')],
        },
        opens: 'right',                     // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        },
        linkedCalendars: false              // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . . ');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    date = getStandardDate(date);
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function getGateWayNameFromType(gateway_type) {
    gateway_type = gateway_type.trim();
    if(gateway_type == 'razor') return 'RazorPay';
    if(gateway_type == 'paytm') return 'PayTM';
    if(gateway_type == 'payu')  return 'PayU';
    if(gateway_type == 'apple')  return 'Apple';
    return gateway_type.charAt(0).toUpperCase() + gateway_type.slice(1);
}

// ####################################################################################################