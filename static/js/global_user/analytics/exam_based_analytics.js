const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var TRANSACTION_GRAPH_PAYMENT = null, TRANSACTION_GRAPH_PACKAGE = null;
var L2_EXAM_RATING_PIE_GRAPH = null;
var L2_EXAM_RATING_LINE_GRAPH = null;
var L2_FRESHDESK_TICKET_STATUS_PIE_GRAPH = null;
var L2_FRESHDESK_TICKET_STATUS_LINE_GRAPH = null;

window.onload = init();

function init() {
    // // Update freshdesk question error type dropdown
    let promise = updateFreshdeskQuestionErrorTypeDropdown();

    let graph_ids = [
        ['signup_intent_date_filter', updateSignupIntent],
        ['exam_rating_date_filter', updateL2ExamRatingGraph],
        ['l2_ticket_insight_date_filter', updateL5FreshdeskTicketInsight]
    ];
    // // Initialize daterangepicker
    graph_ids.map(x => initializeDateRangePicker(x[0], x[1]));
    // // Initialize Range Slider
    initializeRangeSlider(updateL2ExamRatingGraph);
    // // Update all graphs
    updateSignupIntent();
    updateL2ExamRatingGraph();
    promise.then(function() {
        updateL5FreshdeskTicketInsight();
    });
}

// ######################################### Package Transactions Graph #########################################

