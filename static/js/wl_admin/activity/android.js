"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var MAX_BAR_CHART_PER_PAGE = 20;                                // Number of bar chart on single page of app_install-app_signup bar-chart
var BAR_CHART_DATASETS = [];                                    // Dataset to store API data for app_install-app_signup bar-chart
var BAR_CHART_INSTANCE = null;                                  // Holds the chart.js refernce for bar chart

window.onload = init();

function init() {
    var default_days = 7;
    updateNoActivityHTML();                                     // Update the no data HTML case
    updateDaysDropdown();                                       // Update the select dropdown values
    $(".time_interval").val(`${default_days}`);                 // Choose defalut value on all graphs

    updateGlobalBarChartDataset(default_days).then((data) => {
        $('#app_install_vs_signup_graph').fadeTo(400, 1);       // Show card
        drawInstallSignupBarChart();
    });
}

function updateGlobalBarChartDataset(days) {
    /* This function is to update the global data variable for "Android App Install vs. Signup" card that will be used to draw the paginated view of stacked bar chart */

    BAR_CHART_DATASETS = [];
    var url = `/wl_admin/activity/android?action=user_install_signup&days=${days}`;

    return new Promise((resolve, reject) => $.get(url, (resp) => {
        var api_response = resp.result.data;
        var total_install = 0, total_signup = 0;

        // In the below case its gauaranteed by the API call thet a package name will occur only ones
        // Hence we directly keep appending at the back.
        var package_index_in_dataset = {}, android_package_name = null;
        $.each(api_response['user_installs'], (_, node) => {
            android_package_name = node[0].split('.')[2];
            package_index_in_dataset[android_package_name] = BAR_CHART_DATASETS.length;
            BAR_CHART_DATASETS.push({
                'label': android_package_name,
                'value': [node[1], 0, node[1]]
            });
        });

        var xdaDeviceNameToPackageName = (name) => {
            // Return only android name from the full name of XDA device. If null is returned the app data is skipped
            var device_info_array = name.split('|');
            if (device_info_array.length > 2 && device_info_array[2].trim() != '-') {
                return device_info_array[2].trim().split('.')[2];
            }
            return null;
        }

        // In the below case, a package name can occur twice. Hence we need to aggregate data by accessing the old entry as well.
        var array_handle = null;
        $.each(api_response['user_signups'], (_, node) => {
            android_package_name = xdaDeviceNameToPackageName(node[0]);
            if(!android_package_name) return;
            if(!(android_package_name in package_index_in_dataset)) {
                generateAlert(false, `Android app install data un-available for "${android_package_name}"`);
                return;
            }
            // It should be remebered that an android_package_name can occur multiple times
            array_handle = BAR_CHART_DATASETS[package_index_in_dataset[android_package_name]]['value'];
            array_handle[1] += node[1];
            array_handle[2] = array_handle[0]-array_handle[1];
            total_signup += array_handle[1];                            // total signups for all devices
            total_install += array_handle[0];                           // total installs for all devices
        });

        function roundDecimals(x) { return Number(Math.round(x+'e2')+'e-2'); }
        var signup_to_install_ratio = roundDecimals((total_signup / (total_install || 1)) * 100);
        $("#signup_to_install_ratio").html(signup_to_install_ratio+'%');
        $("#signup_to_install_ratio").parents('.card').fadeTo(400, 1);  // Show signup_to_install_ratio card

        // Sort dataset for direct plotting
        sortBarChartDataset();

        // Pagination data should be emptied for graph re-draw because in the function "drawInstallSignupBarChart()",
        // we are checking for the current page number to draw plot. And empty HTML case will be treates as a case of new plot starting from page 1
        $("#app_install_vs_signup_graph .pagination_display").html('');

        // Update app install last fetch information
        if(api_response['earliest_last_update'] != null) {
            // It can be null when there is no data
            var conertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
            var earliest_last_update = conertToTimestamp(api_response['earliest_last_update']);
            var message = `Data old by: ${getTimeDifferenceFromCurrentTime(earliest_last_update)}`;
            $('#google_play_data_last_fetch').html(message);
        }
        resolve();
    }));
}

