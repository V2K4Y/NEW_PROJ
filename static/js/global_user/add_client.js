"use strict";
var EDUGORILLA_RELATIONSHIP = null;
var OLD_EG1_AF2_SETTLEMENT_VALUE = -1;
var OLD_EG2_AF1_BASE_VALUE = {
    'PT_1_30': null,
    'PT_1_365': null,
    'PT_2_30': null,
    'PT_2_365': null
};

window.onload = init();


function init() {
    pageLoadUpdates();
}

function pageLoadUpdates() {
    var url = "/api/v1/global_user/addClient?settlement_relationship=1";
    $.getJSON(url, function(resp) {
        var data = JSON.parse(resp.result.data);
        EDUGORILLA_RELATIONSHIP = data;
        $('#edugorilla_settlement_relationship .card-body').html(getSettlementRelationShipTable(EDUGORILLA_RELATIONSHIP));
        $('#edugorilla_settlement_relationship').fadeIn(500);
        $('#settlement_model_decision').fadeIn(500);
        $('#client_details').fadeIn(500);
    });
}

function getSettlementModelInput() {
    var html = "";
    var client_model_code = parseInt($('#client_model_code option:selected').val());
    if(EDUGORILLA_RELATIONSHIP['model_code'] == 1) {
        if (client_model_code == 1) {
            html = getSettlementModel_EG1_AF1_Input();
        } else if (client_model_code == 2) {
            html = getSettlementModel_EG1_AF2_Input();
            // Optional animation for fun :)
            html += `<script>startSettlementModel_EG1_AF2_Animation();</script>`;
        }
    } else if(EDUGORILLA_RELATIONSHIP['model_code'] == 2) {
        if (client_model_code == 1) {
            html = getSettlementModel_EG2_AF1_Input();
        } else if (client_model_code == 2) {
            html = getSettlementModel_EG2_AF2_Input();
        }
    }
    html = `<hr class="my-4">${html}`;
    $('#settlement_model_input').html(html);
}


// *************************************************************************************************************************************//
// *************************************************************************************************************************************//


