"use strict";
var EDUGORILLA_AFFILIATE_RELATIONSHIP = null;
var REVENUE_RELATIONSHIP_TYPES = {};

window.onload = init();

function init() {
    updateAffiliateRelationshipCard();
    updateClientRelationshipCard();
}

function updateAffiliateRelationshipCard() {
    let url = "/api/v1/global_user/addClient?action=get_current_affiliate_relationship";
    $.getJSON(url, function(resp) {
        EDUGORILLA_AFFILIATE_RELATIONSHIP = JSON.parse(resp.result.data);
        if(EDUGORILLA_AFFILIATE_RELATIONSHIP.model_code == 1) {
            EDUGORILLA_AFFILIATE_RELATIONSHIP['model_breakdown'] = sortObjectByKey(EDUGORILLA_AFFILIATE_RELATIONSHIP['model_breakdown']);
        }
        $('#card_edugorilla_affiliate_relationship .card-body').html(getSettlementRelationShipTable(EDUGORILLA_AFFILIATE_RELATIONSHIP));
        $('#card_edugorilla_affiliate_relationship').fadeIn(500);
    });
}

function updateClientRelationshipCard() {
    let url = "/api/v1/global_user/addClient?action=get_relationship_types";
    $.getJSON(url, function(resp) {
        $.each(resp.result.data, function(_, node) {
            REVENUE_RELATIONSHIP_TYPES[node['model_code']] = node['model_breakdown']
        });
    });
    $('#card_affiliate_client_relationship').fadeIn(500);
    $('#client_details').fadeIn(500);
}