function sortBarChartDataset(value=null) {
    /* This function is used to sort the  Barchart dataset based on the existing selection dropdown sorting parameter */
    if(value == null) {
        value = $("#bar_chart_sort_param_dropdown").val();                  // If value is null, get default selected value of 'Sort By' dropdown
    }
    BAR_CHART_DATASETS.sort(function(a, b) {
        if(value == 'app_install') {
            return b['value'][0] - a['value'][0];                           // Sort by app_install value
        } else if(value == 'app_signup') {
            return b['value'][1] - a['value'][1];                           // Sort by app_signup value
        } else {
            return (b['value'][2] - a['value'][2]);                         // Sort by differnce between app_install and app_signup value
        }
    });
}

function durationChangeUpdateBarChart(el) {
    /*
    This function is called when the days dropdown selection is changed for "Android App Install vs. Signup" card
        STEP 1: Extract selected dropdown days from card
        STEP 2: Call API to update dataset as per the sorting required
        STEP 3: Draw the chart with the new dataset
    */
    var selected_dropdown_days = $(el)[0].value;                            // Get day value selected in dropdown
    updateGlobalBarChartDataset(selected_dropdown_days).then( () => {       // Update datset with sorting
        drawInstallSignupBarChart();
    });
}

function sortParamterChangeUpdateBarChart() {
    /*
    This function is called when the sorting parameter dropdown selection is changed for "Android App Install vs. Signup" card
        STEP 1: Sort dataset based on new requirement
        STEP 2: Pagination data should be emptied for graph re-draw because in the function "drawInstallSignupBarChart()",
                we are checking for the current page number to draw plot. And empty HTML case will be treates as a case of new plot starting from page 1
        STEP 3: Plot stacked bar chart
    */
    sortBarChartDataset();
    $("#app_install_vs_signup_graph .pagination_display").html('');
    drawInstallSignupBarChart();
}

