var TRANSACTION_GRAPH_PAYMENT = null, TRANSACTION_GRAPH_PACKAGE = null;

window.onload = init();

function init() {
    let graph_ids = [
        ['signup_intent_date_filter', updateSignupIntent],
    ];
    // // Initialize daterangepicker
    graph_ids.map(x => initializeDateRangePicker(x[0], x[1]));
    // // Update Payment & Package graphs
    graph_ids.map(x => x[1]());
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

// ###########################################################################################################