function getSettlementModel_EG1_AF1_Input() {
    // EG <--> AF   : Model 1
    // AF <--> CL   : Model 1
    var html = `
        <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
            <thead class="thead-light">
                <tr>
                    <th colspan="3">Package Type 1<div class="small text-muted">Code: PT_1</div></th>
                </tr>
            </thead>
            <thead>
                <tr>
                    <th class="align-middle">Days</th>
                    <th>
                        <div>Minimum Base Price</div>
                        <div class="small text-muted text-center">Minimum base price to maintain with client</div>
                    </th>
                    <th class="align-middle">Base Price</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td class="align-middle">30</td>
                    <td class="align-middle">${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['30']}</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_30" min="${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['30']}" step="0.01">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                </tr>
                <tr>
                    <td class="align-middle">365</td>
                    <td class="align-middle">${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['365']}</td>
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
                    <th class="align-middle">Days</th>
                    <th>
                        <div>Minimum Base Price</div>
                        <div class="small text-muted text-center">Minimum base price to maintain with client</div>
                    </th>
                    <th class="align-middle">Base Price</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td class="align-middle">30</td>
                    <td class="align-middle">${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['30']}</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_30" min="${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['30']}" step="0.01">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                </tr>
                <tr>
                    <td class="align-middle">365</td>
                    <td class="align-middle">${EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['365']}</td>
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

function getSettlementModel_EG1_AF2_Input() {
    // EG <--> AF   : Model 1
    // AF <--> CL   : Model 2
    var html = `
        <div class="form-group row justify-content-center text-center animated fadeIn">
            <label class="col-lg-2 col-form-label">
                <div><strong>Revenue Share %</strong></div>
                <div class="small text-muted text-center">Percentage of selling price given to client</div>
            </label>
            <div class="col-md-6">
                <form>
                    <input class="form-control" type="number" min="1" id="settlement_model_2_val" onclick="estimate_EG1_AF2_Client_MinBasePrice()" onkeyup="estimate_EG1_AF2_Client_MinBasePrice()">
                    <input type="submit" style="display: none">
                </form>
                <script></script>
            </div>
        </div>
        <div id="settlement_model_2_estimate">
            <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                <thead class="thead-light">
                    <tr>
                        <th colspan="2">Package Type 1<div class="small text-muted">Code: PT_1</div></th>
                    </tr>
                </thead>
                <thead>
                    <tr>
                        <th class="align-middle">Days</th>
                        <th>
                            <div>Min Client Selling Price</div>
                            <div class="small text-muted text-center">Minimum selling price that client must have</div>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>30</td>
                        <td id="PT_1_30"><span></span></td>
                    </tr>
                    <tr>
                        <td>365</td>
                        <td id="PT_1_365"><span></span></td>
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
                        <th class="align-middle">Days</th>
                        <th>
                            <div>Min Client Selling Price</div>
                            <div class="small text-muted text-center">Minimum selling price that client must have</div>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>30</td>
                        <td id="PT_2_30"><span></span></td>
                    </tr>
                    <tr>
                        <td>365</td>
                        <td id="PT_2_365"><span></span></td>
                    </tr>
                </tbody>
            </table>
        </div>
        `;
    return html;
}

function startSettlementModel_EG1_AF2_Animation() {
    $('#settlement_model_2_val').val(1).trigger('keyup');
    var timer = setInterval(function() {
        var curr_val = parseInt($('#settlement_model_2_val').val());
        $('#settlement_model_2_val').val(curr_val+1).trigger('keyup');
        if(curr_val+1 >= 4) {
            clearInterval(timer);
        }
    }, 1000);
}

function estimate_EG1_AF2_Client_MinBasePrice() {
    var settlement_model_2_val = parseFloat($('#settlement_model_2_val').val());
    if(settlement_model_2_val == OLD_EG1_AF2_SETTLEMENT_VALUE) {
        // This helps to prevent animation when user clicks anywhere inside input except the arrows which will change the value
        return;
    }
    function estimate(eg_bp) {
        // eg_bp    : edugorilla base price
        // sp       : settlement percent
        return Math.ceil(eg_bp/(1-settlement_model_2_val/100));
    }
    // No matter what you think, or how bad you judge me for below. This is absolutlely artistic, and I will not settle for anything less.
    var time_lag = 200;
    $('#PT_1_30 span').hide().html(estimate(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['30'])).fadeIn(time_lag, function(){
        $('#PT_1_365 span').hide().html(estimate(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_1']['365'])).fadeIn(time_lag, function() {
            $('#PT_2_30 span').hide().html(estimate(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['30'])).fadeIn(time_lag, function() {
                $('#PT_2_365 span').hide().html(estimate(EDUGORILLA_RELATIONSHIP['model_breakdown']['PT_2']['365'])).fadeIn(time_lag);
            });
        });
    });
    OLD_EG1_AF2_SETTLEMENT_VALUE = settlement_model_2_val;
}


// *************************************************************************************************************************************//
// *************************************************************************************************************************************//


function getSettlementModel_EG2_AF1_Input() {
    // EG <--> AF   : Model 2
    // AF <--> CL   : Model 1 
    var html = `
        <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
            <thead class="thead-light">
                <tr>
                    <th colspan="3">Package Type 1<div class="small text-muted">Code: PT_1</div></th>
                </tr>
            </thead>
            <thead>
                <tr>
                    <th class="align-middle">Days</th>
                    <th class="align-middle">Base Price</th>
                    <th>
                        <div>Max Client Selling Price Possible</div>
                        <div class="small text-muted text-center">Maximum selling price that client can have</div>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td class="align-middle">30</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_30" step="0.01" onclick="estimate_EG2_AF1_Max_SellingPrice(this)" onkeyup="estimate_EG2_AF1_Max_SellingPrice(this)">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                    <td id="PT_1_30" class="align-middle"><span></span></td>
                </tr>
                <tr>
                    <td class="align-middle">365</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_1_365" step="0.01" onclick="estimate_EG2_AF1_Max_SellingPrice(this)" onkeyup="estimate_EG2_AF1_Max_SellingPrice(this)">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                    <td id="PT_1_365" class="align-middle"><span></span></td>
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
                    <th class="align-middle">Days</th>
                    <th class="align-middle">Base Price</th>
                    <th>
                        <div>Max Client Selling Price Possible</div>
                        <div class="small text-muted text-center">Maximum selling price that client can have</div>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td class="align-middle">30</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_2_30" step="0.01" onclick="estimate_EG2_AF1_Max_SellingPrice(this)" onkeyup="estimate_EG2_AF1_Max_SellingPrice(this)">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                    <td id="PT_2_30" class="align-middle"><span></span></td>
                </tr>
                <tr>
                    <td class="align-middle">365</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="PT_2_365" step="0.01" onclick="estimate_EG2_AF1_Max_SellingPrice(this)" onkeyup="estimate_EG2_AF1_Max_SellingPrice(this)">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                    <td id="PT_2_365" class="align-middle"><span></span></td>
                </tr>
            </tbody>
        </table>`;
    return html;
}

function estimate_EG2_AF1_Max_SellingPrice(obj) {
    var id = obj.name, curr_val=obj.value;
    if(OLD_EG2_AF1_BASE_VALUE[id] == curr_val) {
        return;
    }
    function estimate() {
        return Math.floor(curr_val/(1-EDUGORILLA_RELATIONSHIP['model_breakdown']/100));
    }
    // No matter what you think, or how bad you judge me for below. This is absolutlely artistic, and I will not settle for anything less.
    var time_lag = 200;
    $(`#${id} span`).hide().html(estimate()).fadeIn(time_lag);
    OLD_EG2_AF1_BASE_VALUE[id] = curr_val;
}


