var TRANSACTION_GRAPH_RECURRING_PAYMENT = null, TRANSACTION_GRAPH_NEW_USER_PAYMENT = null, TRANSACTION_GRAPH_PACKAGE = null, TRANSACTION_COUPON_GRAPH = null;

window.onload = init();

function init() {
    // Array containing DS that holds the tuple for a card's "date_filter" id and the card's initialization function
    // This DS makes easy execution of tasks defined in "init()"
    let date_filter_card_init_function_mapping = [
        ['transaction_recurring_payment_date_filter', updateRecurringPaymentTransactions],
        ['transaction_new_user_payment_date_filter', updateNewUsersPaymentTransactions],
        ['transaction_package_date_filter', updatePackageTransactions],
        ['card_coupon_purchase_date_filter', updatePurchasedCouponTransactions],
    ];
    // Initialize all daterangepicker
    date_filter_card_init_function_mapping.map(x => initializeDateRangePicker(x[0], x[1]));
    // Update all card graphs
    date_filter_card_init_function_mapping.map(x => x[1]());
}

// ######################################### Payment Transactions Graph #########################################

function updateRecurringPaymentTransactions() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#transaction_recurring_payment_date_filter").val() != '') {
            var date_range = $("#transaction_recurring_payment_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        return request_ds;
    }

    let load_animation_node = $('#card_recurring_payment .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics/payment?action=payment_transaction_analytics";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        let unit = json_data['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);
        let payments_graph_ds = {
            'ds_pay_count': [],
            'ds_reccur_pay_count': [],
            'date': [],
        };

        // Prepare "payments_graph_ds", this will be used by "updateRecurringPaymentGraphCanvas()"
        $.each(json_data['data'], function(_, data) {
            payments_graph_ds['date'].push(data[0]);
            payments_graph_ds['ds_pay_count'].push(data[1]);
            payments_graph_ds['ds_reccur_pay_count'].push(data[2]);
        });
        // Draw graph
        updateRecurringPaymentGraphCanvas(payments_graph_ds, date_format, unit, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function updateRecurringPaymentGraphCanvas(payments_graph_ds, date_format, unit, removeLoadingAnimationCallback) {
    if (TRANSACTION_GRAPH_RECURRING_PAYMENT != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH_RECURRING_PAYMENT.destroy();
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
    TRANSACTION_GRAPH_RECURRING_PAYMENT = new Chart($('#card_recurring_payment canvas'), {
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
            legend: {
                display: true,
                labels: {
                    filter: function(item, data) {
                        // We are showing the percentage in legend of "Recurring Transaction" to allow for more easy analysis
                        if(item.datasetIndex == 1) {
                            let total_transactions = data['datasets'][0]['data'].reduce((a, b) => a + b, 0);
                            let recurring_transaction = data['datasets'][1]['data'].reduce((a, b) => a + b, 0);
                            item['text'] = `${item['text']} (${round2DecimalPlaces(recurring_transaction*100/total_transactions)}%)`;
                        }
                        return item;
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });

    removeLoadingAnimationCallback();
}

// ############################################# Purchase Coupon Analytics ####################################

function  updatePurchasedCouponTransactions() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($('#card_coupon_purchase_date_filter').val() != '') {
            var date_range = $('#card_coupon_purchase_date_filter').data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        return request_ds;
    }

    let load_animation_node = $('#card_coupon_purchase .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics/payment?action=purchased_coupons_data_for_graph";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        let unit = json_data['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);
        let coupon_graph_ds = {
            'total_coupons': [],
            'amount': [],
            'date': [],
        };

        // Prepare "coupon_graph_ds", this will be used by "updatePurchasedCouponTransactionsCanvas()"
        $.each(json_data['data'], function(_, data) {
            coupon_graph_ds['date'].push(data[0]);
            coupon_graph_ds['total_coupons'].push(data[1]);
            coupon_graph_ds['amount'].push(data[2]);
        });
        // Draw graph
        updatePurchasedCouponTransactionsCanvas(coupon_graph_ds, date_format, unit, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function  updatePurchasedCouponTransactionsCanvas(coupon_graph_ds, date_format, unit, removeLoadingAnimationCallback) {
    if ( TRANSACTION_COUPON_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_COUPON_GRAPH.destroy();
    }

    if(!coupon_graph_ds['date'].length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_coupon_purchase .canvasAreaWrapper').hide();
        $('#card_coupon_purchase .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_coupon_purchase .canvasAreaWrapper').fadeIn();                      // Show canvas
    $('#card_coupon_purchase .no_data').hide();                                  // Hide no-data message
    $('#card_coupon_purchase .canvasAreaWrapper canvas').prop('height', 300);    // Explicit height setting

    // Prepare chart
    TRANSACTION_COUPON_GRAPH = new Chart($('#card_coupon_purchase canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: coupon_graph_ds['date'],
            datasets: [
                {
                    label: "Total Amount",
                    data: coupon_graph_ds['amount'],
                    fill: false,
                    borderColor: "#ff6384",
                    yAxisID: 'y-axis-1'
                },
                {
                    label: "No. of Coupons",
                    data: coupon_graph_ds['total_coupons'],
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
                            labelString: 'Total Amount (₹)',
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
                            labelString: 'No. of Coupons',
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
                            // index 1 corresponds to Total Transaction dataset. 
                            return `${data.datasets[tooltipItem.datasetIndex].label}: ${tooltipItem.yLabel}`;
                        } else {
                            // index 0 corresponds to total Amount dataset
                            return `${data.datasets[tooltipItem.datasetIndex].label}: ₹ ${tooltipItem.yLabel}`;
                        }
                    }
                }
            },
            maintainAspectRatio: false,      
           }   // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        });
    removeLoadingAnimationCallback();
}

// ###########################################################################################################


// ######################################### New Users Payment Graph #########################################

function updateNewUsersPaymentTransactions() {
    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#transaction_new_user_payment_date_filter").val() != '') {
            var date_range = $("#transaction_new_user_payment_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        return request_ds;
    }

    let load_animation_node = $('#card_new_users_payment .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    let url = "/api/v1/global_user/analytics/payment?action=new_users_payment";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        let unit = json_data['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);
        let payments_graph_ds = {
            'ds_pay_count': [],
            'date': [],
        };

        // Prepare "payments_graph_ds", this will be used by "updateNewUsersPaymentGraphCanvas()"
        $.each(json_data['data'], function(_, data) {
            payments_graph_ds['date'].push(data[0]);
            payments_graph_ds['ds_pay_count'].push(data[1]);
        });
        // Draw graph
        updateNewUsersPaymentGraphCanvas(payments_graph_ds, date_format, unit, function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
   });
}

function updateNewUsersPaymentGraphCanvas(payments_graph_ds, date_format, unit, removeLoadingAnimationCallback) {
    if (TRANSACTION_GRAPH_NEW_USER_PAYMENT != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH_NEW_USER_PAYMENT.destroy();
    }

    if(!payments_graph_ds['date'].length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_new_users_payment .canvasAreaWrapper').hide();
        $('#card_new_users_payment .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_new_users_payment .canvasAreaWrapper').fadeIn();                      // Show canvas
    $('#card_new_users_payment .no_data').hide();                                  // Hide no-data message
    $('#card_new_users_payment .canvasAreaWrapper canvas').prop('height', 300);    // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH_NEW_USER_PAYMENT = new Chart($('#card_new_users_payment canvas'), {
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
                }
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
                }]
            },
            tooltips: {
                mode: 'index',                  // Show information of all datasets on hover
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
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

    let url = "/api/v1/global_user/analytics/payment?action=package_transaction_analytics";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;

        /*
        Defined variables and its usage:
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

        let unit = json_data['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);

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