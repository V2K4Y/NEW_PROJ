"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
var ROW_CBOX_FUNC_PREV_CALL_TIME = 0    // Usage is extensively documented in function "toggleTransactionOfNoMoney()"

var SEARCH_FIELDS = ['transaciton_id', 'user_info', 'xda_device', 'min_amount'];
var TRANSACTION_GRAPH = null;

window.onload = init();

function init() {
    initializeDateRangePicker();
    updateFieldsByUrlArguments();
    getPaymentDetails();
}

function getPaymentDetails(page_id=1) {
    var url = "/api/v1/wl_admin/ajax_payment_activity";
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
            function getDaysGapBetweenDate(from_date, to_date) {
                from_date = new Date(from_date);
                to_date = new Date(to_date);
                return Math.ceil((to_date.getTime() - from_date.getTime()) / (1000 * 3600 * 24));
            }
            var dataset = response.result.data;
            var total_amount = 0, total_volume = 0;
            if(dataset.length) {
                var sales_graph_ds = {
                    'total_amount': 0,
                    'total_volume': 0,
                    'amount': [],
                    'volume': [],
                    'date': [],
                };
                // ################################################################################
                var date_format = null;
                var unit = null;
                // Get days gap between initial & final transaction to decide the unit of x-axis
                var no_of_days = getDaysGapBetweenDate(dataset[0][0], dataset[dataset.length-1][0]);
                if(no_of_days > 365) {
                    // Graph will be draw according to year;
                    date_format = 'YYYY';
                    unit = 'year';
                } else if(no_of_days > 31) {
                    // Graph will be draw according to month
                    date_format = 'MMM YYYY';
                    unit = 'month';
                } else {
                    // Graph will be draw according to day.
                    date_format = 'MMM D';
                    unit = 'day';
                }
                // Update the DS that will be used by createGraph
                updateSalesGraphDS(sales_graph_ds, unit, dataset);
                // Draw graph
                createGraph(sales_graph_ds, date_format, unit);
                total_amount = sales_graph_ds['total_amount'];
                total_volume = sales_graph_ds['total_volume'];
            } else {
                if (TRANSACTION_GRAPH != null) {
                    // Destroy previous graph if exist 
                    TRANSACTION_GRAPH.destroy();
                }
                $('#card_transactions_graph').fadeTo(400, 1);
                $('#card_transactions_graph .canvasAreaWrapper').hide();
                $('#card_transactions_graph .no_data').fadeIn();
            }
            $("#total_amount").html('&#8377;' + total_amount.toLocaleString("en-IN"));
            $("#total_volume").html(total_volume.toLocaleString("en-IN"));
       });
    }

    // Update table data
    $.post(url+"?action=get_table_data", request_ds, function(response) {
        var json_data = response.result.data;
        if(json_data['paged_results'].length) {
            // Draw paginated data on table
            var html_table = generateTableHTML(json_data['paged_results'], page_id);
            // Update pagination numbers with correct URLs
            var html_footer = "";
            var no_of_pages = Math.ceil(json_data['count'] / 50);
            var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html_footer += `
                        <li onclick="getPaymentDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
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

// Get last 30 days payment data
function get30DaysPaymentReport() {
    $.getJSON('/api/v1/wl_admin/ajax_payment_activity?action=30_days_report', function(response) {
        // Generate last 30 days payment details CSV file
        var data = response.result.data;
        var csvColumnTitle = 'Name,Phone,Email,Package Name,Amount,TXNID,Date,Payment Device\n';
        var csvData = csvColumnTitle;
        data.forEach(function(row) {
            csvData += `"${row[0]}",${row[1]},${row[2]},"${row[3]}",${row[4]},${row[5]},"${localDatetimeString(row[6])}","${deviceNameInterpret(row[7])}"\n`;
        });

        // Check if the element is already in DOM
        if (!document.getElementById("csvHiddenLink")) {
            $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
        }
        var hiddenElement = document.getElementById("csvHiddenLink");
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvData);           // Add the string formated payment data into the href in encoded URI format
        hiddenElement.target = '_blank';
        hiddenElement.download = 'payment_report_last_30_days.csv';                         // File name
        hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV file
    }).fail(function() {
        generateAlert(false, 'You are not allowed to download!');
    });
}

function applyFilters() {
    // If any filter is appliled, render graph and table data for that filter
    getPaymentDetails();
}

function resetFilters() {
    // Remove query arguments from URL
    window.history.pushState({}, document.title, window.location.pathname);
    // Reset form values
    $.each(SEARCH_FIELDS, function(_, html_id) {
        $(`#${html_id}`).val('');
    });
    // Reset min_amount value to 1
    $('#min_amount').val('1');
    // Reset no_money_transaction_checkbox
    $('input[name="no_money_transaction_checkbox"]').prop('checked', false);
    // Reset date filter
    updateDatedaterangepickerValue();
    getPaymentDetails();
};

