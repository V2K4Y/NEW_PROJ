var TRANSACTION_GRAPH = null;

window.onload = init();

function init() {
    drawTransactionsGraph();
}

// ######################################### Recurring Payment Graph #########################################


function drawTransactionsGraph() {
    var url = "/api/v1/global_user/analytics?action=payment_transaction_analytics";
    // Aggregate DS
    var request_ds = {'from_date': '', 'to_date': ''}
    $.post(url, request_ds, function(resp) {
        let json_data = resp.result.data;
        let unit = json_data['date_unit'], date_format = null;
        let total_pay_count = 0, total_reccur_pay_count = 0;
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
        // Prepare "payments_graph_ds", this will be used by createGraph
        $.each(json_data['data'], function(_, data) {
            payments_graph_ds['date'].push(data[0]);
            payments_graph_ds['ds_pay_count'].push(data[1]);
            payments_graph_ds['ds_reccur_pay_count'].push(data[2]);
            total_pay_count += data[1];
            total_reccur_pay_count += data[2];
        });
        // Draw graph
        createGraph(payments_graph_ds, date_format, unit);
        $("#total_pay_count").html('&#8377;' + total_pay_count.toLocaleString("en-IN"));
        $("#total_reccur_pay_count").html(total_reccur_pay_count.toLocaleString("en-IN"));
   });
}

function createGraph(payments_graph_ds, date_format, unit) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    $('#card_transactions_graph').fadeTo(400, 1);

    if (TRANSACTION_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH.destroy();
    }

    if(!payments_graph_ds['date'].length) {
        // Handler No data case
        $('#card_transactions_graph .canvasAreaWrapper').hide();
        $('#card_transactions_graph .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_transactions_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#card_transactions_graph .no_data').hide();                  // Hide no-data message
    $('.canvasAreaWrapper canvas').prop('height', 200);             // Explicit height setting

    // Prepare chart
    TRANSACTION_GRAPH = new Chart($('#card_transactions_graph canvas'), {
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
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
}

// ###########################################################################################################