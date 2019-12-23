var TRANSACTION_GRAPH_PAYMENT = null, TRANSACTION_GRAPH_PACKAGE = null, COHORT_HEATMAP = null;

window.onload = init();

function init() {
    // Update cohort analysis
    updateCohortAnalysis();
}

function updateCohortAnalysis() {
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

    let load_animation_node = $('#cohort_heatmap').parent();
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics/cohort?action=cohort_analytics";
    let request_ds = {'bucket_size': $('#cohort_size').val(), 'from_date':'', 'to_date': ''};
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
        updateCohortHeatmap(data_series, x_labels, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
    });
}

function updateCohortHeatmap(data_series, x_labels, removeLoadingAnimationCallback) {
    function unsetOverflowIfContainerAndGraphWidthDifferenceIsLess() {
        // When the difference between heatmap container and graph becomes very less, remove the "overflow" property from container.
        // This is to overcome the buggy behaviour when side-bars get added even though its not needed.
        let container_node = $('#cohort_heatmap')[0].parentElement.parentElement;
        let graph_node = $('#cohort_heatmap')[0].firstElementChild;
        let container_width = container_node.offsetWidth, graph_width = graph_node.offsetWidth;
        if((graph_width >= container_width) && (graph_width - container_width < 20)) {
            container_node.style.overflowX = "unset";
        } else {
            container_node.style.overflowX = "auto";
        }
    }

    // Constant to dynamically scale heatmap based on number of buckets
    let box_size_constant_height = 50, box_size_constant_width=70;
    $('#card_cohort_analysis .canvasAreaWrapper').css({'min-width': `${box_size_constant_width*data_series.length}px`});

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
                    COHORT_HEATMAP.updateOptions({chart: { animations: {enabled: false }}});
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
    if (COHORT_HEATMAP == null) {
        // Initialize graph if its getting rendered first time
        COHORT_HEATMAP = new ApexCharts(document.querySelector("#cohort_heatmap"), options);
        COHORT_HEATMAP.render();
        // Add event-listener to remove sidebars that may appear again when window resize event occurs
        window.addEventListener('resize', function(event) {
            // We call it after 200 ms, because graph is not perfectly ready just after window is resized leading to bad calculations
            setTimeout(unsetOverflowIfContainerAndGraphWidthDifferenceIsLess, 200);
          });
    } else {
        // Update graph, if its instance already existed
        COHORT_HEATMAP.updateOptions(options);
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