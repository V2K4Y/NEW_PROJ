"use strict";

var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CURR_CARD = 0;                  // Used to number the collapsable item in each of the card

window.onload = init();

function init() {
    var url = "/api/v1/global_user/pending_settlements";
    $.getJSON (url, function(resp) {
        // Organize client settlement mode by client id as key
        var clients_meta_reformed = {};
        $.each(resp.result.data.clients_meta, function(_, node) {
            if (!(node[0] in clients_meta_reformed)) {
                clients_meta_reformed[node[0]] = {};
            }
            if(node[1] == 'settlement_relationship') {
                node[2] = JSON.parse(node[2]);
            }
            clients_meta_reformed[node[0]][node[1]] = node[2];
        });
        // Organize clients_sales_after_last_settlement by client id as key
        var clients_sales_after_last_settlement = {};
        $.each(resp.result.data.clients_sales_after_last_settlement, function(_, node) {
            if (!(node[0] in clients_sales_after_last_settlement)) {
                clients_sales_after_last_settlement[node[0]] = [];
            }
            clients_sales_after_last_settlement[node[0]].push({
                'pack_id': node[1],
                'validity': node[2],
                'amount': node[3],
                'date': new Date(node[4] + " UTC")
            });
        });

        // Sort all the sales by date for each client (not doing at server side, as its already doing the UNION among all clients)
        $.each(clients_sales_after_last_settlement, function(_, sales) {
            sales.sort(function(a, b) {
                if(a['date'] > b['date']) {
                    return -1;
                } else if (a['date'] < b['date']) {
                    return 1;
                } else {
                    return 0;
                }
            })
        });

        // Calculate pending amounts
        var prestigious_packages = [937, 939, 941, 938, 940, 942];
        $.each(clients_sales_after_last_settlement, function(client_id, sales) {
            var settlement_relationship = clients_meta_reformed[client_id]['settlement_relationship'];
            if(settlement_relationship['model_code'] == 1) {
                // Base value settlement
                var is_prestigious = false, client_base_price = null, total = 0;
                var DS = []
                $.each(sales, function(_, node) {
                    is_prestigious = (prestigious_packages.indexOf(node['pack_id']) == -1) ? false:true;
                    client_base_price = settlement_relationship['model_breakdown'][(is_prestigious) ? 'PT_1':'PT_2'][node['validity']];
                    if (client_base_price == undefined) {
                        // This happened when the non-standard old packages that didn't belong to the 1 month or 12 month type existed
                        // They will eventually be deleted, hence this is just to make it fail-proof.
                        return;
                    }
                    DS.push([
                        showFormattedDate(node['date']),
                        getTimeDifference(node['date']),
                        is_prestigious ? 'PT_1' : 'PT_2',
                        node['validity'],
                        node['amount'],
                        client_base_price,
                        node['amount'] - client_base_price
                    ])
                    total += node['amount'] - client_base_price;
                });
                // Draw card
                wrapInCard(clients_meta_reformed[client_id], total, DS);
            } else if(settlement_relationship['model_code'] == 2) {
                var is_prestigious = false, total = 0
                var DS = [];
                $.each(sales, function(_, node) {
                    is_prestigious = (prestigious_packages.indexOf(node['pack_id']) == -1) ? false:true;
                    DS.push([
                        showFormattedDate(node['date']),
                        getTimeDifference(node['date']),
                        is_prestigious ? 'Package Type 1 (Prestigious)' : 'Package Type 2 (Non-Prestigious)',
                        node['validity'],
                        node['amount'],
                        node['amount'] * settlement_relationship['model_breakdown'] * 0.01
                    ])
                    total += node['amount'] * settlement_relationship['model_breakdown'] * 0.01;
                });
                // Draw card
                wrapInCard(clients_meta_reformed[client_id], total, DS);
            } else {
                alert("Error: Invalid Code");
            }
        });
    });
}

