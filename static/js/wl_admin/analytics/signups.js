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
var SEARCH_FIELDS = ['user_info', 'xda_device', 'android_device'];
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

    var url = `/wl_admin/analytics/signups`;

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
}

function prepareGraphDataset(api_response, only_primary_name=true) {
    function pushDataInMultiLineDataset(index, data, label, total_value) {
        if(!data.length) return;

        MULTI_LINE_CHART_DS['data'][index].push({
            label: getNiceName(label),
            data: data,
            fill: false,
            borderWidth: 2,
            pointRadius: 2,
            pointHoverRadius: 2,
            total_value: total_value,
        });
    }

    var unit = api_response['date_unit'], date_format = null;
    if (unit == 'year') { 
        date_format = 'YYYY';
    } else if (unit == 'month') { 
        date_format = 'MMM YYYY';
    } else { 
        date_format = 'MMM D';
    }

    var dataset_clubbed_by_device_and_date = {}, total_dataset = {};
    var total_signup = 0;
    $.each(api_response['data'], function(_, node) {
        var device = deviceNameInterpret(node[0], node[1], only_primary_name);
        if(!(device in dataset_clubbed_by_device_and_date)) {
            dataset_clubbed_by_device_and_date[device] = {};
        }
        if(!(node[2] in dataset_clubbed_by_device_and_date[device])) {
            dataset_clubbed_by_device_and_date[device][node[2]] = 0;
        }
        if(!(node[2] in total_dataset)) {
            total_dataset[node[2]] = 0;
        }
        dataset_clubbed_by_device_and_date[device][node[2]] += node[3];
        total_dataset[node[2]] += node[3];
        total_signup += node[3];
    });

    /* Generate multi line chartjs data-structure */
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
        // Push to multi-line chartjs DS
        pushDataInMultiLineDataset(0, data, device, total_value);
    });

    var data = [];
    $.each(total_dataset, function(date, value) {
        data.push({ x: date, y: value });
    });
    pushDataInMultiLineDataset(1, data, 'Total Signup', total_signup);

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
    function getXDADeviceName(device_name, package_name) {
        return (package_name == null) ? device_name : `${device_name} : ${package_name}`;
    }

    var html = "";
    $.each(filter_data, function (index, data) {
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
                <td>${getXDADeviceName(data[7], data[8])}</td>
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
        var url = '/wl_admin/analytics/signups?action=get_student_test_details&user_id=' + user_id;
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
    $.each(SEARCH_FIELDS, function(_, html_id) {
        $(`#${html_id}`).val('');
    });
    // Reset date filter
    updateDatedaterangepickerValue();
    $("#xda_device")[0].selectedIndex = 0;
    loadGraphAndTableData();
};

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};
    $.each(SEARCH_FIELDS, function(_, html_id) {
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


function showAndroidDeviceFilter(value) {
    if(value == 'android') {
        $("#android_device").parent().parent().fadeIn();
    } else {
        $("#android_device").val('');
        $("#android_device").parent().parent().fadeOut();
    }
}

function toggleTotalLineSeries(value) {
    // function to toggle between signup trend graph and total_signup graph
    createGraph(+!value);
}

function deviceNameInterpret(device_name, package_name, only_primary_name) {
    if(only_primary_name) {
        return device_name;
    }
    return (package_name == '-') ? 'Unknown Android' : package_name.split('.')[2];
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
        opens: 'right',                     // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        },
        linkedCalendars: false              // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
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
    // Update search field from url argument
    var search_field_url_value_ds = {
        'user_info': getUrlArgument('user'),
        'xda_device': getUrlArgument('primary_device'),
        'android_device': getUrlArgument('device'),
    }
    $.each(search_field_url_value_ds, function(html_id, value) {
        if(value) {
            $(`#${html_id}`).val(value);
        }
    });
    // Update date range picker value
    var days = getUrlArgument('days');
    if(days) {
        updateDatedaterangepickerValue(days);
    }
    // Show android_device filter if url contains a value for it
    if($("#android_device").val()) {
        $("#android_device").parent().parent().fadeIn();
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