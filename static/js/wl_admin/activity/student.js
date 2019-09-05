"use strict";

// Separators used for separating level names to show L5 location for test given by student
var NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;

// #########################################
// Constants used by function 'getTimeDifferenceFromCurrentTime()' for time beautification 
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
//#########################################
var MULTI_LINE_CHART_DS = {};
var MULTI_LINE_CHART_INSTANCE = null;

window.onload = init();

function init() {
    initializeDateRangePicker();
    updateFieldsByUrlArguments();
    loadGraphAndTableData();
}

function loadGraphAndTableData(page_id = 1) {
    /*
    Loads data for graph and table
        STEP 1: Generate request DS based on values from current filter
        STEP 2: API call to draw / update graph if page == 1
        STEP 3: API call to update paginated table in general
    */

    var url = `/api/v1/wl_admin/ajax_student_activity`;

    // STEP 1: Generate request DS based on values from current filter
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    // STEP 2: API call to draw / update graph if page == 1
    if(page_id == 1) {
        // Update graph only if its page 1
       $.post(url+"?action=get_graph_data", request_ds, function(response) {
            var json_data = response.result.data;
            var only_primary_name = $('#xda_device').val() != 'android';
            prepareGraphDataset(json_data, only_primary_name);                                      // Prepare graph dataset
            if(MULTI_LINE_CHART_DS['data'][0].length <= 1) {
                // If there is at most one device, plot trend graph and hide "signup_trend_checkbox"
                // Plotting total_signup graph for one device doesn't make any sense. That's why we are plotting graph for that device instead of total_signup graph
                createGraph(0);
                $('#signup_trend_checkbox').parent().parent().fadeTo(500, 0);
            } else {
                // Plot graph according to "signup_trend_checkbox" value
                // + is added to the value in order to make boolean value integer
                var value = $('#signup_trend_checkbox').prop("checked");
                createGraph(+!value);
                $('#signup_trend_checkbox').parent().parent().fadeTo(500, 1);
            }
            $("#total_signup").html(MULTI_LINE_CHART_DS['total_value'].toLocaleString("en-IN"));    // update total signup value
       });
    }

    // STEP 3: API call to update paginated table in general
    $.post(url+"?action=get_student_details", request_ds, function (response) {
        var json_data = response.result.data;
        var html_table = "", html_footer = "";
        if (json_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results'], page_id);
            // Update pagination numbers with correct URLs
            var no_of_pages = Math.ceil(json_data['count'] / 50);
            var pages_with_pagination = pagination(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html_footer += `
                        <li onclick="loadGraphAndTableData(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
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
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Students</div>
                </div>`;
        }
        $('#student_table').html(html_table);                                               // Update table
        $("#card_student_table .card-footer").html(html_footer);                            // Update footer
        $('#card_student_table').fadeTo(500, 1);                                            // Fade-in card
    });

    if($('#xda_device').val() == 'android') {
        // If android is selected as xda_device, show 'android_device' filter
        if(request_ds['xda_device'] != 'android') {
            // if selected device is android and request_ds['xda_device'] is not android then it means device is selected from URL arguments, hence update its value in 'android_device'
            $("#android_device").val(request_ds['xda_device']);
        }
        $("#android_device").parent().parent().fadeIn();
    } else {
        // If anyother device is selected, hide 'android_device' filter
        $("#android_device").val('');
        $("#android_device").parent().parent().fadeOut();
    }
}

function prepareGraphDataset(api_response_data, only_primary_name=true) {
    /*
    Dataset is created in following steps:
        STEP 1: Club api response data by devicename and date: dataset_clubbed_by_device_and_date
        STEP 2: Aggregating values in "dataset_clubbed_by_device_and_date" by approximating the date to nearest unit based in "max_days_gap"
    */

    var from_date = null, to_date = null;
    if(api_response_data.length) {
        // max_days_gap is calculated from api_response_data as calculating it from filter data is not feasible in the case when date_filter is empty.
        // Also calculating it from api_response_data will show clear information in the graph, i.e., the graph be less clustered and show info for only 
        // that timeline for which the data will be available
        from_date = api_response_data[0][1];
        to_date = api_response_data[api_response_data.length - 1][1];
    }
    var max_days_gap = getDaysGapBetweenDate(from_date, to_date);
    var unit = null, date_format = null;
    if (max_days_gap > 365) { 
        unit = 'year'; 
        date_format = 'YYYY';
    }
    else if (max_days_gap > 31) { 
        unit = 'month';
        date_format = 'MMM YYYY';
    }
    else { 
        unit = 'day'; 
        date_format = 'MMM D';
    }

    /* STEP 1: Club api response data by devicename and date */
    // "total_signup_key" is used to create dataset for total signup line series. The graph of total_signup line series will show the
    // same legend as that of "total_signup_key". This is also done to optimize the code i.e., not to iterate the same loop again for 
    // total_crash dataset and dataset for each individual app. By this key, both dataset will be prepared in a single iteration.
    var total_signup_key = 'Total Signup';
    var dataset_clubbed_by_device_and_date = {};
    var total_signup = 0;
    $.each(api_response_data, function(_, node) {
        var device = deviceNameInterpret(node[0], only_primary_name);
        if(!(device in dataset_clubbed_by_device_and_date)) {
            dataset_clubbed_by_device_and_date[device] = {};
        }
        if(!(total_signup_key in dataset_clubbed_by_device_and_date)) {
            dataset_clubbed_by_device_and_date[total_signup_key] = {};
        }
        var current_date = moment(node[1]).startOf(unit).format('YYYY-MM-DD');
        if(!(current_date in dataset_clubbed_by_device_and_date[device])) {
            dataset_clubbed_by_device_and_date[device][current_date] = 0;
        }
        if(!(current_date in dataset_clubbed_by_device_and_date[total_signup_key])) {
            dataset_clubbed_by_device_and_date[total_signup_key][current_date] = 0;
        }
        dataset_clubbed_by_device_and_date[device][current_date] += node[2];
        dataset_clubbed_by_device_and_date[total_signup_key][current_date] += node[2];
        total_signup += node[2];
    });

    /* STEP 2: Generate multi line chartjs data-structure */
    MULTI_LINE_CHART_DS = {
        'data': {
            0: [],                   // Store separate dataset for each app
            1: [],                   // Store dataset for "total_signup" line series which is the total sum of signups of all devices
        },
        'unit': unit,
        'date_format': date_format,
        'total_value': total_signup,
    };
    $.each(dataset_clubbed_by_device_and_date, function(device, node) {
        var total_value = 0, data = [];
        $.each(node, function (date, value) {
            data.push({ x: date, y: value });
            total_value += value;
        });
        var idx =  (device == total_signup_key) ? 1: 0;
        // Push to multi-line chartjs DS
        MULTI_LINE_CHART_DS.data[idx].push({
            label: getNiceName(device),
            data: data,
            fill: false,
            borderWidth: 2,
            total_value: total_value,
            pointRadius: 2,
            pointHoverRadius: 2,
        });
    });
    // sort line series by total signup value. It will help to draw legends with some sense of ordering
    MULTI_LINE_CHART_DS['data'][0].sort(function(a, b) {
        return b.total_value - a.total_value;
    });
}

function createGraph(dataset_index) {
    if(MULTI_LINE_CHART_INSTANCE != null) {
        MULTI_LINE_CHART_INSTANCE.destroy();
    }
    if(!MULTI_LINE_CHART_DS['data'][dataset_index].length) {
        $("#card_signup_graph .canvasAreaWrapper").hide();
        $("#card_signup_graph .chart-legend").hide();
        $("#card_signup_graph .no_data").fadeIn(500);
        $('#card_signup_graph').fadeTo(500, 1);
        return;
    }
    // Showing graph initially makes the graph animation visible
    $('#card_signup_graph').fadeTo(500, 1);                     // Show card
    $('#card_signup_graph .canvasAreaWrapper').fadeIn(500);     // Show Canvas
    $('#card_signup_graph .no_data').hide();                    // Hide no-data message
    $('#card_signup_graph .chart-legend').css('height', "");    // Reset Height of legend div
    $('#card_signup_graph .chart-legend').fadeIn(500)           // Show legend div

    MULTI_LINE_CHART_INSTANCE = new Chart($('#card_signup_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: MULTI_LINE_CHART_DS['data'][dataset_index],
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: MULTI_LINE_CHART_DS['date_format'],
                        unit: MULTI_LINE_CHART_DS['unit'],
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0           // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                intersect: false,
            },
            legend: {
                display: false,
            },
            legendCallback: function(chart) {
                var text = [];
                if(chart.legend.legendItems.length > 15) {
                    $('#card_signup_graph .chart-legend').css('height', "85px");
                }
                $(chart.legend.legendItems).each(function(index, legend) {
                    text.push(`<div class="legend-${index}" style="padding:0 5px;display:inline-block;" onclick="toggleLineShow(${index})">`);
                    text.push('<span style="background-color:' + legend.strokeStyle + ';"></span>');
                    text.push(legend.text);
                    text.push("</div> ");
                });
                return text.join("");
            },
            hover: {
                animationDuration: 0,           // duration of animations when hovering an item
            },
            animation: {
                duration: 0,                    // general animation time
            },
            plugins: {
                colorschemes: {
                  scheme: 'tableau.Classic10',
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    $('#card_signup_graph .chart-legend').html(MULTI_LINE_CHART_INSTANCE.generateLegend());    // Update legend
}

function toggleLineShow(dataset_index) {
    var meta = MULTI_LINE_CHART_INSTANCE.getDatasetMeta(dataset_index);
    meta.hidden = meta.hidden === null? !MULTI_LINE_CHART_INSTANCE.data.datasets[dataset_index].hidden : null;
    MULTI_LINE_CHART_INSTANCE.update();
    $(`.legend-${dataset_index}`).toggleClass('strike-through-text');
}

function generateTableHTML(filter_data, page_id = 1) {
    var html = "";
    $.each(filter_data, function (index, data) {
        var device_info_array = data[7].split('|');
        var device_name = device_info_array[0];
        if(!device_name) {
            device_name = "Unknown Device";
        } else if(device_info_array.length > 2 && device_info_array[2].trim() != '-') {
            device_name += " : " + device_info_array[2];
        }
        html += `
            <tr>
                <td>${index + 1 + (page_id - 1) * 50}</td>
                <td>${data[0]}</td>
                <td>${data[1]}</td>
                <td>${data[2]}</td>
                <td>${data[3]}</td>
                <td>${data[4]}</td>
                <td style="min-width: 8em;">
                    <div>${localDatetimeString(data[5])}</div>
                    <div class="small text-muted">${getTimeDifferenceFromCurrentTime(data[5])}</div>
                </td>
                <td>
                    <button onclick="getStudentTestReprtsById(${data[6]}, '${encodeURI(data[0])}')" type="button" class="btn ${data[4] ==0 ? '':'btn-primary'} btn-sm" data-toggle="modal" data-target=".modal" ${data[4] == 0 ? 'disabled': ''}>
                        ${data[4] == 0 ? 'No Test Given':'Check Report'}
                    </button>
                </td>
                <td>${device_name}</td>
            </tr>`;
    });
    html = `
        <table class="table table-responsive-xl table-bordered" style="text-align: center;">
            <thead class="thead-light">
                <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>No of Packages Bought</th>
                    <th>No of Test Attempted</th>
                    <th>Date Joined</th>
                    <th>Tests Details</th>
                    <th>Signup Device</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;
    return html;
}

function getStudentTestReprtsById(user_id, user_name) {
    if (user_id) {
        $("#test_details").html('');
        var url = '/api/v1/wl_admin/ajax_student_activity?action=get_student_test_details&user_id=' + user_id;
        $.getJSON(url, function (response) {
            var html = '';
            if(response.result.data.length) {
                $.each(response.result.data, function(index, data) {
                    html += `
                        <tr>
                            <td>${index + 1}</td>
                            <td style="min-width: 16em;">${data.slice(6, 11).concat([`<u>${data[0]}</u>`]).join(NAME_SEPARATORS)}</td>
                            <td>${data[1]}</td>
                            <td>${data[2]}</td>
                            <td style="min-width: 8em;">
                                <div>${localDatetimeString(data[3])}</div>
                                <div class="small text-muted">${getTimeDifferenceFromCurrentTime(data[3])}</div>
                            </td>
                            <td>
                                <a href="/my_report/${data[5]}/${data[4]}?user=${user_name}" target="_blank">View Report</a>
                            </td>
                        </tr>`;
                });
                html = `
                    <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                        <thead class="thead-light">
                            <tr>
                                <th>#</th>
                                <th>Test Location</th>
                                <th>Student Score</th>
                                <th>Topper Score</th>
                                <th>Test Date</th>
                                <th>Report</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${html}
                        </tbody>
                    </table>`;
            }
            else {
                html = '<center><h4 class="text-danger">No details avaible</h4></center>';
            }
            $("#test_details").html(html);
        });
    }
}

function applyFilters() {
    var request_ds = generateRequestDS();
    // Make sure that at-least 1 filter is filled before initiating API call
    if(Object.values(request_ds).every(function(_) { return _ == null; }) ) {
        generateAlert(false, "Please choose at-least 1 filter !");
    } else {
        loadGraphAndTableData();
    }
}

function resetFilters() {
    // Remove query arguments from URL
    window.history.pushState({}, document.title, window.location.pathname);
    // Reset form values
    $.each(['user_info', 'xda_device'], function(_, html_id) {
        $(`#${html_id}`).val('');
    });
    // Reset date filter
    updateDatedaterangepickerValue();
    $("#xda_device")[0].selectedIndex = 0;
    $("#android_device").val('');
    loadGraphAndTableData();
};

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};
    $.each(['user_info', 'xda_device'], function(_, html_id) {
        var cleaned_val = ($(`#${html_id}`).val() || '').trim();
        if(!cleaned_val) {
            // empty should always be null
            cleaned_val = null;
        }
        request_ds[html_id] = cleaned_val;
    });

    var from_date = null, to_date = null;
    if($("#date_filter").val()) {
        var date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    // xda_device of request_device will be changed to android package name if android package is selected in android device
    // or package name is present in URL (if redirect from homepage).

    // 'android_device' filter should have highest priority. It enables user to select android package from filter even 
    // when android package is present in the URL.
    var android_device = $("#android_device").val() ? $("#android_device").val(): getUrlArgument('device');
    if(android_device && request_ds['xda_device'] == 'android') {
        request_ds['xda_device'] = android_device;
    }
    return request_ds;
}

function pagination(current, last) {
    // pagination system with dot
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

//##################################### UTILITY FUNCTIONS #################################


function toggleTotalLineSeries(value) {
    // function to toggle between signup trend graph and total_signup graph
    createGraph(+!value);
}

function deviceNameInterpret(name, only_primary_name) {
    /*
        This function has following properties:
            1. If primary name is empty it returns "Unknown Device"
            2. If secondary name is "-", it returns "unknown_android"
    */
    if(!name.trim())
        return "Unknown Device";

    var device_info_array = name.split('|');
    var device = device_info_array[0].trim();
    if(only_primary_name)
        return device;

    // Below is needed when we are exclusively interested in secondary name of primary device
    if (device_info_array.length > 2 && device_info_array[2].trim() != '-') {
        device = device_info_array[2].split('.')[2].trim();
    } else {
        device = "Unknown Android";
    }
    return device;
}

function getDaysGapBetweenDate(from_date, to_date) {
    // Return number of days between from_date and to_date
    from_date = new Date(from_date);
    to_date = new Date(to_date);
    return Math.ceil((to_date.getTime() - from_date.getTime()) / (1000 * 3600 * 24));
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

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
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

function updateFieldsByUrlArguments() {
    var user = getUrlArgument('user');
    var primary_device = getUrlArgument('primary_device');
    var days = getUrlArgument('days');
    $("#user_info").val(user);
    if(primary_device) {
        $("#xda_device").val(primary_device);
    }
    if(days) {
        updateDatedaterangepickerValue(days);
    }
}

function getTimeDifferenceFromCurrentTime(date) {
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

function getNiceName(word) {
    if(word == "web_mobile") {
        return "Mobile Site"                                        // Change "web_mobile" to "Mobile Site"
    } else if(word == "web_desktop") {
        return "Desktop Site";                                      // Change "web_desktop" to "Desktop Site"
    } else if(word == "sso") {
        return "SSO";                                               // Change "sso" to "SSO"
    }
    return word.charAt(0).toUpperCase() + word.slice(1);            // Capitalize first letter of word
}

//#######################################################################################