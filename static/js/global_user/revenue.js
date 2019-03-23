"use strict";

window.onload = init();

function init() {
    var url = "/api/v1/global_user/revenue";
    $.getJSON (url, function(resp) {
        updateRelationShipCard(resp.result.data['revenue_settlement_relationship']);
        updatePreviousSettlementCard(resp.result.data['past_revenue_settlements']);
    });
}

function updateRelationShipCard(revenue_settlement_relationship) {
    revenue_settlement_relationship = JSON.parse(revenue_settlement_relationship);
    $('#edugorilla_settlement_relationship .card-body').html(drawClientRelationShipTable(revenue_settlement_relationship));
}

function updatePreviousSettlementCard(past_revenue_settlements) {
    // function optionValue(x) {
    //     var month = ("0" + (x.getMonth() + 1)).slice(-2);
    //     var year = x.getFullYear();
    //     return `${year}-${month}-01 00:00:00+00`;
    // }
    // date_created = new Date(date_created + " UTC");
    // var curr_date = new Date();
    // var html = "";
    // var options = { year: 'numeric', month: 'long' };
    // while(date_created < curr_date) {
    //     html += `<option value="0">${date_created.toLocaleDateString("en-US", options)}</option>`;
    //     date_created.setMonth(date_created.getMonth()+1);
    // }
    // $('#previous_settlements .card-body select').html(html);
}

function drawClientRelationShipTable(revenue_settlement_relationship) {
    var html = "";
    if (revenue_settlement_relationship['model_code'] == 1) {
        function sortOnKeys(dict) {
            // This function is to just make sure that pack types are listed in order (PT_1, PT_2, ...)
            var sorted = [];
            for(var key in dict) {
                sorted[sorted.length] = key;
            }
            sorted.sort();
            var tempDict = {};
            for(var i = 0; i < sorted.length; i++) {
                tempDict[sorted[i]] = dict[sorted[i]];
            }
            return tempDict;
        }
        revenue_settlement_relationship['model_breakdown'] = sortOnKeys(revenue_settlement_relationship['model_breakdown']);
        // For each table
        $.each(revenue_settlement_relationship['model_breakdown'], function(pack_type, packs) {
            // For each pack type
            var temp = "";
            $.each(packs, function(duration, base_val) {
                temp += `
                    <tr>
                        <td>${duration}</td>
                        <td>${base_val}</td>
                    </tr>`;
            });
            html += `
                <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                    <thead class="thead-light">
                        <tr>
                        <th colspan="2">Package Type ${pack_type.split('_')[1]}<div class="small text-muted">Code: ${pack_type}</div></th>
                        </tr>
                    </thead>
                    <thead>
                        <tr>
                            <th>Days</th>
                            <th>Base Price</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${temp}
                    </tbody>
                </table>
                `;
        });
    } else if(revenue_settlement_relationship['model_code'] == 2) {
        html = `
            <form class="form-horizontal">
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Revenue Share %</label>
                    <div class="col-md-9">
                        <input class="form-control" type="text" disabled="" placeholder=${revenue_settlement_relationship['model_breakdown']}>
                    </div>
                </div>
            </form>
        `;
    }
    return html;
}