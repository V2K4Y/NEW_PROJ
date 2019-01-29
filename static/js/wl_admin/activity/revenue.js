"use strict";
window.onload = init();

function init() {
    updateSettlementRelationship();
    updateSettlements();
}

function updateSettlementRelationship() {
    var url = "/api/v1/wl_admin/activity/ajax_revenue?settlement_relationship=1";
    $.getJSON(url, function (resp) {
        var data = JSON.parse(resp.result.data);
        if (data['model_code'] == 1) {
            var html = `
                <table class="table table-sm table-responsive-sm table-hover table-bordered text-center">
                    <thead class="thead-light">
                        <tr>
                            <th colspan="2">Package Type 1 (Prestigious)</th>
                        </tr>
                    </thead>
                    <thead>
                        <tr>
                            <th>Month</th>
                            <th>Base Price</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th>1</th>
                            <th>${data['model_breakdown']['prest']['30']}</th>
                        </tr>
                        <tr>
                            <th>12</th>
                            <th>${data['model_breakdown']['prest']['365']}</th>
                        </tr>
                    </tbody>
                </table>
                <table class="table table-sm table-responsive-sm table-hover table-bordered text-center">
                    <thead class="thead-light">
                        <tr>
                            <th colspan="2">Package Type 2 (Non-Prestigious)</th>
                        </tr>
                    </thead>
                    <thead>
                        <tr>
                            <th>Month</th>
                            <th>Base Price</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th>1</th>
                            <th>${data['model_breakdown']['non_prest']['30']}</th>
                        </tr>
                        <tr>
                            <th>12</th>
                            <th>${data['model_breakdown']['non_prest']['365']}</th>
                        </tr>
                    </tbody>
                </table>`;
            $('#settlement_relationship .card-body').html(html);
        } else if(data['model_code'] == 2) {
            var html = `
                <form class="form-horizontal">
                    <div class="form-group row">
                        <label class="col-md-3 col-form-label">Revenue Share %</label>
                        <div class="col-md-9">
                            <input class="form-control" type="text" disabled="" placeholder=${data['model_breakdown']}>
                        </div>
                    </div>
                </form>
            `;
            $('#settlement_relationship .card-body').html(html);
        }
        $('#settlement_relationship').fadeIn(500);
    });
}

function updateSettlements(datetime) {
    if(datetime == null) {
        datetime = `${("0" + ((new Date()).getMonth() + 1)).slice(-2)},${(new Date()).getFullYear()}`;
    }
    console.log('>>', datetime);
    var url = `/api/v1/wl_admin/activity/ajax_revenue?settlements_made=1&datetime=${datetime}`;
    $.getJSON(url, function (resp) {
        $('#settlements_made').fadeIn(500);
    });
}