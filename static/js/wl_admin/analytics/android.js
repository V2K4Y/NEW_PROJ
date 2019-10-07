"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var MAX_BAR_CHART_PER_PAGE = 20;                                // Number of bar chart on single page of app_install-app_signup bar-chart
var BAR_CHART_DATASETS = [];                                    // Dataset to store API data for app_install-app_signup bar-chart
var BAR_CHART_INSTANCE = null;                                  // Holds the chart.js refernce for bar chart

var MULTI_LINE_CHART_DS = {                                     // Store dataset for app crash graph in the format acceptable by Chart.js
    'signup_install_graph': [],
    'app_crash_graph': [],
}
var MULTI_LINE_CHART_INSTANCE = {                               // Holds the chart.js reference for line chart
    'signup_install_graph': null,
    'app_crash_graph': null,
}

window.onload = init();

function init() {
    var default_days = 30;
    updateNoActivityHTML();                                     // Update the no data HTML case
    updateDaysDropdown();                                       // Update the select dropdown values
    $(".time_interval").val(`${default_days}`);                 // Choose defalut value on all graphs
    updateAndroidGraphs('all', default_days);                   // Draw different charts for various distribution

    updateTooltipMessage('signup_install_graph');               // Update tooltip info of signup-install ratio
    updateTooltipMessage('app_crash_graph');                    // Update tooltip info of app_crash_count
    $('[data-toggle="tooltip"]').tooltip();
}

function updateAndroidGraphs(action, days) {
    var extra_args = "chart_type=line_graph";
    var show_bar_chart = $('#signup_install_graph_checkbox').prop('checked');
    if(action == 'signup_install_graph' && show_bar_chart) {
        extra_args = "chart_type=bar_graph";
    }

    var url = `/wl_admin/analytics/android?action=${action}&days=${days}&${extra_args}`;
    $.get(url, function(resp) {
        var resp_data = resp.result.data;

        if(resp_data['signup_install_graph'] != null) {
            if(show_bar_chart) {
                updateGlobalSignupInstallBarDataset(resp_data['signup_install_graph']);        // Update signup-install bar chart dataset
                drawInstallSignupBarChart();                                                   // draw signup-install bar chart dataset
            } else {
                var value = $('#signup_install_graph .trend_checkbox').prop('checked');
                updateGlobalSignupInstallLineDataset(resp_data['signup_install_graph']);       // Update signup-install line chart dataset
                drawLineChart('signup_install_graph', value, true);                            // Draw signup-install line chart
            }
        }

        if(resp_data['app_crash_graph'] != null) {
            var value = $('#app_crash_graph .trend_checkbox').prop('checked');
            updateGlobalAppCrashDataset(resp_data['app_crash_graph']);                         // Update line-chart dataset
            drawLineChart('app_crash_graph', value);                                           // Draw App-Crash Graph
        }
    });
}

// ####################### BAR CHART -> Android App Install vs. Signup ##################################

