"use strict";

// Separators used for separating level names to show L5 location for test given by student
var NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;

// #########################################
// Constants used by function 'getTimeDifferenceFromCurrentTime()' for time beautification 
var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;
// #########################################
var BG_COLORS = [];
var TOTAL_BG_COLORS = 500;
var SIGNUP_GRAPH_DS = {};
var SIGNUP_GRAPH = null;
// #########################################

window.onload = init();

function init() {
    generateBGColors();
    initializeDateRangePicker();
    getStudentsDetails();
}

function getStudentsDetails(page_id = 1) {
    var url = `/api/v1/wl_admin/ajax_student_activity`;
    // #########################################################################
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    // #########################################################################
    if(page_id == 1) {
        // Update graph only if its page 1
       $.post(url+"?action=get_graph_data", request_ds, function(response) {
            var json_data = response.result.data;
            // prepare dataset for selected device
            prepareSignupDataset(json_data, request_ds['xda_device']);
            // draw line chart for selected device, if selected device is 'all' graph will be drawn according to primary device name
            if(SIGNUP_GRAPH_DS['data']['datasets'].length) {
                // Plot graph
                createGraph(SIGNUP_GRAPH_DS['data'], SIGNUP_GRAPH_DS['date_format'], SIGNUP_GRAPH_DS['unit']);
            } else {
                if (SIGNUP_GRAPH != null) {
                    // Destroy previous graph if exist
                    SIGNUP_GRAPH.destroy();
                    $("#card_signup_graph .canvasAreaWrapper").hide();
                    $('#card_signup_graph').fadeIn();
                    $("#card_signup_graph .no_data").fadeIn(500);
                }
            }
            // Update total_signup
            $("#total_signup").html(SIGNUP_GRAPH_DS['total_signup'].toLocaleString("en-IN"));
       });
    }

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
                        <li onclick="getStudentsDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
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
        $('#card_student_table').fadeIn(500);                                               // Fade-in card
    });
}

