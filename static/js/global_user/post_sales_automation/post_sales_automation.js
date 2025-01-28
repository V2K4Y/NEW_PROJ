window.onload = init;
let post_sales_products = null;
let CUSTOMER_ID = null;
const PAYMENT_METHOD_CODE_AND_NAME_MAPPING = {
    'qr': 'QR Code',
    'bank_account': 'Bank Account',
    'razor': 'Razorpay'
};
const GST_PERCENTAGE = 0.18;
const DECIMAL_PRECISION = 2;
let PURCHASED_PRODUCTS = new Set();
let WL_ID_OF_CUSTOMER = null;
let PRODUCT_DETAILS_FOR_CLIENT = {};
let IS_SUPPORT_TEAM_USER = null;

function parseFloatWithLimitedPrecision(text) {
    return parseFloat(parseFloat(text || 0).toFixed(DECIMAL_PRECISION) || 0);
}

function localDatetimeString(date, show_time=true) {
    if (!date) return '';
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

function showModal(wide_modal = false) {
    let modal = $('#post_sales_automation_modal');
    if (wide_modal) {
        modal.find('.modal-dialog').addClass('modal-90');
        modal.find('.modal-body').css({
            'overflow-y': 'auto',
            'max-height': '80vh'
        });
    } else {
        modal.find('.modal-dialog').removeClass('modal-90');
        modal.find('.modal-body').removeAttr("style");
    }
    modal.modal();
}

function getObjectFromEncodedString(params) {
    return JSON.parse(decodeURIComponent(params || '{}'));
}

function getEncodedStringFromObject(params) {
    return encodeURIComponent(JSON.stringify(params));
}

function generatePaymentRequestHistoryTableHtml(payment_history_data_list) {
    // Reset the total dealed amount
    $(`[name="total_dealed_amount"]`).val(0);
    // Reset the payment history card
    $(`#payment_history_card .card-body`).html('');
    $(`#payment_history_card`).hide();

    if (payment_history_data_list.length === 0) return;

    // Generate the payment history table html
    let total_dealed_amount = 0;
    let total_amount_received = 0;
    let total_requested_not_paid_amount = 0;
    let html = '';
    for (let i = 0; i < payment_history_data_list.length; i++) {
        // Iterating for each deal
        let deal_details = payment_history_data_list[i];
        const deal_id = deal_details[0];
        let total_amount_received_in_deal = 0;
        let total_requested_not_paid_amount_in_deal = 0;
        let temp_html = '';
        let payment_history = deal_details[3]
        total_dealed_amount += deal_details[1];
        let is_all_txn_paid = true;
        const is_deal_delivered = Object.values(JSON.parse(deal_details[2]).sold_products).every(value => value.is_delivered);
        for (let j = 0; j < payment_history.length; j++) {
            // Iterating for each transaction in the deal
            let payment_history_details = payment_history[j];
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
                payment_received_date_html = `<br/><i class="fa fa-info-circle text-primary show_receiver_details_icon" title="Click to see Receiver Details" onclick="showRecieverDetails(${payment_history_details[4]}, '${btoa(payment_history_details[7])}');" style="cursor: pointer;"></i>`;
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
        let due_date_left_in_days = Math.ceil((new Date(deal_pending_amount_due_date).getTime() - (new Date()).getTime()) / (1000 * 60 * 60 * 24));
        let due_date_html = (total_pending_amount_in_deal > 0 || !is_all_txn_paid) ? `<span class="blink">Due Date: ${localDatetimeString(convertEpochTimeInUTC(deal_pending_amount_due_date), false)} (${due_date_left_in_days} Day Left)</span>` : ``;

        // Create the undelivered items html for support team
        let undelivered_items_html_for_support_team = '';
        if (IS_SUPPORT_TEAM_USER) {
            let sold_products = deal_details[2];
            if (sold_products.length > 0) {
                undelivered_items_html_for_support_team = ShowSelectedProductListInDeal(sold_products, deal_id);
            }
        }

        let is_last_txn_link_expired = isLastLinkExpired(payment_history);

        html += `
            <div class="row">
                <div class="col-sm-12 text-center">
                    <div class="card">
                        <div class="card-header p-0">
                            <table class="table table-bordered m-0 table-fixed">
                                <tr class="font-weight-bold text-left bg-info text-dark">
                                    <td class="align-middle border-0" style="font-size:medium;">Deal ${i + 1}
                                        <i class="fa fa-info-circle ml-2 hide_for_support" title="Click to see Deal Description" data-deal_details="${btoa(deal_details[2])}" onclick="ShowSelectedProductListInDeal(this);" style="cursor: pointer;"></i>
                                    </td>
                                    <td colspan="4" class="align-middle border-0 text-right" style="font-size:medium;">
                                        ${IS_SUPPORT_TEAM_USER
                                            ? is_deal_delivered
                                                ? `<span class="badge badge-success mr-3">Delivered</span>`
                                                : `<span class="badge badge-danger mr-3">Not Delivered</span>`
                                            : ''
                                        }
                                    </td>
                                    ${IS_SUPPORT_TEAM_USER || is_all_txn_paid ? ''
                                        : `<td class="align-middle border-0" style="font-size:medium;">
                                                <button class="btn ${is_last_txn_link_expired ? "btn-danger" : "btn-success"}"
                                                    onclick="resendLastUnpaidTxnMail(this, ${deal_id}, ${is_last_txn_link_expired})">
                                                        ${is_last_txn_link_expired ? "Generate Link and Send the Last Unpaid Transaction Mail" : "Resend the Last Unpaid Transaction Mail"}
                                                </button>
                                            </td>`
                                    }
                                </tr>
                                <tr class="hide_for_support">
                                    <td class="align-middle">
                                        <b>Total Deal Amount:</b> ₹${deal_details[1].toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Total Received Amount:</b> ₹${total_amount_received_in_deal.toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Total Pending Amount:</b> <span style="${total_pending_amount_in_deal > 0 ? `color:red; font-weight:bold;` : ``}">₹${(total_pending_amount_in_deal).toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Total Requested Not Paid Amount:</b> <span style="${total_requested_not_paid_amount_in_deal > 0 ? `color:red; font-weight:bold;` : ``}">₹${(total_requested_not_paid_amount_in_deal).toLocaleString('en-IN')}
                                    </td>
                                    <td class="align-middle">
                                        <b>Deal Created:</b> ${localDatetimeString(deal_details[4])}
                                    </td>
                                </tr>
                            </table>
                        </div>
                        <div class="card-body p-0">
                            ${ IS_SUPPORT_TEAM_USER ? `${undelivered_items_html_for_support_team}` : `` }
                            <table class="table table-responsive-sm table-bordered m-0 hide_for_support">
                                <tr>
                                    <th class="align-middle th-sm-1">#</th>
                                    <th class="align-middle th-sm-3">Request By</th>
                                    <th class="align-middle th-sm-2">TXNID</th>
                                    <th class="align-middle th-sm-3">Payment Method<br/><small>(Gateway Id)</small></th>
                                    <th class="align-middle th-sm-1">Amount</th>
                                    <th class="align-middle th-sm-2">Status</th>
                                </tr>
                                ${temp_html}
                                ${total_pending_amount_in_deal - total_requested_not_paid_amount_in_deal > 0 ? `<tr><td colspan="6"><button class="btn badge badge-warning ml-2" onclick="openCollectDueAmountModal(${deal_details[0]}, ${parseFloatWithLimitedPrecision(total_pending_amount_in_deal - total_requested_not_paid_amount_in_deal)});"><i class="fa fa-plus-circle"></i> Collect Due Amount</button></td></tr>` : ''}
                            </table>
                        </div>
                    </div>
                </div>
            </div>`;
    }
    html = `
        <div class="row hide_for_support">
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

    // Update the total dealed amount
    $(`[name="total_dealed_amount"]`).val(total_dealed_amount);
    // Update the payment history card
    $(`#payment_history_card .card-body`).html(html);
    $(`#payment_history_card`).show();
}

function ShowSelectedProductListInDeal(elem_or_sold_products_data, deal_id = null) {
    // Since support team needs to see only the product list sold under the deal, we need not show the modal.
    // If IS_SUPPORT_TEAM_USER is true, then return the html instead of showing the modal and hide the amount related columns.
    const post_sales_automation_modal = $(`#post_sales_automation_modal`);

    let deal_details = {};
    if (IS_SUPPORT_TEAM_USER) {
        deal_details = elem_or_sold_products_data;
    } else {
        deal_details = atob(elem_or_sold_products_data.dataset.deal_details);
        post_sales_automation_modal.find('.modal-title').html('Deal Description');
    }
    deal_details = JSON.parse(deal_details);
    let modal_body_html = '';
    $.each(deal_details.sold_products, function (prod_id, prod_details) {
        // Get the product name
        let prod_name = '';
        if (getProductDetailsForProductID(prod_id) && getProductDetailsForProductID(prod_id).name) {
            prod_name = getProductDetailsForProductID(prod_id).name;
        } else if (prod_id === 'T+2') {
            if (deal_details.hasOwnProperty('zero_cut_amount')) {
                prod_name = `Enable T+2 with Transaction Amount: ${deal_details.zero_cut_amount}`;
            } else if (deal_details.hasOwnProperty('zero_cut_transactions')) {
                prod_name = `Enable T+2 with Transaction Count: ${deal_details.zero_cut_transactions}`;
            } else if (deal_details.selected_plan_name.includes('Unlimited')) {
                prod_name = `Enable T+2 with Unlimited Transactions for ${deal_details.selected_plan_name.split(' ').slice(1).join(' ')}`;
            }
        } else if (prod_id === 'gibboncombo') {
            prod_name = 'Combo Price - Essential Addons';
        } else {
            prod_name = prod_id;
        }

        modal_body_html += `
            <tr>
                <td class="text-center align-middle">
                    ${prod_name} ${prod_details.units ? `X ${prod_details.units}` : ``}
                </td>
                <td class="text-center align-middle hide_for_support">
                    ₹${prod_details.price.toLocaleString('en-IN')}
                </td>
                <td class="text-center align-middle">
                    ${ prod_details.is_delivered ? `<span class="badge badge-success">Delivered</span>` : `<span class="badge badge-danger">Not Delivered</span>` }
                </td>
                <td class="text-center align-middle hide_for_sales">
                    ${ prod_details.is_delivered ? `` : `<button class="btn btn-sm btn-primary" onclick="updateProductStat(this, ${deal_id}, '${prod_id}');">Mark Delivered</button>` }
                </td>
                <td class="text-left align-middle">
                    <form style="min-width: 8rem;">
                        <div class="input-group">
                            <input class="form-control" type="text" name="remaks" placeholder="Add Remarks ..." value="${ prod_details.remarks || '' }" disabled required>
                            <button class="btn btn-square hide_for_sales" type="button" onclick="editRemarks(this)">
                                <i class="icon-pencil icons"></i>
                            </button>
                            <button class="btn btn-square hide_for_sales" type="button" style="display: none;" onclick="updateProductStat(this, ${deal_id}, '${prod_id}', true);" data-toggle="tooltip" data-placement="top" data-original-title="Update Remarks">
                                <i class="fa fa-save"></i>
                            </button>
                            <input type="submit" style="display: none;">
                        </div>
                    </form>
                </td>
            </tr>`;
    });
    modal_body_html = `
        <div class="col-md-12 border p-0" style="max-height: 800px; overflow-y: auto;">
            <table id="myTable" class="table table-bordered m-0">
                <thead>
                    <tr>
                        <th class="text-center align-middle">Product Name</th>
                        <th class="text-center align-middle hide_for_support">Product Amount</th>
                        <th class="text-center align-middle">Delivery Status</th>
                        <th class="text-center align-middle hide_for_sales">Mark Delivered</th>
                        <th class="text-center align-middle">Remarks</th>
                    </tr>
                </thead>
                <tbody>
                    ${modal_body_html}
                </tbody>
            </table>
        </div>`;

    if (IS_SUPPORT_TEAM_USER) {
        return modal_body_html;
    }

    post_sales_automation_modal.find('.modal-body').html(modal_body_html);
    showModal(true);
}

function resendLastUnpaidTxnMail(button, deal_id, is_last_link_expired) {
    if (!CUSTOMER_ID) {
        generateAlert(false, 'Invalid Lead ID');
        return;
    }

    function toggleButtonState(btn, expired) {
        if (!expired) return;
        $(btn).removeClass('btn-danger').addClass('btn-success')
            .html('Resend the Last Unpaid Transaction Mail')
            .attr('onclick', `resendLastUnpaidTxnMail(this, ${deal_id}, false)`);
    }

    let days_to_expiry = null;
    if (is_last_link_expired) {
        while (true) {
            let input = prompt("Number of days after which the link should expire? (1-180)");
            if (input === null) return;

            let days = parseInt(input, 10);
            if (!isNaN(days) && days >= 1 && days <= 180) {
                days_to_expiry = days;
                break;
            }
            alert("Please enter a valid number between 1 and 180.");
        }
    }

    let form_data = {
        action: 'init_payment',
        resend_last_mail: true,
        is_last_link_expired: is_last_link_expired,
        days_to_expiry: days_to_expiry,
        customer_id: CUSTOMER_ID,
        client_deal_id: deal_id,
        customer_mobile: $('[name="Mobile"]').val(),
        customer_name: $('[name="FirstName"]').val(),
        customer_email: $('[name="EmailAddress"]').val(),
        customer_deal_owner_email: $('[name="OwnerIdEmailAddress"]').val()
    };

    // Show the loader
    $('#ajax_loader').fadeIn();
    $.post('/api/v1/global_user/post_sales_automation', form_data, resp => {
        generateAlert(resp.status, resp.status ? 'Email sent successfully' : resp.msg);
        toggleButtonState(button, is_last_link_expired);
    }).always(() => {
        // Hide the loader and adjust UI
        $('#ajax_loader').fadeOut();
        $('#add_loader').css('display', 'none');
    });
}


function openCollectDueAmountModal(client_deal_id, total_pending_amount) {
    let post_sales_automation_modal = $(`#post_sales_automation_modal`);
    post_sales_automation_modal.find('.modal-title').html('Collect Deal Amount');
    let modal_body_html = `
        <div class="container">
            <form class="row mb-2 justify-content-center" onsubmit="checkAndSubmitForm(this, ${client_deal_id});return false;">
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
                    <input name="amount_to_receive_from_due_amount" class="form-control" type="number" min="1" max="${total_pending_amount}" step=${Math.pow(10, -DECIMAL_PRECISION)} required />
                </div>
                <div class="col-md-4">
                    <input class="btn btn-sm btn-primary" type="submit" value="Collect Due Amount" />
                </div>
            </form>
        </div>`;
    post_sales_automation_modal.find('.modal-body').html(modal_body_html);
    showModal();
}

function generateMinPriceColHtml(product_id, product_details, hide_last_column) {
    return `
        <table style="width:100%;" class="table-borderless">
            <tr>
                <td class="align-middle">
                    ${product_details.pitch_price ? `₹${product_details.pitch_price.toLocaleString('en-IN')}` : ``}
                </td>
                <td class="unit_td_${product_id} align-middle text-center">
                    <span style="display:none;">${(product_details.units_allowed === true && product_details.descendant_min_unit_based_pricing !== true) ? 'X' : ''}</span>
                </td>
                <td class="unit_td_${product_id} align-middle">
                    ${product_details.units_allowed === true ? `
                        <span style="display:none;">
                            <input
                                id="unit_${product_id}"
                                class="form-control"
                                name="unit_${product_id}"
                                ${hide_last_column ? '' : `onchange="updateProductDealAmount('${product_id}', true);"`}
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

function generateTableRow(product_id, product_details, parent_product_id = null, show_descendant = false, nested_descendant = false, hide_last_column = false) {
    let min_price_col_html = generateMinPriceColHtml(product_id, product_details, hide_last_column);
    let price_field_html = product_details.descendant_min_unit_based_pricing !== true ? `
        <div class="row m-0">
            <input id="prod_actual_price_${product_id}" class="col-md-3 form-control text-center" style="display:none" ${hide_last_column ? '' : `onchange="updateProductDealAmount('${product_id}');"`} type="number" />
            <span class="col-md-1" style="align-content: center; display: none;">+</span>
            <input id="prod_gst_${product_id}" class="col-md-3 form-control text-center" style="display: none;" type="number" disabled />
            <span class="col-md-1" style="display: none; align-content: center;">=</span>
            <input style="display: none; width:33%" id="prod_${product_id}" type="number" min="1" step="0.01" class="col-md-4 form-control text-center" name="product_amount_${product_id}" ${hide_last_column ? '' : `onkeyup="updateProductDealAmount('${parent_product_id}');"`} ${hide_last_column ? '' : `onchange="updateProductDealAmount('${parent_product_id}');"`} readonly="true" />
        </div>` : ``;
    let html = `
        <tr style="${parent_product_id !== null && !show_descendant ? `display: none;` : ``}" class="${parent_product_id !== null ? `descendant_of_core_product_${parent_product_id}` : ''}">
            <td class="col-md-4 align-middle ${parent_product_id !== null && !nested_descendant ? `pl-5` : ``} pb-1">
                <div class="form-check">
                    <input 
                        id="prod_id_${product_id}"
                        class="form-check-input"
                        name="prod_id"
                        onchange="addOnClickHandler(this, ${hide_last_column});"
                        type="checkbox"
                        value="${product_id}"
                        data-gst_not_applicable="${product_details.gst_not_applicable === true}"
                        data-gst_not_applicable="${product_details.gst_not_applicable === true}"
                        data-partial_payment_not_applicable="${product_details.partial_payment_not_applicable === true}"
                        data-recurring_sales="${product_details.recurring_sales === true}"
                        data-other_descendant_not_allowed="${product_details.other_descendant_not_allowed === true}"
                        data-descendant_min_unit_based_pricing="${product_details.descendant_min_unit_based_pricing === true}"
                        data-descendant_product_details="${getEncodedStringFromObject(product_details.descendant || {})}"
                        data-predefine_units="${product_details.predefine_units ? product_details.predefine_units : null}"
                        ${product_details.offers ? `data-offer_price="${btoa(JSON.stringify(product_details.offers || {}))}"` : ''}
                        ${parent_product_id !== null ? `data-parent_prod_id="${parent_product_id}"` : ``}
                        ${product_details.total_unit_in_set !== undefined ? `data-total_unit_in_set="${product_details.total_unit_in_set}"` : ``}
                        ${parent_product_id !== null && !show_descendant ? `disabled` : ``}
                    />
                    <label class="form-check-label" for="prod_id_${product_id}">
                        ${parent_product_id === null ? `<input class="discount_price" type="hidden" name="discount_price_${product_id}"/>` : ``}
                        ${product_details.name}
                        ${product_details.description ? product_details.description : ''}
                        ${product_details.total_unit_in_set !== undefined ? `<br/><small class="text-muted">Total Units in 1 Set: ${product_details.total_unit_in_set}</small>` : ''}
                        ${product_details.gst_not_applicable === true ? `<br/><small class="text-muted">(GST not applicable)</small>` : ''}
                    </label>
                </div>
            </td>
            <td id="min_price_${product_id}" data-value="${product_details.min_price}" class="col-md-2 pt-0 pr-0 pb-0 pl-0 align-middle ">
                ${min_price_col_html}
            </td>
            ${
                hide_last_column !== true
                    ? `<td class="col-md-4 pt-1 pr-0 pb-1 pl-0 align-middle">
                            <div class="row m-0">
                                ${price_field_html}
                            </div>
                        </td>`
                    : ``
            }
            </tr>`;
    return html;
}

function generateProductListTableHtml(post_sales_products) {
    let table_body = $("#myTable tbody");
    table_body.html('');
    $.each(post_sales_products, function (product_id, product_details) {
        if ((!product_details.recurring_sales && PURCHASED_PRODUCTS.has(product_id)) || (product_details.requires_portal === true && WL_ID_OF_CUSTOMER === null)) {
            return;
        }
        table_body.append(generateTableRow(product_id, product_details));
    });
}

function init() {
    $.get(`/static/json/post_sales_products.json`, function (resp_data) {
        post_sales_products = resp_data;
    }).done(() => {
        if (window.location.search.includes('customer_id_post_submit')) {
            const url_params = new URLSearchParams(window.location.search);
            $(`#customer_id`).val(parseInt(url_params.get('customer_id_post_submit')));
            // Remove customer_id from URL
            url_params.delete('customer_id_post_submit');
            const new_url = window.location.pathname + url_params.toString();
            window.history.replaceState(null, null, new_url);
            getLeadDetails(() => {
                // Open the modal to make payment for the last pending amount
                $("#payment_history_card").find("i.show_receiver_details_icon").last().trigger('click');
            });
        }
    }).fail(() => {
        generateAlert(false, 'Unable to fetch products data.');
    });
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function updateProductDealAmount(prod_id, called_from_units = false) {
    function getPlanForGibbon(use_addons_over_price) {
        let gibbon_prod_id = '1';   // Gibbon Product ID from JSON
        if (!$(`#prod_id_${gibbon_prod_id}`).prop('checked')) {
            return null;
        }
        let offer_price_mapping = post_sales_products[gibbon_prod_id].offers.plans,
            plans_sub_set       = offer_price_mapping,
            major_plan_selected = $('input[name="plan"]:visible:checked').val() || null;
        if (major_plan_selected) {
            plans_sub_set = offer_price_mapping.filter(plan => plan.class === major_plan_selected);
        }
        if (use_addons_over_price) {
            let num_addons_selected = $(`input[data-parent_prod_id="${gibbon_prod_id}"]:checked`).length,
                selected_plan       = plans_sub_set.find(plan => num_addons_selected <= plan.max_addons);
            return selected_plan;
        } else {
            let gibbon_amount = $(`#prod_actual_price_${gibbon_prod_id}`).val() || 0,
                plan_to_use   = plans_sub_set.reduce((prev, curr) => {
                if (curr.min_price <= gibbon_amount && curr.min_price > prev.min_price) {
                    return curr;
                }
                return prev;
            }, offer_price_mapping[0]);
            return plan_to_use;
        }
    }

    if (prod_id) {  // If prod_id is not null or undefined
        let descendant_product_details = $(`#prod_id_${prod_id}`).data('descendant_product_details'),
            is_parent_product          = Object.keys(getObjectFromEncodedString(descendant_product_details)).length > 0 || !$(`#prod_id_${prod_id}`).data('parent_prod_id'),
            gibbon_prod_id             = '1', // Gibbon Product ID from JSON
            gibbon_sold                = Object.keys(post_sales_products[gibbon_prod_id].descendant).some(id => PURCHASED_PRODUCTS.has(id)),
            discount_units             = 0,
            free_product_ids           = new Set();

        // Get all the free product ids
        post_sales_products[gibbon_prod_id].offers.plans.forEach(plan => {
            if (Object.keys(plan).includes('allowed_free_product')) {
                Object.keys(plan.allowed_free_product).forEach(key => {
                    free_product_ids.add(key);
                });
            }
        });

        // Section dedicated to only parent as they need to iterate over all the selected child elements
        if (is_parent_product) {
            let offer_price_mapping = $(`#prod_id_${prod_id}`).data('offer_price');
            offer_price_mapping     = offer_price_mapping ? JSON.parse(atob(offer_price_mapping)) : {};

            let total_min_price          = 0,
                total_deal_price         = 0,
                total_units              = 0,
                selected_sub_addons_elem = $(`input[data-parent_prod_id="${prod_id}"]:checked`);

            // Relevant for product price is not defined
            const min_set_price      = parseFloat($(`#min_price_${prod_id}`).data('value')),
                  total_units_in_set = parseInt($(`#prod_id_${prod_id}`).data('total_unit_in_set'));
            // --------------------------------------------------------

            // Calculate the total deal price and total minimum price
            selected_sub_addons_elem.each(function (index, element) {
                // There are 2 kinds of child elements: Having product price and not having it.
                // And the prime characterestic of the child element not having product price is that, its only driven with "unit".
                if ($(`#prod_${element.value}`).length) {   // Product price is defined for this element
                    let min_price  = parseFloatWithLimitedPrecision($(`#min_price_${element.value}`).data('value') || 0),
                        prod_price = parseFloatWithLimitedPrecision($(`#prod_actual_price_${element.value}`).val());
                    total_min_price += min_price;
                    total_deal_price += isNaN(prod_price) ? min_price : prod_price;
                } else {    // NO Product price is defined for this element
                    total_units += parseInt($(`#unit_${element.value}`).val());
                    const total_sets = Math.ceil(total_units / total_units_in_set);
                    $(`#unit_${prod_id}`).val(total_sets);
                    total_min_price  = min_set_price * total_sets;
                    total_deal_price = total_min_price;
                }
            });

            // Calculate the discount price based on the selected products defined on parent product
            let discount_price = 0;
            if ($(`#prod_id_${gibbon_prod_id}`).prop('checked')) {
                if (gibbon_sold) {  // After portal sold
                    if (prod_id === gibbon_prod_id) {
                        if ('second_deal_gibbon_combos' in offer_price_mapping && selected_sub_addons_elem.length > 0) {
                            // Give discounts based on the number of addons selected
                            let slabs_to_use  = offer_price_mapping.second_deal_gibbon_combos,
                                selected_slab = Object.keys(slabs_to_use).find(slab => parseInt(slab) >= selected_sub_addons_elem.length);
                            if (selected_slab) {
                                discount_price = Math.max(0, total_min_price - slabs_to_use[selected_slab]);
                                if ((total_deal_price - discount_price) < slabs_to_use[selected_slab]) {
                                    total_deal_price = slabs_to_use[selected_slab];
                                }
                            }
                        }
                    }
                } else {    // Before portal sold
                    if (prod_id === gibbon_prod_id) {
                        // Give discounts based on the number of addons selected
                        let plan_to_use = getPlanForGibbon(true);
                        if (plan_to_use) {
                            discount_price = Math.max(0, total_min_price - plan_to_use.min_price);
                            if ((total_deal_price - discount_price) < plan_to_use.min_price) {
                                total_deal_price = plan_to_use.min_price;
                            }
                        }
                        // Trigger changes for products that are dependent on Gibbon price
                        free_product_ids.forEach(free_prod_id => {
                            if ($(`#prod_id_${free_prod_id}`).prop('checked')) {  // Update the Addon price if Gibbon price is updated as the plan could have changed
                                Promise.resolve().then(() => {
                                    $(`#prod_actual_price_${free_prod_id}, #unit_${free_prod_id}`).trigger('change');
                                });
                            }
                        });
                    } else {
                        let plan_to_use = getPlanForGibbon(false);
                        if (Object.keys(plan_to_use || {}).includes('allowed_free_product')) {
                            let is_free_product = Object.keys(plan_to_use.allowed_free_product || {}).includes(prod_id);
                            if (is_free_product && $(`#prod_id_${prod_id}`).prop('checked')) {
                                if (plan_to_use.allowed_free_product[prod_id].max_discount_price) { // If Study Notes is allowed for free in the plan
                                    discount_price = Math.min(total_min_price, plan_to_use.allowed_free_product[prod_id].max_discount_price);
                                } else if (plan_to_use.allowed_free_product[prod_id].max_discount_units) { // If Affiliate Dashboard is allowed for free in the plan
                                    discount_units = plan_to_use.allowed_free_product[prod_id].max_discount_units;
                                }
                            }
                        }
                    }
                }
            }

            // Update the discount price in the hidden field
            $(`input[name="discount_price_${prod_id}"]`).val(discount_price);

            // Hide the visible additional discount applied field
            let additional_disc_applied_elem = $(`#additional_disc_applied`);
            additional_disc_applied_elem.hide();
            // Update the total discount amount
            let total_discount_amount = [...document.querySelectorAll('.discount_price')].reduce((acc, input) => acc + (+input.value || 0), 0);
            // Selectively show the related fields
            if (total_discount_amount > 0) {
                additional_disc_applied_elem.find(`span`).html(total_discount_amount.toLocaleString('en-IN'));
                additional_disc_applied_elem.show();
            }
            // Update product actual price for the selected product
            $(`#prod_actual_price_${prod_id}`).attr('readonly', true).val(total_deal_price - discount_price);
        } else {
            // Apply discount units on child elements
            let plan_to_use    = getPlanForGibbon(false),
                parent_prod_id = $(`#prod_id_${prod_id}`).data('parent_prod_id') || null;
            if (Object.keys(plan_to_use || {}).includes('allowed_free_product')) {
                let is_free_product = Object.keys(plan_to_use.allowed_free_product || {}).includes(prod_id);
                if (!gibbon_sold && $(`#prod_id_${parent_prod_id}`).prop('checked')) {  // Before portal sold
                    if (is_free_product && $(`#prod_id_${prod_id}`).prop('checked') && 'max_discount_units' in plan_to_use.allowed_free_product[prod_id]) {
                        discount_units = plan_to_use.allowed_free_product[prod_id].max_discount_units;
                    }
                }
            }
        }

        // Section dedicated to only the selected row. It can be both child & parent.
        if ($(`#prod_${prod_id}`).length) { // Section dedicated to child & parent that have product price
            let min_price = parseFloatWithLimitedPrecision($(`#min_price_${prod_id}`).data('value')),
                unit      = parseInt($(`#unit_${prod_id}`).val());
            unit = isNaN(unit) ? 1 : unit;
            unit = Math.max(0, unit - discount_units);
            let min_prod_deal_amount = min_price * unit;

            if (called_from_units || min_prod_deal_amount >= parseFloat($(`#prod_actual_price_${prod_id}`).val() || 0)) {
                $(`#prod_actual_price_${prod_id}`).attr('min', min_prod_deal_amount).val(min_prod_deal_amount);
            }
            // Update the deal amount of the product / parent product
            let prod_deal_amount          = parseFloatWithLimitedPrecision($(`#prod_actual_price_${prod_id}`).val()),
                gst_not_applicable        = $(`#prod_id_${prod_id}`).data('gst_not_applicable'),
                prod_deal_amount_with_gst = prod_deal_amount;
            if (gst_not_applicable === false) {
                prod_deal_amount_with_gst += prod_deal_amount * GST_PERCENTAGE;
            }
            prod_deal_amount_with_gst = parseFloatWithLimitedPrecision(prod_deal_amount_with_gst);
            $(`#prod_gst_${prod_id}`).val(parseFloatWithLimitedPrecision(prod_deal_amount_with_gst - prod_deal_amount)).trigger('change');
            $(`#prod_${prod_id}`).attr('min', prod_deal_amount_with_gst).val(prod_deal_amount_with_gst).trigger('change');
        } else {
            // Section dedicated to child & parent that have no product price.
            // And the prime characterestic of the element not having min_price is that, its only driven with "unit".
            const parent_prod_id = $(`#prod_id_${prod_id}`).data('parent_prod_id');
            $(`#unit_${parent_prod_id}`).trigger('change');
        }
        // --------------------------------------------------------------------------------------------------------------

        // Show radio buttons for selection of plans when Gibbon is not sold
        if (!gibbon_sold && prod_id === gibbon_prod_id) {
            // Hide all related fields
            $(`#input_basic, #input_growth, #input_unlimited`).prop('disabled', true).parent().hide();
            $(`#label_for_plan_selection`).hide();
            // Selectively show the fields as per the plan selected
            if ($(`#prod_id_${gibbon_prod_id}`).prop('checked')) {
                // Show the radio buttons based on the plan selected based on price
                let plan_to_use = getPlanForGibbon(false);
                if (plan_to_use) {
                    $(`#label_for_plan_selection`).show();
                    if (plan_to_use.class === 'basic') {
                        $(`#input_basic`).prop('disabled', false).parent().show();
                    } else if (plan_to_use.class === 'growth') {
                        $(`#input_basic, #input_growth`).prop('disabled', false).parent().show();
                    } else if (plan_to_use.class === 'unlimited') {
                        $(`#input_basic, #input_growth, #input_unlimited`).prop('disabled', false).parent().show();
                    }
                }
                // Show the reladed fields based on the plan selected based on price and plan selected by the user
                plan_to_use = getPlanForGibbon(false);
                if (plan_to_use) {
                    // Hide all related fields
                    $(`#zero_cut_amount, #zero_cut_transactions, #unlimited_time_period`).prop('disabled', true).parent().parent().hide();

                    // Selectively show the fields as per the plan selected
                    if (plan_to_use && $(`#prod_id_${gibbon_prod_id}`).prop('checked')) {
                        // This will show the relevant fields for the selected plan even when not manually selected by the user
                        if (plan_to_use.cap_limit[0] === 'txn_count') {
                            if (plan_to_use.cap_limit[2][0] === -1) {   // If Unlimited Plan is selected
                                // Depending on the total price of the gibbon add time selection option to the above select
                                let gibbon_amount = parseInt($('#prod_actual_price_1').val() || 0),
                                    options = `<option value="" disabled selected>Select time period</option>`;
                                if (gibbon_amount >= 150000) {
                                    options += `<option value="6">6 months</option>`;
                                }
                                if (gibbon_amount >= 200000) {
                                    options += `<option value="12">12 months</option>`;
                                }
                                if (gibbon_amount >= 350000) {
                                    options += `<option value="24">24 months</option>`;
                                }
                                if (gibbon_amount >= 1000000) {
                                    options += `<option value="60">60 months</option>`;
                                }
                                $(`#unlimited_time_period`).html(options).prop('disabled', false).parent().parent().show();
                            } else {  // If Growth Plan is selected
                                $(`#zero_cut_transactions`).attr('min', plan_to_use.cap_limit[2][0]).attr('max', plan_to_use.cap_limit[2][1]).prop('disabled', false).parent().parent().show();
                            }
                        } else if (plan_to_use.cap_limit[0] === 'txn_amount') { // If Basic Plan is selected
                            $(`#zero_cut_amount`).attr('min', plan_to_use.cap_limit[2][0]).attr('max', plan_to_use.cap_limit[2][1]).prop('disabled', false).parent().parent().show();
                        }
                    }
                }
            }
        }

        // update total deal and receive amount
        let current_selection_amount        = 0,
            total_amount_no_partial_payment = 0,
            total_taxable_amount            = 0,
            total_non_taxable_amount        = 0,
            total_deal_amount               = 0;
        $('input[name="prod_id"]:checked:not(:disabled)').map(function () {
            if ($(`#prod_id_${$(this).val()}`).data('parent_prod_id') !== undefined) return;
            let amount = parseFloatWithLimitedPrecision($(`#prod_${$(this).val()}`).val()) || 0;
            current_selection_amount += amount;
            let deal_amount = parseFloatWithLimitedPrecision($(`#prod_actual_price_${$(this).val()}`).val()) || 0;
            total_deal_amount += deal_amount;
            if ($(this).data('partial_payment_not_applicable')) {
                total_amount_no_partial_payment += amount;
            }
            if (!$(this).data('gst_not_applicable')) {
                total_taxable_amount += amount;
            } else {
                total_non_taxable_amount += amount;
            }
        });
        current_selection_amount = parseFloatWithLimitedPrecision(current_selection_amount);
        let total_non_gst_amount = total_taxable_amount / (1 + GST_PERCENTAGE),
            total_gst            = total_taxable_amount - total_non_gst_amount;

        // Update the lower section of the page for deal related amounts
        // Hide tooltip
        $(`label[for="total_amount"] button`).hide();
        // Update and show the fields as per the selected products
        $('#current_selection_amount').val(total_deal_amount).parent().show();
        $('#total_gst').val(total_gst).parent().show();
        $(`input[name="current_selection_amount"]`).val(current_selection_amount).parent().show();

        let total_discount_amount   = [...document.querySelectorAll('.discount_price')].reduce((acc, input) => acc + (+input.value || 0), 0),
            tooltip_html_text_parts = [];
        if (total_non_taxable_amount > 0) {
            tooltip_html_text_parts.push(`<b>Total Non-Taxable Amount:</b> ₹${total_non_taxable_amount.toLocaleString('en-IN')}`);
        }
        if (total_discount_amount > 0) {
            tooltip_html_text_parts.push(`<b>Total Discount Amount:</b> ₹${total_discount_amount.toLocaleString('en-IN')}`);
        }
        if (tooltip_html_text_parts.length > 0) {
            let tooltip_html = tooltip_html_text_parts[0];
            if (tooltip_html_text_parts.length > 1) {
                tooltip_html = `<ul class="wide_width_tooltip mb-0 text-left" style='padding: 0; list-style-position: inside;'>${tooltip_html_text_parts.map((_) => { return `<li>${_}</li>` }).join('')}</ul>`
            }
            $(`label[for="total_amount"] button`)
                .attr('data-original-title', tooltip_html)
                .tooltip({ trigger: 'hover' }).show();
        }

        if (current_selection_amount > 0) {
            $(`input[name="amount_to_recieve"]`).attr('max', current_selection_amount);
        } else {    // If the current selection amount is 0 then hide the additional discount applied
            $(`#additional_disc_applied`).hide();
        }
        $(`input[name="amount_to_recieve"]`).attr('min', total_amount_no_partial_payment || 1);
        // --------------------------------------------------------------------------------------------------------------
    }
}

function addOnClickHandler(elem, hide_last_column = false) {
    let prod_id = elem.value,
        parent_prod_id = elem.dataset.parent_prod_id,
        other_descendant_not_allowed = elem.dataset.other_descendant_not_allowed,
        elem_checked = elem.checked,
        descendant_product = $(`input[data-parent_prod_id="${prod_id}"]`),
        descendant_product_details = getObjectFromEncodedString(elem.dataset.descendant_product_details),
        predefine_units = $(elem).data('predefine_units');

    $(`input[name="amount_to_recieve"]`).val('');
    $(`#prod_actual_price_${prod_id}, #prod_${prod_id}`).attr('required', elem_checked);
    $(`#prod_actual_price_${prod_id}, #unit_${prod_id}`).attr('readonly', !elem_checked).attr('disabled', !elem_checked);
    descendant_product.attr('disabled', !elem_checked);
    // Disable all the descendant products of the selected product Gibbon
    if (other_descendant_not_allowed === 'true') {
        $(`input[data-parent_prod_id="${parent_prod_id}"]:not(#prod_id_${prod_id})`).attr('disabled', elem_checked).prop('checked', false).trigger('change');
    }
    updateProductDealAmount(prod_id);
    if (elem_checked) {
        if (predefine_units in PRODUCT_DETAILS_FOR_CLIENT && PRODUCT_DETAILS_FOR_CLIENT[predefine_units] !== null) {
            $(`#unit_${prod_id}`).val(PRODUCT_DETAILS_FOR_CLIENT[predefine_units]).trigger('change').attr('readonly', true);
        } else if (predefine_units !== null && PRODUCT_DETAILS_FOR_CLIENT[predefine_units] === null) {
            $(`#unit_${prod_id}`).closest('table').parent().parent().hide();
        } else {
            $(`#unit_${prod_id}`).val($(`#unit_${prod_id}`).attr('min') || 1).trigger('change').attr('readonly', false);
        }
        $(`#prod_${prod_id}, .unit_td_${prod_id} > span`).show();
        $(`#prod_${prod_id}`).parent().children().show();

        addDescendantProducts(descendant_product_details, prod_id, false, hide_last_column);

        if (descendant_product.length > 0) {
            descendant_product.closest('tr').show();
            $(`#prod_actual_price_${prod_id}, #unit_${prod_id}`).attr('readonly', true);
        }
    } else {
        $(`#unit_${prod_id}`).val(0).trigger('change').attr('readonly', false);
        $(`#prod_${prod_id}, #prod_actual_price_${prod_id}, #prod_gst_${prod_id}`).val('');
        $(`#prod_${prod_id}`).parent().children().hide();
        $(`#prod_${prod_id}, .unit_td_${prod_id} > span`).hide();
        // Remove Descendant Product Row from Table
        $(`.descendant_of_core_product_${prod_id}`).remove();
    }

    // Disable Actual Price Field if any descendant products are present
    if (Object.keys(descendant_product_details).length > 0) {
        $(`#prod_actual_price_${prod_id}`).attr('readonly', true);
    }
}

function addSelectedProductsToMainTable(called_from_the_first_deal_reserved_addon_card = false, root_prod_id = null) {
    // Select all the checked products and add them to the main table
    let grand_parent_id = $(`#grand_parent_id`).val(),
        children_selected_products = $(`input[data-parent_prod_id="${grand_parent_id}"]:checked`);

    if (BOOKS_PROD_IDS.includes(root_prod_id.toString())) {
        const total_units_in_set = post_sales_products[root_prod_id].total_unit_in_set;
        let total_units = 0;
        $.each(children_selected_products, (_, elem) => {
            total_units += parseInt($(`input[name="unit_${elem.value}"]`).val());
        });

        if (total_units % total_units_in_set) {
            return generateAlert(false, `Total units should be a multiple of ${total_units_in_set}.`);
        }
    }

    if (children_selected_products.length === 0) {
        return generateAlert(false, 'Please select products for the deal.');
    }

    let row_to_insert_after = $(`#prod_id_${grand_parent_id}`).closest('tr');
    if (called_from_the_first_deal_reserved_addon_card) {
        // Update the parent card pointer after which the child rows will be inserted
        row_to_insert_after = $(`.descendant_products_for_${root_prod_id} table tbody tr`);
    }
    $.each(children_selected_products, function (idx, elem) {
        let child_prod_id = elem.value,
            child_node = $(`#prod_id_${child_prod_id}`),
            child_prod_name = $(`#prod_id_${child_prod_id}`).parent().parent().find('label').text().trim();

        let grand_child_products = $(`input[data-parent_prod_id="${child_prod_id}"]`);
        if (grand_child_products.length === 0) {
            child_node.closest('td').addClass('pl-5');
            let child_clone = child_node.closest('tr').clone();
            if (called_from_the_first_deal_reserved_addon_card) {
                // Remove the form-check-label class so that the label is shown in normal font color even when the corresponding input is disabled
                child_clone.find('label').removeClass('form-check-label');
            }
            row_to_insert_after.after(child_clone);
            row_to_insert_after = child_clone;
        } else {
            let grand_child_selected_products = $(`input[data-parent_prod_id="${child_prod_id}"]:checked`);
            $.each(grand_child_selected_products, function (idx, grand_child) {
                let grand_child_prod_id = grand_child.value,
                    grand_child_product_name = $(`#prod_id_${grand_child_prod_id}`).parent().parent().find('label').text().trim(),
                    grand_child_clone = $(`#prod_id_${grand_child_prod_id}`).closest('tr').clone();
                if (called_from_the_first_deal_reserved_addon_card) {
                    // Remove the form-check-label class so that the label is shown in normal font color even when the corresponding input is disabled
                    grand_child_clone.find('label').removeClass('form-check-label');
                }
                row_to_insert_after.after(grand_child_clone);
                grand_child_clone.addClass(`descendant_of_core_product_${grand_parent_id}`);
                grand_child_clone.find('input').attr('data-parent_prod_id', grand_parent_id);
                grand_child_clone.find('label').text(child_prod_name + ' | ' + grand_child_product_name);
                row_to_insert_after = grand_child_clone;
            });
        }
    });
    $('#post_sales_automation_modal').modal('hide');
    if (called_from_the_first_deal_reserved_addon_card) {
        // Disable the unit input fields for the selected products
        $(`.descendant_products_for_${root_prod_id}`).find('input').attr('disabled', true);
        reservedAddonsClickHandler($(`[data-prod_id="${root_prod_id}"]`)[0], true);
    }
}

function addDescendantProducts(descendant_product_details, root_prod_id, called_from_the_first_deal_reserved_addon_card = false, hide_last_column = false) {
    // Add Descendant Product Row in Table
    let parent_product_row = $(`#prod_id_${root_prod_id}`).closest('tr'),
        has_nested_descendant = false,
        nested_descendant_modal = $('#post_sales_automation_modal'),
        modal_body_html = '';

    if (called_from_the_first_deal_reserved_addon_card) {
        has_nested_descendant = true;
    } else {
        $.each(descendant_product_details, (descendant_id, descendant_details) => {
            if (descendant_details.hasOwnProperty('descendant')) {
                has_nested_descendant = true;
                return false;
            }
        });
    }

    if (has_nested_descendant) {
        $.each(descendant_product_details, (descendant_id, descendant_details) => {
            if ((!descendant_details.recurring_sales && PURCHASED_PRODUCTS.has(descendant_id)) || (descendant_details.requires_portal === true && WL_ID_OF_CUSTOMER === null)) {
                return;
            }
            modal_body_html += generateTableRow(descendant_id, descendant_details, root_prod_id, true, true, hide_last_column);
        });
        nested_descendant_modal.find('.modal-title').text('Select Products Under: ' + getProductDetailsForProductID(root_prod_id).name);
        modal_body_html = `
            <table class="table table-bordered m-0">
                <thead>
                    <tr>
                        <th>Product Name</th>
                        <th>Product Pitch Price <br /><small>(Exclusive of GST)</small></th>
                        ${
                            hide_last_column
                            ? ``
                            : `<th>Product Deal Amount <br /><small>(Inclusive of GST- If applicable)</small></th>`
                        }
                    </tr>
                </thead>
                <tbody>
                    ${modal_body_html}
                </tbody>
            </table>
            <input id="grand_parent_id" type="hidden" value="${root_prod_id}"/>`
        let modal_footer_html = `
            <div class="modal-footer text-center">
                <button type="submit" class="btn btn-primary mt-2 mx-auto" onclick="addSelectedProductsToMainTable(${called_from_the_first_deal_reserved_addon_card}, ${root_prod_id})">Submit</button>
            </div>`;
        nested_descendant_modal.find('.modal-body').html(modal_body_html).after(modal_footer_html);
        showModal(true);
    } else {
        let product_rows_html = '';
        $.each(descendant_product_details, (descendant_id, descendant_details) => {
            if ((!descendant_details.recurring_sales && PURCHASED_PRODUCTS.has(descendant_id)) || (descendant_details.requires_portal === true && WL_ID_OF_CUSTOMER === null)) {
                return;
            }
            product_rows_html += generateTableRow(descendant_id, descendant_details, root_prod_id, true, false, hide_last_column)
        });
        parent_product_row.after(product_rows_html);
    }
}

function getLeadDetails(callback=null) {
    function isSupportTeamUser(user_level) {
        const support_team_access_level = 3;
        return user_level === support_team_access_level;
    }

    CUSTOMER_ID = $(`#customer_id`).val().trim();
    if (!CUSTOMER_ID) {
        generateAlert(false, 'Please enter the Customer ID.');
        return;
    }
    // Reset the global variables
    PURCHASED_PRODUCTS = new Set();
    $.get(`/api/v1/global_user/post_sales_automation?action=get_lead_details&customer_id=${CUSTOMER_ID}`, function (resp_data) {
        if (!resp_data.status) {
            generateAlert(false, resp_data.msg);
            return;
        }
        const data = resp_data.result.data;
        WL_ID_OF_CUSTOMER = data.lead_details.origin_wl_id || null;
        IS_SUPPORT_TEAM_USER = isSupportTeamUser(resp_data.result.user.level);
        $(`body`).addClass(IS_SUPPORT_TEAM_USER ? 'is_support_team_user' : 'is_sales_team_user');

        // Update the lead details card
        const key_list = ['ProspectAutoId', 'FirstName', 'Mobile', 'EmailAddress', 'ClientFQDN', 'OwnerIdEmailAddress'];
        key_list.forEach(key_name => {
            $(`input[name="${key_name}"]`).val(data.lead_details[key_name]);
        });
        $(`#lead_details`).show();

        // Update global variables "PRODUCT_DETAILS_FOR_CLIENT" & "PURCHASED_PRODUCTS" for later references
        PRODUCT_DETAILS_FOR_CLIENT['live_class_license_count'] = data.lead_details.live_class_license_count || null;
        data.payment_history.forEach(row => {
            const { sold_products } = JSON.parse(row[2]);
            if (sold_products) {
                PURCHASED_PRODUCTS = new Set(Object.keys(sold_products));
            }
        });
        generatePaymentRequestHistoryTableHtml(data.payment_history);
        generateCardForNewDeal(null);

        if (callback && !IS_SUPPORT_TEAM_USER) {
            callback();
        }
    });
}

function generateEnabledAddOnDs() {
    let enabled_addons_ds = {};
    $('[name="prod_id"]:checked').each(function() {
        let prod_id = $(this).val();
        let parent_prod_id = $(this).data('parent_prod_id');
        let prod_elem = $(`#prod_${prod_id}`),
            parent_td = $(`#prod_id_${prod_id}`).parent().parent();
        let prod_data = {
            price: parseFloatWithLimitedPrecision(prod_elem.val()),
            name: parent_td.find('label ul').length ? parent_td.find('label').html() : parent_td.find('label').text().trim(),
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
                    <td>₹${parseFloatWithLimitedPrecision(amount_to_recieve).toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                    <td colspan="2">
                        <strong>Payment Link: </strong>
                        <a href="${reciever_details.razor.short_url}" target="_blank">${reciever_details.razor.short_url}</a>
                        <span class="fa fa-copy ml-2" style="cursor: pointer;" title="Click to Copy Payment Link" onclick="copyToClipboard('payment_link_data');"></span>
                        <textarea id="payment_link_data" class="clipboard_custom_textarea">${reciever_details.razor.short_url}</textarea>
                    </td>
                </tr>
            </table>
        </div>`;
    post_sales_automation_modal.find('.modal-body').html(modal_body_html);
    showModal();
}

function copyToClipboard(target_elem_id) {
    let target = document.getElementById(target_elem_id);
    target.focus();
    target.setSelectionRange(0, target.value.length);
    document.execCommand("copy");
}

function submitForm(client_deal_id=null) {
    if (CUSTOMER_ID === null) {
        generateAlert(false, 'Invalid Lead ID');
    }
    let data = {
        'action': 'new_deal_creation',
        'customer_id': CUSTOMER_ID,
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
            // Add customer_id to query parameters so as to show the client relevant details on reload such as the modal for payment of the deal currently created
            let url = new URL(window.location.href);
            url.searchParams.set('customer_id_post_submit', CUSTOMER_ID);
            window.history.replaceState(null, null, url);
            window.location.reload();
        } else {
            generateAlert(false, resp_data.msg);
            $('#ajax_loader').fadeOut();
            $('#add_loader').css('display', 'none');
        }
    });
}

function updateProductStat(el, deal_id, prod_id, update_remark_over_delivery = false) {
    if (!CUSTOMER_ID || !deal_id) {
        generateAlert(false, 'Invalid Lead ID or Product ID');
        return;
    }

    let data = {
        action: 'update_product_stat',
        customer_id: CUSTOMER_ID,
        deal_id,
        prod_id
    };

    if (update_remark_over_delivery) {
        const form_handle = $(el).parent().parent();
        if (!form_handle[0].checkValidity()) {
            form_handle.find(':submit').click();
            return;
        }

        let remarks = $(el).parent().find('input[name="remaks"]').val().trim();
        if (!remarks) return;
        data.sub_action = 'update_remarks';
        data.remarks = remarks;
    } else {
        const isConfirmed = confirm('Please confirm to mark the product as delivered.');
        if (!isConfirmed) return;
        data.sub_action = 'mark_as_delivered';
    }

    $('#ajax_loader').fadeIn();
    $.post('/api/v1/global_user/post_sales_automation', data).done(resp_data => {
        if (resp_data.status) {
            let url = new URL(window.location.href);
            url.searchParams.set('customer_id_post_submit', CUSTOMER_ID);
            window.history.replaceState(null, null, url);
            window.location.reload();
        } else {
            generateAlert(false, resp_data.msg);
        }
    }).fail(() => {
        generateAlert(false, update_remark_over_delivery ? 'Failed to update remarks.' : 'Failed to mark product as delivered.');
    }).always(() => {
        $('#ajax_loader').fadeOut();
    });
}

function editRemarks(el) {
    /* This function will do two task:
        1. Enable input field
        2. Hide icon button and show submit button */
    $(el).parent().parent().find('input').prop('disabled', false);
    $(el).parent().find('button').toggle();
}

function isLastLinkExpired(cur_deal_payment_history) {
    if (!Array.isArray(cur_deal_payment_history) || !cur_deal_payment_history.length) return false;

    const last_txn = cur_deal_payment_history[cur_deal_payment_history.length - 1];
    if (!last_txn || last_txn.length < 8) return false;

    const txn_creation_time = last_txn[5];
    const raw_txn_info = last_txn[7];
    if (!txn_creation_time || !raw_txn_info) return false;

    let txn_data;
    try {
        txn_data = JSON.parse(raw_txn_info);
    } catch {
        return false;
    }

    const days_to_link_expiry = txn_data?.razor?.days_to_link_expiry;
    if (!days_to_link_expiry) return false;

    const expiry_date = new Date(txn_creation_time);
    expiry_date.setDate(expiry_date.getDate() + parseInt(days_to_link_expiry));

    return Date.now() > expiry_date;
}


$('#post_sales_automation_modal').on('hidden.bs.modal', function () {   // if the modal is being closed, clear the modal body and remove the footer
    let grand_parent_id = $(`#grand_parent_id`).val(),
        children_selected_products = $('#myTable').find(`input[data-parent_prod_id="${grand_parent_id}"]:checked`);

    if (children_selected_products.length === 0) {
        $(`#prod_id_${grand_parent_id}`).prop('checked', false).trigger('change');
    }

    $(this).find('.modal-body').html('');
    $(this).find('.modal-footer').remove();
});