function updateGlobalSignupInstallBarDataset(api_response) {
    /* This function is to update the global data variable for "Android App Install vs. Signup" card that will be used to draw the paginated view of stacked bar chart */
    BAR_CHART_DATASETS = [];
    var total_install = 0, total_signup = 0;

    // In the below case its gauaranteed by the API call that a package name will occur only once
    // Hence we directly keep appending at the back.
    var package_index_in_dataset = {}, android_package_name = null;
    $.each(api_response['user_installs'], (_, node) => {
        android_package_name = xdaDeviceNameToPackageName(node[0]);
        package_index_in_dataset[android_package_name] = BAR_CHART_DATASETS.length;
        BAR_CHART_DATASETS.push({
            'label': getNiceName(android_package_name),
            'value': [node[1], 0, node[1]]
        });
        total_install += node[1];                           // total installs for all devices
    });

    // In the below case, a package name can occur twice. Hence we need to aggregate data by accessing the old entry as well.
    var array_handle = null;
    $.each(api_response['user_signups'], (_, node) => {
        android_package_name = xdaDeviceNameToPackageName(node[0]);
        if(!android_package_name) return;
        if(!(android_package_name in package_index_in_dataset)) {
            var time_duration = $('#signup_install_graph .time_interval option:selected').text().trim();
            console.log(`Android app install data un-available for "${android_package_name}" for ${time_duration}`);
            return;
        }
        // It should be remebered that an android_package_name can occur multiple times
        array_handle = BAR_CHART_DATASETS[package_index_in_dataset[android_package_name]]['value'];
        array_handle[1] += node[1];
        array_handle[2] = array_handle[0]-array_handle[1];
        total_signup += node[1];                            // total signups for all devices
    });

    var signup_install_ratio = roundDecimals((total_signup / (total_install || 1)) * 100);
    $('#signup_install_graph .total_value strong').html(signup_install_ratio + "%");

    // Sort dataset for direct plotting
    sortBarChartDataset();

    // Pagination data should be emptied for graph re-draw because in the function "drawInstallSignupBarChart()",
    // we are checking for the current page number to draw plot. And empty HTML case will be treates as a case of new plot starting from page 1
    $("#signup_install_graph .pagination_display").html('');

    // Update app install last fetch information
    updateGooglePlayLastFetchInfo(api_response['earliest_last_update'], 'signup_install_graph');

    // Destroy signup-install line chart if already exist
    if(MULTI_LINE_CHART_INSTANCE['signup_install_graph'] != null) {
        MULTI_LINE_CHART_INSTANCE['signup_install_graph'].destroy();
    }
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

function sortParamterChangeUpdateBarChart() {
    /*
    This function is called when the sorting parameter dropdown selection is changed for "Android App Install vs. Signup" card
        STEP 1: Sort dataset based on new requirement
        STEP 2: Pagination data should be emptied for graph re-draw because in the function "drawInstallSignupBarChart()",
                we are checking for the current page number to draw plot. And empty HTML case will be treates as a case of new plot starting from page 1
        STEP 3: Plot stacked bar chart
    */
    sortBarChartDataset();
    $("#signup_install_graph .pagination_display").html('');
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
        var pagination_data = $("#signup_install_graph .pagination_display").html().trim();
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
            $('#signup_install_graph .bar_chart_arrow').parent().fadeTo(400, 0);
            $("#signup_install_graph .pagination_display").fadeTo(400, 0);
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
            $('#signup_install_graph .bar_chart_arrow').parent().fadeTo(400, 1);
            $("#signup_install_graph .pagination_display").fadeTo(400, 1);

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
        $("#signup_install_graph .pagination_display").html(`${next_page_number} / ${total_pages}`);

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
        var container_width = $('#signup_install_graph .card-body').width();

        // Showing graph initially makes the graph animation visible
        $('#signup_install_graph .canvasAreaWrapper').fadeIn();      // Show canvas
        $('#signup_install_graph .no_data').hide();                  // Hide no-data message
        $('#signup_install_graph').fadeTo(500, 1);                   // Show card

        if (canvass_width > container_width) {
            $('#signup_install_graph .canvasAreaWrapper').css('width', canvass_width);
        } else {
            // This is also important when graph is re-drawn, so that original bigger width can be reduced
            $('#signup_install_graph .canvasAreaWrapper').css('width', container_width);
        }
        $('#signup_install_graph .canvasAreaWrapper canvas').prop('height', 400);             // Explicit height setting

        // Destroy chart if already present
        if(BAR_CHART_INSTANCE) {
            BAR_CHART_INSTANCE.destroy();
        }

        // Draw chart
        BAR_CHART_INSTANCE = new Chart($('#signup_install_graph canvas'), {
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
        $('#signup_install_graph .bar_chart_arrow').parent().fadeTo(400, 0);            // Hide arrow container
        $("#signup_install_graph .pagination_display").fadeTo(400, 0);                  // Hide pagination container
        $('#signup_install_graph').fadeTo(500, 1);                                      // Show card
        $("#signup_install_graph .canvasAreaWrapper").fadeOut();                        // Hide canvass
        $("#signup_install_graph .no_data").fadeIn(500);                                // Show no-data message
    }
}

// ####################### LINE CHART -> Signup Install Trend ##################################

function aggregateDataByDevice(dataset) {
    // Prepare dataset_clubbed_by_device and total_dataset, which is the total sum of value of all app for each date.
    var dataset_clubbed_by_device = {}, total_dataset = {};
    var total_value = 0;
    $.each(dataset, function(_, node) {
        var device = xdaDeviceNameToPackageName(node[0]);
        if(!device) return;
        if(!(device in dataset_clubbed_by_device)) {
            dataset_clubbed_by_device[device] = [];
        }
        if(!(node[1] in total_dataset)) {
            total_dataset[node[1]] = 0;
        }
        dataset_clubbed_by_device[device].push([node[1], node[2]]);
        total_dataset[node[1]] += node[2];
        total_value += node[2];
    });
    return {
        total_value : total_value,
        total_dataset: total_dataset,
        dataset_clubbed_by_device: dataset_clubbed_by_device,
    }
}

function pushDataInGlobalDataset(card_id, index, data, label, total_value) {
    // Push data to global dataset only if data exist
    if(!data.length) {
        return;
    }
    MULTI_LINE_CHART_DS[card_id]['data'][index].push({
        label: getNiceName(label),
        data: data,
        fill: false,
        borderWidth: 2,
        pointRadius: 2,
        pointHoverRadius: 2,
        total_value: total_value,
    });
}

function updateGlobalSignupInstallLineDataset(api_response) {
    /* This function is to update the global data variable for "Android App's Signup-Install Ratio Graph" card that will be used to draw the multi line series */
    var unit = api_response['date_unit'];
    var date_format = getDateFormatFromUnit(unit);

    /* STEP 1: Club api response data by devicename and date */
    var signup_dataset_obj = aggregateDataByDevice(api_response['user_signups']);
    var install_dataset_obj = aggregateDataByDevice(api_response['user_installs']);

    var total_signup = signup_dataset_obj.total_value;                                   // Total signups
    var total_install = install_dataset_obj.total_value;                                 // Total Installs
    var total_ratio = roundDecimals((total_signup / (total_install || 1)) * 100);        // Total signup-install ratio

    /* STEP 2: Generate multi line data-structure */
    MULTI_LINE_CHART_DS['signup_install_graph'] = {
        'data': {
            0: [],                  // Store separate dataset for each app
            1: [],                  // store dataset for total_signup_install_ratio line series
        },
        'unit': unit,
        'date_format': date_format,
    };

    $.each(install_dataset_obj.dataset_clubbed_by_device, function(android_package_name, node) {
        var total_app_ratio = 0, data = [];
        var data_index_by_date = {};
        $.each(node, function(idx, obj) {
            data.push({ x: obj[0], y: 0 });
            data_index_by_date[obj[0]] = [idx, obj[1]];
        });

        $.each(signup_dataset_obj.dataset_clubbed_by_device[android_package_name], function(_, obj) {
            if(!(obj[0] in data_index_by_date)) {
                // Take care of the case when there is no install for an app but signup has been done
                console.log(`Android app install data un-available for "${android_package_name}" for ${obj[0]}`);
                return;
            }
            var idx = data_index_by_date[obj[0]][0];
            data[idx].y = roundDecimals((obj[1] / (data_index_by_date[obj[0]][1] || 1)) * 100);
            total_app_ratio += data[idx].y;
        });
        // Push to multi-line DS
        pushDataInGlobalDataset('signup_install_graph', 0, data, android_package_name, total_app_ratio);
    });

    var data = [];
    $.each(install_dataset_obj.total_dataset, function(date, install_count) {
        var signup_count = 0;
        if(date in signup_dataset_obj.total_dataset) {
            signup_count = signup_dataset_obj.total_dataset[date];
        }
        var signup_install_ratio = roundDecimals((signup_count / (install_count || 1)) * 100);
        data.push({ x: date, y: signup_install_ratio });
    });

    pushDataInGlobalDataset('signup_install_graph', 1, data, 'Total Signup-Install Ratio', total_ratio);

    // sort line series by total signup value. It will help to draw legends with some sense of ordering
    MULTI_LINE_CHART_DS['signup_install_graph']['data'][0].sort(function(a, b) {
        return b.total_value - a.total_value;
    });
    // Update total signup-install ratio
    $('#signup_install_graph .total_value strong').html(total_ratio+'%');

    // Update app install last fetch information
    updateGooglePlayLastFetchInfo(api_response['earliest_last_update'], 'signup_install_graph');

    // Delete signup-install bar chart if already exist
    if(BAR_CHART_INSTANCE != null) {
        BAR_CHART_INSTANCE.destroy();
    }
}

// ####################### LINE CHART -> Android App Crash Graph ##################################

function updateGlobalAppCrashDataset(api_response) {
    /* This function is to update the global data variable for "Android App Crash Graph" card that will be used to draw the multi line series */
    var unit = api_response['date_unit']
    var date_format = getDateFormatFromUnit(unit);

    /* STEP 1: Club api response data by devicename and date */
    var dataset_obj = aggregateDataByDevice(api_response['app_crash_data']);
    var total_crash = dataset_obj.total_value;                                      // Total app crash

    /* STEP 2: Generate multi line data-structure */
    MULTI_LINE_CHART_DS['app_crash_graph'] = {
        'data': {
            0: [],              // Store separate dataset for each app
            1: [],              // store dataset for total_crash line series which is the total sum of crash of all app of a particular date
        },
        'unit': unit,
        'date_format': date_format
    };

    // Prepare MULTI_LINE_CHART_DS['app_crash_graph']
    $.each(dataset_obj.dataset_clubbed_by_device, function(device, node) {
        var total_value = 0, data = [];
        $.each(node, function (_, obj) {
            data.push({ x: obj[0], y: obj[1] });
            total_value += obj[1];
        });
        // Push to multi-line DS
        pushDataInGlobalDataset('app_crash_graph', 0, data, device, total_value);
    });

    var data = [];
    $.each(dataset_obj.total_dataset, function(date, value) {
        data.push({ x: date, y: value });
    });
    pushDataInGlobalDataset('app_crash_graph', 1, data, 'Total Crash', total_crash);

    $('#app_crash_graph .total_value strong').html(total_crash.toLocaleString("en-IN"));

    // sort multi-line series data by total signup value. It will help to draw legends with some sense of ordering
    MULTI_LINE_CHART_DS['app_crash_graph']['data'][0].sort(function(a, b) {
        return b.total_value - a.total_value;
    });
    // Update app install last fetch information
    updateGooglePlayLastFetchInfo(api_response['earliest_last_update'], 'app_crash_graph');
}

// ####################### Draw Line Series of App Crash Graph or Signup Install Ratio Graph ##################################

function drawLineChart(card_id, show_trend_graph, percentage_value=false) {
    // This function is used to draw app crash graph. It will draw separate line for each individual app if index is 0 
    // otherwise a single line series for total crash app.

    // Get multi-line chart dataset index from the "show_trend_graph" value
    var dataset_index = show_trend_graph ? 0: 1;
    // Showing graph initially makes the graph animation visible
    $(`#${card_id}`).fadeTo(500, 1);

    if(MULTI_LINE_CHART_INSTANCE[card_id] != null) {
        MULTI_LINE_CHART_INSTANCE[card_id].destroy();
    }

    if(!MULTI_LINE_CHART_DS[card_id]['data'][dataset_index].length) {
        $(`#${card_id} .canvasAreaWrapper`).hide();
        $(`#${card_id} .chart-legend`).hide();
        $(`#${card_id} .no_data`).fadeIn(500);
        return;
    }

    $(`#${card_id} .no_data`).hide();
    $(`#${card_id} .canvasAreaWrapper`).fadeIn(500);
    $(`#${card_id} .chart-legend`).css('height', "");
    $(`#${card_id} .chart-legend`).fadeIn(500);
    $(`#${card_id} canvas`).prop('height', 300);
    $(`#${card_id} .canvasAreaWrapper`).css('width', '');

    MULTI_LINE_CHART_INSTANCE[card_id] = new Chart($(`#${card_id} canvas`), {
        responsive: true,
        type: 'line',
        data: {
            datasets: MULTI_LINE_CHART_DS[card_id]['data'][dataset_index],
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: MULTI_LINE_CHART_DS[card_id]['date_format'],
                        unit: MULTI_LINE_CHART_DS[card_id]['unit'],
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
                callbacks: {
                    label: function(tooltipItem, data) {
                        var dataset = data.datasets[tooltipItem.datasetIndex];
                        var label = dataset.label;
                        var data = dataset.data[tooltipItem.index];
                        return `${label} : ${data.y}${percentage_value ? '%': ''}`;
                    },
                }
            },
            legend: {
                display: false,
            },
            legendCallback: function(chart) {
                var text = [];
                if(chart.legend.legendItems.length > 20) {
                    $(`#${card_id} .chart-legend`).css('height', "85px");
                }
                $(chart.legend.legendItems).each(function(index, legend) {
                    text.push(`<div class="legend-${index}" style="padding:0 5px;display:inline-block;" onclick="toggleLineShow(this, ${index})">`);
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
    $(`#${card_id} .chart-legend`).html(MULTI_LINE_CHART_INSTANCE[card_id].generateLegend());    // Update legend
}

// ####################### UTILITY FUNCTIONS ##################################


function toggleSignupInstallGraph(el, value) {
    var card_id = $(el).parents('.card')[0].id;
    var selected_dropdown_days = $(`#${card_id} .time_interval`).val();
    if(value) {
        $('#signup_install_trend_checkbox').parent().parent().hide();           // Hide signup_install_trend checkbox
        $(`#${card_id} .chart-legend`).hide();                                  // Hide Chart legend container
        $('#bar_chart_sort_param_dropdown').parent().show();                    // Show sort dropdown
        $('#bar_chart_sort_param_dropdown')[0].selectedIndex = 0;               // Set default value of sort dropdown
    } else {
        $('#bar_chart_sort_param_dropdown').parent().hide();                    // Hide Sort dropdown
        $(`#${card_id} .pagination_display`).fadeTo(400, 0);                    // Hide pagination container
        $(`#${card_id} .bar_chart_arrow`).parent().fadeTo(400, 0);              // Hide Arrow
        $('#signup_install_trend_checkbox').parent().parent().show();           // Show signup_install_trend checkbox
        $('#signup_install_trend_checkbox').prop('checked', false);             // Uncheck signup_install_trend checkbox if checked in previous state
    }
    updateAndroidGraphs(card_id, selected_dropdown_days);                       // Update dataset and drawGraph
}

function xdaDeviceNameToPackageName(name) {
    // Return only android name from the name of XDA device. If null is returned the app data is skipped
    var device_info_array = name.split('.');
    if (device_info_array.length > 2) {
        return device_info_array[2].trim();
    }
    return null;
}

function roundDecimals(x) {
    return Number(Math.round(x+'e2')+'e-2');
}

function getDateFormatFromUnit(unit) {
    if (unit == 'year') { 
        return 'YYYY';
    } else if (unit == 'month') { 
        return 'MMM YYYY';
    } else { 
        return 'MMM D';
    }
}

function toggleLineShow(el, dataset_index) {
    var card_id = $(el).parents('.card')[0].id;
    var meta = MULTI_LINE_CHART_INSTANCE[card_id].getDatasetMeta(dataset_index);
    meta.hidden = meta.hidden === null ? !MULTI_LINE_CHART_INSTANCE[card_id].data.datasets[dataset_index].hidden : null;
    $(`#${card_id} .legend-${dataset_index}`).toggleClass('strike-through-text');
    MULTI_LINE_CHART_INSTANCE[card_id].update();
}

function toggleTotalLineSeries(el, value) {
    var card_id = $(el).parents('.card')[0].id;
    var percentage_value = (card_id == 'signup_install_graph');         // dataset of signup_install_graph is in percentile form, hence show percentage sign in the label for that
    drawLineChart(card_id, value, percentage_value);
}

function durationChangeUpdateChart(el) {
    /*
    This function is called when the days dropdown selection is changed
        STEP 1: Extract selected dropdown days from card
        STEP 2: Draw the chart with the new dataset
    */
    var card_id = $(el).parents('.card')[0].id;                                  // Get card_id
    var selected_dropdown_days = $(el)[0].value;                                 // Get day value selected in dropdown
    updateAndroidGraphs(card_id, selected_dropdown_days);                        // Update global dataset and draw graph
    updateTooltipMessage(card_id);                                               // Update Tooltip message
}

function updateGooglePlayLastFetchInfo(earliest_last_update, card_id) {
    if(earliest_last_update != null) {
        // It can be null when there is no data
        var convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
        earliest_last_update = convertToTimestamp(earliest_last_update);
        var message = `Data old by: ${getTimeDifferenceFromCurrentTime(earliest_last_update)}`;
        $(`#${card_id} .google_play_data_last_fetch`).html(message);
    } else {
        $(`#${card_id} .google_play_data_last_fetch`).html("No Data");
    }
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

function updateTooltipMessage(card_id) {
    var duration = $(`#${card_id} .time_interval`).find('option:selected').text().toLowerCase();
    $(`#${card_id} .total_value`).attr('data-original-title', `Total in ${duration}`);
}