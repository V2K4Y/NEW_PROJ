"use strict";
var EDUGORILLA_RELATIONSHIP = null;
var OLD_MODEL2_SETTLEMENT_VALUE = -1;

window.onload = init();


function init() {
    getRestrictionsOnPackageOffering();
    $('#settlement_model_decision').fadeIn(500);
}

function getRestrictionsOnPackageOffering() {
    var url = "/api/v1/global_user/addClient?settlement_relationship=1";
    $.getJSON(url, function(resp) {
        var data = JSON.parse(resp.result.data);
        EDUGORILLA_RELATIONSHIP = data;
    });
}

function getSettlementModelInput() {
    var html = "";
    var client_model_code = parseInt($('#client_model_code option:selected').val());
    if(EDUGORILLA_RELATIONSHIP['model_code'] == 1) {
        if (client_model_code == 1) {
            html = getSettlementModel_1_Input();
        } else if (client_model_code == 2) {
            html = getSettlementModel_2_Input();
            // Optional animation for fun :)
            html += `<script>startSettlementModel_2_Animation();</script>`;
        }
    } else if(EDUGORILLA_RELATIONSHIP['model_code'] == 2) {
        if (client_model_code == 1) {
        } else if (client_model_code == 2) {
        }
    }
    html = `<hr class="my-4">${html}`;
    $('#settlement_model_input').html(html);
}

function getSettlementModel_1_Input() {
    var html = `
        <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
            <thead class="thead-light">
                <tr>
                    <th colspan="3">Package Type 1<div class="small text-muted">Code: PT_1</div></th>
                </tr>
            </thead>
            <thead>
                <tr>
                    <th>Days</th>
                    <th>Edugorilla Base Price</th>
                    <th>Client Base Price</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>30</td>
                    <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['30']}</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_30" min="${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['30']}" step="0.01">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                </tr>
                <tr>
                    <td>365</td>
                    <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['365']}</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_365" min="${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['365']}" step="0.01">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                </tr>
            </tbody>
        </table>
        <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
            <thead class="thead-light">
                <tr>
                    <th colspan="3">Package Type 2<div class="small text-muted">Code: PT_2</div></th>
                </tr>
            </thead>
            <thead>
                <tr>
                    <th>Days</th>
                    <th>Edugorilla Base Price</th>
                    <th>Client Base Price</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>30</td>
                    <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['30']}</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_30" min="${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['30']}" step="0.01">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                </tr>
                <tr>
                    <td>365</td>
                    <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['365']}</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_365" min="${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['365']}" step="0.01">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                </tr>
            </tbody>
        </table>`;
    return html;
}

function getSettlementModel_2_Input() {
    var html = `
        <div class="form-group row justify-content-center text-center animated fadeIn">
            <label class="col-lg-2 col-form-label"><strong>Revenue Share %</strong></label>
            <div class="col-md-6">
                <form>
                    <input class="form-control" type="number" min="1" id="settlement_model_2_val" onclick="updateSettlementModel_2_Estimate()" onkeyup="updateSettlementModel_2_Estimate()">
                    <input type="submit" style="display: none">
                </form>
                <script></script>
            </div>
        </div>
        <div id="settlement_model_2_estimate">
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                <thead class="thead-light">
                    <tr>
                        <th colspan="3">Package Type 1<div class="small text-muted">Code: PT_1</div></th>
                    </tr>
                </thead>
                <thead>
                    <tr>
                        <th>Days</th>
                        <th>Edugorilla Base Price</th>
                        <th>Minimum Base Price Restriction on Client</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>30</td>
                        <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['30']}</td>
                        <td id="PT_1_30"><span></span></td>
                    </tr>
                    <tr>
                        <td>365</td>
                        <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['365']}</td>
                        <td id="PT_1_365"><span></span></td>
                    </tr>
                </tbody>
            </table>
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                <thead class="thead-light">
                    <tr>
                        <th colspan="3">Package Type 2<div class="small text-muted">Code: PT_2</div></th>
                    </tr>
                </thead>
                <thead>
                    <tr>
                        <th>Days</th>
                        <th>Edugorilla Base Price</th>
                        <th>Minimum Base Price Restriction on Client</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>30</td>
                        <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['30']}</td>
                        <td id="PT_2_30"><span></span></td>
                    </tr>
                    <tr>
                        <td>365</td>
                        <td>${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['365']}</td>
                        <td id="PT_2_365"><span></span></td>
                    </tr>
                </tbody>
            </table>
        </div>
        `;
    return html;
}

function startSettlementModel_2_Animation() {
    $('#settlement_model_2_val').val(1).trigger('keyup');
    var timer = setInterval(function() {
        var curr_val = parseInt($('#settlement_model_2_val').val());
        $('#settlement_model_2_val').val(curr_val+1).trigger('keyup');
        if(curr_val+1 >= 4) {
            clearInterval(timer);
        }
    }, 1000);
}

function updateSettlementModel_2_Estimate() {
    var settlement_model_2_val = parseFloat($('#settlement_model_2_val').val());
    if(settlement_model_2_val == OLD_MODEL2_SETTLEMENT_VALUE) {
        // This helps to prevent animation when user clicks anywhere inside input except the arrows which will change the value
        return;
    }
    function estimateMinBasePrice(eg_bp) {
        // eg_bp    : edugorilla base price
        // sp       : settlement percent
        return Math.ceil(eg_bp/(1-settlement_model_2_val/100));
    }
    // No matter what you think, or how bad you judge me for below. This is absolutlely artistic, and I will not settle for anything less.
    var time_lag = 200;
    $('#PT_1_30 span').hide().html(estimateMinBasePrice(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['30'])).fadeIn(time_lag, function(){
        $('#PT_1_365 span').hide().html(estimateMinBasePrice(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['365'])).fadeIn(time_lag, function() {
            $('#PT_2_30 span').hide().html(estimateMinBasePrice(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['30'])).fadeIn(time_lag, function() {
                $('#PT_2_365 span').hide().html(estimateMinBasePrice(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['365'])).fadeIn(time_lag);
            });
        });
    });
    OLD_MODEL2_SETTLEMENT_VALUE = settlement_model_2_val;
}