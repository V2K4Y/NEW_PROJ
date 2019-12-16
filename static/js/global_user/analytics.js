var TRANSACTION_GRAPH_PAYMENT = null, TRANSACTION_GRAPH_PACKAGE = null, COHORT_HEATMAP = null;

window.onload = init();

function init() {
    let graph_ids = [
        ['transaction_payment_date_filter', updateRecurringPaymentTransactions],
        ['transaction_package_date_filter', updatePackageTransactions],
    ];
    // // Initialize daterangepicker
    graph_ids.map(x => initializeDateRangePicker(x[0], x[1]));
    // // Update Payment & Package graphs
    graph_ids.map(x => x[1]());
    // Update cohort analysis
    updateCohortAnalysis();
}

// ######################################### Payment Transactions Graph #########################################

function updateRecurringPaymentTransactions() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#transaction_payment_date_filter").val() != '') {
            var date_range = $("#transaction_payment_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        return request_ds;
    }

    let load_animation_node = $('#card_recurring_payment .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics?action=payment_transaction_analytics";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        let unit = json_data['date_unit'], date_format = null;
        let payments_graph_ds = {
            'ds_pay_count': [],
            'ds_reccur_pay_count': [],
            'date': [],
        };

        if(unit == 'year') {
            date_format = 'YYYY';
        } else if(unit == 'month') {
            date_format = 'MMM YYYY';
        } else {
            date_format = 'MMM D';
        }
        // Prepare "payments_graph_ds", this will be used by "updateRecurringGraphCanvas()"
        $.each(json_data['data'], function(_, data) {
            payments_graph_ds['date'].push(data[0]);
            payments_graph_ds['ds_pay_count'].push(data[1]);
            payments_graph_ds['ds_reccur_pay_count'].push(data[2]);
        });
        // Draw graph
        updateRecurringGraphCanvas(payments_graph_ds, date_format, unit, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function updateRecurringGraphCanvas(payments_graph_ds, date_format, unit, removeLoadingAnimationCallback) {
    if (TRANSACTION_GRAPH_PAYMENT != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH_PAYMENT.destroy();
    }

    if(!payments_graph_ds['date'].length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_recurring_payment .canvasAreaWrapper').hide();
        $('#card_recurring_payment .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_recurring_payment .canvasAreaWrapper').fadeIn();                      // Show canvas
    $('#card_recurring_payment .no_data').hide();                                  // Hide no-data message
    $('#card_recurring_payment .canvasAreaWrapper canvas').prop('height', 300);    // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH_PAYMENT = new Chart($('#card_recurring_payment canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: payments_graph_ds['date'],
            datasets: [
                {
                    label: "Total Transactions",
                    data: payments_graph_ds['ds_pay_count'],
                    fill: false,
                    borderColor: "#ff6384",
                    yAxisID: 'y-axis-1'
                },
                {
                    label: "Recurring Transactions",
                    data: payments_graph_ds['ds_reccur_pay_count'],
                    fill: false,
                    borderColor: "#36a2eb",
                    yAxisID: 'y-axis-2'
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
                        unit: unit,
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0                          // We don't trust chart.js for this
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
                            labelString: 'Total Transactions',
                        }
                    },
                    {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        id: 'y-axis-2',
                        gridLines: {
                            drawOnChartArea: false,             // only want the grid lines for one axis to show up
                        },
                        scaleLabel: {
                            display: true,
                            labelString: 'Recurring Transactions',
                        }
                    }
                ],
            },
            tooltips: {
                mode: 'index',                  // Show information of all datasets on hover
                intersect: false,               // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                callbacks: {
                    label: function(tooltipItem, data) {
                        if (tooltipItem.datasetIndex == 1) {
                            // index 1 corresponds to recurring transaction dataset. We want to show percentage with it.
                            let recurring_percent = round2DecimalPlaces((tooltipItem.yLabel*100) / data.datasets[0].data[tooltipItem.index]);
                            return `${data.datasets[tooltipItem.datasetIndex].label}: ${tooltipItem.yLabel} (${recurring_percent}%)`;
                        } else {
                            // index 0 corresponds to total transaction dataset
                            return `${data.datasets[tooltipItem.datasetIndex].label}: ${tooltipItem.yLabel}`;
                        }
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });

    removeLoadingAnimationCallback();
}

// ###########################################################################################################


// ######################################### Package Transactions Graph #########################################

function updatePackageTransactions() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#transaction_package_date_filter").val() != '') {
            var date_range = $("#transaction_package_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        request_ds['package_type'] = $('#transaction_package_type').val();
        return request_ds;
    }

    let load_animation_node = $('#card_packages_transaction .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics?action=package_transaction_analytics";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;

        /*
        Deined variables and its usage:
            1) package_graph_datasets
                Dataset that will be passed to chartJS for plotting data
            2) pack_type_idx_map
                Used to find the correct index of a package while groupong data
        */
        let package_graph_datasets = [], pack_type_idx_map = {}, total_pack_footprint=0;
        // Prepare "package_graph_datasets", this will be used by "updatePackageTransactionsGraphCanvas()"
        $.each(json_data['data'], function(_, data) {
            // If package name is all numbers, then we append "day" in package name for more redability
            if (!isNaN(data[1])) {
                data[1] += " days"
            }

            let pack_type_idx = pack_type_idx_map[data[1]];
            if (pack_type_idx === undefined) {
                pack_type_idx = package_graph_datasets.length;
                pack_type_idx_map[data[1]] = pack_type_idx;
                package_graph_datasets.push({
                    'label': data[1],
                    'fill': false,
                    'borderWidth': 2,
                    'data': [],
                    'pack_footprint': 0                // This is a non-chartJS variable that we will use for sorting
                });
            }
            package_graph_datasets[pack_type_idx]['pack_footprint'] += data[2];
            total_pack_footprint += data[2];
            package_graph_datasets[pack_type_idx]['data'].push({'x': data[0], 'y': data[2]});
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
        package_graph_datasets.sort((first, second) => second['pack_footprint'] - first['pack_footprint']);

        // Allow only top candidates to be shown on legend
        let max_legend_count = 8;
        if(package_graph_datasets.length > max_legend_count) {
            $('#pack_type_trending_legend_text').html(`Only ${max_legend_count} top selling packages are mentioned in legend, but graph is plotted for ${package_graph_datasets.length} packages`);
        } else {
            $('#pack_type_trending_legend_text').html('');
        }

        // Draw graph
        updatePackageTransactionsGraphCanvas(package_graph_datasets, max_legend_count, total_pack_footprint, date_format, unit, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function updatePackageTransactionsGraphCanvas(package_graph_datasets, max_legend_count, total_pack_footprint, date_format, unit, removeLoadingAnimationCallback) {
    if (TRANSACTION_GRAPH_PACKAGE != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH_PACKAGE.destroy();
    }

    if(!package_graph_datasets.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_packages_transaction .canvasAreaWrapper').hide();
        $('#card_packages_transaction .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_packages_transaction .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_packages_transaction .no_data').hide();                                // Hide no-data message
    $('#card_packages_transaction .canvasAreaWrapper canvas').prop('height', 350);  // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH_PACKAGE = new Chart($('#card_packages_transaction canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: package_graph_datasets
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
                            let legend_weight = round2DecimalPlaces((data['datasets'][item.datasetIndex]['pack_footprint']*100)/total_pack_footprint)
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


// ######################################### Package Transactions Graph #########################################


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

    let url = "/api/v1/global_user/analytics?action=cohort_analytics";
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

function capitalizeFirstLetter(x) {
    return x.charAt(0).toUpperCase() + x.slice(1);
}

// ###########################################################################################################