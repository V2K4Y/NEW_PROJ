"use strict";

window.onload = init;
let LINE_GRAPHS_EARNINGS_TARGETS = {};

function init() {
    loadSalesTeamPerformanceData();
}

function loadSalesTeamPerformanceData(card_id = null) {
    `
    When "card_id" is "null", then we will be loading data for all the people
    Otherwise it loaded for only the concerned sales person for which the card was
    There is 1 more logic connected with the "card_id" variable and that is, when its "null",
    it can only happen when page is loaded for the first time. Hence we also use it to update the mail HTML content of page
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

    let url = '/api/v1/global_user/wl_client_analytics/sales_team_performance?action=team_members_performance';
    $.post(url, getRequestDS(), function (resp) {
        if (resp.status) {
            let json_data = resp['result']['data'], user_id_name_mapping = {};
            json_data['user_id_name'].map(node => { user_id_name_mapping[node[0]] = node[1]; });
            $.each(json_data['combined_earnings_targets_ds'], function (user_id, eg_earning_target_ds) {
                updateSingleUsercard(user_id, user_id_name_mapping[user_id], eg_earning_target_ds, json_data['date_unit']);
            });
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Something went wrong");
    });
}

function updateSingleUsercard(user_id, user_name, eg_earning_target_ds, date_unit) {
    let card_id = getCardIDFromUserId(user_id);

    // If card_id doesn't exist load the card
    if (document.getElementById(card_id) == null) {
        $('#main_container').append(getCardHTML(card_id, user_name));
        initializeDateRangePicker(card_id, function () {
            loadSalesTeamPerformanceData(card_id)
        });
    }

    let graph_dataset = [];
    if (eg_earning_target_ds.length) {
        graph_dataset = [
            {
                'label': 'Earnings',
                'fill': false,
                'borderWidth': 2,
                'data': []
            },
            {
                'label': 'Target',
                'fill': false,
                'borderWidth': 2,
                'data': []
            }
        ];
        $.each(eg_earning_target_ds, function (_, data) {
            graph_dataset[0]['data'].push({ 'x': data[0], 'y': data[1][0] });
            graph_dataset[1]['data'].push({ 'x': data[0], 'y': data[1][1] + data[1][2] });
        });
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
        $(`#${card_id} .canvasAreaWrapper`).hide();
        $(`#${card_id} .no_data`).fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $(`#${card_id} .canvasAreaWrapper`).fadeIn();                    // Show canvas
    $(`#${card_id} .no_data`).hide();                                // Hide no-data message
    $(`#${card_id} .canvasAreaWrapper canvas`).prop('height', 300);  // Explicit height setting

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
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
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

function getCardHTML(card_id, card_title) {
    let html = `
        <div class="col-12">
            <div class="card" id="${card_id}">
                <div class="card-header">
                    <i class="fa fa-align-justify"></i>
                    <strong>${card_title}</strong>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-12">
                        <!-- This construct allows for scrolling -->
                            <div class="canvasWrapper">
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
        startDate: moment().startOf('year'),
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

// ####################################################################################################