function drawInstallSignupBarChart(plot_direction=0) {
    /*
    This function has 2 responsibilities:
        STEP 1 - Calculate "curr_page_number" and "next_page_number" using "plot_direction". This will help in later calculations.
        STEP 2 - Update arrow display and pagination numbers on app_install-app_signup bar-chart
        STEP 3 - Extract the current page data from "BAR_CHART_DATASETS"
        STEP 4 - Draw bar-chart

    You will also notice the argument "plot_direction". Its nature is described below:
       -1   : Plot for previous page
        0   : Keep on current page (useful when chart is drawn for first time as there is no point for previous or next)
        1   : Plot for next page
    */

    var total_pages = Math.ceil(BAR_CHART_DATASETS.length/MAX_BAR_CHART_PER_PAGE);
    var curr_page_number = null, next_page_number = null;

    if(total_pages) {
        /* STEP 1 - Calculate "curr_page_number" and "next_page_number" using "plot_direction". This will help in later calculations. */
        var pagination_data = $("#app_install_vs_signup_graph .pagination_display").html().trim();
        if(!pagination_data) {
            // This implies that its the first page as no pagination data is present
            curr_page_number = 1;
        } else {
            pagination_data = pagination_data.split('|');
            curr_page_number = parseInt(pagination_data[0]);
        }

        if(plot_direction == -1) {
            next_page_number =  Math.max(1, curr_page_number-1);
        } else if (plot_direction == 0) {
            next_page_number = curr_page_number;
        } else {
            next_page_number = Math.min(total_pages, curr_page_number+1);
        }

        if(pagination_data && curr_page_number == next_page_number) {
            // Pagination data should also be checked because for first page this data will not be present
            // And yet "curr_page_number" == "next_page_number"
            return;
        }

        /* STEP 2 - Update arrow display and pagination numbers on app_install-app_signup bar-chart */
        if(total_pages == 1) {
            // Hide arrows parent container and pagination data
            $('.bar_chart_arrow').parent().fadeOut();
            $("#app_install_vs_signup_graph .pagination_display").fadeOut();
        } else {
            function arrowEnableDisable(arrow_id, enable_state) {
                // Function to update texture and event-listeners on arrow
                if(enable_state) {
                    $(arrow_id).removeClass("text-muted");
                    $(arrow_id).on("click");
                } else {
                    $(arrow_id).addClass("text-muted");
                    $(arrow_id).on("click");
                }
            }

            // Display arrows parent container and pagination data
            $('.bar_chart_arrow').parent().fadeIn();
            $("#app_install_vs_signup_graph .pagination_display").fadeIn();

            // Update texture and event-listeners for arrows
            var left_arrow='.bar_chart_arrow:eq(0)', right_arrow='.bar_chart_arrow:eq(1)';
            if(next_page_number > 1) {
                arrowEnableDisable(left_arrow, true);
            } else {
                arrowEnableDisable(left_arrow, false);
            }
            if(next_page_number < total_pages) {
                arrowEnableDisable(right_arrow, true);
            } else {
                arrowEnableDisable(right_arrow, false);
            }
        }
        $("#app_install_vs_signup_graph .pagination_display").html(`${next_page_number} / ${total_pages}`);

        /* STEP 3 - Extract the cutrrent page data from "BAR_CHART_DATASETS" */
        var graph_ds = {
            'labels': [],
            'datasets': [
                {
                    "label": "Signup",
                    "data": [],
                    'backgroundColor': []
                },
                {
                    "label": "Install",
                    "data": [],
                    'backgroundColor': [],
                },
                {
                    "label": "Difference",
                    "data": [],
                    'backgroundColor': [],
                }
            ],
        };

        var start_idx = (next_page_number-1)*MAX_BAR_CHART_PER_PAGE;
        // Below logic becomes relevant on last page when total value will be less than: start_idx+MAX_BAR_CHART_PER_PAGE
        var end_idx = Math.min(start_idx+MAX_BAR_CHART_PER_PAGE, BAR_CHART_DATASETS.length);

        for(var idx=start_idx; idx < end_idx; idx++) {
            // Label value
            graph_ds['labels'].push(BAR_CHART_DATASETS[idx]['label']);

            // App isntall
            graph_ds['datasets'][0]['data'].push(BAR_CHART_DATASETS[idx]['value'][1]);
            graph_ds['datasets'][0]['backgroundColor'].push("#ff6384");

            // App Signup
            graph_ds['datasets'][1]['data'].push(BAR_CHART_DATASETS[idx]['value'][0]);
            graph_ds['datasets'][1]['backgroundColor'].push("#36a2eb");

            // Difference
            graph_ds['datasets'][2]['data'].push(BAR_CHART_DATASETS[idx]['value'][2]);
            graph_ds['datasets'][2]['backgroundColor'].push("rgba(255,255,255,0)");
        }

        /* STEP 4 - Draw bar-chart */
        var points_area_constant = 60;
        var canvass_width = points_area_constant*graph_ds['labels'].length;
        var container_width = $('#app_install_vs_signup_graph .card-body').width();

        // Showing graph initially makes the graph animation visible
        $('#app_install_vs_signup_graph .canvasAreaWrapper').fadeIn();      // Show canvas
        $('#app_install_vs_signup_graph .no_data').hide();                  // Hide no-data message

        if (canvass_width > container_width) {
            $('.canvasAreaWrapper').css('width', canvass_width);
        } else {
            // This is also important when graph is re-drawn, so that original bigger width can be reduced
            $('.canvasAreaWrapper').css('width', container_width);
        }
        $('.canvasAreaWrapper canvas').prop('height', 400);             // Explicit height setting

        // Destroy chart if already present
        if(BAR_CHART_INSTANCE) {
            BAR_CHART_INSTANCE.destroy();
        }

        // Draw chart
        BAR_CHART_INSTANCE = new Chart($('#app_install_vs_signup_graph canvas'), {
            responsive: true,
            type: 'bar',
            data: graph_ds,
            options: {
                scales: {
                    xAxes: [{
                        maxBarThickness: 30,
                        stacked: true
                    }],
                    yAxes: [{
                        stacked: false,
                    }]
                },
                tooltips: {
                    mode: 'label',
                    callbacks: {
                        label: function(tooltipItem, data) {
                            // We are re-arranging the tool-tip information to make the "difference paramter" goto-bottom for more user-friendly experience
                            // This is done here because we cannot change the data stack order in "graph_ds"
                            if(tooltipItem.datasetIndex == 0) {
                                tooltipItem.datasetIndex = 1;
                            } else if(tooltipItem.datasetIndex == 1) {
                                tooltipItem.datasetIndex = 0
                            }
                            var label_name = data.datasets[tooltipItem.datasetIndex].label;
                            var label_value = data.datasets[tooltipItem.datasetIndex].data[tooltipItem['index']];
                            return `${label_name}: ${label_value}`;
                        },
                        labelColor: function(tooltipItem, chart) {
                            // Since tooltip for the app_install and app_signup datasets are re-arranged, which makes legend-color and label-color for these datasets
                            // inconsistent. Hence it is important to re-arrange their label-color as well, so as to make sure their consistency with
                            // legend-color doesn't break.
                            var index = tooltipItem.datasetIndex;
                            if(tooltipItem.datasetIndex == 0) {
                                index = 1;
                            } else if(tooltipItem.datasetIndex == 1) {
                                index = 0;
                            }
                            var bg_color = chart.config.data.datasets[index].backgroundColor[tooltipItem['index']];
                            return { backgroundColor : bg_color }
                        }
                    }
                },
                legend: {
                    labels: {
                        filter: function(item, chart) {
                            // Remove "difference" from the legend. Its shown in tooltip just for user convenience
                            return !item.text.includes('Difference');
                        }
                    },
                    onClick: function (evt) {
                        // Graph drawn should show comparison between app_install and app_signup volume, showing bar chart individually does not make sense
                        // in such scenario. That's why legend onclick event should not occur, stacked bar chart for their comparison should show
                        // all the time
                        evt.stopPropagation();
                    }
                },
                maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            },
            plugins: {
                afterDatasetsDraw: function (context, easing) {
                    // Plugin to show ratio between signup and install on the top of bar chart
                    function roundDecimals(x) { return Number(Math.round(x+'e2')+'e-2'); }
                    var ctx = context.chart.ctx;
                    var chart_ds = {};
                    $.each(context.data.datasets, function(idx, node) {
                        chart_ds[node.label] = node;
                    });
                    ctx.font = Chart.helpers.fontString(Chart.defaults.global.defaultFontSize, Chart.defaults.global.defaultFontStyle, Chart.defaults.global.defaultFontFamily);
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    var meta = Object.values(chart_ds['Install']._meta)[0];
                    $.each(meta.data, function(idx, bar) {
                        var ratio = roundDecimals((chart_ds['Signup'].data[idx] / (chart_ds['Install'].data[idx] || 1)) * 100);
                        ctx.fillText(ratio+'%', bar._model.x, bar._model.y - 5);
                    });
                },
                afterInit: function(chart, options) {
                    // Plugin to increase space between legend and chart so that ratio of bar chart does not overlap with the legends
                    chart.legend.afterFit = function () {
                        this.height = this.height + 15;
                    };
                }
            },
        });
    } else {
        $('.bar_chart_arrow').parent().fadeOut();                           // Hide arrow container
        $("#app_install_vs_signup_graph .pagination_display").fadeOut();    // Hide pagination container
        $('#app_install_vs_signup_graph').fadeIn();                         // Show card
        $("#app_install_vs_signup_graph .canvasAreaWrapper").fadeOut();     // Hide canvass
        $("#app_install_vs_signup_graph .no_data").fadeIn(500);             // Show no-data message
    }
}


// ####################### UTILITY FUNCTIONS ##################################


function updateNoActivityHTML() {
    var html = `
        <div class="text-center">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">No Activity</div>
        </div>`;
    $('.no_data').html(html);
}

function updateDaysDropdown() {
    var html = `
        <option value="0"> Today </option>
        <option value="1"> Yesterday </option>
        <option value="3"> 3 Days </option>
        <option value="7"> 1 Week </option>
        <option value="14"> 2 Weeks </option>
        <option value="30"> 1 Month </option>
        <option value="60"> 2 Months </option>
        <option value="90"> 3 Months </option>
        <option value="180"> 6 Months </option>
        <option value="365"> 1 Year </option>
    `;
    $('.time_interval').html(html);
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    var difference_ms = (new Date()).getTime() - date.getTime();
    var combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    function genMessage(unit) {
        var handle = combination_pairs[unit]; var unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            var remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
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