function wrapInCard(client_meta, total, DS) {
    // Create settlement breakdown table
    var table_html = "";
    if(client_meta['settlement_relationship']['model_code'] == 1) {
        // Fixed price settlement
        var html = "";
        $.each(DS, function(_, node) {
            html += `
                <tr>
                    <td>
                        <div>${node[0]}</div>
                        <div class="small text-muted">${node[1]}</div>
                    </td>
                    <td class="text-muted">${node[2]}</td>
                    <td>${node[3]}</td>
                    <td>${node[4]}</td>
                    <td>${node[5]}</td>
                    <td>${node[6]}</td>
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
                        <th>Client Revenue</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>`;
    } else if (client_meta['settlement_relationship']['model_code'] == 2) {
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
                    <td>${node[5]}</td>
                </tr>`;
        });
        table_html = `
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center">
                <thead class="thead-light">
                    <tr>
                        <th>Date of purchase</th>
                        <th>Pack Type</th>
                        <th>Pack Duration</th>
                        <th>Amount</th>
                        <th>Client Revenue</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>`;
    }
    // Create card
    var card_html = `
        <div class="card">
            <div class="card-header">
                <strong>${client_meta['name_brand']}</strong>
            </div>
            <div class="card-body">
                <div id="accordion_0_${CURR_CARD}" role="tablist">
                    <div class="card">
                        <div class="card-header" role="tab">
                            <h5 class="mb-0">
                                <a data-toggle="collapse" href="#collapse_0_${CURR_CARD}" aria-expanded="false" aria-controls="collapse_0_${CURR_CARD}" class="collapsed">Settlement Relationship<span class="text-muted" style="font-size: 0.6em;">&nbsp;&nbsp;(click to expand)</span></a>
                            </h5>
                        </div>
                        <div class="collapse" id="collapse_0_${CURR_CARD}" role="tabpanel" data-parent="#accordion_0_${CURR_CARD}">
                            <div class="card-body">
                                ${drawClientRelationShipTable(client_meta['settlement_relationship'])}
                            </div>
                        </div>
                    </div>
                </div>
                <div id="accordion_1_${CURR_CARD}" role="tablist">
                    <div class="card">
                        <div class="card-header" role="tab">
                            <h5 class="mb-0">
                                <a data-toggle="collapse" href="#collapse_1_${CURR_CARD}" aria-expanded="false" aria-controls="collapse_1_${CURR_CARD}" class="collapsed">Pending Settlement Breakdown<span class="text-muted" style="font-size: 0.6em;">&nbsp;&nbsp;(click to expand)</span></a>
                            </h5>
                        </div>
                        <div class="collapse" id="collapse_1_${CURR_CARD}" role="tabpanel" data-parent="#accordion_1_${CURR_CARD}">
                            <div class="card-body">
                                ${table_html}
                            </div>
                        </div>
                    </div>
                </div>
                <div class="text-center">
                    <h5>
                        Total amount to transfer:&nbsp;
                        <button class="btn btn-md" type="button">
                            <i class="fa fa-rupee"></i>&nbsp;${total}
                        </button>
                    </h5>
                </div>
            </div>
        </div>`;
    $('#data_area').append(card_html);
    CURR_CARD += 1;
}

function showFormattedDate(date) {
    var options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    var difference_ms = (new Date()).getTime() - date.getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    }
}

function drawClientRelationShipTable(settlement_relationship) {
    if (settlement_relationship['model_code'] == 1) {
        var html = `
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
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
                        <td>30</td>
                        <td>${settlement_relationship['model_breakdown']['PT_1']['30']}</td>
                    </tr>
                    <tr>
                        <td>365</td>
                        <td>${settlement_relationship['model_breakdown']['PT_1']['365']}</td>
                    </tr>
                </tbody>
            </table>
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                <thead class="thead-light">
                    <tr>
                        <th colspan="2">Package Type 2<div class="small text-muted">Code: PT_2</div></th>
                    </tr>
                </thead>
                <thead>
                    <tr>
                        <td>Days</td>
                        <td>Base Price</td>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>30</td>
                        <td>${settlement_relationship['model_breakdown']['PT_2']['30']}</td>
                    </tr>
                    <tr>
                        <td>365</td>
                        <td>${settlement_relationship['model_breakdown']['PT_2']['365']}</td>
                    </tr>
                </tbody>
            </table>`;
        return html;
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
        return html;
    }
}