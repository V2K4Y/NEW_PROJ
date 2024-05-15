window.onload = init;
let post_sales_products = null;
let lead_id = null;
const PAYMENT_METHOD_CODE_AND_NAME_MAPPING = {
    'qr': 'QR Code',
    'bank_account': 'Bank Account',
    'razor': 'Razorpay'
};
const GST_PERCENTAGE = 0.18;

function parseFloatWithTwoDecimal(text) {
    return parseFloat(parseFloat(text).toFixed(2) || 0);
}

function localDatetimeString(date, show_time=true) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
    if (show_time) {
        options = Object.assign({}, options, {hour: 'numeric', minute: 'numeric', hour12: true});
    }
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function convertEpochTimeInUTC(epoch_time) {
    let date = new Date(epoch_time);
    let year = date.getUTCFullYear();
    let month = (date.getUTCMonth() + 1).toString().padStart(2, '0');
    let day = date.getUTCDate().toString().padStart(2, '0');
    let hours = date.getUTCHours().toString().padStart(2, '0');
    let minutes = date.getUTCMinutes().toString().padStart(2, '0');
    let seconds = date.getUTCSeconds().toString().padStart(2, '0');
    let milliseconds = date.getUTCMilliseconds().toString().padStart(6, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${milliseconds}+00`;
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}

function getObjectFromEncodedString(params) {
    return JSON.parse(decodeURIComponent(params));
}

function getEncodedStringFromObject(params) {
    return encodeURIComponent(JSON.stringify(params));
}

function generatePaymentRequestHistoryTableHtml(payment_history_data_list) {
    $(`[name="total_dealed_amount"]`).val(0)

    if (payment_history_data_list.length === 0) return;
    let total_dealed_amount = 0;
    let total_amount_received = 0;
    let total_requested_not_paid_amount = 0;

    $(`#payment_history_card .card-body`).html('');
    let html = '';
    for (let i = 0; i < payment_history_data_list.length; i++) {
        deal_details = payment_history_data_list[i];
        let total_amount_received_in_deal = 0;
        let total_requested_not_paid_amount_in_deal = 0;
        let temp_html = '';
        let payment_history = deal_details[3]
        total_dealed_amount += deal_details[1];
        let is_all_txn_paid = true;
        for (let j = 0; j < payment_history.length; j++) {
            payment_history_details = payment_history[j];
            let is_paid_text = 'Not Paid';
            let payment_received_date_html = '';
            let payment_mode_html = '-';
            let is_paid_class = 'warning';
            let is_paid = payment_history_details[2] === true;
            if (is_paid) {
                total_amount_received += payment_history_details[4];
                total_amount_received_in_deal += payment_history_details[4];
                is_paid_text = 'Paid'; 
                payment_received_date_html = `<br/><small>${localDatetimeString(payment_history_details[6])}</small>`; 
                is_paid_class = 'success'; 
                payment_mode_html = `${PAYMENT_METHOD_CODE_AND_NAME_MAPPING[payment_history_details[1]]}<br/><small title="Gateway Id">(${payment_history_details[3]})</small>`;
            } else {
                total_requested_not_paid_amount += payment_history_details[4];
                total_requested_not_paid_amount_in_deal += payment_history_details[4];
                is_all_txn_paid = false;
                payment_received_date_html = `<br/><i class="fa fa-info-circle text-primary" title="Click to see Reciever Details" onclick="showRecieverDetails(${payment_history_details[4]}, '${btoa(payment_history_details[7])}');" style="cursor: pointer;"></i>`;
            }
            temp_html += `
                <tr>
                    <td class="align-middle">${j + 1}</td>
                    <td class="align-middle">${payment_history_details[0]}<br/><small title="Requested Date">On: ${localDatetimeString(payment_history_details[5])}</small></td>
                    <td class="align-middle">${payment_history_details[8]}</td>
                    <td class="align-middle">${payment_mode_html}</td>
                    <td class="align-middle">₹${payment_history_details[4].toLocaleString('en-IN')}</td>
                    <td class="align-middle"><span class="badge badge-${is_paid_class}">${is_paid_text}</span>${payment_received_date_html}</td>
                </tr>`;
        }
        let total_pending_amount_in_deal = deal_details[1] - total_amount_received_in_deal;
        let deal_date = new Date(getStandardDate(deal_details[4]))
        let deal_pending_amount_due_date = new Date(deal_date).setDate(deal_date.getDate() + deal_details[5]);
        let due_date_left_in_days = new Date(deal_pending_amount_due_date).getDate() - (new Date()).getDate();
        let due_date_html = (total_pending_amount_in_deal > 0 || !is_all_txn_paid) ? `<span class="blink">Due Date: ${localDatetimeString(convertEpochTimeInUTC(deal_pending_amount_due_date), false)} (${due_date_left_in_days} Day Left)</span>` : ``;
        html += `
            <div class="row">
                <div class="col-sm-12 text-center">
                    <div class="card">
                        <div class="card-header p-0">
                            <table class="table table-bordered m-0 table-fixed">
                                <tr class="font-weight-bold text-left bg-info text-dark">
                                    <td class="align-middle border-0" style="font-size:medium;">
                                        Deal ${i+1} <i class="fa fa-info-circle ml-2" title="Click to see Deal Description" data-deal_details="${btoa(deal_details[2])}" onclick="ShowSelectedProductListInDeal(this);" style="cursor: pointer;"></i>
                                    </td>
                                    <td colspan="4" class="align-middle border-0 text-right" style="font-size:medium;">
                                        ${due_date_html}
                                    </td>
                                </tr>
                                <tr>
                                    <td class="align-middle">
                                        <b>Total Deal Amount:</b> ₹${deal_details[1].toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Total Received Amount:</b> ₹${total_amount_received_in_deal.toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Total Pending Amount:</b> <span style="${total_pending_amount_in_deal > 0 ? `color:red; font-weight:bold;`:``}">₹${(total_pending_amount_in_deal).toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Total Requested Not Paid Amount:</b> <span style="${total_requested_not_paid_amount_in_deal > 0 ? `color:red; font-weight:bold;`:``}">₹${(total_requested_not_paid_amount_in_deal).toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Deal Created:</b> ${localDatetimeString(deal_details[4])}
                                    </td>
                                </tr>
                            </table>
                        </div>
                        <div class="card-body p-0">
                            <table class="table table-responsive-sm table-bordered m-0">
                                <tr>
                                    <th class="align-middle th-sm-1">#</th>
                                    <th class="align-middle th-sm-3">Request By</th>
                                    <th class="align-middle th-sm-2">TXNID</th>
                                    <th class="align-middle th-sm-3">Payment Method<br/><small>(Gateway Id)</small></th>
                                    <th class="align-middle th-sm-1">Amount</th>
                                    <th class="align-middle th-sm-2">Status</th>
                                </tr>
                                ${temp_html}
                                ${total_pending_amount_in_deal - total_requested_not_paid_amount_in_deal > 0 ? `<tr><td colspan="6"><button class="btn badge badge-warning ml-2" onclick="openCollectDueAmountModal(${deal_details[0]}, ${total_pending_amount_in_deal - total_requested_not_paid_amount_in_deal});"><i class="fa fa-plus-circle"></i> Collect Due Amount</button></td></tr>` : ''}
                            </table>
                        </div>
                    </div>
                </div>
            </div>`;
    }
    html = `
        <div class="row">
            <div class="col-sm-12 text-center">
                <table class="table table-bordered table-responsive-sm">
                    <tr>
                        <td>
                            <b>Overall Deal Amount:</b> ₹${total_dealed_amount.toLocaleString('en-IN')}
                            <input name="total_dealed_amount" type="hidden" />
                        </td>
                        <td>
                            <b>Overall Received Amount:</b> ₹${total_amount_received.toLocaleString('en-IN')}
                        </td>
                        <td>
                            <b>Overall Pending Amount:</b> ₹${(total_dealed_amount - total_amount_received).toLocaleString('en-IN')}
                        </td>
                        <td>
                            <b>Overall Requested Not Paid Amount:</b> ₹${total_requested_not_paid_amount.toLocaleString('en-IN')}
                        </td>
                    </tr>
                </table>
            </div>
        </div>
        ${html}`;

    $(`#payment_history_card .card-body`).html(html);
    $(`[name="total_dealed_amount"]`).val(total_dealed_amount)

    $(`#payment_history_card`).show();
}

function ShowSelectedProductListInDeal(elem) {
    let deal_details = JSON.parse(atob(elem.dataset.deal_details));
    let post_sales_automation_modal = $(`#post_sales_automation_modal`);
    post_sales_automation_modal.find('.modal-title').html('Deal Description');
    let modal_body_html = '';
    $.each(deal_details, function (prod_id, prod_details) { 
        let overall_discount_html = '';
        if (prod_details.overall_discount && prod_details.overall_discount !== '0') {
            overall_discount_html = `<s class="font-weight-bold"> ₹${(parseFloatWithTwoDecimal(prod_details.overall_discount) + parseFloatWithTwoDecimal(prod_details.price)).toLocaleString('en-IN')}</s>
            <br/>
            <small class="font-weight-bold text-success">₹${prod_details.overall_discount.toLocaleString('en-IN')} Off</small>`
        }

        let sub_prod_details_html = '';
        $.each(prod_details.descendant, function (sub_prod_id, sub_prod_details) { 
            sub_prod_details_html += `<li>${sub_prod_details.price !== null ? `<b>${sub_prod_details.name}</b>: ₹${sub_prod_details.price.toLocaleString('en-IN')}` : `${sub_prod_details.name}`}</li>`;
        });
        modal_body_html += `
            <tr>
                <td class="align-middle">
                    <b>${prod_details.name}</b>
                    <ol class="mb-0">${sub_prod_details_html}</ol>
                </td>
                <td class="text-center align-middle">
                    ₹${prod_details.price.toLocaleString('en-IN')}
                    ${overall_discount_html}
                </td>
            </tr>`;
    });
    modal_body_html = `
        <div class="col-md-12 border p-0" style="max-height: 800px; overflow-y: auto;">
            <table id="myTable" class="table table-bordered m-0">
                <thead>
                    <tr>
                        <th class="text-center">Product Name</th>
                        <th class="text-center">Product Deal Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${modal_body_html}
                </tbody>
            </table>
        </div>`;
    post_sales_automation_modal.find('.modal-body').html(modal_body_html);
    post_sales_automation_modal.modal();
}

function openCollectDueAmountModal(client_deal_id, total_pending_amount) {
    let post_sales_automation_modal = $(`#post_sales_automation_modal`);
    post_sales_automation_modal.find('.modal-title').html('Collect Deal Amount');
    let modal_body_html = `
        <div class="container">
            <form class="row mb-2 justify-content-center" onsubmit="submitForm(${client_deal_id});return false;">
                <div class="col-md-5 mb-4" style="margin: auto 0;">
                    <strong>Total Pending Amount:</strong>
                </div>
                <div class="col-md-7 mb-4">
                    ₹${total_pending_amount.toLocaleString('en-IN')}
                </div>
                <div class="col-md-5 mb-4" style="margin: auto 0;">
                    <strong>Amount To Receive:</strong>
                </div>
                <div class="col-md-7 mb-4">
                    <input name="amount_to_receive_from_due_amount" class="form-control" type="number" min="1" max="${total_pending_amount}" required />
                </div>
                <div class="col-md-4">
                    <input class="btn btn-sm btn-primary" type="submit" value="Collect Due Amount" />
                </div>
            </form>
        </div>`;
    post_sales_automation_modal.find('.modal-body').html(modal_body_html);
    post_sales_automation_modal.modal();
}

function generateMinPriceColHtml(product_id, product_details) {
    return `
        <table style="width:100%;" class="table-borderless">
            <tr>
                <td class="col-md-5 align-middle pl-5">
                    ${product_details.min_price ? `₹` : ``}${product_details.min_price.toLocaleString('en-IN')}
                </td>
                <td class="unit_td_${product_id} col-md-2 align-middle text-center">
                    <span style="display:none;">${(product_details.units_allowed === true && product_details.descendant_min_unit_based_pricing !== true) ? 'X' : ''}</span>
                </td>
                <td class="unit_td_${product_id} col-md-5 pt-1 pb-0 pr-5 align-middle">
                    ${product_details.units_allowed === true ? `
                        <span style="display:none;">
                            <input
                                id="unit_${product_id}"
                                class="form-control"
                                name="unit_${product_id}"
                                onchange="updateProductActualAmount(${product_id})"
                                type="number"
                                min="${product_details.moq ? product_details.moq : 1}"
                                step="1"
                                value="${product_details.moq ? product_details.moq : 0}"
                                required
                                disabled
                            />
                        </span>` : ``}
                </td>
            </tr>
        </table>`;
}

function generateTableRow(product_id, product_details, parent_product_id = null, show_descendant = false) {
    let min_price_col_html = generateMinPriceColHtml(product_id, product_details);
    let price_field_html = product_details.descendant_min_unit_based_pricing !== true ? `
        <div class="row m-0">
            <input id="prod_actual_price_${product_id}" class="col-md-3 form-control text-center" style="display:none" onchange="updateProductDealAmount(${product_id});" none;" type="number" />
            <span class="col-md-1" style="align-content: center; display: none;">+</span>
            <input id="prod_gst_${product_id}" class="col-md-3 form-control text-center" style="display: none;" type="number" disabled />
            <span class="col-md-1" style="display: none; align-content: center;">=</span>
            <input style="display: none; width:33%" id="prod_${product_id}" type="number" min="1" step="0.01" class="col-md-4 form-control text-center" name="product_amount_${product_id}" onkeyup="updateTotalDealAndReceiveAmount();${parent_product_id !== null ? `updateParentProductDealAmount(${parent_product_id});` : ``}" onchange="updateTotalDealAndReceiveAmount();${parent_product_id !== null ? `updateParentProductDealAmount(${parent_product_id});` : ``}" readonly="true" />
        </div>` : ``;
    let html = `
        <tr style="${parent_product_id !== null && !show_descendant ? `display: none;` : ``}">
            <td class="col-md-4 align-middle ${parent_product_id !== null ? `pl-5` : ``} pb-1">
                <div class="form-check">
                    <label class="form-check-label">
                        <input 
                            id="prod_id_${product_id}"
                            class="form-check-input"
                            name="prod_id"
                            onchange="addOnClickHandler(this);"
                            type="checkbox"
                            value="${product_id}"
                            data-gst_not_applicable="${product_details.gst_not_applicable === true}"
                            data-gst_not_applicable="${product_details.gst_not_applicable === true}"
                            data-partial_payment_not_applicable="${product_details.partial_payment_not_applicable === true}"
                            data-recurring_sales="${product_details.recurring_sales === true}"
                            data-other_descendant_not_allowed="${product_details.other_descendant_not_allowed === true}"
                            data-descendant_min_unit_based_pricing="${product_details.descendant_min_unit_based_pricing === true}"
                            data-descendant_product_details="${getEncodedStringFromObject(product_details.descendant || {})}"
                            ${parent_product_id === null ? `data-offer_price="${btoa(JSON.stringify(product_details.offer_price || {}))}"` : ``}
                            ${parent_product_id !== null ? `data-parent_prod_id="${parent_product_id}"` : ``}
                            ${product_details.total_unit_in_set !== undefined ? `data-total_unit_in_set="${product_details.total_unit_in_set}"` : ``}
                            ${parent_product_id !== null && !show_descendant ? `disabled` : ``}
                        />
                        ${parent_product_id === null ? `<input class="discount_price" type="hidden" name="discount_price_${product_id}"/>` : ``}
                        ${product_details.name}
                        ${product_details.total_unit_in_set !== undefined ? `<br/><small class="text-muted">Total Units in 1 Set: ${product_details.total_unit_in_set}</small>` : ''}
                        ${product_details.gst_not_applicable === true ? `<br/><small class="text-muted">(GST not applicable)</small>` : ''}
                    </label>
                </div>
            </td>
            <td id="min_price_${product_id}" data-value="${product_details.min_price}" class="col-md-2 pt-0 pr-0 pb-0 pl-0 align-middle ">
                ${min_price_col_html}
            </td>
            <td class="col-md-4 pt-1 pr-0 pb-1 pl-0 align-middle ">
                <div class="row m-0">
                    ${price_field_html}
                </div>
            </td>
        </tr>`;
    return html;
}

function generateProductListTableHtml(post_sales_products) {
    $(`#lead_details, #new_deal_card, #payment_history_card`).hide();
    let table_body = $("#myTable tbody");
    table_body.html('');
    $.each(post_sales_products, function (product_id, product_details) {
        table_body.append(generateTableRow(product_id, product_details));
    });
}

function init() {
    $.get(`/static/json/post_sales_products.json`, function (resp_data) {
        post_sales_products = resp_data;
    });
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function updateProductActualAmount(prod_id) {
    let parent_prod_id = $(`#prod_id_${prod_id}`).data('parent_prod_id');
    let descendant_min_unit_based_pricing = $(`#prod_id_${prod_id}`).data('descendant_min_unit_based_pricing');
    if (descendant_min_unit_based_pricing === true) {
        let selected_sub_addons_elem = $(`input[data-parent_prod_id="${parent_prod_id}"]:checked`);
        let total_unit = 0;
        selected_sub_addons_elem.each(function (index, element) {
            total_unit += parseInt($(`#unit_${element.value}`).val());
        });
        let total_unit_in_set = parseInt($(`#prod_id_${parent_prod_id}`).data('total_unit_in_set'));
        let total_sets = Math.ceil(total_unit / total_unit_in_set);
        $(`#unit_${parent_prod_id}`).val(total_sets).trigger('change');
        return;
    }
    let min_price = parseFloatWithTwoDecimal($(`#min_price_${prod_id}`).data('value'));
    let unit = parseInt($(`#unit_${prod_id}`).val());
    unit = isNaN(unit) ? 1 : unit;
    let prod_deal_amount = min_price * unit;
    $(`#prod_actual_price_${prod_id}`).attr('min', prod_deal_amount).val(prod_deal_amount).trigger('change');
}

function updateProductDealAmount(prod_id) {
    let prod_deal_amount = parseFloatWithTwoDecimal($(`#prod_actual_price_${prod_id}`).val());
    let gst_not_applicable = $(`#prod_id_${prod_id}`).data('gst_not_applicable');
    prod_deal_amount_with_gst = prod_deal_amount;
    if (gst_not_applicable === false) {
        prod_deal_amount_with_gst += prod_deal_amount * GST_PERCENTAGE;
    }
    prod_deal_amount_with_gst = parseFloatWithTwoDecimal(prod_deal_amount_with_gst);
    $(`#prod_gst_${prod_id}`).val(parseFloatWithTwoDecimal(prod_deal_amount_with_gst - prod_deal_amount)).trigger('change');
    $(`#prod_${prod_id}`).attr('min', prod_deal_amount_with_gst).val(prod_deal_amount_with_gst).trigger('change');
}

function updateParentProductDealAmount(parent_prod_id) {
    if (parent_prod_id !== undefined) {
        let offer_price_mapping = $(`#prod_id_${parent_prod_id}`).data('offer_price');
        offer_price_mapping = offer_price_mapping ? JSON.parse(atob(offer_price_mapping)) : {};

        let total_min_price = 0;
        let total_deal_price = 0;
        let selected_sub_addons_elem = $(`input[data-parent_prod_id="${parent_prod_id}"]:checked`);
        selected_sub_addons_elem.each(function (index, element) {
            let min_price = parseFloatWithTwoDecimal($(`#min_price_${element.value}`).data('value'));
            let prod_price = parseFloatWithTwoDecimal($(`#prod_actual_price_${element.value}`).val());
            total_min_price += min_price;
            total_deal_price += isNaN(prod_price) ? min_price : prod_price;
        });

        let min_deal_price_at_add_on_count = offer_price_mapping[selected_sub_addons_elem.length];
        let total_dealed_amount = parseFloatWithTwoDecimal($(`[name="total_dealed_amount"]`).val() || 0);

        let discount_price = 0;
        if (min_deal_price_at_add_on_count !== undefined && total_dealed_amount === 0) {
            discount_price = total_min_price - min_deal_price_at_add_on_count;
            $(`#additional_disc_applied span`).html(discount_price.toLocaleString('en-IN'));
            $(`#additional_disc_applied`).show();
        } else {
            $(`#additional_disc_applied`).hide();
        }
        $(`input[name="discount_price_${parent_prod_id}"]`).val(discount_price);

        $(`#prod_actual_price_${parent_prod_id}`).val(total_deal_price - discount_price);
        $(`#prod_actual_price_${parent_prod_id}`).attr('readonly', true);
        updateProductDealAmount(parent_prod_id);
    }
}

function addOnClickHandler(elem) {
    let prod_id = elem.value,
        parent_prod_id = elem.dataset.parent_prod_id,
        other_descendant_not_allowed = elem.dataset.other_descendant_not_allowed,
        elem_checked = elem.checked,
        descendant_product = $(`input[data-parent_prod_id="${prod_id}"]`),
        descendant_product_details = getObjectFromEncodedString(elem.dataset.descendant_product_details);
    updateParentProductDealAmount(parent_prod_id);

    $(`input[name="amount_to_recieve"]`).val('');
    $(`#prod_actual_price_${prod_id}, #prod_${prod_id}`).attr('required', elem_checked);
    $(`#prod_actual_price_${prod_id}, #unit_${prod_id}`).attr('readonly', !elem_checked).attr('disabled', !elem_checked);
    descendant_product.attr('disabled', !elem_checked);
    if (other_descendant_not_allowed === 'true') {
        $(`input[data-parent_prod_id="${parent_prod_id}"]`).attr('disabled', elem_checked);
        $(elem).attr('disabled', false);
    }
    updateProductActualAmount(prod_id);
    if (elem_checked) {
        $(`#unit_${prod_id}`).val($(`#unit_${prod_id}`).attr('min') || 1).trigger('change');
        $(`#prod_${prod_id}, .unit_td_${prod_id} > span`).show();
        $(`#prod_${prod_id}`).parent().children().show();
        // Add Descendant Product Row in Table
        let parent_product_row = $(`#${elem.id}`).closest('tr');
        $.each(descendant_product_details, (descendant_product_id, descendant_product_details) => {
            parent_product_row.after(generateTableRow(descendant_product_id, descendant_product_details, prod_id, true));
        });
        if (descendant_product.length > 0) {
            descendant_product.closest('tr').show();
            $(`#prod_actual_price_${prod_id}, #unit_${prod_id}`).attr('readonly', true);
        }
    } else {
        $(`#unit_${prod_id}`).val(0).trigger('change');
        $(`#prod_${prod_id}, #prod_actual_price_${prod_id}, #prod_gst_${prod_id}`).val('');
        $(`#prod_${prod_id}`).parent().children().hide();
        $(`#prod_${prod_id}, .unit_td_${prod_id} > span`).hide();
        // Remove Descendant Product Row from Table
        descendant_product.closest('tr').remove();
    }
    updateTotalDealAndReceiveAmount();
}

function getLeadDetails() {
    generateProductListTableHtml(post_sales_products);

    lead_id = $(`#lead_id`).val();
    if ($(`#lead_id`).val() === '') {
        generateAlert(false, 'Please enter the Leadsquared ID.');
        return;
    }
    $.get(`/api/v1/global_user/post_sales_automation?action=get_lead_details&lead_id=${lead_id}`, function (resp_data) {
        if (!resp_data.status) {
            generateAlert(false, resp_data.msg);
            return
        }
        let data = resp_data.result.data;
        $.each(data.payment_history, function (idx, row) {
            let payment_history = JSON.parse(row[2]);
            $.each(payment_history, function (prod_id, prod_details) {
                if (prod_details.descendant) {
                    $.each(prod_details.descendant, function (descendant_product_id, descendant_prod_details) {
                        let descendant_product_chkbox = $(`#prod_id_${descendant_product_id}`)
                        if (!descendant_product_chkbox.data('recurring_sales')) {
                            descendant_product_chkbox.closest('tr').remove();
                            $(`input[data-parent_prod_id="${prod_id}"][data-other_descendant_not_allowed="true"]`).closest('tr').remove();
                            return;
                        }
                    });
                }
            });
        });

        generatePaymentRequestHistoryTableHtml(data.payment_history);

        key_list = ['ProspectAutoId','FirstName','Mobile','EmailAddress'];
        $.each(key_list, function (idx, key_name) { 
            $(`input[name="${key_name}"]`).val(data.lead_details[key_name]);
        });
        updateTotalDealAndReceiveAmount();
        $(`#lead_details, #new_deal_card`).show();
    });
}

function updateTotalDealAndReceiveAmount() {
    function displayAmount(id, amount) {
        let element = $(`#${id}`);
        if (amount) {
            element.find('span').html(amount.toLocaleString('en-IN'));
            element.show();
        } else {
            element.hide();
        }
    }

    let current_selection_amount = 0;
    let total_amount_no_partial_payment = 0;
    let total_taxable_amount = 0;
    let total_non_taxable_amount = 0;
    $('input[name="prod_id"]:checked:not(:disabled)').map(function() {
        if ($(`#prod_id_${$(this).val()}`).data('parent_prod_id') !== undefined) return;
        let amount = parseFloatWithTwoDecimal($(`#prod_${$(this).val()}`).val()) || 0;
        current_selection_amount +=  amount;
        if ($(this).data('partial_payment_not_applicable')) {
            total_amount_no_partial_payment += amount;
        }
        if (!$(this).data('gst_not_applicable')) {
            total_taxable_amount += amount;
        } else {
            total_non_taxable_amount += amount;
        }
    });
    current_selection_amount = parseFloatWithTwoDecimal(current_selection_amount);
    let total_gst = total_taxable_amount - (total_taxable_amount / (1 + GST_PERCENTAGE));
    $(`input[name="current_selection_amount"]`).val(current_selection_amount);

    displayAmount('total_taxable_amount', total_taxable_amount);
    displayAmount('total_non_taxable_amount', total_non_taxable_amount);
    displayAmount('total_gst', total_gst);

    if (current_selection_amount > 0) {
        $(`input[name="amount_to_recieve"]`).attr('max', current_selection_amount);
    }
    $(`input[name="amount_to_recieve"]`).attr('min', total_amount_no_partial_payment || 1);
}

function generateEnabledAddOnDs() {
    let enabled_addons_ds = {};
    $('[name="prod_id"]:checked').each(function() {
        let prod_id = $(this).val();
        let parent_prod_id = $(this).data('parent_prod_id');
        let prod_elem = $(`#prod_${prod_id}`);
        let prod_data = {
            price: parseFloatWithTwoDecimal(prod_elem.val()),
            name: $(`#prod_id_${prod_id}`).parent().parent().find('label').text().trim(),
            ...($(`[name="unit_${prod_id}"]`).val() && {unit: parseInt($(`[name="unit_${prod_id}"]`).val())})
        };
        let overall_discount = $(`[name="discount_price_${prod_id}"]`).val();
        if (!parent_prod_id) {
            if (overall_discount) {
                prod_data.overall_discount = overall_discount;
            }
            enabled_addons_ds[prod_id] = prod_data;
        } else {
            if (!enabled_addons_ds[parent_prod_id].descendant) {
                enabled_addons_ds[parent_prod_id].descendant = {};
            }
            if (prod_elem.attr('disabled') !== undefined) return;
            enabled_addons_ds[parent_prod_id].descendant[prod_id] = prod_data;  
        }
    });
    return JSON.stringify(enabled_addons_ds);
}

function showRecieverDetails(amount_to_recieve, reciever_details) {
    reciever_details = JSON.parse(atob(reciever_details));
    let post_sales_automation_modal = $(`#post_sales_automation_modal`);
    post_sales_automation_modal.find('.modal-title').html('Receiver Details');
    let modal_body_html = `
        <div class="container text-center" style="text-align:left; max-height:800px; overflow-y: auto;">
            <table class="table table-bordered">
                <tr>
                    <td class="font-weight-bold">Amount:</td>
                    <td>₹${parseFloatWithTwoDecimal(amount_to_recieve).toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                    <td class="font-weight-bold" colspan="2">
                        Payment Link <span class="fa fa-copy ml-2" style="cursor: pointer;" title="Click to Copy Payment Link" onclick="copClipboardData('payment_link_data');"></span>
                        <textarea id="payment_link_data" class="clipboard_custom_textarea">${reciever_details.razor.short_url}</textarea>
                    </td>
                </tr>
                <tr>
                    <td colspan="2"><a href="${reciever_details.razor.short_url}" target="_blank">${reciever_details.razor.short_url}</a></td>
                </tr>
                <tr>
                    <td class="font-weight-bold" colspan="2">QR Code <span class="fa fa-download ml-2" style="cursor: pointer;" title="Click to download QR Code" onclick="window.open('${reciever_details.qr.image_url}');"></span></td>
                </tr>
                <tr>
                    <td colspan="2">
                        <img class="img-fluid" src="${reciever_details.qr.image_url}" style="height: 500px;" />
                    </td>
                </tr>
                <tr>
                    <td class="font-weight-bold" colspan="2">
                        Bank Details <span class="fa fa-copy ml-2" style="cursor: pointer;" title="Click to Copy Bank Details" onclick="copClipboardData('bank_account_data');"></span>
                        <textarea id="bank_account_data" class="clipboard_custom_textarea">Name: ${reciever_details.bank_account.name}\nBank Name: ${reciever_details.bank_account.bank_name || ''}\nIFSC: ${reciever_details.bank_account.ifsc}\nAccount Number: ${reciever_details.bank_account.account_number}</textarea>
                    </td>
                </tr>
                <tr>
                    <td>Name:</td>
                    <td>${reciever_details.bank_account.name}</td>
                </tr>
                <tr>
                    <td>Bank Name:</td>
                    <td>${reciever_details.bank_account.bank_name || ''}</td>
                </tr>
                <tr>
                    <td>IFSC:</td>
                    <td>${reciever_details.bank_account.ifsc}</td>
                </tr>
                <tr>
                    <td>Account Number:</td>
                    <td>${reciever_details.bank_account.account_number}</td>
                </tr>
            </table>
        </div>
        `;
    post_sales_automation_modal.find('.modal-body').html(modal_body_html);
    post_sales_automation_modal.modal();
}

function copClipboardData(target_elem_id) {
    let target = document.getElementById(target_elem_id);
    target.focus();
    target.setSelectionRange(0, target.value.length);
    document.execCommand("copy");
}

function submitForm(client_deal_id=null) {
    if (lead_id === null) {
        generateAlert(false, 'Invalid Lead ID');
    }
    let data = {
        'action': 'generate_payment_link',
        'lead_id': lead_id,
        'FirstName': $('[name="FirstName"]').val(),
        'Mobile': $('[name="Mobile"]').val(),
        'EmailAddress': $('[name="EmailAddress"]').val(),
        'current_selection_amount': $('[name="current_selection_amount"]').val(),
        'enabled_add_ons': generateEnabledAddOnDs()
    }
    if (client_deal_id === null) {
        if (data.current_selection_amount === '0') {
            generateAlert(false, 'Please select atleast one product');
            return;
        }
        data['amount_to_recieve'] = $('[name="amount_to_recieve"]').val()
        if (data.amount_to_recieve < data.current_selection_amount) {
            let due_date_after_creating_deal = localDatetimeString(convertEpochTimeInUTC(new Date().setDate(new Date().getDate() + 21)), false);
            let is_confirmed = confirm(`Please confirm to create the deal.\nAfter creating this deal, there will be a pending amount of ₹${(data.current_selection_amount-data.amount_to_recieve).toLocaleString('en-IN')} that needs to be settled before ${due_date_after_creating_deal}.`);
            if (!is_confirmed) return;
        }
    } else {
        data['amount_to_recieve'] = $('[name="amount_to_receive_from_due_amount"]').val();
        data['client_deal_id'] = client_deal_id;
    }
    $('#ajax_loader').fadeIn();
    $.post(`/api/v1/global_user/post_sales_automation`, data, function (resp_data) {
        if (resp_data.status) {
            getLeadDetails();
            let result_data = resp_data.result.data
            showRecieverDetails(data.amount_to_recieve, btoa(JSON.stringify(result_data)));
        } else {
            generateAlert(false, resp_data.msg);
        }
        $('#ajax_loader').fadeOut();

        $('#add_loader').css('display', 'none');;
    });
}