function getTestDetails(user_id, user_name) {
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

function makeGraphDataSet(filter_data) {
    // Create a dataset with the same format which is acceptable by chart.js

    function getDaysGapBetweenDate(from_date, to_date) {
        // Return number of days between from_date and to_date
        from_date = new Date(from_date);
        to_date = new Date(to_date);
        return Math.ceil((to_date.getTime() - from_date.getTime()) / (1000 * 3600 * 24));
    }

    function getLabelsFromDataset(dataset, unit) {
        // Return labels for a specific device type
        var labels = [];
        var prev_date=undefined, current_date=undefined;
        $.each(dataset, function (_, data) {
            current_date = unitFunctionMap(unit, data[1]);
            if(prev_date != current_date) {
                if(prev_date != undefined) {
                    labels.push(prev_date);
                }
                prev_date = current_date;
            }
        });
        labels.push(prev_date);
        return labels;
    }

    function mergeLabel(labels, new_labels) {
        // For a line chart of multi line series, labels should be consistent with each dataset
        // So to make labels consistent with dataset, it is necessary to merge lables of each dataset
        return $.unique($.merge(labels, new_labels).sort());
    }

    var chart_ds = {                                    // data structure for line chart
        'data': {
            'labels': [],
            'datasets': [],
        },
        'unit': null,
        'date_format': null,
        'total_signup': 0,
    };
    if(Object.keys(filter_data).length) {
        var no_of_days = 0, total_signup = 0;
        // Get the maximum number of days among all line series
        $.each(filter_data, function(_, node) {
            no_of_days = Math.max(no_of_days, getDaysGapBetweenDate(node[0][1], node[node.length-1][1]));
        });
        // ################################################################################
        var date_format = null;
        var unit = null;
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
        chart_ds.unit = unit;
        chart_ds.date_format = date_format;
        // ################################################################################
        // Signup graph may contain multiple line series, depending upon the number of devices user uses for signup, and dataset for each series should be consistent with labels
        // hence labels are precomputed and based on these labels, chart dataset will be created for each device
        var labels = [];
        $.each(filter_data, function(_, node) {
            var new_label = getLabelsFromDataset(node, unit);
            labels = mergeLabel(labels, new_label);
        });
        chart_ds.data.labels = labels;
        // ################################################################################
        $.each(filter_data, function(key, node) {
            var graph_ds = {
                'total_signup': 0,
                'signup': [],
            };
            // Get same color each time for a particular device
            var idx = (key.length + (key.charCodeAt(0) - 96) * (key.charCodeAt(0) - 96)) % TOTAL_BG_COLORS;
            // Update the DS that will be used by createGraph
            updateSignupGraphDS(graph_ds, unit, node, labels);
            chart_ds.data.datasets.push({
                'label': key,
                'data': graph_ds['signup'],
                'fill': false,
                'borderColor': BG_COLORS[idx],
                'borderWidth': 2.5,
            });
            if(key == 'aggregate') {
                total_signup += graph_ds['total_signup'];
            }
        });
        chart_ds.total_signup = total_signup;
    }
    return chart_ds;
}

function prepareSignupDataset(data, selected_value) {
    // Create a dataset which will be used by Chart.js
    SIGNUP_GRAPH_DS = {};
    // Preparing Dataset
    $.each(data, function(_, node) {
        var device_info_array = node[0].split('|');
        var device = device_info_array[0];

        if(selected_value != 'all') {
            // If all device is selected then graph will be plotted according to primary device name 
            // otherwise it will be plotted by its secondary name
            if(device_info_array.length > 2 && device_info_array[2].trim() != '-') {
                device = device_info_array[2];
            }
        }
        if(!(device in SIGNUP_GRAPH_DS)) {
            SIGNUP_GRAPH_DS[device] = [];
        }
        if(!('aggregate' in SIGNUP_GRAPH_DS)) {
            // aggregate is used to plot consolidated data of all devices
            SIGNUP_GRAPH_DS['aggregate'] = [];
        }
        SIGNUP_GRAPH_DS['aggregate'].push([node[2], node[1]]);
        SIGNUP_GRAPH_DS[device].push([node[2], node[1]]);
    });
    SIGNUP_GRAPH_DS = makeGraphDataSet(SIGNUP_GRAPH_DS);
}

function applyFilters() {
    var request_ds = generateRequestDS();
    // Make sure that at-least 1 filter is filled before initiating API call
    if(Object.values(request_ds).every(function(_) { return _ == null; }) ) {
        generateAlert(false, "Please choose at-least 1 filter !");
    } else {
        getStudentsDetails();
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
    getStudentsDetails();
};

function generateTableHTML(filter_data, page_id = 1) {
    var html = "";
    $.each(filter_data, function (index, data) {
        var device_info_array = data[7].split('|');
        var device_name = device_info_array[0];
        if(device_info_array.length > 2 && device_info_array[2].trim() != '-') {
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
                <td><button onclick="getTestDetails(${data[6]}, '${encodeURI(data[0])}')" type="button" class="btn ${data[4]!=0?'btn-primary':''} btn-sm" data-toggle="modal" data-target=".docs-example-modal-lg" ${data[4]==0?'disabled>No Test Given':'>Click Here'}</button></td>
                <td>${device_name}</td>
            </tr>`;
    });
    html = `
        <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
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

function createGraph(signup_graph_ds, date_format, unit) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */

    // Showing graph initially makes the graph animation visible
    $('#card_signup_graph .no_data').hide();
    $('#card_signup_graph').fadeIn(500);
    $('#card_signup_graph .canvasAreaWrapper').fadeIn(500);
    if (SIGNUP_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        SIGNUP_GRAPH.destroy();
    }
    /*
    Also the width of graph has to be adjusted to prevent too much cluttering of points.
    And no need to explicitly set it when its smaller than screen resolution. This helps in 2 cases:
        1. Squeezing away the width when point are very low
        2. Prevents adding scrollbar when not required
    Regarding height we explicitly set it, to ensure a consistent look.
    */
    var points_area_constant = 10;
    var canvass_width = points_area_constant*signup_graph_ds['labels'].length;
    var container_width = $('#card_signup_graph .card-body').width();
    if (canvass_width > container_width) {
        $('.canvasAreaWrapper').css('width', canvass_width);
    } else {
        // This is also important when graph is re-drawn, so that original bigger width can be reduced
        $('.canvasAreaWrapper').css('width', container_width);
    }
    // Explicit height setting
    $('.canvasAreaWrapper canvas').prop('height', 200);
    // Prepare chart
    var myLineChart = new Chart($('#card_signup_graph canvas'), {
        responsive: true,
        type: 'line',
        data: signup_graph_ds,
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
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    SIGNUP_GRAPH = myLineChart;
}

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
    return request_ds;
}

//pagination system with dot
function pagination(current, last) {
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

// ##################################### EVENT LISTENERS ##############################################

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});

$('#date_filter').on('cancel.daterangepicker', function(_, picker) {
    $(this).val('');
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

function updateSignupGraphDS(graph_ds, unit, dataset, labels = null) {
    var prev_value = 0;
    var prev_date = undefined, current_date = undefined;
    var ds = {};
    $.each(dataset, function (_, data) {
        graph_ds['total_signup'] += data[0];
        current_date = unitFunctionMap(unit, data[1]);
        if(prev_date != current_date) {
            if(prev_date != undefined) {
                ds[prev_date] = prev_value;
            }
            prev_date = current_date;
            prev_value = 0;
        }
        prev_value += data[0];                          // aggregate date of same year/month/day.
    });
    ds[prev_date] = prev_value;
    $.each(labels, function(_, label) {
        graph_ds['signup'].push(ds[label] || 0);
    });
}

function unitFunctionMap(unit, date) {
    // Function to get date in format 'YYYY-MM-DD' according to unit
    // unit passed in the argument should belongs to ['day', month', 'year']
    return moment(date).startOf(unit).format('YYYY-MM-DD');
}

function generateBGColors() {
    function getRandomColorHex2(val) {
        // Generate Random Color each time
        function random(val) {
            // function to generate same random values every time
            var seed = 1;
            var r = Math.PI * (val ^ seed);
            return Math.floor((r - Math.floor(r)) * 16);
        }
        var hex = "0123456789ABCDEF",
            color = "#";
        for (var i = 1; i <= 6; i++) {
            color += hex[random(val)];
            val ++;
        }
        return color;
    }

    for(var i = 0; i < TOTAL_BG_COLORS; i ++) {
        BG_COLORS.push(getRandomColorHex2(i + 1));
    }
}

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
        startDate: moment().subtract(30, 'days'),
        endDate: moment(),
        ranges: {
           'Today': [moment(), moment()],
           'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
           'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
           'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
           'Last 7 days': [moment().subtract(7, 'days'), moment()],
           'Last 30 days': [moment().subtract(30, 'days'), moment()],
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
        days = 30;                          // Set default date range
    }
    var start_date = moment().subtract(days, 'days');
    var end_date = moment();
    $("#date_filter").data('daterangepicker').setStartDate(start_date);
    $("#date_filter").data('daterangepicker').setEndDate(end_date);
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

// function updateFieldsByUrlArguments() {
//     function getUrlArgument(arg) {
//         var vars = {};
//         window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
//             vars[key] = value;
//         });
//         if (arg in vars) {
//             return decodeURIComponent(vars[arg]);
//         }
//         return "";
//     }
//     var user = getUrlArgument('user');
//     var device = getUrlArgument('device');
//     var days = getUrlArgument('days');
//     $("#user_info").val(user);
//     $("#xda_device").val(device);
//     if(days) {
//         updateDatedaterangepickerValue(days);
//     }
// }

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

//#######################################################################################