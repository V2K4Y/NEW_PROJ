"use strict";
window.onload = init();

function init() {
    pageLoadUpdates();
}

function pageLoadUpdates() {
    /*
    Updates the following:
        1. Settlement Relationship
        2. Revenue Graph
    */
    var url = "/api/v1/wl_admin/activity/ajax_revenue";
    $.getJSON(url, function (resp) {
        // Update current settlement relationship table
        var settlement_relationship_table = getSettlementRelationShipTable(JSON.parse(resp.result.data.settlement_relationship), false);
        $('#settlement_relationship .card-body').html(settlement_relationship_table);
        $('#settlement_relationship').fadeIn(500);
        // Update all revenue graph
        var sales_graph_ds = { 'amount': [], 'date': [] }
        $.each(resp.result.data.settlements, function(_, node) {
            sales_graph_ds['amount'].push(node[0]);
            sales_graph_ds['date'].push(node[1]);
        });
        $('#settlements_made').fadeIn(500);
        updateRevenueGraph(sales_graph_ds);
        // Update revenue dropdown
        updateRevenueDropdown(sales_graph_ds);
        // Update last earning amount
        $('#last_settlement_earning_amount').html(sales_graph_ds['amount'][0]);
        // Update the date for last earning amount
        $('#last_settlement_earning_date').html(showFormattedDate(sales_graph_ds['date'][0]));
    });
}


function updateRevenueDropdown(sales_graph_ds) {
    var html = "";
    $.each(sales_graph_ds['date'], function(_, date) {
        html += `<option value="${date}">${showFormattedDate(date)}</option>`;
    });
    $('#revenue_dropdown').html(html);
}

function updateRevenueGraph(sales_graph_ds) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */

    /*
    Also the width of graph has to be adjusted to prevent too much cluttering of points.
    And no need to explicitly set it when its smaller than screen resolution. This helps in 2 cases:
        1. Squeezing away the width when point are very low
        2. Prevents adding scrollbar when not required
    Regarding height we explicitly set it, to ensure a consistent look.
    */

    var points_area_constant = 10;
    var canvass_width = points_area_constant*sales_graph_ds['amount'].length;
    var container_width = $('#settlements_made .card-body').width();
    if (canvass_width > container_width) {
        $('.canvasAreaWrapper').css('width', canvass_width);
    } else {
        // This is also important when graph is re-drawn, so that original bigger width can be reduced
        $('.canvasAreaWrapper').css('width', container_width);
    }
    // Explicit height setting
    $('.canvasAreaWrapper canvas').prop('height', 240);

    /*
    Extra options:
        1. When the number of tick is 1, then too many points are plotted.
           In this case the max allowed tick is reduced to 5, to prevent cluttering with small step sizes on y-axis
    */
    var y_axis_maxTicksLimit = [{}];
    if (sales_graph_ds['amount'].length == 1) {
        y_axis_maxTicksLimit = [{
            type: 'linear',
            ticks: {
                maxTicksLimit: 5
            }
        }];
    }

    // Prepare chart
    new Chart($('#settlements_made canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [{
                "label": "Transaction amount",
                "data": sales_graph_ds['amount'],
                "fill": false,
                "borderColor": "rgb(75, 192, 192)",
                // "lineTension": 1,
                // cubicInterpolationMode: 'default',
                // "showLine": false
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
               yAxes: y_axis_maxTicksLimit
           },
           legend: {
                display: false
            },
           tooltips: {
               intersect: false
           },
           maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
       }
   });
}

function getRevenueBreakdown() {
    var date = $( "#revenue_dropdown option:selected" ).val();
    // Remove the ':' in the timezone part, i.e. +00:00 --> +0000 (pythin has a direct flag to read the latter part)
    var idx_colon = date.lastIndexOf(':');
    date = date.slice(0, idx_colon) + date.slice(idx_colon+1);
    // Encode to preserve the + sign in URI
    date = encodeURIComponent(date);
    var url = `/api/v1/wl_admin/activity/ajax_revenue?revenue_breakdown=1&date=${date}`;
    $.getJSON(url, function (resp) {
        var settlement_relationship = JSON.parse(resp.result.data['settlement_relationship']);
        var settlement_breakdown = JSON.parse(resp.result.data['settlement_breakdown']);
        var html = `
            <div class="text-center">
                <h5>
                    <span>Earnings for this period:</span>
                    <button class="btn btn-md mt-1" type="button">
                        <i class="fa fa-rupee"></i>&nbsp;<span>${resp.result.data.revenue}</span>
                    </button>
                    <div class="text-muted mt-1" style="font-size: 0.6em;">
                        &nbsp;received on <span id="last_settlement_earning_date">${showFormattedDate($("#revenue_dropdown option:selected" ).val())}</span>
                    </div>
                </h5>
            </div><br>
            `;
        // Get settlement relationship for that period
        html += getSettlementRelationShipTable(settlement_relationship, true);
        // Draw breakdown for that period
        html += getSettlementBreakdownTable(settlement_relationship, settlement_breakdown);
        $('#choosen_period_earning').html(html);
    });
}