function onChangeUpdateElementsInCurrentRow(html_obj, update_immediately=false) {
    /*
    Arguments:
        1. html_obj
            This javascript object used to get the handle of the row in table that needs to be updated.
            In case it's "null", we update all the rows in the table. Table handle is obtained using the "af_cl_mode" and EDUGORILLA_AFFILIATE_RELATIONSHIP

        2. update_immediately
            This is to indicate that we want to overwrite values immediately.

    Commonly used variable pattern idea:
        • eg_af_mode - EduGorilla Affiliate Revenue settlement mode
        • af_cl_mode - Affiliate Client Revenue settlement mode
    */ 
    let af_cl_mode = parseInt($('#client_model_code option:selected').val());
    let set_timeout_lag = update_immediately ? 0 : 4000;

    if (EDUGORILLA_AFFILIATE_RELATIONSHIP['model_code'] == 1) {
        if(af_cl_mode == 1) {
            function singleRowUpdater(tr_handle) {
                let min_base_price = parseFloat(tr_handle.find('.min_base_price').text());
                let curr_base_price = parseFloat(tr_handle.find('.curr_base_price').val()) || 0;
                let client_selling_price = parseFloat(tr_handle.find('.client_selling_price').val()) || 0;
                let affiliate_profit = round2DecimalPlaces(curr_base_price - min_base_price);
                let client_profit = round2DecimalPlaces(client_selling_price - curr_base_price);
                let edugorilla_profit = round2DecimalPlaces(client_selling_price - client_profit - affiliate_profit);
                tr_handle.find('.affiliate_profit').html(affiliate_profit);
                tr_handle.find('.client_profit').html(client_profit);
                tr_handle.find('.edugorilla_profit').html(edugorilla_profit);

                // Callback checks
                if(curr_base_price < min_base_price) {
                    setTimeout(function() {
                        let min_base_price = parseFloat(tr_handle.find('.min_base_price').text()) || 0;
                        let curr_base_price = parseFloat(tr_handle.find('.curr_base_price').val()) || 0;
                        if(curr_base_price < min_base_price) {
                            if(!update_immediately) {
                                generateAlert(false, `Base price cannot be less than ${min_base_price} for this item`);
                            }
                            tr_handle.find('.curr_base_price').val(min_base_price);
                            onChangeUpdateElementsInCurrentRow(html_obj);
                        }
                    }, set_timeout_lag);
                }
                if(client_selling_price < curr_base_price) {
                    setTimeout(function() {
                        let curr_base_price = parseFloat(tr_handle.find('.curr_base_price').val()) || 0;
                        let client_selling_price = parseFloat(tr_handle.find('.client_selling_price').val()) || 0;
                        if(client_selling_price < curr_base_price) {
                            if(!update_immediately) {
                                generateAlert(false, `Selling price cannot be less than ${curr_base_price} for this item`);
                            }
                            tr_handle.find('.client_selling_price').val(curr_base_price);
                            onChangeUpdateElementsInCurrentRow(html_obj);
                        }
                    }, set_timeout_lag);
                }
            }
            if(html_obj == null) {
                // This is the case when control comes on updating the global Revenue Share %. Hence the "html_obj" is null indicatig that all the rows should be updated.
                $.each($('tr.eg_1_af1'), function(_, node) {
                    singleRowUpdater($(node));
                });
            } else {
                // This is the case when control comes after single row is updated.
                let tr_handle = $(html_obj).closest('tr');
                singleRowUpdater(tr_handle);
            }
        }
        else if (af_cl_mode == 2) {
            function singleRowUpdater(tr_handle) {
                let settlement_model_2_val = parseFloat($('#settlement_model_2_val').val());
                $('.af_cl_revenue_share_percent').html(settlement_model_2_val);
                let eg_bp = parseFloat($(tr_handle).attr('eg_base_price'));
                let min_selling_price = Math.ceil(eg_bp/(1-settlement_model_2_val*0.01));
                let client_selling_price = parseFloat(tr_handle.find('.client_selling_price').val()) || 0;
                let client_profit = round2DecimalPlaces(client_selling_price*settlement_model_2_val*0.01);
                let affiliate_profit = round2DecimalPlaces(client_selling_price - eg_bp - client_profit);
                let edugorilla_profit = round2DecimalPlaces(client_selling_price - client_profit - affiliate_profit);
                tr_handle.find('.min_selling_price').html(min_selling_price);
                tr_handle.find('.client_selling_price').attr('min', min_selling_price);
                tr_handle.find('.affiliate_profit').html(affiliate_profit);
                tr_handle.find('.client_profit').html(client_profit);
                tr_handle.find('.edugorilla_profit').html(edugorilla_profit);
                // Callback checks
                if(client_selling_price < min_selling_price) {
                    setTimeout(function() {
                        let min_selling_price = Math.ceil(eg_bp/(1-settlement_model_2_val*0.01));
                        let client_selling_price = parseFloat(tr_handle.find('.client_selling_price').val()) || 0;
                        if(client_selling_price < min_selling_price) {
                            if(!update_immediately) {
                                generateAlert(false, `Selling price cannot be less than ${min_selling_price} for this item`);
                            }
                            tr_handle.find('.client_selling_price').val(min_selling_price);
                            onChangeUpdateElementsInCurrentRow(tr_handle[0]);
                        }
                    }, set_timeout_lag);
                }
            }
            if(html_obj == null) {
                // This is the case when control comes on updating the global Revenue Share %. Hence the "html_obj" is null indicatig that all the rows should be updated.
                $.each($('tr.eg_1_af2'), function(_, node) {
                    singleRowUpdater($(node));
                });
            } else {
                // This is the case when control comes after single row is updated.
                let tr_handle = $(html_obj).closest('tr');
                singleRowUpdater(tr_handle);
            }
        }
    }
    else if (EDUGORILLA_AFFILIATE_RELATIONSHIP['model_code'] == 2) {
        if (af_cl_mode == 1) {
            function singleRowUpdater(tr_handle) {
                let min_base_price = parseFloat(tr_handle.find('.curr_base_price').attr('min'));
                let curr_base_price = parseFloat(tr_handle.find('.curr_base_price').val()) || 0;
                let max_selling_price = round2DecimalPlaces(100*curr_base_price/aff_revenue_share);
                let client_selling_price = parseFloat(tr_handle.find('.client_selling_price').val()) || 0;
                let affiliate_profit = round2DecimalPlaces(client_selling_price*aff_revenue_share/100);
                let client_profit = round2DecimalPlaces(client_selling_price - curr_base_price);
                let edugorilla_profit = round2DecimalPlaces(client_selling_price - affiliate_profit - client_profit);
                tr_handle.find('.max_selling_price').html(max_selling_price);
                tr_handle.find('.client_selling_price').val(client_selling_price);
                tr_handle.find('.affiliate_profit').html(affiliate_profit);
                tr_handle.find('.client_profit').html(client_profit);
                tr_handle.find('.edugorilla_profit').html(edugorilla_profit);

                // Callback checks
                if(curr_base_price < min_base_price) {
                    setTimeout(function() {
                        let curr_base_price = parseFloat(tr_handle.find('.curr_base_price').val());
                        let min_base_price = parseFloat(tr_handle.find('.curr_base_price').attr('min'));
                        if(curr_base_price < min_base_price) {
                            if(!update_immediately) {
                                generateAlert(false, `Base price cannot be less than ${min_base_price} for this item`);
                            }
                            tr_handle.find('.curr_base_price').val(min_base_price);
                            onChangeUpdateElementsInCurrentRow(html_obj, true);
                        }
                    }, set_timeout_lag);
                }
                if(client_selling_price < curr_base_price) {
                    setTimeout(function() {
                        let client_selling_price = parseFloat(tr_handle.find('.client_selling_price').val());
                        let curr_base_price = parseFloat(tr_handle.find('.curr_base_price').val());
                        if(client_selling_price < curr_base_price) {
                            if(!update_immediately) {
                                generateAlert(false, `Selling price cannot be less than ${curr_base_price} for this item`);
                            }
                            tr_handle.find('.client_selling_price').val(curr_base_price);
                            onChangeUpdateElementsInCurrentRow(html_obj, false);
                        }
                    }, set_timeout_lag);
                }
                if(client_selling_price >= max_selling_price) {
                    setTimeout(function() {
                        let client_selling_price = parseFloat(tr_handle.find('.client_selling_price').val());
                        let max_selling_price = parseFloat(tr_handle.find('.max_selling_price').html());
                        if(client_selling_price >= max_selling_price) {
                            if(!update_immediately) {
                                generateAlert(false, `Selling price cannot be more than ${max_selling_price} for this item`);
                            }
                            tr_handle.find('.client_selling_price').val(max_selling_price-1);
                            onChangeUpdateElementsInCurrentRow(html_obj, false);
                        }
                    }, set_timeout_lag);
                }
            }
            let aff_revenue_share = EDUGORILLA_AFFILIATE_RELATIONSHIP['model_breakdown'];
            if(html_obj == null) {
                $.each(REVENUE_RELATIONSHIP_TYPES[1], function(pack_type, node_pack_type) {
                    $.each(node_pack_type, function(validity, base_price) {
                        let tr_handle = $(`#eg_2_af2_${pack_type}_${validity}`);
                        singleRowUpdater(tr_handle);
                    });
                });
            } else {
                let tr_handle = $(html_obj).closest('tr');
                singleRowUpdater(tr_handle);
            }
        }
        else if (af_cl_mode == 2) {
            let tr_handle = $(html_obj).closest('tr');
            let max_client_revenue_share_percent = parseFloat(tr_handle.find('.client_revenue_share_percent').attr('max'));
            let client_revenue_share_percent = parseFloat(tr_handle.find('.client_revenue_share_percent').val());

            // Callback checks
            if(client_revenue_share_percent > max_client_revenue_share_percent) {
                setTimeout(function() {
                    let client_revenue_share_percent = parseFloat(tr_handle.find('.client_revenue_share_percent').val());
                    let max_client_revenue_share_percent = parseFloat(tr_handle.find('.client_revenue_share_percent').attr('max'));
                    if(client_revenue_share_percent > max_client_revenue_share_percent) {
                        tr_handle.find('.client_revenue_share_percent').val(max_client_revenue_share_percent);
                        generateAlert(false, `Percentage revenue share cannot be mpre than ${max_client_revenue_share_percent}`);
                    }
                }, set_timeout_lag);
            }
        }
    }
}