function updateSignupIntent() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#signup_intent_date_filter").val() != '') {
            var date_range = $("#signup_intent_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        return request_ds;
    }

    let load_animation_node = $('#card_signup_intent .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics/exam_based?action=l0_signup_intent";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;

        let l0_graph_datasets = [], l0_graph_dataset_idx_map = {}, total_l0_footprint=0;
        // Prepare "l0_graph_datasets", this will be used by "updateSignupIntentGraphCanvas()"
        $.each(json_data['data'], function(_, data) {
            let curr_l0_idx = l0_graph_dataset_idx_map[data[1]];
            if (curr_l0_idx === undefined) {
                curr_l0_idx = l0_graph_datasets.length;
                l0_graph_dataset_idx_map[data[1]] = curr_l0_idx;
                l0_graph_datasets.push({
                    'label': data[3],
                    'fill': false,
                    'borderWidth': 2,
                    'data': [],
                    'l0_footprint': 0                // This is a non-chartJS variable that we will use for sorting
                });
            }
            l0_graph_datasets[curr_l0_idx]['l0_footprint'] += data[2];
            total_l0_footprint += data[2];
            l0_graph_datasets[curr_l0_idx]['data'].push({'x': data[0], 'y': data[2]});
        });

        let unit = json_data['date_unit'], date_format = null;
        if(unit == 'year') {
            date_format = 'YYYY';
        } else if(unit == 'month') {
            date_format = 'MMM YYYY';
        } else {
            date_format = 'MMM D';
        }

        // Sort the dataset so that the allowed legends will appear in order
        l0_graph_datasets.sort((first, second) => second['l0_footprint'] - first['l0_footprint']);

        // Allow only top candidates to be shown on legend
        let max_legend_count = 10;
        if(l0_graph_datasets.length > max_legend_count) {
            $('#pack_type_trending_legend_text').html(`Only ${max_legend_count} top Level 0 are mentioned in legend, but graph is plotted for ${l0_graph_datasets.length}`);
        } else {
            $('#pack_type_trending_legend_text').html('');
        }

        // Draw graph
        updateSignupIntentGraphCanvas(l0_graph_datasets, max_legend_count, total_l0_footprint, date_format, unit, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function updateSignupIntentGraphCanvas(l0_graph_datasets, max_legend_count, total_l0_footprint, date_format, unit, removeLoadingAnimationCallback) {
    if (TRANSACTION_GRAPH_PACKAGE != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH_PACKAGE.destroy();
    }

    if(!l0_graph_datasets.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_signup_intent .canvasAreaWrapper').hide();
        $('#card_signup_intent .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_signup_intent .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_signup_intent .no_data').hide();                                // Hide no-data message
    $('#card_signup_intent .canvasAreaWrapper canvas').prop('height', 450);  // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH_PACKAGE = new Chart($('#card_signup_intent canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: l0_graph_datasets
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
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            legend: {
                display: true,
                labels: {
                    filter: function(item, data) {
                        // Allow only top trending legends
                        if (item.datasetIndex < max_legend_count) {
                            let legend_weight = round2DecimalPlaces((data['datasets'][item.datasetIndex]['l0_footprint']*100)/total_l0_footprint)
                            item['text'] = `${item['text']} (${legend_weight}%)`;
                            return item;
                        }
                    }
                }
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

// ###########################################################################################################

// ########################################## EXAM RATING ANALYTICS ##########################################

function updateL2ExamRatingGraph() {
    // We use "toggle_pie_chart_btn" to identify which graph is visible. We use this because this button will be visible only for the "Line chart" and hidden for "Pie chart"
    if($('#card_l2_exam_rating_graph button[name="toggle_pie_chart_btn"]').css('opacity') == '1') {
        updateL2ExamRatingLineGraph();
    } else {
        updateL2ExamRatingPieGraph();
    }
}

function updateL2ExamRatingPieGraph() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#exam_rating_date_filter").val() != '') {
            var date_range = $("#exam_rating_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Rating Range
        let rating_range = $('input[name="rating_range"]').val().split(',');
        request_ds['min_rating'] = rating_range[0];
        request_ds['max_rating'] = rating_range[1];

        // Total L2 exams to plot
        request_ds['total_l2_exams_to_plot'] = $('#card_l2_exam_rating_graph select[name="total_l2_exams_to_plot"]').val();
        return request_ds;
    }

    function createDatasetOfUniqueLabels(dataset) {
        // Dataset may contain L2 exams of same name but they belongs to different L1 exam. That's why it gets necessary to make
        // each L2 exam name unique by appending L1 exam name next to it enclosed in brackets, for e.g., L2_exam (L1_exam)
        var label_cnt_ds = {};
        $.each(dataset, function(_, node) {
            if(!(node[2] in label_cnt_ds)) {
                label_cnt_ds[node[2]] = [];
            }
            if($.inArray(node[1], label_cnt_ds[node[2]]) == -1) {
                // Know how many L1 exam are there for the same L2 exam name
                label_cnt_ds[node[2]].push(node[1]);
            }
        });
        // Create a dataset for unique label of structure, similar to [ [new_unique_label, date, count] ]
        var unique_label_dataset = [];
        $.each(dataset, function(_, node) {
            var new_label = node[2];
            if(label_cnt_ds[node[2]].length > 1) {
                // If there is more than one L1 exam for a specific L2 exam then add L1 exam name next to L2 exam name
                new_label += ` (${node[1]})`;
            }
            unique_label_dataset.push([node[0], new_label, node[3], node[4]]);
        });
        return unique_label_dataset;
    }

    // Enable "total_l2_exams_to_plot" dropdown
    $('#card_l2_exam_rating_graph select[name="total_l2_exams_to_plot"]').prop('disabled', false);
    let load_animation_node = $('#card_l2_exam_rating_graph .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics/exam_based?action=get_l2_exam_rating_data&chart=pie";
    let request_ds = generateRequestDS();
    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        json_data['data'] = createDatasetOfUniqueLabels(json_data['data']);
        let total_exam_rating_value = 0;
        let l2_exam_rating_pie_graph_ds = {
            'data_names': [],
            'data_values': [],
            'l2_ids': [],
            'rating_count': [],
        };

        $.each(json_data['data'], function(_, data) {
            l2_exam_rating_pie_graph_ds['data_names'].push(data[1]);
            l2_exam_rating_pie_graph_ds['data_values'].push(round2DecimalPlaces(data[3]));
            l2_exam_rating_pie_graph_ds['l2_ids'].push(data[0]);
            l2_exam_rating_pie_graph_ds['rating_count'].push(data[2]);
            total_exam_rating_value += data[3];
        });

        // Allow only top candidates to be shown on legend
        let max_legend_count = 10;
        if(l2_exam_rating_pie_graph_ds['data_names'].length > max_legend_count) {
            $('#card_l2_exam_rating_graph .trending_legend_text').html(`Only ${max_legend_count} top Level 2 are mentioned in legend, but graph is plotted for ${l2_exam_rating_pie_graph_ds['data_names'].length}`);
        } else {
            $('#card_l2_exam_rating_graph .trending_legend_text').html('');
        }

        // Last update Date
        let convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
        let last_updated_date = convertToTimestamp(json_data['last_updated_date']);
        let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(last_updated_date)} ago)`;
        $('#card_l2_exam_rating_graph .data_last_fetch').html(message);

        toggleExamRatingGraphCanvas();
        // Draw graph
        updateL2ExamRatingPieGraphCanvas(l2_exam_rating_pie_graph_ds, max_legend_count, total_exam_rating_value, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function updateL2ExamRatingPieGraphCanvas(l2_exam_rating_pie_graph_ds, max_legend_count, total_exam_rating_value, removeLoadingAnimationCallback) {
    if (L2_EXAM_RATING_PIE_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        L2_EXAM_RATING_PIE_GRAPH.destroy();
    }

    if(!l2_exam_rating_pie_graph_ds.data_values.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_l2_exam_rating_graph .canvasAreaWrapper').hide();
        $('#card_l2_exam_rating_graph .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_l2_exam_rating_graph .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_l2_exam_rating_graph .no_data').hide();                                // Hide no-data message
    $('#card_l2_exam_rating_graph .canvasAreaWrapper canvas').prop('height', 450);  // Explicit height setting

    // Prepare chart
    L2_EXAM_RATING_PIE_GRAPH = new Chart($('#card_l2_exam_rating_graph .pie_chart_canvas'), {
        responsive: true,
        type: 'pie',
        data: {
            labels: l2_exam_rating_pie_graph_ds.data_names,
            datasets: [{
                data: l2_exam_rating_pie_graph_ds.data_values,
                l2_ids: l2_exam_rating_pie_graph_ds.l2_ids,
                rating_count: l2_exam_rating_pie_graph_ds.rating_count
            }],
        },
        options: {
            tooltips: {
                callbacks: {
                    label: function(tooltipItem, data) {
                        let label = data.labels[tooltipItem.index];
                        return [label];
                    },
                    footer: function(tooltipItem, data) {
                        let idx = tooltipItem[0].index;
                        let dataset_index = tooltipItem[0].datasetIndex;
                        let rating_count = data.datasets[dataset_index]['rating_count'][idx];
                        let avg_rating = data.datasets[dataset_index]['data'][idx];
                        return [`Average Rating: ${avg_rating}`, `Total Users: ${rating_count}`];
                    }
                }
            },
            legend: {
                display: true,
                position: 'bottom',
                labels: {
                    filter: function(item, data) {
                        // Allow only top trending legends
                        if (item.index < max_legend_count) {
                            let legend_weight = (data.datasets[0]['data'][item.index] / total_exam_rating_value) * 100;
                            legend_weight = round2DecimalPlaces(legend_weight);
                            item['text'] = `${item['text']} (${legend_weight}%)`;
                            return item;
                        }
                    }
                }
            },
            hover: {
                onHover: function(e, el) {
                    $('#card_l2_exam_rating_graph .pie_chart_canvas').css("cursor", el[0] ? "pointer" : "default");
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}


//  ############################## L2 Exam Rating LINE CHART ######################################

function clickEventDrawExamRatingLineChart(evt) {
    let activePoints = L2_EXAM_RATING_PIE_GRAPH.getElementsAtEvent(evt);
    let dataset_idx = activePoints[0]["_datasetIndex"];
    let label_idx = activePoints[0]["_index"];
    let label_l2_id = L2_EXAM_RATING_PIE_GRAPH.data.datasets[dataset_idx]['l2_ids'][label_idx];
    let l2_exam_name = L2_EXAM_RATING_PIE_GRAPH.data.labels[label_idx];
    // Store l2_exam_name and l2_data which will later be used as to draw line graph. The format of data which is going to store is "l2_id:l2_exam_name"
    let l2_data = `${label_l2_id}:${l2_exam_name}`;
    $('#card_l2_exam_rating_graph input[name="exam_rating_l2_data"]').val(l2_data);
    updateL2ExamRatingLineGraph();
}

function updateL2ExamRatingLineGraph() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#exam_rating_date_filter").val() != '') {
            var date_range = $("#exam_rating_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Rating Range
        let rating_range = $('input[name="rating_range"]').val().split(',');
        request_ds['min_rating'] = rating_range[0];
        request_ds['max_rating'] = rating_range[1];

        return request_ds;
    }

    // Disable "total_l2_exams_select" dropdown
    $('#card_l2_exam_rating_graph select[name="total_l2_exams_to_plot"]').prop('disabled', true);

    let l2_data = $('#card_l2_exam_rating_graph input[name="exam_rating_l2_data"]').val().split(':');
    let l2_id = l2_data[0];
    let l2_exam_name = l2_data[1];

    let load_animation_node = $('#card_l2_exam_rating_graph .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');
    let request_ds = generateRequestDS();
    let url = `/api/v1/global_user/analytics/exam_based?action=get_l2_exam_rating_data&l2_id=${l2_id}&chart=line`;
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let l2_exam_rating_line_graph_ds = [];
            let data = [];
            let total_exam_rating = 0;
            $.each(json_data['data'], function(idx, node) {
                data.push({x: node[0], y: round2DecimalPlaces(node[1])});
                total_exam_rating += round2DecimalPlaces(node[1]);
            });
            if(data.length) {
                l2_exam_rating_line_graph_ds = [{
                    'label': l2_exam_name,
                    'fill': false,
                    'borderWidth': 2,
                    'data': data,
                }];
            }
            let unit = json_data['date_unit'], date_format = null;
            if(unit == 'year') {
                date_format = 'YYYY';
            } else if(unit == 'month') {
                date_format = 'MMM YYYY';
            } else {
                date_format = 'MMM D';
            }
            toggleExamRatingGraphCanvas(1);
            // Draw graph
            updateL2ExamRatingLineGraphCanvas(l2_exam_rating_line_graph_ds, date_format, unit, total_exam_rating, function() {
                toggleLoadAnimation(load_animation_node, 'off');
            });
        }
    });
}

function updateL2ExamRatingLineGraphCanvas(l2_exam_rating_line_graph_ds, date_format, unit, total_exam_rating, removeLoadingAnimationCallback) {
    if (L2_EXAM_RATING_LINE_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        L2_EXAM_RATING_LINE_GRAPH.destroy();
    }

    if(!l2_exam_rating_line_graph_ds.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_l2_exam_rating_graph .canvasAreaWrapper').hide();
        $('#card_l2_exam_rating_graph .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_l2_exam_rating_graph .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_l2_exam_rating_graph .no_data').hide();                                // Hide no-data message
    $('#card_l2_exam_rating_graph .canvasAreaWrapper canvas').prop('height', 450);  // Explicit height setting

    // Prepare chart
    L2_EXAM_RATING_LINE_GRAPH = new Chart($('#card_l2_exam_rating_graph .line_chart_canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: l2_exam_rating_line_graph_ds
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
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            legend: {
                display: true,
                position: 'bottom',
                labels: {
                    filter: function(item, data) {
                        item['text'] = `${item['text']} (${total_exam_rating})`;
                        return item;
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}

function toggleExamRatingGraphCanvas(show_line_chart_canvas = false) {
    if(show_line_chart_canvas) {
        $('#card_l2_exam_rating_graph .trending_legend_text').hide();
        $('#card_l2_exam_rating_graph .pie_chart_canvas').hide();
        $('#card_l2_exam_rating_graph .line_chart_canvas').fadeIn(500);
        $('#card_l2_exam_rating_graph button[name="toggle_pie_chart_btn"]').fadeTo(500, 1);
    } else {
        $('#card_l2_exam_rating_graph .trending_legend_text').fadeIn(400);
        $('#card_l2_exam_rating_graph .line_chart_canvas').hide();
        $('#card_l2_exam_rating_graph .pie_chart_canvas').fadeIn();
        $('#card_l2_exam_rating_graph button[name="toggle_pie_chart_btn"]').fadeTo(500, 0);
    }
}

// ###########################################################################################################

// ############################# L5 FRESHDESK TICKET STATUS ##################################################

function updateL5FreshdeskTicketInsight() {
    // We use "toggle_pie_chart_btn" to identify which graph is visible. We use this because this button will be visible only for the "Line chart" and hidden for "Pie chart"
    if($('#card_l2_freshdesk_ticket_insight button[name="toggle_pie_chart_btn"]').css('opacity') == '1') {
        updateFreshDeskTicketInsightLineChart();
    } else {
        updateL5FreshdeskTicketInsightPieChart();
    }
}

function updateL5FreshdeskTicketInsightPieChart() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#l2_ticket_insight_date_filter").val() != '') {
            var date_range = $("#l2_ticket_insight_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Freshdesk Ticket Status
        request_ds['ticket_status'] = $('#freshdesk_ticket_status').val();

        // Question Error Type
        let question_error_type = null;
        if($('#freshdesk_question_error_types').val() != '') {
            question_error_type = $('#freshdesk_question_error_types').val();
        }
        request_ds['question_error_type'] = question_error_type;
        return request_ds;
    }

    function createDatasetOfUniqueLabels(dataset) {
        // Dataset may contain L2 exams of same name but they belongs to different L1 exam. That's why it gets necessary to make
        // each L2 exam name unique by appending L1 exam name next to it enclosed in brackets, for e.g., L2_exam (L1_exam)
        var label_cnt_ds = {};
        $.each(dataset, function(_, node) {
            if(!(node[2] in label_cnt_ds)) {
                label_cnt_ds[node[2]] = [];
            }
            if($.inArray(node[1], label_cnt_ds[node[2]]) == -1) {
                // Know how many L1 exam are there for the same L2 exam name
                label_cnt_ds[node[2]].push(node[1]);
            }
        });
        // Create a dataset for unique label of structure, similar to [ [new_unique_label, date, count] ]
        var unique_label_dataset = [];
        $.each(dataset, function(_, node) {
            var new_label = node[2];
            if(label_cnt_ds[node[2]].length > 1) {
                // If there is more than one L1 exam for a specific L2 exam then add L1 exam name next to L2 exam name
                new_label += ` (${node[1]})`;
            }
            unique_label_dataset.push([node[0], new_label, node[3]]);
        });
        return unique_label_dataset;
    }

    let load_animation_node = $('#card_l2_freshdesk_ticket_insight .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics/exam_based?action=l2_freshdesk_ticket_insight&chart=pie";
    let request_ds = generateRequestDS();
    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        json_data['data'] = createDatasetOfUniqueLabels(json_data['data']);
        let total_freshdesk_ticket = 0;
        let l2_ticket_status_pie_graph_ds = {
            'data_names': [],
            'data_values': [],
            'l2_ids': [],
        };

        $.each(json_data['data'], function(_, data) {
            l2_ticket_status_pie_graph_ds['data_names'].push(data[1]);
            l2_ticket_status_pie_graph_ds['data_values'].push(data[0]);
            l2_ticket_status_pie_graph_ds['l2_ids'].push(data[2]);
            total_freshdesk_ticket += data[0];
        });

        // Allow only top candidates to be shown on legend
        let max_legend_count = 10;
        if(l2_ticket_status_pie_graph_ds['data_names'].length > max_legend_count) {
            $('#card_l2_freshdesk_ticket_insight .trending_legend_text').html(`Only ${max_legend_count} top Level 2 are mentioned in legend, but graph is plotted for ${l2_ticket_status_pie_graph_ds['data_names'].length}`);
        } else {
            $('#card_l2_freshdesk_ticket_insight .trending_legend_text').html('');
        }

        // Last update Date
        let convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
        let earliest_last_update = convertToTimestamp(json_data['earliest_last_update']);
        let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(earliest_last_update)} ago)`;
        $('#card_l2_freshdesk_ticket_insight .data_last_fetch').html(message);

        toggleTicketInsightGraphCanvas();
        // Draw graph
        updateL2TicketInsightGraphCanvas(l2_ticket_status_pie_graph_ds, max_legend_count, total_freshdesk_ticket, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function updateL2TicketInsightGraphCanvas(l2_ticket_status_pie_graph_ds, max_legend_count, total_freshdesk_ticket, removeLoadingAnimationCallback) {
    if (L2_FRESHDESK_TICKET_STATUS_PIE_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        L2_FRESHDESK_TICKET_STATUS_PIE_GRAPH.destroy();
    }

    if(!l2_ticket_status_pie_graph_ds.data_values.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_l2_freshdesk_ticket_insight .canvasAreaWrapper').hide();
        $('#card_l2_freshdesk_ticket_insight .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_l2_freshdesk_ticket_insight .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_l2_freshdesk_ticket_insight .no_data').hide();                                // Hide no-data message
    $('#card_l2_freshdesk_ticket_insight .canvasAreaWrapper canvas').prop('height', 450);  // Explicit height setting

    // Prepare chart
    L2_FRESHDESK_TICKET_STATUS_PIE_GRAPH = new Chart($('#card_l2_freshdesk_ticket_insight .pie_chart_canvas'), {
        responsive: true,
        type: 'pie',
        data: {
            labels: l2_ticket_status_pie_graph_ds.data_names,
            datasets: [{
                data: l2_ticket_status_pie_graph_ds.data_values,
                l2_ids: l2_ticket_status_pie_graph_ds.l2_ids
            }],
        },
        options: {
            legend: {
                display: true,
                position: 'bottom',
                labels: {
                    filter: function(item, data) {
                        // Allow only top trending legends
                        if (item.index < max_legend_count) {
                            let legend_weight = (data.datasets[0]['data'][item.index] / total_freshdesk_ticket) * 100;
                            legend_weight = round2DecimalPlaces(legend_weight);
                            item['text'] = `${item['text']} (${legend_weight}%)`;
                            return item;
                        }
                    }
                }
            },
            hover: {
                onHover: function(e, el) {
                    $('#card_l2_freshdesk_ticket_insight .pie_chart_canvas').css("cursor", el[0] ? "pointer" : "default");
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}

//  ############################## FRESHDESK TICKET INSIGHT LINE CHART ######################################

function clickEventDrawTicketInsightLineChart(evt) {
    let activePoints = L2_FRESHDESK_TICKET_STATUS_PIE_GRAPH.getElementsAtEvent(evt);
    let dataset_idx = activePoints[0]["_datasetIndex"];
    let label_idx = activePoints[0]["_index"];
    let label_l2_id = L2_FRESHDESK_TICKET_STATUS_PIE_GRAPH.data.datasets[dataset_idx]['l2_ids'][label_idx];
    let l2_exam_name = L2_FRESHDESK_TICKET_STATUS_PIE_GRAPH.data.labels[label_idx];
    // Store l2_exam_name and l2_data which will later be used as to draw line graph. The format of data which is going to store is "l2_id:l2_exam_name"
    let l2_data = `${label_l2_id}:${l2_exam_name}`;
    $('#card_l2_freshdesk_ticket_insight input[name="ticket_status_l2_data"]').val(l2_data);
    updateFreshDeskTicketInsightLineChart();
}

function updateFreshDeskTicketInsightLineChart() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#l2_ticket_insight_date_filter").val() != '') {
            var date_range = $("#l2_ticket_insight_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Freshdesk Ticket Status
        request_ds['ticket_status'] = $('#freshdesk_ticket_status').val();

        // Question Error Type
        let question_error_type = null;
        if($('#freshdesk_question_error_types').val() != '') {
            question_error_type = $('#freshdesk_question_error_types').val();
        }
        request_ds['question_error_type'] = question_error_type;
        return request_ds;
    }

    let l2_data = $('#card_l2_freshdesk_ticket_insight input[name="ticket_status_l2_data"]').val().split(':');
    let l2_id = l2_data[0];
    let l2_exam_name = l2_data[1];

    let load_animation_node = $('#card_l2_freshdesk_ticket_insight .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');
    let request_ds = generateRequestDS();
    let url = `/api/v1/global_user/analytics/exam_based?action=l2_freshdesk_ticket_insight&l2_id=${l2_id}&chart=line`;
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let l2_ticket_insight_line_graph_ds = [];
            let data = [];
            let total_freshdesk_ticket = 0;
            $.each(json_data['data'], function(idx, node) {
                data.push({x: node[0], y: node[1]});
                total_freshdesk_ticket += node[1];
            });
            if(data.length) {
                l2_ticket_insight_line_graph_ds = [{
                    'label': l2_exam_name,
                    'fill': false,
                    'borderWidth': 2,
                    'data': data,
                }];
            }
            let unit = json_data['date_unit'], date_format = null;
            if(unit == 'year') {
                date_format = 'YYYY';
            } else if(unit == 'month') {
                date_format = 'MMM YYYY';
            } else {
                date_format = 'MMM D';
            }
            toggleTicketInsightGraphCanvas(1);
            // Draw graph
            updateL2TicketInsightLineGraphCanvas(l2_ticket_insight_line_graph_ds, date_format, unit, total_freshdesk_ticket, function() {
                toggleLoadAnimation(load_animation_node, 'off');
            });
        }
    });
}

function updateL2TicketInsightLineGraphCanvas(l2_ticket_insight_line_graph_ds, date_format, unit, total_freshdesk_ticket, removeLoadingAnimationCallback) {
    if (L2_FRESHDESK_TICKET_STATUS_LINE_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        L2_FRESHDESK_TICKET_STATUS_LINE_GRAPH.destroy();
    }

    if(!l2_ticket_insight_line_graph_ds.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_l2_freshdesk_ticket_insight .canvasAreaWrapper').hide();
        $('#card_l2_freshdesk_ticket_insight .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_l2_freshdesk_ticket_insight .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_l2_freshdesk_ticket_insight .no_data').hide();                                // Hide no-data message
    $('#card_l2_freshdesk_ticket_insight .canvasAreaWrapper canvas').prop('height', 450);  // Explicit height setting

    // Prepare chart
    L2_FRESHDESK_TICKET_STATUS_LINE_GRAPH = new Chart($('#card_l2_freshdesk_ticket_insight .line_chart_canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: l2_ticket_insight_line_graph_ds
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
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            legend: {
                display: true,
                position: 'bottom',
                labels: {
                    filter: function(item, data) {
                        item['text'] = `${item['text']} (${total_freshdesk_ticket})`;
                        return item;
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}

function toggleTicketInsightGraphCanvas(show_line_chart_canvas = false) {
    if(show_line_chart_canvas) {
        $('#card_l2_freshdesk_ticket_insight .trending_legend_text').hide();
        $('#card_l2_freshdesk_ticket_insight .pie_chart_canvas').hide();
        $('#card_l2_freshdesk_ticket_insight .line_chart_canvas').fadeIn(500);
        $('#card_l2_freshdesk_ticket_insight button[name="toggle_pie_chart_btn"]').fadeTo(500, 1);
    } else {
        $('#card_l2_freshdesk_ticket_insight .trending_legend_text').fadeIn(400);
        $('#card_l2_freshdesk_ticket_insight .line_chart_canvas').hide();
        $('#card_l2_freshdesk_ticket_insight .pie_chart_canvas').fadeIn();
        $('#card_l2_freshdesk_ticket_insight button[name="toggle_pie_chart_btn"]').fadeTo(500, 0);
    }
}

function updateFreshdeskQuestionErrorTypeDropdown() {
    let url = '/api/v1/global_user/analytics/exam_based?action=freshdesk_question_error_types';
    let promise = new Promise(resolve => {
        $.get(url, function(resp) {
            let data = resp.result.data;
            let html = '<option value="" selected>All</option>';
            $.each(data, function(_, node) {
                html += `<option value="${node[0]}">${node[1]}</option>`;
            });
            $('#freshdesk_question_error_types').html(html);
            resolve();
        });
    });
    return promise;
}

// ###########################################################################################################

// ######################################### Date Range Util #################################################

function initializeDateRangePicker(graph_id, callback) {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $(`#${graph_id}`).daterangepicker({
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
        opens: 'right',                         // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",           // User friendly format to be used throughout
        },
        linkedCalendars: false                  // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });

    $(`#${graph_id}`).on('apply.daterangepicker', function() {
        callback();                // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
    });
}

function clearDateFilter(node) {
    let input_node = $(node).parent().find('input')
    input_node.val('');                         // Clear input value
    input_node.trigger('apply.daterangepicker');// Trigger event to update graph
}

// ###########################################################################################################

// ######################################### Range Slider Util ###############################################

function initializeRangeSlider(callback) {
    $('input[name="rating_range"]').jRange({
        from: 1,
        to: 5,
        step: 0.5,
        scale: [1,2,3,4,5],
        width: "100%",
        showLabels: false,
        isRange : true,
        theme: 'theme-blue',
        onbarclicked: function() {
            callback();
        },
        ondragend: function() {
            callback();
        }
    });

    $('input[name="total_l2_exams_to_plot"]').jRange({
        from: 1,
        to: 100,
        step: 1,
        scale: [1,25,50,75,100],
        width: "100%",
        showLabels: false,
        isRange:false,
        theme: 'theme-blue',
        onbarclicked: function() {
            callback();
        },
        ondragend: function() {
            callback();
        }
    })
}

// ###########################################################################################################

// #########################################  Utils ##########################################################


function toggleLoadAnimation(container_node, state) {
    /*  Add remove loading animation on the given "container_node" */
    let cn = $(container_node);
    if(state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function() {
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


function round2DecimalPlaces(x) { 
    return Number(Math.round(x+'e2')+'e-2'); 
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

// ###########################################################################################################