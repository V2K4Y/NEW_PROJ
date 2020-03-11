"use strict";
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var FRESHDESK_TICKET_STATUS_GRAPH = null;           // Holds instance of freshdesk ticket status bar graph
var EXAM_RATING_GRAPH = null;                       // Holds instance of exam rating line graph

window.onload = init();

function init() {
    initializeSelect2(updateL2ExamSummary);
    initializeDateRangePicker(updateL2ExamSummary);
    updateFiledByURLArgument();
}

// ####################################### UPDATE L2 EXAM GRAPHS #############################################

function updateL2ExamSummary() {
    var form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#l2_exam_date_filter").val() != '') {
            var date_range = $("#l2_exam_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Freshdesk Ticket Status
        request_ds['l2_id'] = $('select[name="l2_exam_dropdown"]').val();
        return request_ds;
    }

    // Show loading animation in ticket status graph
    let load_ticket_status_animation_node = $('#card_ticket_status .canvasWrapper');
    toggleLoadAnimation(load_ticket_status_animation_node, 'on');

    // Show loading animation in exam rating graph
    let load_exam_rating_animation_node = $('#card_exam_rating .canvasWrapper');
    toggleLoadAnimation(load_exam_rating_animation_node, 'on');

    let url = `/wl_admin/analytics/exam_summary?action=get_l2_exam_data`;
    let request_ds = generateRequestDS();
    $.get(url, request_ds, function(resp) {
        if(resp.status) {
            let resp_data = resp.result.data;
            // Update Single Card Info
            $('#user_count').html(resp_data.user_count.toLocaleString("en-IN"));
            $('#test_count').html(resp_data.test_count.toLocaleString("en-IN"));
            $('#total_earnings').html(resp_data.total_earnings.toLocaleString("en-IN"));
            $('#total_free_test_attempted_user').html(resp_data.users_attempted_free_tests.toLocaleString("en-IN"));
            $('#open_freshdesk_tickets_count').html(resp_data.open_freshdesk_tickets.toLocaleString('en-IN'));
            $('#total_installs').html(resp_data.total_installs == null ? `<span class="small text-muted">App not mapped</span>`: resp_data.total_installs.toLocaleString("en-IN"));
            $('#app_store_rating').html(resp_data.app_store_rating == null ? `<span class="small text-muted">App not mapped</span>`: resp_data.app_store_rating);

            $('#total_installs').parents('.card').fadeTo(400, 1);
            $('#user_count').parents('.card').fadeTo(400, 1);
            $('#total_free_test_attempted_user').parents('.card').fadeTo(400, 1);
            $('#total_earnings').parents('.card').fadeTo(400, 1);
            $('#app_store_rating').parents('.card').fadeTo(400, 1);
            $('#test_count').parents('.card').fadeTo(400, 1);
            $('#open_freshdesk_tickets_count').parents('.card').fadeTo(400, 1);
            $('#l2_exam_date_filter').parent().parent().fadeTo(400, 1);
            // Update freshdesk ticket status bar graph
            updateTicketStatusLineGraph(resp_data['ticket_status']);
            // Update exam rating line graph
            updateExamRatingLineGraph(resp_data['user_rating']);
        }
    });
}

// ####################################### EXAM RATING LINE GRAPH #############################################

function updateExamRatingLineGraph(dataset) {
    let exam_rating_line_graph_ds = [];
    let data = [], total_avg_rating = 0, total_user = 0;
    $.each(dataset['data'], function(_, node) {
        data.push({x: node[0], y: round2DecimalPlaces(node[1]), z: node[2]});
        total_avg_rating += node[1];
        total_user += node[2];
    });

    if(data.length) {
        exam_rating_line_graph_ds = [{
            'label': 'Exam Rating',
            'fill': false,
            'borderWidth': 2,
            'data': data,
        }];
        total_avg_rating = round2DecimalPlaces(total_avg_rating / data.length);
    }

    let unit = dataset['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);

    // Last update Date
    let convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let last_updated_date = convertToTimestamp(dataset['last_update_date']);
    let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(last_updated_date)} ago)`;
    $('#card_exam_rating .data_last_fetch').html(message);

    let load_exam_rating_animation_node = $('#card_exam_rating .canvasWrapper');
    updateExamRatingLineGraphCanvas(exam_rating_line_graph_ds, date_format, unit, total_avg_rating, total_user, function() {
        toggleLoadAnimation(load_exam_rating_animation_node, 'off');
    });
}

function updateExamRatingLineGraphCanvas(exam_rating_line_graph_ds, date_format, unit, total_avg_rating, total_user, removeLoadingAnimationCallback) {
    if (EXAM_RATING_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        EXAM_RATING_GRAPH.destroy();
    }

    if(!exam_rating_line_graph_ds.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_exam_rating').fadeTo(400, 1);
        $('#card_exam_rating .canvasAreaWrapper').hide();
        $('#card_exam_rating .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_exam_rating .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_exam_rating .no_data').hide();                                // Hide no-data message
    $('#card_exam_rating .canvasAreaWrapper canvas').prop('height', 350);  // Explicit height setting
    $('#card_exam_rating').fadeTo(400, 1);

    // Prepare chart
    EXAM_RATING_GRAPH = new Chart($('#card_exam_rating canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: exam_rating_line_graph_ds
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
            legend: {
                display: true,
                labels: {
                    filter: function(item, data) {
                        item['text'] = `${item['text']} (Average Rating: ${total_avg_rating} based on ${total_user} users)`;
                        return item;
                    }
                },
                onClick: function (evt) {
                    // Hide onlick event to hide line graph as there is only one line drawn there is no point of toggling its visibility
                    evt.stopPropagation();
                }
            },
            tooltips: {
                intersect: false,                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                callbacks: {
                    footer: function(tooltipItem, data) {
                        let idx = tooltipItem[0].index;
                        let dataset_index = tooltipItem[0].datasetIndex;
                        return [`Total Users: ${data.datasets[dataset_index].data[idx].z}`];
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

// ####################################### TICKET STATUS LINE GRAPH #############################################

function updateTicketStatusLineGraph(dataset) {
    let load_ticket_status_animation_node = $('#card_ticket_status .canvasWrapper');
    let ticket_status_graph_ds = [];

    if(dataset['data'].length) {
        ticket_status_graph_ds = [{
            'label': 'Open',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }, {
            'label': 'Closed',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }, {
            'label': 'Pending',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }, {
            'label': 'Resolved',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }];

        $.each(dataset['data'], function(_, data) {
            $.each(data.slice(1, 5), function(idx, value) {
                ticket_status_graph_ds[idx]['data'].push({'x': data[0], 'y': value});
                ticket_status_graph_ds[idx]['total_ticket'] += value;
            });
        });
    }

    let unit = dataset['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);

    // Last update Date
    let convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let last_updated_date = convertToTimestamp(dataset['last_update_date']);
    let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(last_updated_date)} ago)`;
    $('#card_ticket_status .data_last_fetch').html(message);

    updateTicketStatusLineGraphCanvas(ticket_status_graph_ds, date_format, unit, function() {
        toggleLoadAnimation(load_ticket_status_animation_node, 'off');
    });
}

