"use strict";

window.onload = init();
var TRANSACTION_GRAPH = null;

function init() {
    getClientsDetails();
}

function getClientsDetails() {
    var html = "";
    var url = "/api/v1/global_user/ajax_clients?all_clients";
    $.getJSON ( url, function(json_data) {
        $.each(json_data.result.data.client_data, function(index, data){
            html += `
                    <tr>
                        <td>${index+1}</td>
                        <td>${data[1]}</td>
                        <td>${data[2]}</td>
                        <td style="text-align: center;">
                            <input type="text" name="client_id" value="${data[0]}" style="display: none">
                            <button class="btn btn-sm btn-primary" type="button" data-toggle="modal" data-target="#myModal" onclick="showClientDetails(${data[0]});">
                            <i class="fa fa-dot-circle-o"></i> Details</button>
                        </td>
                    </tr>`;
        });
        html = `
            <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                        <thead class="thead-light">
                            <tr>
                                <th scope="col">#</th>
                                <th scope="col">Domain</th>
                                <th scope="col">FQDN</th>
                                <th scope="col">Actions</th>
                            </tr>
                        </thead>
                        
                        <tbody>
                            ${html}
                        </tbody>
            </table>`;
        $("#client_table").html(html);
    });
}

function showClientDetails(client_id) {
    if (TRANSACTION_GRAPH != null) {
        // Old graph should be removed on modal load to prevent user from seeing the old graph when it is clicked
        TRANSACTION_GRAPH.destroy();
    }
    // Show modal
    $("#myTab li:first-child a").tab('show');
    // Get client id
    $('#form_1').find("textarea[name=client_id]").val(client_id)
    // Update remainig details
    var url = `/api/v1/global_user/ajax_clients?client_detail&client_id=${client_id}`;
    $.getJSON(url, function(json_data) {
        $.each(json_data.result.data , function(key,value) {
            $('#form_1').find(`textarea[name=${key}]`).val(value);
        });
    });
}

function tabGraphAction() {
    var url = `/api/v1/global_user/ajax_clients?show_graph&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        var sales_graph_ds = { 'amount': [], 'date': [], 'xAxisDate': [] }
        $.each(response.result.data, function (index, data) {
            sales_graph_ds['amount'].push(data[0]);
            sales_graph_ds['date'].push(data[1]);
            sales_graph_ds['xAxisDate'].push(new Date(data[1]).toLocaleDateString());
        });
        createGraph(sales_graph_ds);
    });
}

function tabCouponAction() {
    var url = `/api/v1/global_user/ajax_clients?coupons&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        var html = "";
        if(response.result.data.length) {
            $.each(response.result.data, function(_, row) {
                var html_row = "";
                $.each(row, function(_, col) {
                    html_row += `<td>${col}</td>`;
                });
                html += `<tr>${html_row}</tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Coupon Group Name</th>
                            <th>Group Code</th>
                            <th>Used Coupons</th>
                            <th>Active Coupons</th>
                            <th>Total Coupons Issued</th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>
                `;
        } else {
            html = '<b class="text-center text-danger">No coupons alloted</b>';
        }
        console.log(html);
        $('#tab_coupons').html(html);
    });
}

function createGraph(sales_graph_ds) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    // Showing graph initially makes the graph animation visible
    $('#tab_transaction').fadeIn(500);

    /*
    Also the width of graph has to be adjusted to prevent too much cluttering of points.
    And no need to explicitly set it when its smaller than screen resolution. This helps in 2 cases:
        1. Squeezing away the width when point are very low
        2. Prevents adding scrollbar when not required
    Regarding height we explicitly set it, to ensure a consistent look.
    */
    var points_area_constant = 10;
    var canvass_width = points_area_constant*sales_graph_ds['amount'].length;
    var container_width = $('#tab_transaction').width();
    if (canvass_width > container_width) {
        $('.canvasAreaWrapper').css('width', canvass_width);
    } else {
        // This is also important when graph is re-drawn, so that original bigger width can be reduced
        $('.canvasAreaWrapper').css('width', container_width);
    }
    // Explicit height setting
    $('.canvasAreaWrapper canvas').prop('height', 200);
    // Prepare chart
    var myLineChart = new Chart($('#tab_transaction canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [{
                "label": "Transaction amount",
                "data": sales_graph_ds['amount'],
                "fill": false,
                "borderColor": "rgb(75, 192, 192)",
                //"lineTension": 1,
                //cubicInterpolationMode: 'default',
                //"showLine": false
            }]
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: 'll h:mm a'
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    TRANSACTION_GRAPH = myLineChart;
}


//######## UTILITY FUNCTIONS #################################

function getCurrentClientId() {
    return $('#tab_deatils textarea[name=client_id]').val();
}

//############################################################