"use strict";

let RATIO_GRAPH = null;
window.onload = init();

function init() {
    initializeDateRangePicker();
    getReportedQuestionsInsight();
}


function getReportedQuestionsInsight() {

    let load_animation_node = $('#ratio_graph .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/admin/reported_questions_analytics?action=get_reported_questions_analytics";
    // Aggregate DS
    let request_ds = generateRequestDS();
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let unit = json_data['date_unit'];
            let date_format = getDateFormatFromDateUnit(unit);
            let graph_ds = {
                'date': [],
                'reported_ratio': [],
            };

            $.each(json_data['data'], function(_, data){
                graph_ds['date'].push(data[0]);
                graph_ds['reported_ratio'].push(data[1]);
            });

            createGraph(graph_ds, date_format, unit, function() {
                toggleLoadAnimation(load_animation_node, 'off');
            });
        }
    });
}

function createGraph(graph_ds, date_format, unit, removeLoadingAnimationCallback) {

    if (RATIO_GRAPH != null) {
        RATIO_GRAPH.destroy();
    }

    // Showing graph initially makes the graph animation visible
    $('#ratio_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#ratio_graph .canvasAreaWrapper canvas').prop('height', 50);             // Explicit height setting

    RATIO_GRAPH = new Chart($('#ratio_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: graph_ds['date'],
            datasets: [
                {
                    label: "Percentage of Reported Questions of Total Visited Questions",
                    data: graph_ds['reported_ratio'],
                    fill: false,
                    borderColor: "#36a2eb",
                    yAxisID: 'y-axis-1'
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
                        unit: unit
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        minRotation: 30,
                        maxRotation: 60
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
                            labelString: 'Percentage',
                        }
                    }
                ],
            },
            tooltips: {
                mode: 'index',
                intersect: false
            },
            maintailAspectRatio: false,
        }
    });

    removeLoadingAnimationCallback();
}

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    let request_ds = {};
    let from_date = null, to_date = null;
    // empty should always be null
    if($("#date_filter").val() != '') {
        let date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    return request_ds;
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

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    getReportedQuestionsInsight();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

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
        // Add loader
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}