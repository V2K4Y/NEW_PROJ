"use strict"

let EDUGORILLA_EARNINGS_GRAPH = null;

window.onload = init;


function init() {
    // Initialize date-range picker
    initializeDateRangePicker('card_edugorilla_earnings', updateEduGorillaEarning);
    // Update the graphs
    updateEduGorillaEarning();
}


function updateEduGorillaEarning() {
    function generateRequestDS(card_id) {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        let date_filter_node = $(`#${card_id} [name='date_filter']`);
        if (date_filter_node.val() != '') {
            let date_range = date_filter_node.data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['display_mode'] = $('#display_mode').val();
        request_ds['metric_type'] = $('#metric_type').val();
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        return request_ds;
    }

    let card_id = "card_edugorilla_earnings";
    let load_animation_node = $(`#${card_id} .canvasWrapper`);
    toggleLoadAnimation(load_animation_node, 'on');

    let request_ds = generateRequestDS(card_id);
    let url = "/api/v1/global_user/wl_client_analytics/earnings?action=edugorilla_earnings";
    $.post(url, request_ds, function (resp) {
        if (!resp.status) {
            return alert(resp.msg);
        }

        let json_data = resp.result.data;
        let graph_dataset = [], client_idx_map = {}, total_clients_footprint = 0;
        $.each(json_data['data'], function (_, data) {
            let client_idx = client_idx_map[data[1]];
            if (client_idx === undefined) {
                client_idx = graph_dataset.length;
                client_idx_map[data[1]] = client_idx;
                graph_dataset.push({
                    'label': data[1],
                    'client_id': data[3],
                    'fill': false,
                    'borderWidth': 2,
                    'data': [],
                    'client_footprint': 0
                });
            }
            graph_dataset[client_idx]['client_footprint'] += data[2];
            graph_dataset[client_idx]['data'].push({ 'x': data[0], 'y': data[2] });
            total_clients_footprint += data[2];
        });

        // Sort the dataset so that the allowed legends will appear in order
        graph_dataset.sort((first, second) => second['client_footprint'] - first['client_footprint']);

        // Allow only top candidates to be shown on legend
        let max_legend_count = 50;
        if (graph_dataset.length > max_legend_count) {
            $('#trending_legend_text').html(`Only ${max_legend_count} top clients are mentioned in legend, but graph is plotted for ${graph_dataset.length} clients`);
        } else {
            $('#trending_legend_text').html('');
        }

        let unit = json_data['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);


        // Draw graph
        let load_animation_node = $(`#${card_id} .canvasWrapper`);
        updateEduGorillaEarningGraphCanvas(card_id, graph_dataset, max_legend_count, total_clients_footprint, date_format, unit, function () {
            toggleLoadAnimation(load_animation_node, 'off');
        });
    });
}


function updateEduGorillaEarningGraphCanvas(card_id, graph_dataset, max_legend_count, total_clients_footprint, date_format, unit, removeLoadingAnimationCallback) {
    if (EDUGORILLA_EARNINGS_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        EDUGORILLA_EARNINGS_GRAPH.destroy();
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
    $(`#${card_id} .canvasAreaWrapper canvas`).prop('height', 350);  // Explicit height setting

    // Prepare chart
    EDUGORILLA_EARNINGS_GRAPH = new Chart($(`#${card_id} canvas`), {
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
                    filter: function (item, data) {
                        // Allow legends only when we are showing for individual clients, as in aggergated it will be meaningless
                        if ($('#display_mode').val() == 'individual')
                        {
                            const client_to_be_exclude = [
                                685,    // Bhanu Academy
                                932     // Gibbon For School
                            ];
                            if (!client_to_be_exclude.includes(data['datasets'][item.datasetIndex]['client_id'])){
                                // max_legend_count will be varies according to the list of clients_to_be_excluded.
                                if (item.datasetIndex < max_legend_count + client_to_be_exclude.length) {
                                    let legend_weight = round2DecimalPlaces((data['datasets'][item.datasetIndex]['client_footprint'] * 100) / total_clients_footprint)
                                    item['text'] = `${item['text']} (${legend_weight}%)`;
                                    return item;
                                }
                            }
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


// #########################################  Utils ##########################################################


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

function round2DecimalPlaces(x) {
    return Number(Math.round(x + 'e2') + 'e-2');
}

// ###########################################################################################################


// ######################################### Date Range Util #################################################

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

function clearDateFilter(node) {
    let input_node = $(node).parent().find('input')
    input_node.val('');                         // Clear input value
    input_node.trigger('apply.daterangepicker');// Trigger event to update graph
}

// ###########################################################################################################