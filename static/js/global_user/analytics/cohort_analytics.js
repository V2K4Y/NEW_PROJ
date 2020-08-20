"use strict";

// Below variable is used to hold the references of APEX chart graphs
var COHORT_HEATMAP = {};

// Below mapping holds the mapping for the "action" string to be associated with the given Cohort graph type
const CARD_IDS_ACTION_MAP = {
    'card_cohort_l5_activity_analysis': 'cohort_l5_activity',
    'card_cohort_payment_activity_analysis': 'cohort_payment_activity'
}

window.onload = init();

function init() {
    // Set default value of cohort size to 1 week
    $('.cohort_size').val('week');
    // Update cohort analysis for the cards defined in "CARD_IDS_ACTION_MAP"
    Object.keys(CARD_IDS_ACTION_MAP).map(updateCohortAnalysis);
}

function updateCohortAnalysis(card_id) {
    function getShortenedDaterangeName(date_range) {
        // Generate a user friendly name from given daterange
        let options = {month: 'short', day: 'numeric', year: 'numeric'};
        let shortened_names = date_range.map(date => (new Date(date)).toLocaleDateString("en-US", options));
        if(shortened_names[0] == shortened_names[1]) {
            return shortened_names[0];
        } else {
            return shortened_names.join(" - ");
        }
    }

    // Start the load animation. This will be un-set ones the API response is received
    let load_animation_node = $(`#${card_id} .canvasAreaWrapper`);
    toggleLoadAnimation(load_animation_node, 'on');

    // Initiate API call
    let url = `/api/v1/global_user/analytics/cohort?action=${CARD_IDS_ACTION_MAP[card_id]}`;
    let bucket_size = $(`#${card_id} .cohort_size`).val();
    let request_ds = {'bucket_size': bucket_size};

    let x_label_prefix = capitalizeFirstLetter(request_ds['bucket_size']);
    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        let data_series = [], x_labels = [];
        $.each(json_data, function(idx_row, node_row) {
            let curr_row_data = {
                'name': getShortenedDaterangeName(node_row['date_range']),
                'data': []
            }
            $.each(node_row['data'], function(idx_col, col_val) {
                let y_percent = 0;
                if(node_row['data'][0] != 0) {
                    y_percent = round2DecimalPlaces((col_val * 100) / node_row['data'][0]);
                }
                curr_row_data['data'].push({x: (idx_col).toString(), y: y_percent});
            });
            data_series.push(curr_row_data);
            x_labels.push(`${x_label_prefix} ${idx_row}`);
        });

        // Reverse the dataseries so that recent days come on top
        data_series.reverse();

        // Update graph
        updateCohortHeatmap(card_id, data_series, x_labels, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
    });
}

function updateCohortHeatmap(card_id, data_series, x_labels, removeLoadingAnimationCallback) {
    let apex_chart_heatmap_node = $(`#${card_id} .cohort_heatmap`)[0];
    function unsetOverflowIfContainerAndGraphWidthDifferenceIsLess() {
        // When the difference between heatmap container and graph becomes very less, remove the "overflow" property from container.
        // This is to overcome the buggy behaviour when side-bars get added even though its not needed.
        let container_node = apex_chart_heatmap_node.parentElement.parentElement;
        let graph_node = apex_chart_heatmap_node.firstElementChild;
        let container_width = container_node.offsetWidth, graph_width = graph_node.offsetWidth;
        if((graph_width >= container_width) && (graph_width - container_width < 20)) {
            container_node.style.overflowX = "unset";
        } else {
            container_node.style.overflowX = "auto";
        }
    }

    // Constant to dynamically scale heatmap based on number of buckets
    let box_size_constant_height = 50, box_size_constant_width=70;
    $(`#${card_id} .canvasAreaWrapper`).css({'min-width': `${box_size_constant_width*data_series.length}px`});

    var options = {
        chart: {
            height: box_size_constant_height * data_series.length,
            type: 'heatmap',
            toolbar: {
                show: false
            },
            events: {
                mounted: x => {
                    // Disable the animation. This is to prevent infnite loop of "unsetOverflowIfContainerAndGraphWidthDifferenceIsLess()"
                    // because ones the "overflow" behaviour gets un-set, graph redraw will be invoked, which will again introduce the buggy sidebar
                    // Also we could have removed animation by passing this configuration at first initialization itself,
                    // but choose not to do that as initial animation looks goood :)
                    COHORT_HEATMAP[card_id].updateOptions({chart: { animations: {enabled: false }}});
                    unsetOverflowIfContainerAndGraphWidthDifferenceIsLess();
                },
            }
        },
        dataLabels: {
            enabled: true,
            formatter: function (val, opts) {
                // Add '%' symbol to data values
                return `${val} %`;
            },
            style: {
                colors: ["black"]
            }
        },
        tooltip: {
            y: {
                formatter: function (val) {
                    // Add '%' symbol to data values
                    return `${val} %`;
                },
                title: {
                    formatter: function (val, opts) {
                        // Show x label slot in name as well
                        return `${val} (${x_labels[opts.dataPointIndex]})`;
                    }
                }
            }
        },
        grid: {
            // Below property is set for situations when no box is drawn and grid lines look bad (Box is not drawn when that box's date is more than current date)
            xaxis: {
                lines: {
                    show: false
                }
            },
            yaxis: {
                lines: {
                    show: false
                }
            }
        },
        colors: ["#008FFB"],
        series: data_series,
        xaxis: {
            type: 'category',
            categories: x_labels,
        }
    }
    if (!(card_id in COHORT_HEATMAP)) {
        // Initialize graph if its getting rendered first time
        COHORT_HEATMAP[card_id] = new ApexCharts(apex_chart_heatmap_node, options);
        COHORT_HEATMAP[card_id].render();
        // Add event-listener to remove sidebars that may appear again when window resize event occurs
        window.addEventListener('resize', function(event) {
            // We call it after 200 ms, because graph is not perfectly ready just after window is resized leading to bad calculations
            setTimeout(unsetOverflowIfContainerAndGraphWidthDifferenceIsLess, 200);
          });
    } else {
        // Update graph, if its instance already existed
        COHORT_HEATMAP[card_id].updateOptions(options);
    }

    removeLoadingAnimationCallback();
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

function capitalizeFirstLetter(x) {
    return x.charAt(0).toUpperCase() + x.slice(1);
}

// ###########################################################################################################