function getSettlementModelInput() {
    function getSettlementModelInput_EG1_AF1() {
        // EG <--> AF   : Model 1
        // AF <--> CL   : Model 1

        let html = '', step_increase=10;
        $.each(REVENUE_RELATIONSHIP_TYPES[1], function(pack_type, node_pack_type) {
            let table_html = '';
            $.each(node_pack_type, function(validity, base_price) {
                table_html += `
                    <tr class="eg_1_af1">
                        <td>${validity}</td>
                        <td class="min_base_price">${base_price}</td>
                        <td style="min-width: 100px;">
                            <form>
                                <input class="form-control curr_base_price" type="number" name="${pack_type}_${validity}" min="${base_price+step_increase}" value="${base_price+step_increase}" step="0.01" onclick="onChangeUpdateElementsInCurrentRow(this)" onkeyup="onChangeUpdateElementsInCurrentRow(this)">
                                <input type="submit" style="display: none">
                            </form>
                        </td>
                        <td>
                            <input class="form-control client_selling_price" type="number" min="${base_price+2*step_increase}" value="${base_price+2*step_increase}" step="0.01" onclick="onChangeUpdateElementsInCurrentRow(this)" onkeyup="onChangeUpdateElementsInCurrentRow(this)">
                            <input type="submit" style="display: none">
                        </td>
                        <td class="affiliate_profit"></td>
                        <td class="client_profit"></td>
                        <td class="edugorilla_profit"></td>
                    </tr>`;
            });
            html += `
                <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                    <thead class="thead-light">
                        <tr>
                            <th colspan="7">Package Type ${pack_type.split('_')[1]}<div class="small text-muted">Code: ${pack_type}</div></th>
                        </tr>
                    </thead>
                    <thead>
                        <tr>
                            <th rowspan="2">Days</th>
                            <th colspan="2">Client Base Price</th>
                            <th colspan="4">Example <u class="dotted_underline">Client Selling Price</u> and <u class="dotted_underline">Profit</u></th>
                        </tr>
                        <tr>
                            <th>Minimum Allowed</th>
                            <th>Current Value</th>
                            <th>Client Selling Price</th>
                            <th>My Profit</th>
                            <th>Client Profit</th>
                            <th>EduGorilla Profit</th>
                        </tr>
                    </thead>
                    <tbody>
                    ${table_html}
                    </tbody>
                </table>
                <script>onChangeUpdateElementsInCurrentRow(null, true)</script>`;
        });
        return html;
    }

    function getSettlementModelInput_EG1_AF2() {
        // EG <--> AF   : Model 1
        // AF <--> CL   : Model 2

        let html = '', minimum_revenue_share_percent=5;
        $.each(REVENUE_RELATIONSHIP_TYPES[1], function(pack_type, node_pack_type) {
            let table_html = '';
            $.each(node_pack_type, function(validity, base_price) {
                table_html += `
                <tr class="eg_1_af2" eg_base_price="${EDUGORILLA_AFFILIATE_RELATIONSHIP['model_breakdown'][pack_type][validity]}">
                    <td>${validity}</td>
                    <td class="min_selling_price"><span></span></td>
                    <td>
                        <input class="form-control client_selling_price" type="number" step="0.01" onclick="onChangeUpdateElementsInCurrentRow(this)" onkeyup="onChangeUpdateElementsInCurrentRow(this)">
                    </td>
                    <td class="affiliate_profit"></td>
                    <td class="client_profit"></td>
                    <td class="edugorilla_profit"></td>
                </tr>`;
            });
            html += `
                <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                    <thead class="thead-light">
                        <tr>
                            <th colspan="6">Package Type ${pack_type.split('_')[1]}<div class="small text-muted">Code: ${pack_type}</div></th>
                        </tr>
                    </thead>
                    <thead>
                        <tr>
                            <th rowspan="2">Days</th>
                            <th rowspan="2">
                                <div>Min Client Selling Price at <span class="af_cl_revenue_share_percent">${minimum_revenue_share_percent}</span>%</div>
                                <div class="small text-muted text-center">Minimum selling price that client must have</div>
                            </th>
                            <th colspan="4">Example <u class="dotted_underline">Client Selling Price</u> and <u class="dotted_underline">Profit</u></th>
                        </tr>
                        <tr>
                            <th>Client Selling Price</th>
                            <th>My Profit</th>
                            <th>Client Profit</th>
                            <th>EduGorilla Profit</th>
                        </tr>
                    </thead>
                    <tbody>
                    ${table_html}
                    </tbody>
                </table>`;
        });
        html = `
            <div class="form-group row justify-content-center text-center animated fadeIn">
                <label class="col-lg-2 col-form-label">
                    <div><strong>Revenue Share %</strong></div>
                    <div class="small text-muted text-center">Percentage of selling price given to client</div>
                </label>
                <div class="col-md-6">
                    <form>
                        <input class="form-control" type="number" id="settlement_model_2_val" min="1" value="${minimum_revenue_share_percent}" onclick="onChangeUpdateElementsInCurrentRow(null, true)" onkeyup="onChangeUpdateElementsInCurrentRow(null, true)">
                        <input type="submit" style="display: none">
                    </form>
                    <script></script>
                </div>
            </div>
            <div>
            ${html}
            </div>
            <script>onChangeUpdateElementsInCurrentRow(null, true);</script>`;
        return html;
    }

    function getSettlementModel_EG2_AF1_Input() {
        // EG <--> AF   : Model 2
        // AF <--> CL   : Model 1

        let html = '';
        $.each(REVENUE_RELATIONSHIP_TYPES[1], function(pack_type, node_pack_type) {
            let table_html = '';
            $.each(node_pack_type, function(validity, base_price) {
                table_html += `
                    <tr id="eg_2_af2_${pack_type}_${validity}">
                        <td>${validity}</td>
                        <td style="min-width: 100px;">
                            <form>
                                <input class="form-control curr_base_price" type="number" step="0.01" min="${REVENUE_RELATIONSHIP_TYPES[1][pack_type][validity]}" value="${REVENUE_RELATIONSHIP_TYPES[1][pack_type][validity]+10}" onclick="onChangeUpdateElementsInCurrentRow(this)" onkeyup="onChangeUpdateElementsInCurrentRow(this)">
                                <input type="submit" style="display: none">
                            </form>
                        </td>
                        <td class="max_selling_price"></td>
                        <td>
                            <input class="form-control client_selling_price" type="number" step="0.01" onclick="onChangeUpdateElementsInCurrentRow(this)" onkeyup="onChangeUpdateElementsInCurrentRow(this)">
                        </td>
                        <td class="affiliate_profit"></td>
                        <td class="client_profit"></td>
                        <td class="edugorilla_profit"></td>
                    </tr>`;
            });
            html += `
                <table class="table table-sm table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                    <thead class="thead-light">
                        <tr>
                            <th colspan="7">Package Type ${pack_type.split('_')[1]}<div class="small text-muted">Code: ${pack_type}</div></th>
                        </tr>
                    </thead>
                    <thead>
                        <tr>
                            <th rowspan="3">Days</th>
                            <th rowspan="3">Base Price</th>
                            <th colspan="5">Example <u class="dotted_underline">Client Selling Price</u> and <u class="dotted_underline">Profit</u></th>
                        </tr>
                        <tr>
                            <th colspan="2">Selling Price</th>
                            <th rowspan="2">My Profit</th>
                            <th rowspan="2">Client's Profit</th>
                            <th rowspan="2">EduGorilla Profit</th>
                        </tr>
                        <tr>
                            <th>Maximum Allowed</th>
                            <th>Current Value</th>
                        </tr>
                    </thead>
                    <tbody>
                    ${table_html}
                    </tbody>
                </table>
                <script>onChangeUpdateElementsInCurrentRow(null, true);</script>`;
        });
        return html;
    }

    function getSettlementModel_EG2_AF2_Input() {
        // EG <--> AF   : Model 2
        // AF <--> CL   : Model 2 

        let min_edugorilla_share = 40; // We have choosen 40 bceause currently anyway we operate with 50% and having an affiliate we are willing to loose a minimum of 10% to them
        let max_client_revenue_share_percent = 100 - EDUGORILLA_AFFILIATE_RELATIONSHIP['model_breakdown'] - min_edugorilla_share;
        let html = `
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
                        <td>${max_client_revenue_share_percent}</td>
                        <td style="min-width: 100px;">
                            <form>
                                <input class="form-control client_revenue_share_percent" type="number" name="input_EG2_AF2" step="0.01" max="${max_client_revenue_share_percent}" onclick="onChangeUpdateElementsInCurrentRow(this)" onkeyup="onChangeUpdateElementsInCurrentRow(this)">
                                <input type="submit" style="display: none">
                            </form>
                        </td>
                    </tr>
                </tbody>
            </table>`;
        return html;
    }

    let html = "";
    let client_model_code = parseInt($('#client_model_code option:selected').val());
    if(EDUGORILLA_AFFILIATE_RELATIONSHIP['model_code'] == 1) {
        if (client_model_code == 1) {
            html = getSettlementModelInput_EG1_AF1();
        } else if (client_model_code == 2) {
            html = getSettlementModelInput_EG1_AF2();
        }
    } else if(EDUGORILLA_AFFILIATE_RELATIONSHIP['model_code'] == 2) {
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
// General static utility functions


function getSettlementRelationShipTable(revenue_relationship) {
    let html = "";
    if (revenue_relationship['model_code'] == 1) {
        $.each(revenue_relationship['model_breakdown'], function(pack_type, node_pack_type) {
            let table_html = '';
            $.each(node_pack_type, function(validity, base_price) {
                table_html += `
                    <tr>
                        <th>${validity}</th>
                        <th>${base_price}</th>
                    </tr>
                    `;
            });
            table_html = `
                <table class="table table-sm table-hover table-bordered text-center">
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
                    ${table_html}
                </tbody>
                </table>`;
            html += table_html;
        });
        // Without table responsiveness being on the outer div block, a table with 2 columns is not occupying 100% width of the parent container
        html = `<div class="table-responsive">${html}</div>`;
    } else if(revenue_relationship['model_code'] == 2) {
        html = `
            <form class="form-horizontal">
                <div class="form-group row justify-content-center text-center">
                    <label class="col-lg-2 col-form-label">
                        <div><strong>Revenue Share %</strong></div>
                        <div class="small text-muted">Percentage of selling price I receive from EduGorilla</div>
                    </label>
                    <div class="col-md-6">
                        <input class="form-control" type="text" disabled="" placeholder=${revenue_relationship['model_breakdown']}>
                    </div>
                </div>
            </form>`;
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


function round2DecimalPlaces(x) { 
    return Number(Math.round(x+'e2')+'e-2'); 
}


function sortObjectByKey(current_object) {
    let sorted_object = {};
    Object.keys(current_object).sort().forEach(function(key) {
        sorted_object[key] = current_object[key];
    });
    return sorted_object;
}


function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}