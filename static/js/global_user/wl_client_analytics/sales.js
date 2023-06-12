"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

let TRANSACTION_GRAPH = null, PRODUCT_CATEGORY_GRAPH = null;

window.onload = init();

function init() {
    initializeDateRangePicker();
    loadAllClientNames();
    getTransactionDetails();
    // Enable the tooltips
    $('[data-toggle="tooltip"]').tooltip();
}


function loadAllClientNames() {
    // Only do API call when not loaded
    let url = '/api/v1/global_user/wl_client_analytics/sales?action=get_all_client_names';
    $.get(url, function(resp) {
        if(resp.status) {
            let input_ds = resp.result.data.map((node) => { return {'label': node[1], 'value': node[0]}});
            new Awesomplete($('#wl_client_name')[0], {
                list: input_ds,
                replace: function(suggestion) {
                    this.input.value = suggestion.label;
                    $('#wl_client_id').val(suggestion.value);
                    applyFilters();
                }
            });
        } else {
            generateAlert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}


function getTransactionDetails(page_id=1) {
    var url = "/api/v1/global_user/wl_client_analytics/sales";
    // #########################################################################
    // Aggregate DS
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    // Validate form
    var form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        generateAlert(false, "Invalid filter data !");
        return;
    }

    // #########################################################################
    if(page_id == 1) {
        // Update graph only if its page 1
       $.post(url+"?action=get_graph_data", request_ds, function(response) {
            let json_data = response.result.data;
            let dataset = json_data['data'];
            let unit = json_data['date_unit'];
            let date_format = getDateFormatFromDateUnit(unit);
            let total_sales = 0, total_client_earnings=0, total_edugorilla_earnings=0, total_volume = 0;
            let sales_graph_ds = {
                'amount': [],
                'volume': [],
                'date': [],
            };
            // ################################################################################
            // Update sales_graph_ds, this will be used by createGraph
            $.each(dataset, function(_, data) {
                sales_graph_ds['date'].push(data[0]);
                sales_graph_ds['amount'].push(data[1]);
                sales_graph_ds['volume'].push(data[2]);
                total_sales += data[1];
                total_volume += data[2];
                total_client_earnings += data[3];
                total_edugorilla_earnings += data[4];
            });
            // Draw graph
            createGraph(sales_graph_ds, date_format, unit);
            $("#total_sales").html('&#8377;' + total_sales.toLocaleString("en-IN"));
            $("#total_volume").html(total_volume.toLocaleString("en-IN"));
            $("#total_client_earnings").html('&#8377;' + total_client_earnings.toLocaleString("en-IN"));
            $("#total_edugorilla_earnings").html('&#8377;' + total_edugorilla_earnings.toLocaleString("en-IN"));
       });
       // Update product category graph data
        $.post(`${url}?action=get_product_category_graph_data`, request_ds, function(response) {
            let json_data = response.result.data;
            let dataset = json_data['data'];
            let unit = json_data['date_unit'];
            let date_format = getDateFormatFromDateUnit(unit);
            let product_category_graph_ds = {
                'date': [],
                'ts_amount': [],
                'pi_amount': [],
                'book_amount': [],
                'vdco_amount': [],
                'ebco_amount': [],
                'lcco_amount': []
            };
            // ################################################################################
            // Update product_category_graph_ds, this will be used by  createProductCategoryGraph
            $.each(dataset, function(_, data) {
                product_category_graph_ds['date'].push(data[0]);
                product_category_graph_ds['ts_amount'].push(data[1]);
                product_category_graph_ds['pi_amount'].push(data[2]);
                product_category_graph_ds['book_amount'].push(data[3]);
                product_category_graph_ds['vdco_amount'].push(data[4]);
                product_category_graph_ds['ebco_amount'].push(data[5]);
                product_category_graph_ds['lcco_amount'].push(data[6]);
            });
            // Draw product category graph
            createProductCategoryGraph(product_category_graph_ds, date_format, unit);
        });
    }

    // Update table data
    $.post(url+"?action=get_table_data", request_ds, function(response) {
        var json_data = response.result.data;
        if(json_data['paged_results'].length) {
            // Draw paginated data on table
            var html_table = generateTableHTML(json_data['paged_results'], json_data['clients_meta'], page_id);
            // Update pagination numbers with correct URLs
            var html_footer = "";
            var no_of_pages = json_data['page_count'];
            var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html_footer += `
                        <li onclick="getTransactionDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                            <a class="page-link">${data}</a>
                        </li>`;
                }
            });
            html_footer = `
                <nav aria-label="..." style="float:right;">
                    <ul class="pagination">
                        ${html_footer}
                    </ul>
                </nav>`;
            $('#table_data').html(html_table);                                              // Update table
            $("#card_transactions_table .card-footer").html(html_footer);                   // Update footer
        } else {
            var html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Activity</div>
                </div>`;
            $('#table_data').html(html);                                                    // Update table
            $("#card_transactions_table .card-footer").html('');                            // Update footer
        }
        $('#card_transactions_table').fadeTo(400, 1);                                       // Fade-in card
    });
}


function applyFilters() {
    // If any filter is appliled, render graph and table data for that filter
    getTransactionDetails();
}

function resetFilters(){
    updateDatedaterangepickerValue();
    clearClientName();
}

function generateTableHTML(filter_data, clients_meta, page_id = null) {
    var html = "";
    var current_page = page_id || 1;
    $.each(filter_data, function (index, da) {
        html += `
            <tr>
                <td>${index + 1 + (current_page - 1) * 50}</td>
                <td class="text-center">
                    <div class="avatar">
                    <img class="img-avatar" src="${clients_meta[da[2]]['logo_header']}">
                    </div>
                </td>
                <td>${clients_meta[da[2]]['name_brand']}</td>
                <td>${'₹ ' + da[0]}</td>
                <td>${da[3] === null ? '-' : '₹ ' + da[3]}</td>
                <td>${da[4] === null ? '-' : '₹ ' + da[4]}</td>
                <td style="min-width: 8em;">
                    <div>${localDatetimeString(da[1])}</div>
                    <div class="small text-muted">${getTimeDifferenceFromCurrentTime(da[1])}</div>
                </td>
            </tr>`;
    });
    html = `
        <div class="col-sm-12 col-md-12 col-lg-12 col-xl-12">
            <table class="table table-responsive-sm table-bordered" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th><i class="icon-people"></i></th>
                        <th>Client</th>
                        <th>Sale Amount</th>
                        <th>
                            <div>EduGorilla Earning</div>
                            <div class="small text-muted">Exclusive of GST</div>
                        </th>
                        <th>Client Earning</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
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
    $('#card_transactions_graph .canvasAreaWrapper canvas').prop('height', 200);             // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH = new Chart($('#card_transactions_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [
                {
                    "label": "Sales",
                    "data": sales_graph_ds['amount'],
                    "fill": false,
                    "borderColor": "#ff6384",
                    "yAxisID": 'y-axis-1'
                },
                {
                    "label": "Number of Transactions",
                    "data": sales_graph_ds['volume'],
                    "fill": false,
                    "borderColor": "#36a2eb",
                    "yAxisID": 'y-axis-2',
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
                            labelString: 'Sales',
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
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
}

function createProductCategoryGraph(product_category_graph_ds, date_format, unit) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    // $('#card_product_category_graph').fadeTo(400, 1);

    if (PRODUCT_CATEGORY_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        PRODUCT_CATEGORY_GRAPH.destroy();
    }

    if(!product_category_graph_ds['date'].length) {
        // Handle No data case
        $('#card_product_category_graph .canvasAreaWrapper').hide();
        $('#card_product_category_graph .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_product_category_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#card_product_category_graph .no_data').hide();                  // Hide no-data message
    $('#card_product_category_graph .canvasAreaWrapper canvas').prop('height', 200);             // Explicit height setting

    // Prepare chart
    PRODUCT_CATEGORY_GRAPH = new Chart($('#card_product_category_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: product_category_graph_ds['date'],
            datasets: [
                {
                    "label": "Testseries",
                    "data": product_category_graph_ds['ts_amount'],
                    "fill": false,
                    "borderColor": "#eb3636",
                    "yAxisID": 'y-axis-1'
                },
                {
                    "label": "Personal Interview",
                    "data": product_category_graph_ds['pi_amount'],
                    "fill": false,
                    "borderColor": "#eba036",
                    "yAxisID": 'y-axis-1',
                },
                {
                    "label": "Books",
                    "data": product_category_graph_ds['book_amount'],
                    "fill": false,
                    "borderColor": "#c4eb36",
                    "yAxisID": 'y-axis-1',
                },
                {
                    "label": "Video Course",
                    "data": product_category_graph_ds['vdco_amount'],
                    "fill": false,
                    "borderColor": "#36eb48",
                    "yAxisID": 'y-axis-1',
                },
                {
                    "label": "eBook Course",
                    "data": product_category_graph_ds['ebco_amount'],
                    "fill": false,
                    "borderColor": "#399bcc",
                    "yAxisID": 'y-axis-1',
                },
                {
                    "label": "Live Class Course",
                    "data": product_category_graph_ds['lcco_amount'],
                    "fill": false,
                    "borderColor": "#ed34e7",
                    "yAxisID": 'y-axis-1',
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
                            labelString: 'Sales',
                        }
                    },
                ],
            },
            tooltips: {
                mode: 'index',                  // Show information of all datasets on hover
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
}

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};

    var from_date = null, to_date = null;       // empty should always be null
    if($("#date_filter").val() != '') {
        var date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    request_ds['wl_client_id'] = $('#wl_client_id').val();
    // Convert show_zero_transaction boolean value to integer which is processed by the server easily
    request_ds['show_zero_transaction'] = +$('#no_money_transaction_checkbox').prop('checked');
    return request_ds;
}

function toggleTransactionOfNoMoney() {
    applyFilters();
}

// ##################################### EVENT LISTENERS ##############################################

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        applyFilters();             // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ####################################################################################################


// ################################### UTILITY FUNCTIONS ##############################################

function clearClientName() {
    // Empty the visible client name
    $('#wl_client_name').val('');
    // Empty the invisible client id
    $('#wl_client_id').val('');
    // Update the data
    applyFilters();
}

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});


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

function clearDateFilter() {
    $('#date_filter').val('');
    applyFilters();
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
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

// ####################################################################################################