function updateTicketStatusLineGraphCanvas(ticket_status_graph_ds, date_format, unit, removeLoadingAnimationCallback) {
    if (FRESHDESK_TICKET_STATUS_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        FRESHDESK_TICKET_STATUS_GRAPH.destroy();
    }

    if(!ticket_status_graph_ds.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_ticket_status').fadeTo(400, 1);
        $('#card_ticket_status .canvasAreaWrapper').hide();
        $('#card_ticket_status .no_data').fadeIn();
        return;
    }

    $('#card_ticket_status .no_data').hide();
    $('#card_ticket_status .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_ticket_status .canvasAreaWrapper canvas').prop('height', 350);  // Explicit height setting
    $('#card_ticket_status').fadeTo(400, 1);

    FRESHDESK_TICKET_STATUS_GRAPH = new Chart($('#card_ticket_status canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: ticket_status_graph_ds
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
                        let legend_weight = data.datasets[item.datasetIndex]['total_ticket'];
                        item['text'] = `${item['text']} (${legend_weight})`;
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

// ############################################ SELECT2 UTIL ##############################################

function initializeSelect2(callback) {
    $('select[name="l2_exam_dropdown').select2({
        'theme': 'bootstrap',
        'placeholder': 'Search exam name',
        'ajax': {
            url: function(params) {
                if(!params.term || params.term.length < 3) {
                    return;
                }
                let url = `/wl_admin/analytics/exam_summary?action=get_l2_exams&exam_name=${params.term}`
                return url;
            },
            dataType: 'json',                                                   // Select2 accept json format as response_ds
            delay: 250,                                                         // wait 250 milliseconds before triggering the request,
            processResults: function (resp) {
                let json_data = resp.result.data;
                let data = [];
                $.each(json_data, function(_, node) {
                    data.push({
                        'id': node[0],
                        'text': node[1]
                    });
                });
                return {
                  results: data
                };
            },
        },
    });

    $('select[name="l2_exam_dropdown').on('change', function() {
        callback();
    });
}


// ######################################### Date Range Util #################################################

function initializeDateRangePicker(callback) {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $(`#l2_exam_date_filter`).daterangepicker({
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

    $(`#l2_exam_date_filter`).on('apply.daterangepicker', function() {
        callback();                // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
    });
}

function clearDateFilter(node) {
    let input_node = $(node).parent().find('input')
    input_node.val('');                         // Clear input value
    input_node.trigger('apply.daterangepicker');// Trigger event to update graph
}

// ################################################### UTILITY FUNCTION ####################################################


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

function updateDatedaterangepickerValue(days=null) {
    // update daterange in daterangepicker
    if(days == null) {
        days = 29;                          // Set default date range
    }
    var start_date = moment().subtract(days, 'days');
    var end_date = moment();
    $("#l2_exam_date_filter").data('daterangepicker').setStartDate(start_date);
    $("#l2_exam_date_filter").data('daterangepicker').setEndDate(end_date);
}

function updateFiledByURLArgument() {
    let days = getUrlArgument('days');
    let exam_name = getUrlArgument('exam_name');
    if(!days && !exam_name) {
        return;
    }

    updateDatedaterangepickerValue(days);           // Update date range from days

    let url = `/wl_admin/analytics/exam_summary?action=get_l2_exams&exam_name=${exam_name}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            if(!json_data.length || json_data.length > 1) {
                // If there are multiple exams selected or there is no exam then show message for choosing exam name from the dropdown
                setTimeout(function(){
                    $('#progressModal').modal("show");
                }, 680);

            } else {
                // Show stats for the selected exam name
                let option_html = "";
                $.each(json_data, function(_, node) {
                    option_html += `<option value="${node[0]}" selected>${node[1]}</option>`;
                });
                $('select[name="l2_exam_dropdown"]').html(option_html);
                $('select[name="l2_exam_dropdown"]').trigger('change');
            }
        }
    })
}