var TRANSACTION_GRAPH_PAYMENT = null, TRANSACTION_GRAPH_PACKAGE = null;

window.onload = init();

function init() {
    let graph_ids = [
        ['transaction_payment_date_filter', updatePaymentTransactions],
        ['transaction_package_date_filter', updatePackageTransactions],
    ];
    // Initialize daterangepicker
    graph_ids.map(x => initializeDateRangePicker(x[0], x[1]));
    // Load graph
    graph_ids.map(x => x[1]());
}

// ######################################### Payment Transactions Graph #########################################

function updatePaymentTransactions() {
    console.log(19);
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
        // Prepare "payments_graph_ds", this will be used by "updatePaymentTransactionsGraphCanvas()"
        $.each(json_data['data'], function(_, data) {
            payments_graph_ds['date'].push(data[0]);
            payments_graph_ds['ds_pay_count'].push(data[1]);
            payments_graph_ds['ds_reccur_pay_count'].push(data[2]);
        });
        // Draw graph
        updatePaymentTransactionsGraphCanvas(payments_graph_ds, date_format, unit);
   });
}

function updatePaymentTransactionsGraphCanvas(payments_graph_ds, date_format, unit) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    $('#card_transactions_graph').fadeTo(400, 1);

    if (TRANSACTION_GRAPH_PAYMENT != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH_PAYMENT.destroy();
    }

    if(!payments_graph_ds['date'].length) {
        // Handler No data case
        $('#card_transactions_graph .canvasAreaWrapper').hide();
        $('#card_transactions_graph .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_transactions_graph .canvasAreaWrapper').fadeIn();                      // Show canvas
    $('#card_transactions_graph .no_data').hide();                                  // Hide no-data message
    $('#card_transactions_graph .canvasAreaWrapper canvas').prop('height', 200);    // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH_PAYMENT = new Chart($('#card_transactions_graph canvas'), {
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

    let url = "/api/v1/global_user/analytics?action=package_transaction_analytics";
    let request_ds = generateRequestDS();

    $.post(url, request_ds, function(resp) {
        let json_data = resp.result;

        let package_graph_datasets = [], pack_type_idx_map = {};
        // Prepare "package_graph_datasets", this will be used by "updatePackageTransactionsGraphCanvas()"
        $.each(json_data['data'], function(_, data) {
            let pack_type_idx = pack_type_idx_map[data[1]];
            if (pack_type_idx === undefined) {
                pack_type_idx = package_graph_datasets.length;
                pack_type_idx_map[data[1]] = pack_type_idx;
                package_graph_datasets.push({
                    'label': data[1],
                    'fill': false,
                    'borderWidth': 1,
                    'data': []
                });
            }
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

        // Draw graph
        updatePackageTransactionsGraphCanvas(package_graph_datasets, date_format, unit);
   });
}

function updatePackageTransactionsGraphCanvas(package_graph_datasets, date_format, unit) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    $('#card_packages_transaction').fadeTo(400, 1);

    if (TRANSACTION_GRAPH_PACKAGE != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH_PACKAGE.destroy();
    }

    if(!package_graph_datasets.length) {
        // Handler No data case
        $('#card_packages_transaction .canvasAreaWrapper').hide();
        $('#card_packages_transaction .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_packages_transaction .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_packages_transaction .no_data').hide();                                // Hide no-data message
    $('#card_packages_transaction .canvasAreaWrapper canvas').prop('height', 250);  // Explicit height setting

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
                        maxRotation: 0                          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false,               // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            legend: {
                display: false,
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'brewer.Paired12'
                }
            }
        }
    });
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

function round2DecimalPlaces(x) { 
    return Number(Math.round(x+'e2')+'e-2'); 
}

// ###########################################################################################################