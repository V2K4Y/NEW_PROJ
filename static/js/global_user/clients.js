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
                        <button class="btn btn-sm btn-primary" type="button" data-toggle="modal" data-target="#myModal" onclick="showClientDetails(this);">
                        <i class="fa fa-dot-circle-o"></i> Details</button>
                    </td>
                </tr>
            `;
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
        </table>
        `

        $("#client_table").html(html);
    });
}

function showClientDetails(handle) {
    
    $("#myTab li:first-child a").tab('show');

    var old_handle = $(handle).parent().parent();
    var client_id = old_handle.find("input[name=client_id]").val();
    $('#form_1').find("textarea[name=client_id]").val(client_id)

    var url = `/api/v1/global_user/ajax_clients?client_detail&client_id=${client_id}`;

    $.getJSON(url, function(json_data) {
        $.each(json_data.result.data , function(key,value) {
            $('#form_1').find(`textarea[name=${key}]`).val(value)
        });
    });
}

function showGraph(handle) {
    var client_id = $(handle).parent().parent().find("textarea[name=client_id]").val();
    var url = `/api/v1/global_user/ajax_clients?show_graph&client_id=${client_id}`

    var ajaxType = $.ajax({
        url: url,
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
    });
    ajaxType.done(function (response) {
        JSON_DATA = response;
        var sales_graph_ds = { 'amount': [], 'date': [], 'xAxisDate': [] }
        if (JSON_DATA.length) {
            $.each(JSON_DATA, function (index, data) {
                sales_graph_ds['amount'].push(data[0]);
                sales_graph_ds['date'].push(data[1]);
                sales_graph_ds['xAxisDate'].push(new Date(data[1]).toLocaleDateString());
            });
            createGraph(sales_graph_ds);
        }
        else {
            $('#transactions_graph').fadeIn(500);
            $("#graphDataAvailable").hide();
            $("#graphDataNotAvailable").show();
            $("#graphDataNotAvailable").html("<center>No transaction available</center>");
        }
    });
}

function createGraph(sales_graph_ds) {
    //printing sales_graph_ds in console for taking them in global_user panel visualisation
    // Showing graph initially makes the graph animation visible
    $('#transactions_graph').fadeIn(500);
    $("#graphDataAvailable").show();
    $("#graphDataNotAvailable").hide();
    if (TRANSACTION_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH.destroy();
    }
    // Also the width of graph has to be adjusted to prevent too much cluttering of points
    var points_area_constant = 10;
    $('.canvasAreaWrapper').css('width', points_area_constant*sales_graph_ds['amount'].length);
    // Prepare chart
    var myLineChart = new Chart($('#transactions_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [{
                "label": "Transaction amount",
                "data": sales_graph_ds['amount'],
                "fill": false,
                "borderColor": "rgb(153, 102, 255)",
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
                        autoSkipPadding: 90
                    }
                }],
            },
            tooltips: {
                intersect: false
            },
        }
    });
    TRANSACTION_GRAPH = myLineChart;
}