function showFormattedDate(date) {
    var options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return (new Date(date + " UTC")).toLocaleDateString("en-US", options);
}

function getSettlementRelationShipTable(settlement_relationship, padding_after_settlement_relationship) {
    var html = "";
    if (settlement_relationship['model_code'] == 1) {
        var html = `
            <table class="table table-sm table-hover table-bordered text-center">
                <thead class="thead-light">
                    <tr>
                        <th colspan="2">Package Type 1<div class="small text-muted">Code: PT_1</div></th>
                    </tr>
                </thead>
                <thead>
                    <tr>
                        <th>Days</th>
                        <th>Base Price</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <th>30</th>
                        <th>${settlement_relationship['model_breakdown']['PT_1']['30']}</th>
                    </tr>
                    <tr>
                        <th>365</th>
                        <th>${settlement_relationship['model_breakdown']['PT_1']['365']}</th>
                    </tr>
                </tbody>
            </table>
            <table class="table table-sm table-hover table-bordered text-center">
                <thead class="thead-light">
                    <tr>
                        <th colspan="2">Package Type 2<div class="small text-muted">Code: PT_2</div></th>
                    </tr>
                </thead>
                <thead>
                    <tr>
                        <th>Days</th>
                        <th>Base Price</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <th>30</th>
                        <th>${settlement_relationship['model_breakdown']['PT_2']['30']}</th>
                    </tr>
                    <tr>
                        <th>365</th>
                        <th>${settlement_relationship['model_breakdown']['PT_2']['365']}</th>
                    </tr>
                </tbody>
            </table>`;
        // Without table responsiveness being on the outer div block, a table with 2 columns is not occupying 100% width of the parent container
        html = `<div class="table-responsive">${html}</div>`;
    } else if(settlement_relationship['model_code'] == 2) {
        var html = `
            <form class="form-horizontal">
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Revenue Share %</label>
                    <div class="col-md-9">
                        <input class="form-control" type="text" disabled="" placeholder=${settlement_relationship['model_breakdown']}>
                    </div>
                </div>
            </form>
        `;
    }
    // Wrapping in collapsible accordian
    html = `
        <div id="accordion_0_0" role="tablist">
            <div class="card ${padding_after_settlement_relationship ? '' : 'mb-0'}">
                <div class="card-header" role="tab">
                    <h5 class="mb-0">
                        <a data-toggle="collapse" href="#collapse_0_0" aria-expanded="false" aria-controls="collapse_0_0" class="collapsed">Settlement Relationship<span class="text-muted" style="font-size: 0.6em;">&nbsp;&nbsp;(click to expand)</span></a>
                    </h5>
                </div>
                <div class="collapse" id="collapse_0_0" role="tabpanel" data-parent="#accordion_0_0">
                    <div class="card-body">
                        ${html}
                    </div>
                </div>
            </div>
        </div>
        `
    return html;
}

function getSettlementBreakdownTable(settlement_relationship, settlement_breakdown) {
    var table_html = "";
    if(settlement_relationship['model_code'] == 1) {
        // Fixed price settlement
        var html = "";
        $.each(settlement_breakdown, function(_, node) {
            html += `
                <tr>
                    <td>${showFormattedDate(node[4])}</td>
                    <td class="text-muted">${node[0]}</td>
                    <td>${node[1]}</td>
                    <td>${node[2]}</td>
                    <td>${settlement_relationship['model_breakdown'][node[0]][node[1]]}</td>
                    <td>${node[3]}</td>
                </tr>
                `;
        });
        table_html = `
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center">
                <thead class="thead-light">
                    <tr>
                        <th>Date of purchase</th>
                        <th>Pack Type</th>
                        <th>Pack Duration</th>
                        <th>Amount</th>
                        <th>Base Price</th>
                        <th>My Revenue</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>`;
    } else if (settlement_relationship['model_code'] == 2) {
        // % based settlement
        var html = "";
        $.each(DS, function(_, node) {
            html += `
                <tr>
                    <td>
                        <div>${node[0]}</div>
                        <div class="small text-muted">${node[1]}</div>
                    </td>
                    <td>${node[2]}</td>
                    <td>${node[3]}</td>
                    <td>${node[4]}</td>
                </tr>`;
        });
        table_html = `
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center">
                <thead class="thead-light">
                    <tr>
                        <th>Date of purchase</th>
                        <th>Pack Type</th>
                        <th>Amount</th>
                        <th>My Revenue</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>`;
    }
    return table_html;
}