function getSettlementModel_EG2_AF2_Input() {
    // EG <--> AF   : Model 2
    // AF <--> CL   : Model 2 

    function estimate() {
        return EDUGORILLA_RELATIONSHIP['model_breakdown'];
    }

    var html = `
        <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
            <thead>
                <tr>
                    <th>
                        <div>Max Client Revenue Share %</div>
                        <div class="small text-muted text-center">Max percentage of selling price offerable</div>
                    </th>
                    <th>
                        <div>Client Revenue Share %</div>
                        <div class="small text-muted text-center">Percentage of selling price given to client</div>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td class="align-middle">${estimate()}</td>
                    <td style="min-width: 100px;">
                        <form>
                            <input class="form-control" type="number" name="input_EG2_AF2" step="0.01" max="${estimate()}" onclick="estimate_EG2_AF1_Max_SellingPrice(this)" onkeyup="estimate_EG2_AF1_Max_SellingPrice(this)">
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                </tr>
            </tbody>
        </table>`;
    return html;
}


// *************************************************************************************************************************************//
// *************************************************************************************************************************************//
// General static utility functions


function getSettlementRelationShipTable(settlement_relationship) {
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
                <div class="form-group row justify-content-center text-center">
                    <label class="col-lg-2 col-form-label">
                        <div><strong>Revenue Share %</strong></div>
                        <div class="small text-muted">Percentage of selling price I receive from EduGorilla</div>
                    </label>
                    <div class="col-md-6">
                        <input class="form-control" type="text" disabled="" placeholder=${settlement_relationship['model_breakdown']}>
                    </div>
                </div>
            </form>
        `;
    }
    // Wrapping in collapsible accordian
    html = `
        <div id="accordion_0_0" role="tablist">
            <div class="card mb-0">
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