function generateTableHTML(filter_data, page_id = null) {
    var html = "";
    var current_page = page_id || 1;
    $.each(filter_data, function (index, da) {
       var device_name = deviceNameInterpret(da[7]);
        html += `
            <tr>
                <td>${index + 1 + (current_page - 1) * 50}</td>
                <td>${da[0]}</td>
                <td>${da[1]}</td>
                <td>${da[2]}</td>
                <td>${da[6]}</td>
                <td>${da[3]}</td>
                <td>${da[4]}</td>
                <td style="min-width: 8em;">
                    <div>${localDatetimeString(da[5])}</div>
                    <div class="small text-muted">${getTimeDifferenceFromCurrentTime(da[5])}</div>
                </td>
                <td>${device_name}</td>
            </tr>`;
    });
    html = `
        <div class="col-sm-12 col-md-12 col-lg-12 col-xl-12">
            <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Email</th>
                        <th>Package Name</th>
                        <th>Amount</th>
                        <th>TXNID</th>
                        <th>Date</th>
                        <th>Payment Device</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}

function createGraph(sales_graph_ds, date_format, unit) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */

    // Showing graph initially makes the graph animation visible
    $('#card_transactions_graph').fadeTo(400, 1);
    $('#card_transactions_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#card_transactions_graph .no_data').hide();                  // Hide no-data message
    if (TRANSACTION_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH.destroy();
    }
    // Explicit height setting
    $('.canvasAreaWrapper canvas').prop('height', 200);
    // Prepare chart
    TRANSACTION_GRAPH = new Chart($('#card_transactions_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [
                {
                    "label": "Earnings",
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
                            labelString: 'Earnings',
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
    return request_ds;
}

function toggleTransactionOfNoMoney() {
    /*
    We have made the entire row to catch click event and trigger checkbox select.
    This becomes an issue when checkbox is itself clicked as the natural behaviour of checkbox selection gets reversed because
    parent container will trigger this function of toggling as well.

    So when a checkbox is clicked we call this function to register the time of first call, without doing anything to the state of checkbox.
    Then as the event propogates and parent element also calls this function it will do nothing because the time difference will be almost 0.

    An alternate idea of using event listeners won't be feasible as the DOM elements are dynamic.
    */
    if ((Date.now() - ROW_CBOX_FUNC_PREV_CALL_TIME) > 150) {
        // toogle min_amount value from zero to one and vice-versa.
        // min_amount value let us take data for which transaction amount greater than or equal to this value.
        var value = ($('#min_amount').val() == "1") ? 0 : 1;
        $("#min_amount").val(value);
        $('input[name="no_money_transaction_checkbox"]').prop("checked", !value);
        ROW_CBOX_FUNC_PREV_CALL_TIME = Date.now();
        applyFilters();
    }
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

// ####################################################################################################


// ################################### UTILITY FUNCTIONS ##############################################

function deviceNameInterpret(name) {
    /*
        This function has following properties:
            1. If primary name is empty it returns "Unknown Device"
            2. If secondary name is "-", it returns "unknown_android"
    */
    if(!name.trim())
        return "Unknown Device";

    var device_info_array = name.split('|');
    var device_name = device_info_array[0].trim();
    if(device_info_array.length == 1) {
        return device_name;
    }
    // Below is needed when we are exclusively interested in secondary name of primary device
    if (device_info_array.length > 2 && device_info_array[2].trim() != '-') {
        device_name += " : " + device_info_array[2];
    } else {
        device_name += " : unknown_device";
    }
    return device_name;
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
    $("#user_info").val(user);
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

function updateSalesGraphDS(sales_graph_ds, unit, dataset) {
    // Function to update sales graph dataset according to unit
    // Based on the unit passed it aggregates the amount for that period, for meaningful data plotting
    var prev_amount = 0, prev_volume = 0;
    var prev_date = undefined, current_date=undefined;
    $.each(dataset, function (_, data) {
        sales_graph_ds['total_amount'] += data[1];
        sales_graph_ds['total_volume']++;
        current_date = moment(data[0]).startOf(unit).format('YYYY-MM-DD');
        if(prev_date != current_date) {
            if(prev_date != undefined) {
                sales_graph_ds['amount'].push(prev_amount);
                sales_graph_ds['volume'].push(prev_volume);
                sales_graph_ds['date'].push(prev_date);
            }
            prev_date = current_date;
            prev_amount = 0;
            prev_volume = 0;
        }
        prev_amount += data[1];     // aggregate date of same year/month/day.
        prev_volume++;
    });
    sales_graph_ds['amount'].push(prev_amount);
    sales_graph_ds['volume'].push(prev_volume);
    sales_graph_ds['date'].push(prev_date);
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
        opens: 'right',
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        }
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

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");

    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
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