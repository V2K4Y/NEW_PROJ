"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC * 60;
const CONST_HOUR = CONST_MIN * 60;
const CONST_DAY = CONST_HOUR * 24;
const CONST_MONTH = CONST_DAY * 30;

let LINE_GRAPHS_EARNINGS_TARGETS = {};
let GRAPH_START_DATE = moment().subtract(5, 'month').startOf('month');
let GRAPH_END_DATE   = moment().endOf('month');

window.onload = init;

function init() {
    loadSalesTeamPerformanceData();
}

function loadSalesTeamPerformanceData(card_id = null, display_mode='aggregated') {
    `
    When "card_id" is "null", then we will be loading data for all the people
    Otherwise it loaded for only the concerned sales person for which the card was
    
    There is 1 more logic connected with the "card_id" variable and that is, when its "null",
    it can only happen when page is loaded for the first time. Hence we also use it to update the mail HTML content of page.
    Attached to this logic, there is 1 more functionality attached, and that is, we make the "from_date" and "to_date" to tally with
    global variables "GRAPH_START_DATE" and "GRAPH_END_DATE" as it would imply first time load, and therefore the date-range picker is not
    initialized and the initial begin and end values will not get passed as its set there.

    "display_mode" is used to toggle the display mode from display new client reveue to recurring revenue in an
    aggregated way or in a combined way. Make sure that its value corresponds to the ones defined in "select" dropdown.
    `
    function getRequestDS() {
        let from_date = '', to_date = '', user_id = '';
        if (card_id !== null) {
            let date_filter_node = $(`#${card_id} [name='date_filter']`);
            if (date_filter_node.val() != '') {
                let date_range = date_filter_node.data('daterangepicker');
                from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
                to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
            }
            user_id = getUserIDFromCardId(card_id);
        } else {
            from_date = GRAPH_START_DATE.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = GRAPH_END_DATE.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        return {
            'from_date': from_date,
            'to_date': to_date,
            'user_id': user_id
        };
    }
    if(card_id !== null) {
        // Trigger load animation for the card which called it before strating to make the API call
        let load_animation_node = $(`#${card_id} .canvasWrapper`);
        toggleLoadAnimation(load_animation_node, 'on');
    }

    let url = '/api/v1/global_user/sales_team/performance?action=team_members_performance';
    $.post(url, getRequestDS(), function (resp) {
        if (resp.status) {
            let json_data = resp['result']['data'], user_id_name_mapping = {};
            json_data['user_id_name'].map(node => { user_id_name_mapping[node[0]] = [node[1], node[2]]; });
            $.each(json_data['combined_earnings_targets_ds'], function (user_id, eg_earning_target_ds) {
                updateSingleUsercard(user_id, user_id_name_mapping[user_id][0], user_id_name_mapping[user_id][1], eg_earning_target_ds, json_data['date_unit'], display_mode);
            });
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Something went wrong");
    });
}

function updateSingleUsercard(user_id, user_name, joinig_date, eg_earning_target_ds, date_unit, display_mode) {
    let card_id = getCardIDFromUserId(user_id);

    // If card_id doesn't exist load the card
    if (document.getElementById(card_id) == null) {
        $('#main_container').append(getCardHTML(card_id, user_name, joinig_date));
        initializeDateRangePicker(card_id, function () {
            loadSalesTeamPerformanceData(card_id)
        });
    }

    let graph_dataset = [];
    if (eg_earning_target_ds.length) {
        if (display_mode == 'aggregated') {
            graph_dataset = [
                {
                    'label': 'Target',
                    'fill': false,
                    'borderWidth': 2,
                    'data': [],
                    // Below is an attempt to make the target having a dashed view, making it look different than others as it should be
                    'borderDash': [10,5]
                },
                {
                    'label': 'Earnings',
                    'fill': false,
                    'borderWidth': 2,
                    'data': []
                }
            ];
            $.each(eg_earning_target_ds, function (_, data) {
                graph_dataset[0]['data'].push({ 'x': data[0], 'y': round2DecimalPlaces(data[1][3]) });
                graph_dataset[1]['data'].push({ 'x': data[0], 'y': round2DecimalPlaces(data[1][0] + data[1][1] + data[1][2] + data[1][4]) });
            });
        } else {
            graph_dataset = [
                {
                    'label': 'Target',
                    'fill': false,
                    'borderWidth': 2,
                    'data': [],
                    // Below is an attempt to make the target having a dashed view, making it look different than others as it should be
                    'borderDash': [10,5]
                },
                {
                    'label': 'Package Sales Earning',
                    'fill': false,
                    'borderWidth': 2,
                    'data': []
                },
                {
                    'label': 'Client Onboarding Earning',
                    'fill': false,
                    'borderWidth': 2,
                    'data': []
                },
                {
                    'label': 'Coupon Sales Earning',
                    'fill': false,
                    'borderWidth': 2,
                    'data': []
                },
                {
                    'label': 'Feature Earning',
                    'fill': false,
                    'borderWidth': 2,
                    'data': []
                }
            ];
            $.each(eg_earning_target_ds, function (_, data) {
                graph_dataset[0]['data'].push({ 'x': data[0], 'y': round2DecimalPlaces(data[1][3]) });
                graph_dataset[1]['data'].push({ 'x': data[0], 'y': round2DecimalPlaces(data[1][0]) });
                graph_dataset[2]['data'].push({ 'x': data[0], 'y': round2DecimalPlaces(data[1][1]) });
                graph_dataset[3]['data'].push({ 'x': data[0], 'y': round2DecimalPlaces(data[1][2]) });
                graph_dataset[4]['data'].push({ 'x': data[0], 'y': round2DecimalPlaces(data[1][4]) });
            });
        }
    }

    // Update the graph canvas inside the card
    let date_format = getDateFormatFromDateUnit(date_unit);
    updateEduGorillaEarningGraphCanvas(card_id, graph_dataset, date_format, date_unit, function () {
        let load_animation_node = $(`#${card_id} .canvasWrapper`);
        toggleLoadAnimation(load_animation_node, 'off');
    });
}


function updateEduGorillaEarningGraphCanvas(card_id, graph_dataset, date_format, date_unit, removeLoadingAnimationCallback) {
    if (LINE_GRAPHS_EARNINGS_TARGETS[card_id] !== undefined) {
        // To update the current graph, its important to destroy the original
        LINE_GRAPHS_EARNINGS_TARGETS[card_id].destroy();
    }

    if (!graph_dataset.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $(`#${card_id} .gst-messsage`).hide();                      // Hide the GST message above canvas
        $(`#${card_id} .canvasAreaWrapper`).hide();                 // Hide the canvas
        $(`#${card_id} .no_data`).fadeIn();                         // Show the no-data message
        return;
    }

    // Showing graph initially makes the graph animation visible
    $(`#${card_id} .gst-messsage`).fadeIn();                         // Show the GST message above canvas
    $(`#${card_id} .canvasAreaWrapper`).fadeIn();                    // Show canvas
    $(`#${card_id} .no_data`).hide();                                // Hide no-data message
    $(`#${card_id} .canvasAreaWrapper canvas`).prop('height', 280);  // Explicit height setting

    // Prepare chart
    LINE_GRAPHS_EARNINGS_TARGETS[card_id] = new Chart($(`#${card_id} canvas`), {
        responsive: true,
        type: 'line',
        data: {
            datasets: graph_dataset
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: date_format,
                        unit: date_unit,
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false,               // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all time
                mode: 'index'                   // Show labels for all graph lines plotted on tooltip
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'brewer.Paired12'
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}

function getCardHTML(card_id, card_title, joinig_date) {
    let html = `
        <div class="col-12">
            <div class="card" id="${card_id}">
                <div class="card-header">
                    <i class="fa fa-align-justify"></i>
                    <strong>${card_title}</strong>
                    <span class="small text-muted">( joined ${getTimeDifferenceFromCurrentTime(joinig_date)} )</span>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-12">
                        <!-- This construct allows for scrolling -->
                            <div class="canvasWrapper">
                                <div class="small text-muted text-center gst-messsage">Values plotted below are exclusive of GST</div>
                                <div class="canvasAreaWrapper">
                                    <canvas class="chartjs-render-monitor">
                                    </canvas>
                                </div>
                                <div class="no_data text-center" style="display: none;">
                                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                                    <div class="text-muted">No Activity</div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <hr />
                    <div class="row justify-content-center">
                        <div class="col-sm-12 col-md-4">
                            <div class="callout callout-info mb-0 mt-0">
                                <small class="text-muted">Date</small>
                                <div class="input-group">
                                    <!-- Cursor for date_filter will not be visible by applying inline styling -->
                                    <input class="form-control hide-cursor" name="date_filter" autocomplete="off" onkeydown="return false" style="caret-color: transparent;">
                                </div>
                            </div>
                        </div>
                        <div class="col-sm-12 col-md-4">
                            <div class="callout callout-info mb-0 mt-0">
                                <small class="text-muted">Earnings Display Mode</small>
                                <select class="form-control" id="display_mode" onchange="loadSalesTeamPerformanceData('${card_id}', this.value);">
                                    <option value="aggregated">Aggregated</option>
                                    <option value="individual">Individual (Client Onboarding + Package + Activation Key + Features)</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
    return html;
}

// ################################### DATE-RANGE PICKER FUNCTIONS ####################################


function initializeDateRangePicker(card_id, callback) {
    let date_filter_handle = $(`#${card_id} [name='date_filter']`);
    // Convert input object to daterangepicker object allowing to pick date range graphically
    date_filter_handle.daterangepicker({
        startDate: GRAPH_START_DATE,
        endDate: GRAPH_END_DATE,
        ranges: {
            'Last 7 days': [moment().subtract(6, 'days'), moment()],
            'Last 30 days': [moment().subtract(29, 'days'), moment()],
            'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
            'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
            'Last 3 Months': [moment().subtract(3, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
            'This Month': [moment().startOf('month'), moment().endOf('month')],
            'This Year': [moment().startOf('year'), moment().endOf('year')],
        },
        opens: 'right',                         // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",           // User friendly format to be used throughout
        },
        linkedCalendars: false                  // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });

    date_filter_handle.on('apply.daterangepicker', function () {
        callback();                // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
    });
}

// ####################################################################################################


// ########################################## UTILS ###################################################

function round2DecimalPlaces(x) { 
    return Number(Math.round(x+'e2')+'e-2'); 
}

function toggleLoadAnimation(container_node, state) {
    /*  Add remove loading animation on the given "container_node" */
    let cn = $(container_node);
    if (state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function () {
                element.remove();
            });
        });
    } else if (state == 'on') {
        // Add loader (the classes used in the nodes below are explicitly defined in "analytics.css"). Later they would be moved to their separate file.
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}


function getCardIDFromUserId(user_id) {
    return `user_id_${user_id}`;
}

function getUserIDFromCardId(card_id) {
    return parseInt(card_id.split('user_id_')[1]);
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}

function localDatetimeString(date, options=null) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    if(options === null) {
        options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    }
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    date = getStandardDate(date);
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var unit_val = 0;
    if (difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's' : ''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's' : ''} ago`;
    }
}

// ####################################################################################################