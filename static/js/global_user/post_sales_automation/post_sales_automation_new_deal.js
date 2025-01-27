const BOOKS_PROD_IDS = ['43', '44', '45'];

// ##################### CARD BACK CLICK STATE MANAGEMENT DEPENDENCIES ##########################################

const STATE_MANAGEMENT_STACK = [];

jQuery.fn.stFadeOut = function() {
    /*
    Idea: "st" is short for state and hence "stFadeOut" stands for state based fade out.
          To keep changes minimal we defined a function inside jQuery itself, so that we only need to replace existing "fadeOut" with "stFadeOut"
          wherever back logic is needed with state management
    */
    let visible_node = null;
    // State management always operated on 1 item at a time. Hence even if user is passing multiple items, we only operate on 1st visible item.
    for (const item of this) {
        if (item.style.display !== 'none') {
            visible_node = $(item);
            break;
        }
    }
    this.fadeOut(arguments[0]);
    STATE_MANAGEMENT_STACK.push(visible_node);
    // If user intentionally passed nodes that are not visible then for consitent chaining, original "this" should be returned
    return this;
};

function stBack(node) {
    /*
    Idea: "st" is short for state and hence "stBack" stands for state based back.
           Handler dedicated for back clicks of state management supported cards. It will automatically hide the current displayed card having
           class "plan_selection_card", and show the previous card that was hidden with using custom jQuery function "stFadeOut".
    */
    node.disabled = true;
    $(node.closest('.plan_selection_card')).fadeOut(() => {
        STATE_MANAGEMENT_STACK.pop().fadeIn();
        node.disabled = false;
    });
}

// ##############################################################################################################

function getNewCardsHTML(prods, title) {
    // Get HTML for the cards for the given products and title
    let html = `
        <div class="col-sm-12 col-md-12 col-lg-12 col-xl-12">
            <div class="card">
                <div class="card-header">
                    <div class="pull-left">
                        <i class="fa fa-institution"></i> <strong>${title}</strong>
                    </div>
                    ${
                        STATE_MANAGEMENT_STACK.length !== 0
                            ? `<div class="float-right">
                                <button class="btn btn-primary" onclick="stBack(this);">
                                    <strong><i class="fa fa-arrow-left"></i>&nbsp;Back</strong>
                                </button>
                            </div>`
                            : ''
                    }
                </div>
                <div class="card-body text-center">
                    <div class="row justify-content-center align-items-center mt-4">`;
    prods.forEach(prod => {
        html += `
            <div class="col-auto">
                <div class="card" style="width: 18rem; height:8rem;" onclick="generateCardForNewDeal('${prod}');">
                    <div class="card-body d-flex align-items-center">
                        <h3 class="card-title mx-auto">${prod}</h3>
                    </div>
                </div>
            </div>`
    });
    return html + '</div></div></div></div>';
}

function getAddonCheckList(addons, title, prev_card_name, reserved_addon = false) {
    // Get HTML for the cards for the given addons, title and plan name
    let html = `
        <div class="col-sm-12 col-md-12 col-lg-12 col-xl-12">
            <div class="card">
                <div class="card-header">
                    <div class="pull-left">
                        <i class="fa fa-institution"></i> <strong>${title}</strong>
                    </div>
                    <div class="float-right">
                        ${
                            STATE_MANAGEMENT_STACK.length !== 0
                                ? `<button class="btn btn-primary" onclick="stBack(this);">
                                        <strong><i class="fa fa-arrow-left"></i>&nbsp;Back</strong>
                                    </button>`
                                : ''
                        }
                        ${!reserved_addon
                            ?   `<button class="btn btn-primary" onclick = "generateCardForNewDeal('Reserved Addons');">
                                    <strong>Next: Reserved Addons Selection &nbsp;
                                        <i class="fa fa-arrow-right"></i>
                                    </strong>
                                </button>`
                            : getSelectedPlanNameOrCard() === 'Growth Pro' && prev_card_name !== 'Study Notes'
                                ?   `<button class="btn btn-primary" onclick = "generateCardForNewDeal('Study Notes');">
                                        <strong>Next: Study Notes Selection &nbsp;
                                            <i class="fa fa-arrow-right"></i>
                                        </strong>
                                    </button>`
                                :   `<button class="btn btn-primary" onclick = "generateCardForNewDeal('Deal Finalization');">
                                        <strong>Next: Deal Finalization &nbsp;
                                            <i class="fa fa-arrow-right"></i>
                                        </strong>
                                    </button>`
                        }
                    </div>
                </div>
                <div class="card-body text-center">
                    ${!reserved_addon
                        ?   `<div class="alert mx-auto w-75 message_for_essential_addons" style="background-color: #007bff;color: white;display: none;"></div>`
                        :   `<div id="message_for_reserved_addons" class="alert mx-auto w-75" style="background-color: #007bff;color: white;display: none;"></div>`
                    }
                    <div class="row justify-content-center align-items-center d-flex align-items-stretch mt-4">`;

    let addons_array = Object.entries(addons);
    if (addons_array[0][1].sort_key) {
        addons_array.sort((a, b) => a[1].sort_key - b[1].sort_key);
    }

    for (const [index, [prod_id, prod_detail]] of addons_array.entries()) {
        if (!prod_detail.recurring_sales && PURCHASED_PRODUCTS.has(prod_id)) {
            // If the product is a one time purchase and the product is already purchased, then don't show the product
            continue;
        }
        html += `
            <div class="col-auto d-flex align-items-stretch">
                <div class="card" style="width: 26rem; min-height:14rem;" ${!reserved_addon ? `onclick="addonsClickHandler(this, '${prev_card_name}');"` : `onclick="reservedAddonsClickHandler(this);"`} data-prod_id="${prod_id}">
                    <div class="card-body row align-items-center">
                        <div class="col-12">
                            ${`<img src="/static/images/psa/${prod_id}.svg" class="img-fluid" alt="${prod_detail.name}" width=50 onerror="this.remove();">`}
                            <h5 class="card-title mx-auto mt-5">
                                <span>${index + 1}: </span>
                                <span>${prod_detail.name}</span>
                            </h5>
                            ${
                                Object.keys(prod_detail).includes('description')
                                    ? `<div class="text-left">${prod_detail.description}</div>`
                                    : ''
                            }
                            ${
                                reserved_addon && Object.keys(getProductDetailsForProductID(prod_id) || {}).includes('units_allowed')
                                    ?   `<div class="mb-3">
                                            <strong>Product Pitch Price Per Unit: </strong>₹${prod_detail.pitch_price}<br>
                                        </div>
                                        <input type="number" class="form-control text-center" id="non_free_reserved_addon_units_${prod_id}" value="0" min="0" step="1" onclick="event.stopPropagation();" onchange="reservedAddonsClickHandler(this.parentNode.parentNode.parentNode, false, true)" readonly>`
                                    :   ''
                            }
                        </div>
                    </div>
                    <div class="descendant_products_for_${prod_id} text-left">
                        <table class="table">
                            <tbody>
                                <tr style="display:none;"></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>`;
    }
    return html + '</div></div></div></div>';
}

function addonsClickHandler(element, plan_or_prod_name) {
    const plan                        = post_sales_products[1].offers.plans.find(offer => offer.plan_name === plan_or_prod_name),
          was_already_checked         = $(element).hasClass('free_essential_addon_checked') || $(element).hasClass('non_free_essential_addon_checked') || $(element).hasClass('conditionally_free_addon_checked');

    let is_product_free_as_per_plan = false;

    if (isProductFree($(element).data('prod_id'))) {
        if (getProductDetailsForProductID($(element).data('prod_id')).units_allowed) {
            // TODO: This logic needs to be updated for unit based products. Also the JSON needs to be updated to not store units when its not applicable.
            alert("Error: Units support not added in essential free products");
            return;
        }
        is_product_free_as_per_plan = true;
    }

    const selected_plan = getSelectedPlanNameOrCard(false);
    if (selected_plan.length) {
        if (was_already_checked) {
            // Uncheck the addon if selected
            $(element).removeClass('free_essential_addon_checked non_free_essential_addon_checked conditionally_free_addon_checked');
            // When any particluar add-on gets unchecked, then free add-ons quota increases due to which some addons which were marked non-free might become free.
            // For those cases we need to iterate over all non-free addons and check if they can be marked as free
            selected_plan.find('.non_free_essential_addon_checked').each((_, elem) => {
                if (selected_plan.find('.free_essential_addon_checked').length < plan.max_addons) {
                    $(elem).removeClass('non_free_essential_addon_checked').addClass('free_essential_addon_checked');
                }
            });
        } else {
            if (is_product_free_as_per_plan) {
                $(element).addClass('conditionally_free_addon_checked');
            } else {
                // Check the addon if not selected depending on the limit
                if (selected_plan.find('.free_essential_addon_checked').length > plan.max_addons - 1 && plan.max_addons !== -1) {
                    $(element).addClass('non_free_essential_addon_checked');
                } else {
                    $(element).addClass('free_essential_addon_checked');
                }
            }
        }

        // Update the message for essential addons selection
        let text                 = '',
            selected_free_addons = selected_plan.find('.free_essential_addon_checked').length;
        if (plan.max_addons > selected_free_addons || plan.max_addons === -1) {
            text = `
            Remaining Free Essential Addons:
            <strong>
                <span>${plan.max_addons !== -1 ? plan.max_addons - selected_free_addons : 'All'}</span>
            </strong>`;
            selected_plan.find('.message_for_essential_addons').css({
                'background-color': '#007bff',
                'color': 'white'
            });
        } else {
            text = "Further selections will be charged as per addons' price";
            selected_plan.find('.message_for_essential_addons').css({
                'background-color': '#dc3545',
                'color': 'white'
            });
        }
        selected_plan.find('.message_for_essential_addons').html(text).show();
    } else {
        if (was_already_checked) {
            $(element).removeClass('non_free_essential_addon_checked');
        } else {
            $(element).addClass('non_free_essential_addon_checked');
        }
    }
}

function getAllowedFreeProducts() {
    // Get the allowed free products for the selected plan
    const selected_plan_name = getSelectedPlanNameOrCard();
    if (Object.keys(post_sales_products[1].offers.plans.filter(node => node['plan_name'] === selected_plan_name)[0] || {}).includes('allowed_free_product')) {
        return post_sales_products[1].offers.plans.filter(node => node['plan_name'] === selected_plan_name)[0].allowed_free_product;
    } else {
        return null;
    }
}

function isProductFree(product_id) {
    // Check if the product is free as per the selected plan
    const allowed_free_products = getAllowedFreeProducts(),
          gibbon_plan           = post_sales_products[1].offers.plans.find(offer => offer.plan_name === getSelectedPlanNameOrCard());
    if (gibbon_plan && gibbon_plan.class === 'unlimited') {
        const max_reserved_addons_allowed = 5;
        if ($('.free_reserved_addon_checked').length > max_reserved_addons_allowed - 1) {
            return false;
        }
    }

    // If the product is allowed free and the product has units, then we need to check if the selected units are within the free limit
    if (allowed_free_products && product_id in allowed_free_products) {
        if (getProductDetailsForProductID(product_id).units_allowed) {
            // When unit is present at root level then its present in DOM in a different way compared to when its present through a descendant
            const selected_units = $(`#non_free_reserved_addon_units_${product_id}`).val() || $(`#unit_${product_id}`).val();
            if (parseInt(selected_units) <= allowed_free_products[product_id].max_discount_units) {
                return true;
            }
        } else {
            return true;
        }
    }
    return false;
}

function reservedAddonsClickHandler(element, called_after_descendant_selection = false, called_from_unit_change = false) {
    function calculateParentTotalSetsForBooks(parent_prod_id) {
        // For Books - Update the total sets in the card units field for the parent product
        if (getProductDetailsForProductID(parent_prod_id).total_unit_in_set) {
            const total_units_in_set = post_sales_products[parent_prod_id].total_unit_in_set;
            let total_units = 0;
            $(`.descendant_products_for_${parent_prod_id} input[data-parent_prod_id="${parent_prod_id}"]:checked`).each((_, element) => {
                total_units += parseInt($(`#unit_${element.value}`).val());
            });
            return Math.ceil(total_units / total_units_in_set);
        }
        return 0;
    }

    const was_already_checked = $(element).hasClass('free_reserved_addon_checked') || $(element).hasClass('non_free_reserved_addon_checked');
    $(element).removeClass('free_reserved_addon_checked non_free_reserved_addon_checked');

    // When "reservedAddonsClickHandler" gets called from unit change, then we know that its already enabled.
    // Hence we want control to get into color change logic based on unit change, which is very similar to color change logic which happens when a card gets enabled from an disabled state.
    if (was_already_checked && !called_from_unit_change) {
        // When any particluar add-on gets unchecked, then free add-ons quota increases due to which some addons which were marked non-free might become free.
        // For those cases we need to iterate over all non-free addons and check if they can be marked as free
        $('.non_free_reserved_addon_checked').each((_, elem) => {
            // If the current element can be free then make it free
            if (isProductFree($(elem).data('prod_id'))) {
                $(elem).removeClass('non_free_reserved_addon_checked').addClass('free_reserved_addon_checked');
            }
        });

        // If the reserved addon is unchecked then the number of units should be set to 0 and disabled
        $(element).find(`#non_free_reserved_addon_units_${$(element).data('prod_id')}`).attr('min', 0).val(0).attr('readonly', true);
        // Clear the table for descendant products
        $(element).find(`table tbody`).html(`<tr style="display:none;"></tr>`);

        // Calling the function to update status of the sub admins addons card as free / paid, if live class card is unchecked
        freeSubAdminAddonsUtils(0, $(element).data('prod_id'));
    } else {
        let descendant_addons = Object.keys(getProductDetailsForProductID($(element).data('prod_id') || {})).includes('descendant')
                                    ? getProductDetailsForProductID($(element).data('prod_id')).descendant
                                    : null;
        if (descendant_addons && !called_after_descendant_selection) {
            // Open modal to show the descendant products
            addDescendantProducts(descendant_addons, $(element).data('prod_id'), true, true);
        } else {
            /*************************************************************************/
            /* Add proper color to the card based on free or paid nature of product */
            let is_product_free_as_per_plan = false;
            const root_product_id      = $(element).data('prod_id'),
                  root_product_details = getProductDetailsForProductID(root_product_id);
            if (getAllowedFreeProducts()) {
                // If the selected product has descendents, then whether to consider this root product free or not should be made only after analysing the descendents.
                if (root_product_details.descendant) {
                    let all_selected_descendent_free = true;
                    for (node of $(`.descendant_products_for_${root_product_id}`).find("*[id^='prod_id']")) {
                        const child_product_id      = node.id.split('_').slice(-1)[0];
                        if (!isProductFree(child_product_id)) {
                            all_selected_descendent_free = false;
                            break;
                        }
                    }
                    if (all_selected_descendent_free) {
                        is_product_free_as_per_plan = true;
                    }
                } else {
                    is_product_free_as_per_plan = isProductFree(root_product_id);
                }
            }

            // Special case for live class where 3 sub admin users should be given for free per license
            // If Sub-Admin card is not free as per plan, then check if the live class is selected
            if (!is_product_free_as_per_plan && freeSubAdminAddonsUtils(3, root_product_id)) {
                is_product_free_as_per_plan = freeSubAdminAddonsUtils(1);
            }

            // However if its free, then we add the respective class
            $(element).addClass(is_product_free_as_per_plan ? 'free_reserved_addon_checked' : 'non_free_reserved_addon_checked');
            /*************************************************************************/

            // If the reserved addon is checked then the number of units should be set to 1 and enabled.
            // However when only units are getting changed, then things like enabling the input or setting initial value to 1 are not relevant and hence we add that check.
            if (!called_from_unit_change) {
                // For Books - Update the total sets in the card units field for the parent product
                const root_product_id                 = $(element).data('prod_id'),
                      parent_units_input_element      = $(element).find(`#non_free_reserved_addon_units_${root_product_id}`),
                      disable_parent_with_these_units = calculateParentTotalSetsForBooks(root_product_id);

                if (disable_parent_with_these_units) {
                    parent_units_input_element.val(disable_parent_with_these_units).attr('readonly', true);
                } else {
                    let min_units = getProductDetailsForProductID(root_product_id).moq || 1;
                    // If current card is of Sub-Admin and get count of minimum allowed value as per live class
                    if (freeSubAdminAddonsUtils(3, root_product_id) && freeSubAdminAddonsUtils(1)) {
                        min_units = freeSubAdminAddonsUtils(2);
                    }
                    parent_units_input_element.val(min_units).attr('min', min_units).attr('readonly', false);
                }
            }
            // Check and give sub-admins for free if the live class is selected
            freeSubAdminAddonsUtils(4, $(element).data('prod_id'));
        }
    }

    // Update the message for essential addons selection
    if (getSelectedPlanNameOrCard()) {
        const selected_free_addons  = $('.free_reserved_addon_checked').length,
              allowed_free_products = post_sales_products[1].offers.plans.find(offer => offer.plan_name === getSelectedPlanNameOrCard()).class === 'unlimited'
                                        ? 5
                                        : post_sales_products[1].offers.plans.find(offer => offer.plan_name === getSelectedPlanNameOrCard()).plan_name === 'Growth Pro'
                                            ? Object.keys(getAllowedFreeProducts() || {}).length - 1
                                            : Object.keys(getAllowedFreeProducts() || {}).length || 0;
        let text = '';
        if (allowed_free_products - selected_free_addons > 0) {
            text = `
                Remaining Free Reserved Addons:
                <strong>
                    <span>${allowed_free_products - selected_free_addons}</span>
                </strong>`;
            $('#message_for_reserved_addons').css({
                'background-color': '#007bff',
                'color': 'white'
            });
        } else {
            text = "Further selections will be charged as per addons' price";
            $('#message_for_reserved_addons').css({
                'background-color': '#dc3545',
                'color': 'white'
            });
        }
        if (allowed_free_products) {
            $('#message_for_reserved_addons').html(text).show();
        }
    }

    // Call the Deal Finalization card directly and then call the checkAndSubmitForm to get the list of sold product ids
    generateCardForNewDeal('Deal Finalization', true);
    const product_ids_being_sold = checkAndSubmitForm($('#div_product_details').closest('form')[0], null, true);
    // Hide the back button if books are being sold
    const shouldHideBackButton = product_ids_being_sold.some(id => BOOKS_PROD_IDS.includes(id));
    $('button[onclick="stBack(this);"]').toggle(!shouldHideBackButton);
}

function updateFianlPricingForFirstDeal() {
    let total_price = 0,
        books_total_price = 0;
    $('.product_price').each((_, elem) => {
        total_price += parseFloatWithLimitedPrecision($(elem).val());
        if (BOOKS_PROD_IDS.includes($(elem).attr('name').split('_').pop())) {
            books_total_price += parseFloatWithLimitedPrecision($(elem).val());
        }
    });

    let discount_price = 0;
    $('.discount_price').each((_, elem) => {
        discount_price += parseFloatWithLimitedPrecision($(elem).val());
    });

    let final_deal_price = total_price - discount_price;
    $(`input[name="gst_exclusive_amount"]`).val(final_deal_price);

    let gst_rate            = 0.18,
        total_gst          = parseFloatWithLimitedPrecision((final_deal_price - books_total_price) * gst_rate);
    $(`input[name="total_gst"]`).val(total_gst);

    let final_deal_pirce_inclusive_of_gst = parseFloatWithLimitedPrecision(final_deal_price + total_gst);
    $(`input[name="total_deal_amount"]`).val(final_deal_pirce_inclusive_of_gst);

    let amount_to_recieve = $('input[name="amount_to_recieve"]');
    // Update the max value for the amount to receive
    amount_to_recieve.attr('max', final_deal_pirce_inclusive_of_gst).attr('step', Math.pow(10, -DECIMAL_PRECISION));
    if (books_total_price) {
        // Since the books printng is outsourced, we need to receive all the amount upfront. So, we need to set the minimum amount to receive as the final deal price
        amount_to_recieve.val('').attr('min', books_total_price);
    } else {
        amount_to_recieve.val('').attr('min', 1);
    }
}

function generateCardForNewDeal(step, dont_fadein_fadeout = false) {
    function showEssentialAddons(plan_name) {
        let essential_addons      = post_sales_products[gibbon_prod_id].descendant,
            card_html             = getAddonCheckList(essential_addons, 'Select The Essential Addons', plan_name);
            essential_addons_card = $(`#selection_card_essential_addons`);

        if (plan_name) {
            essential_addons_card.attr('plan_name', plan_name);
        }
        essential_addons_card.html(card_html).fadeIn();
    }

    const gibbon_prod_id = '1',
          // If the client has a portal or some of the essential addons are already purchased then Gibbon is considered sold
          gibbon_sold    = Object.keys(post_sales_products[gibbon_prod_id].descendant).some(id => PURCHASED_PRODUCTS.has(id)) || $('input[name="ClientFQDN"]').val() !== '';

    if (step === null) {
        // Reset the cards and show the product selection card
        $('#selection_card_product, #selection_card_major_plan, #selection_card_basic_plan, #selection_card_growth_plan, #selection_card_unlimited_plan, #selection_card_essential_addons, #selection_card_reserved_addons, #selection_card_content_product, #selected_card_content_questions_product, #selected_card_content_study_notes_product, #selection_card_books_product').html('').hide();
        $('#selection_card_deal_finalization').hide();

        let card_html = getNewCardsHTML([
            'Gibbon',
            'Content',
            'Books'
        ], 'Select a Product');
        if (!IS_SUPPORT_TEAM_USER) {
            $('#selection_card_product').html(card_html).fadeIn();
        }
    } else if (step === 'Gibbon') {
        $('#selection_card_product').stFadeOut(() => {
            if (gibbon_sold) {
                // If the client already has a portal then show the essential addons card directly.
                showEssentialAddons(null);
            } else {
                let card_html = getNewCardsHTML([
                    'Basic',
                    'Growth',
                    'Unlimited'
                ], 'Select a Major Plan');
                $('#selection_card_major_plan').html(card_html).fadeIn();
            }
        });
    } else if (step === 'Content') {
        $('#selection_card_product').stFadeOut(() => {
            let card_html = getNewCardsHTML([
                'Questions',
                'Study Notes'
            ], 'Select a Content Product');
            $('#selection_card_content_product').html(card_html).fadeIn();
        });
    } else if (step === 'Books') {
        // Call the Deal Finalization card directly and then call the checkAndSubmitForm to get the list of sold product ids
        generateCardForNewDeal('Deal Finalization', true);
        const product_ids_being_sold = checkAndSubmitForm($('#div_product_details').closest('form')[0], null, true);

        if (product_ids_being_sold.length && !product_ids_being_sold.some(id => BOOKS_PROD_IDS.includes(id))) {
            generateAlert(false, 'Books cannot be sold with other products');
            return;
        }

        $('#selection_card_product').stFadeOut(() => {
            let addons = Object.keys(post_sales_products)
                .filter(key => BOOKS_PROD_IDS.includes(key))
                .reduce((obj, key) => {
                    obj[key] = post_sales_products[key];
                    return obj;
                }, {});
            let card_html = getAddonCheckList(addons, 'Select a Book Combo', step, true);
            $('#selection_card_books_product').html(card_html).fadeIn();
        });
    } else if (step === 'Questions') {
        $('#selection_card_content_product').stFadeOut(() => {
            let questions_prod_id = '46',
                addons = {};
            // Questions has NO descendant products so we directly get the product details
            addons[questions_prod_id] = post_sales_products[questions_prod_id];
            card_html = getAddonCheckList(addons, 'Select Question Content Product', step, true);
            $(`#selected_card_content_${convertToSnakeCase(step)}_product`).html(card_html).fadeIn();
        });
    } else if (step === 'Study Notes') {
        $('#selection_card_content_product, #selection_card_reserved_addons').stFadeOut(() => {
            let study_notes_prod_id = '42',
                addons = post_sales_products[study_notes_prod_id].descendant,
                title = 'Select Study Notes Content Product';
            card_html = getAddonCheckList(addons, title, step, true);
            $(`#selected_card_content_${convertToSnakeCase(step)}_product`).html(card_html).fadeIn();
        });
    } else if (step === 'Basic') {
        $('#selection_card_major_plan').stFadeOut(() => {
            let card_html = getNewCardsHTML([
                'Starter',
                'Standard',
                'Advanced',
                'Premium'], 'Select a Basic Plan');
            $('#selection_card_basic_plan').html(card_html).fadeIn();
        });
    } else if (['Starter', 'Standard', 'Advanced', 'Premium'].includes(step)) {
        $('#selection_card_basic_plan').stFadeOut(() => showEssentialAddons(step));
    } else if (step === 'Growth') {
        $('#selection_card_major_plan').stFadeOut(() => {
            let card_html = getNewCardsHTML([
                'Growth Lite',
                'Growth Pro'], 'Select a Growth Plan');
            $('#selection_card_growth_plan').html(card_html).fadeIn();
        });
    } else if (['Growth Lite', 'Growth Pro'].includes(step)) {
        $('#selection_card_growth_plan').stFadeOut(() => showEssentialAddons(step));
    } else if (step === 'Unlimited') {
        $('#selection_card_major_plan').stFadeOut(() => {
            let card_html = getNewCardsHTML([
                'Unlimited 6 Months',
                'Unlimited 1 Year',
                'Unlimited 2 Years',
                'Unlimited 5 Years'], 'Select an Unlimited Plan');
            $('#selection_card_unlimited_plan').html(card_html).fadeIn();
        });
    } else if (['Unlimited 6 Months', 'Unlimited 1 Year', 'Unlimited 2 Years', 'Unlimited 5 Years'].includes(step)) {
        $('#selection_card_unlimited_plan').stFadeOut(() => showEssentialAddons(step));
    } else if (step === 'Reserved Addons') {
        // Hide the selected basic plans card and show the reserved addons card
        $("#selection_card_essential_addons").stFadeOut(() => {
            // Following are not a reserved addon but a major product
            // So, we need to filter them out from the reserved addons
            let prohibited_prod_ids = [
                '1',    // Gibbon
                "42",   // Study Notes (Content)
                "43",   // SSC Combo
                "44",   // Bank Combo
                "45",   // NDA Combo
                "46",   // Questions (Content)
            ]
            // Filter out the reserved addons from the post_sales_products that are not prohibited
            const reserved_addons = Object.keys(post_sales_products)
                .filter(key => !prohibited_prod_ids.includes(key))
                .reduce((addons, key) => {
                    addons[key] = post_sales_products[key];
                    return addons;
                }, {});
            let card_html = getAddonCheckList(reserved_addons, 'Select The Reserved Addons', step, true);
            $('#selection_card_reserved_addons').html(card_html).fadeIn();
        });
    } else if (step === 'Deal Finalization') {
        function addToFreeReservedAddons(descendant_prod_id, descendant_addon_details, descendant_addon_units) {
            // When the descendant product is found free as per the selected plan but was placed in the non_free_reserved_addons section,
            // it needs to be moved to the free_reserved_addons section. So, the following adds the free reserved addon to the correct section on the deal finalization card
            const free_reserved_addons_html = `
                <div class="form-group row align-items-center">
                    <label class="col-sm-2 col-form-label">
                        <div class="${descendant_addon_details.units_allowed ? `d-flex` : ``} align-items-center">
                            <span>${descendant_addon_details.name}</span>
                            ${
                                descendant_addon_details.units_allowed
                                    ? `X&nbsp;<input name="${descendant_prod_id}_units_sold" class="form-control text-right p-0 m-0" type="number" value="${descendant_addon_units}" style="width:${descendant_addon_units.toString().length + 3}ch" readonly>`
                                    : ''
                            }
                        </div>
                    </label>
                    <div class="col-sm-10">
                        <input name="free_reserved_addon_${descendant_prod_id}" type="number" class="form-control product_price" value="0" readonly>
                    </div>
                </div>`;
            $(`#div_free_reserved_addons`).append(free_reserved_addons_html);
        }

        // Hide the reserved addons card and show the deal finalization card
        function callbackST() {
            // Clear the product details section
            $('#div_product_details').html('');
            // Update selected plan name
            const selected_plan      = getSelectedPlanNameOrCard(false),
                  selected_plan_name = getSelectedPlanNameOrCard(),
                  gibbon_plan        = post_sales_products[gibbon_prod_id].offers.plans.find(offer => offer.plan_name === selected_plan_name);

            // Hide all the Gibbon plan and price details and then selectively show them based on the selected plan
            $('#div_gibbon_pricing').hide();
            $('#selection_card_deal_finalization input[name="zero_cut_amount"], #selection_card_deal_finalization input[name="zero_cut_transactions"]').parent().parent().hide();
            if (selected_plan_name) {
                // Update the selected plan name
                $('#selection_card_deal_finalization input[name="selected_plan_name"]').val(selected_plan_name);

                // Update selected plan minimum and pitch deal value
                $('#selection_card_deal_finalization input[name="selected_plan_actual_price"]').attr('min', gibbon_plan.min_price).val(gibbon_plan.pitch_price).attr('required', true);

                // Show the Gibbon plan and price details
                $(`#div_gibbon_pricing`).show();

                if (gibbon_plan.cap_limit[0] === 'txn_amount') {
                    // Update the cashback min value
                    $('#selection_card_deal_finalization input[name="zero_cut_amount"]').attr('min', gibbon_plan.cap_limit[2][0]).attr('max', gibbon_plan.cap_limit[2][1]).attr('required', true).val(0).parent().parent().show();
                } else if (gibbon_plan.cap_limit[0] === 'txn_count' && gibbon_plan.cap_limit[2][0] !== -1) {
                    // Update the transaction amount min value
                    $('#selection_card_deal_finalization input[name="zero_cut_transactions"]').attr('min', gibbon_plan.cap_limit[2][0]).attr('max', gibbon_plan.cap_limit[2][1]).attr('required', true).val(0).parent().parent().show();
                }
            }

            // ############################ Essential Addons ############################
            // List all free essential addons on deal finalization card
            let free_essential_addons      = selected_plan.find('.free_essential_addon_checked, .conditionally_free_addon_checked'),
                free_essential_addons_html = '';
            free_essential_addons.each((_, elem) => {
                const prod_id = $(elem).data('prod_id');
                free_essential_addons_html += `
                    <div class="form-group row align-items-center">
                        <label class="col-sm-2 col-form-label">${$(elem).find('.card-title span:nth-child(2)').text()}</label>
                        <div class="col-sm-10">
                            <input name="free_essential_addon_${prod_id}" type="number" class="form-control product_price" value="0" readonly>
                        </div>
                    </div>`;
            });
            if (free_essential_addons_html) {
                free_essential_addons_html = `
                    <div class="row justify-content-center">
                        <div class="alert alert-success" role="alert">
                            <strong>Free Essential Addons</strong>
                        </div>
                        <div class="col-md-12 my-2">${free_essential_addons_html}</div>
                    </div>`;
                $('#div_product_details').append(free_essential_addons_html);
            }

            // List all non-free essential addons on deal finalization card
            let non_free_essential_addons_html                  = '',
                max_allowed_addons_under_2nd_deal_gibbon_combos = -1,
                non_free_essential_addons                       = $('#selection_card_essential_addons').find('.non_free_essential_addon_checked');

            if (gibbon_sold) {
                // Presence of gibbon_sold means that the client has aleady been sold portal, i.e., they are already a customer.
                // For existing customers, price for a given number of essential addons is determined using Gibbon Combos

                const slab_keys = Object.keys(post_sales_products[gibbon_prod_id].offers.second_deal_gibbon_combos);
                // Find the max allowed addons for the selected number of essential addons under the 2nd deal Gibbon Combos
                for (const key of slab_keys) {
                    if (parseInt(key) <= non_free_essential_addons.length) {
                        max_allowed_addons_under_2nd_deal_gibbon_combos = key;
                    } else {
                        break;
                    }
                }

                if (max_allowed_addons_under_2nd_deal_gibbon_combos > -1) {
                    // Show aggreated price for the selected number of essential addons under the 2nd deal Gibbon Combos
                    non_free_essential_addons_html = `
                        <div class="form-group row align-items-center">
                            <label class="col-sm-2 col-form-label">
                                <div class="d-flex align-items-center">
                                    <span>Combo Price - Essential Addons</span>X&nbsp;
                                    <input name="combo_units_sold" class="form-control text-right p-0 m-0" type="number" value="${max_allowed_addons_under_2nd_deal_gibbon_combos}" style="width:${max_allowed_addons_under_2nd_deal_gibbon_combos.toString().length + 3}ch" readonly>
                                </div>
                            </label>
                            <div class="col-sm-10">
                                <input name="non_free_essential_addon_gibboncombo" type="number" class="form-control product_price" min="${post_sales_products[gibbon_prod_id].offers.second_deal_gibbon_combos[max_allowed_addons_under_2nd_deal_gibbon_combos]}" value="${post_sales_products[gibbon_prod_id].offers.second_deal_gibbon_combos[max_allowed_addons_under_2nd_deal_gibbon_combos]}">
                            </div>
                        </div>`;
                }
            }

            // Show non free essential addons prices
            non_free_essential_addons.each((addon_idx, elem) => {
                const prod_id     = $(elem).data('prod_id'),
                      prod_detail = getProductDetailsForProductID(prod_id);
                // For the essential addons which were given under 2nd deal Gibbon Combos, individual prices are set to 0 and aggregated price is shown above
                non_free_essential_addons_html += `
                    <div class="form-group row align-items-center">
                        <label class="col-sm-2 col-form-label">${$(elem).find('.card-title span:nth-child(2)').text()}</label>
                        <div class="col-sm-10">
                            <input name="non_free_essential_addon_${prod_id}" type="number" class="form-control product_price" value="${gibbon_sold && addon_idx < max_allowed_addons_under_2nd_deal_gibbon_combos ? 0 : prod_detail.pitch_price}" min="${gibbon_sold && addon_idx < max_allowed_addons_under_2nd_deal_gibbon_combos ? 0 : prod_detail.min_price}" ${gibbon_sold && addon_idx < max_allowed_addons_under_2nd_deal_gibbon_combos ? 'readonly' : 'required'}>
                        </div>
                    </div>`;
            });
            if (non_free_essential_addons_html) {
                non_free_essential_addons_html = `
                    <div class="row justify-content-center">
                        <div class="alert alert-danger" role="alert">
                            <strong>Paid Essential Addons</strong>
                        </div>
                        <div class="col-md-12 my-2">${non_free_essential_addons_html}</div>
                    </div>`;
                $('#div_product_details').append(non_free_essential_addons_html);
            }
            // ##########################################################################


            // ############################ Reserved Addons #############################
            // List all free reserved addons on deal finalization card
            let free_reserved_addons = $('#selection_card_reserved_addons').find('.free_reserved_addon_checked, .conditionally_free_addon_checked'),
                free_reserved_addons_html = '';
            free_reserved_addons.each((_, elem) => {
                const prod_id = $(elem).data('prod_id'),
                      prod_detail = getProductDetailsForProductID(prod_id),
                      addon_units = parseInt($(`#non_free_reserved_addon_units_${prod_id}`).val());
                free_reserved_addons_html += `
                    <div class="form-group row align-items-center">
                        <label class="col-sm-2 col-form-label">
                            <div class="${prod_detail.units_allowed ? `d-flex` : ``} align-items-center">
                                <span>${$(elem).find('.card-title span:nth-child(2)').text()}</span>
                                ${
                                    prod_detail.units_allowed
                                    ? `X&nbsp;<input name="${prod_id}_units_sold" class="form-control text-right p-0 m-0" type="number" value="${addon_units}" style="width:${addon_units.toString().length + 3}ch" readonly>`
                                    : ''
                                }
                            </div>
                        </label>
                        <div class="col-sm-10">
                            <input name="free_reserved_addon_${prod_id}" type="number" class="form-control product_price" value="0" readonly>
                        </div>
                    </div>`;
            });
            if (free_reserved_addons_html) {
                free_reserved_addons_html = `
                    <div class="row justify-content-center">
                        <div class="alert alert-success" role="alert">
                            <strong>Free Reserved Addons</strong>
                        </div>
                        <div id="div_free_reserved_addons" class="col-md-12 my-2">${free_reserved_addons_html}</div>
                    </div>`;
                $('#div_product_details').append(free_reserved_addons_html);
            }

            // List all non-free reserved addons on deal finalization card
            let non_free_reserved_addons      = $('#selection_card_reserved_addons, #selected_card_content_questions_product, #selected_card_content_study_notes_product, #selection_card_books_product').find('.non_free_reserved_addon_checked'),
                non_free_reserved_addons_html = '';

            non_free_reserved_addons.each((_, elem) => {
                const prod_id                  = $(elem).data('prod_id'),
                      addon_units              = parseInt($(elem).find(`#non_free_reserved_addon_units_${prod_id}`).val() || 1),
                      addon_detail             = getProductDetailsForProductID(prod_id),
                      max_allowed_free_units   = gibbon_plan && gibbon_plan.allowed_free_product && prod_id in gibbon_plan.allowed_free_product
                                                    ? gibbon_plan.allowed_free_product[prod_id].max_discount_units
                                                    : freeSubAdminAddonsUtils(2);

                // Calculate the min and pitch price for the addon
                let addon_min_price   = (addon_detail.min_price || 0) * (Math.max(0, addon_units - max_allowed_free_units) || 1),
                    addon_pitch_price = (addon_detail.pitch_price || 0) * (Math.max(0, addon_units - max_allowed_free_units) || 1);

                if (BOOKS_PROD_IDS.map(id => parseInt(id)).includes(prod_id)) {
                    non_free_reserved_addons_html += `
                        <div class="form-group row align-items-center">
                            <label class="col-sm-2 col-form-label">
                                <div class="${addon_detail.units_allowed ? `d-flex` : ``} align-items-center">
                                    <span>${addon_detail.name}</span>
                                    ${
                                        addon_detail.units_allowed
                                            ? `X&nbsp;<input name="${prod_id}_units_sold" class="form-control text-right p-0 m-0" type="number" value="${addon_units}" style="width:${addon_units.toString().length + 3}ch" readonly>`
                                            : ''
                                    }
                                </div>
                            </label>
                            <div class="col-sm-10">
                                <input name="non_free_reserved_addon_${prod_id}" type="number" class="form-control product_price" value="${addon_pitch_price}" min="${addon_min_price}" ${addon_detail.units_allowed ? `${prod_id}_units_sold="${addon_units}"` : ''} required>
                            </div>
                        </div>`;
                }

                if ($(`.descendant_products_for_${prod_id} table tbody tr`).length !== 1) {
                    // If the product has descendant products | Check is for inequality against 1 because the first row is hidden

                    let descendant_addons_ids = []; // Get the descendant product ids
                    $.each($(`.descendant_products_for_${prod_id} table tbody tr input[name="prod_id"]:checked`), (_, checkbox) => {
                        descendant_addons_ids.push($(checkbox).val());
                    });

                    // If all the products under the current addon is being purchased and the current addon has whole_pack_price then we add an additonal row for the discount with value whole_pack_price
                    const whole_pack_sold = addon_detail.whole_pack_price && descendant_addons_ids.length === Object.keys(addon_detail.descendant || {}).length;
                    if (whole_pack_sold) {
                        non_free_reserved_addons_html += `
                            <div class="form-group row align-items-center">
                                <label class="col-sm-2 col-form-label">${addon_detail.name} | Whole Pack Price</label>
                                <div class="col-sm-10">
                                    <input name="non_free_reserved_addon_${prod_id}" type="number" class="form-control product_price" value="${addon_detail.whole_pack_price}" min="${addon_detail.whole_pack_price}" required>
                                </div>
                            </div>`;
                    }

                    descendant_addons_ids.forEach(descendant_prod_id => {
                        const descendant_addon_details            = getProductDetailsForProductID(descendant_prod_id),
                              descendant_addon_units              = parseInt($(`#unit_${descendant_prod_id}`).val() || 1),
                              max_allowed_descendant_free_units   = gibbon_plan && gibbon_plan.allowed_free_product && descendant_prod_id in gibbon_plan.allowed_free_product
                                                                        ? gibbon_plan.allowed_free_product[descendant_prod_id].max_discount_units
                                                                        : 0;

                        // Depending on the selected plan, calculate the min and pitch price for the addon.
                        // Since the price is calculated based on the selected plan, we need to check if the addon is free as per the selected plan or not.
                        if (isProductFree(descendant_prod_id)) {
                            // If the product is free as per the selected plan
                            if (descendant_addon_details.units_allowed) {
                                if (!Math.max(0, descendant_addon_units - max_allowed_descendant_free_units)) {
                                    // If the product is free as per the selected plan then ignore adding it.
                                    addToFreeReservedAddons(descendant_prod_id, descendant_addon_details, descendant_addon_units);
                                    return;
                                }
                            } else {
                                addToFreeReservedAddons(descendant_prod_id, descendant_addon_details, descendant_addon_units);
                                return;
                            }
                        }

                        // Calculate the min and pitch price for the addon
                        let descendant_addon_min_price = (descendant_addon_details.min_price || 0) * (Math.max(0, descendant_addon_units - max_allowed_descendant_free_units) || 1),
                            descendant_addon_pitch_price = (descendant_addon_details.pitch_price || 0) * (Math.max(0, descendant_addon_units - max_allowed_descendant_free_units) || 1);

                        // Add non free reserved addons to the deal finalization card
                        non_free_reserved_addons_html += `
                            <div class="form-group row align-items-center">
                                <label class="col-sm-2 col-form-label">
                                    <div class="${descendant_addon_details.units_allowed ? `d-flex` : ``} align-items-center">
                                        <span>${addon_detail.name} | ${descendant_addon_details.name}</span>
                                        ${
                                            descendant_addon_details.units_allowed
                                                ? `X&nbsp;<input name="${descendant_prod_id}_units_sold" class="form-control text-right p-0 m-0" type="number" value="${descendant_addon_units}" style="width:${descendant_addon_units.toString().length + 3}ch" readonly>`
                                                : ''
                                        }
                                    </div>
                                </label>
                                <div class="col-sm-10">
                                    <input name="non_free_reserved_addon_${descendant_prod_id}" type="number" class="form-control product_price" value="${whole_pack_sold ? 0 : descendant_addon_pitch_price}" min="${whole_pack_sold ? 0 : descendant_addon_min_price}" ${descendant_addon_pitch_price > 0 && !whole_pack_sold ? 'required' : 'style="display: none;"'}>
                                </div>
                            </div>`;
                    });
                } else {
                    non_free_reserved_addons_html += `
                        <div class="form-group row align-items-center">
                            <label class="col-sm-2 col-form-label">
                            <div class="${addon_detail.units_allowed ? `d-flex` : ``} align-items-center">
                                <span>${$(elem).find('.card-title span:nth-child(2)').text()}</span>
                                ${
                                    addon_detail.units_allowed
                                        ? `X&nbsp;<input name="${prod_id}_units_sold" class="form-control text-right p-0 m-0" type="number" value="${addon_units}" style="width:${addon_units.toString().length + 3}ch" readonly>`
                                        : ''
                                }
                            </div>
                            </label>
                            <div class="col-sm-10">
                                <input name="non_free_reserved_addon_${prod_id}" type="number" class="form-control product_price" value="${addon_pitch_price}" min="${addon_min_price}" ${addon_detail.units_allowed ? `${prod_id}_units_sold="${addon_units}"` : ''} required>
                            </div>
                        </div>`;
                }
            });
            if (non_free_reserved_addons_html) {
                const study_notes_prod_id = '42',
                      study_notes_sold    = $('#selected_card_content_study_notes_product').find('.non_free_reserved_addon_checked').length > 0;
                non_free_reserved_addons_html = `
                    <div class="row justify-content-center">
                        <div class="alert alert-danger" role="alert">
                            <strong>Paid Reserved Addons</strong>
                        </div>
                        <div id="div_non_free_reserved_addons" class="col-md-12 my-2">
                            ${non_free_reserved_addons_html}
                            ${selected_plan_name === 'Growth Pro' && study_notes_sold
                                ? `<div class="form-group row align-items-center">
                                        <label class="col-sm-2 col-form-label">Discount on Study Notes:</label>
                                        <div class="col-sm-10">
                                            <input name="discount_study_notes" type="number" class="form-control discount_price" value="0" min="${gibbon_plan.allowed_free_product[study_notes_prod_id].min_discount_price}" max="${gibbon_plan.allowed_free_product[study_notes_prod_id].max_discount_price}" required>
                                        </div>
                                    </div>`
                                : ''}
                        </div>
                    </div>`;
                $('#div_product_details').append(non_free_reserved_addons_html);
            }
            // ##########################################################################

            updateFianlPricingForFirstDeal();
            if (!dont_fadein_fadeout) {
                $('#selection_card_deal_finalization').fadeIn();
            }
        }
        if (!dont_fadein_fadeout) {
            $('#selection_card_reserved_addons, #selected_card_content_questions_product, #selected_card_content_study_notes_product, #selection_card_books_product').stFadeOut(callbackST);
        } else {
            callbackST();
        }
    }
}

function freeSubAdminAddonsUtils(type, prod_id=null) {
    const sub_admin_prod_id   = 25,
          live_class_prod_ids = [
            15, // "Live class feature(with 100 users License)"
            49  // "Add / Upgrade Live Class License" under which 12 and 50 are included
        ];

    if (type === 0) {
        // If live class is unchecked, update the minimum value for sub admin and change the card status accordingly
        if (live_class_prod_ids.includes(prod_id) && ($(`#selection_card_reserved_addons .card .card[data-prod_id="${sub_admin_prod_id}"]`).hasClass('free_reserved_addon_checked') || $(`#selection_card_reserved_addons .card .card[data-prod_id="${sub_admin_prod_id}"]`).hasClass('non_free_reserved_addon_checked'))) {
            $(`#non_free_reserved_addon_units_${sub_admin_prod_id}`).attr('min', freeSubAdminAddonsUtils(2) || 1).trigger('change');
        }
        return;
    } else if (type === 1) {
        // Check if the sub admin can be given for free
        let max_sub_admins_to_give_for_free = freeSubAdminAddonsUtils(2),
            selected_units                  = parseInt($(`#non_free_reserved_addon_units_${sub_admin_prod_id}`).val());
        if (max_sub_admins_to_give_for_free && (selected_units <= max_sub_admins_to_give_for_free)) {
            return true;
        }
        return false;
    } else if (type === 2) {
        // Give the count of the sub admin users to be given for free
        const live_class_elem_ids = [
            15, // "Live class feature(with 100 users License)"
            12, // "Additional Live Class License (Upto 100 Students Bandwidth)"
            50  // "Additional Live Class License (Upto 500 Students Bandwidth)"
        ];
        let total_live_class_license_units = 0;
        live_class_elem_ids.forEach(id => {
            let live_class_essential_addon_selected = $(`.card[data-prod_id="${id}"]`).hasClass('free_essential_addon_checked') || $(`.card[data-prod_id="${id}"]`).hasClass('non_free_essential_addon_checked');
            if (live_class_essential_addon_selected) {
                total_live_class_license_units += 1;
            }

            if ($(`#unit_${id}`).length) {
                total_live_class_license_units += parseInt($(`#unit_${id}`).val());
            }
        });
        return total_live_class_license_units * 3;
    } else if (type === 3) {
        // Check if the product is sub admin
        return prod_id === sub_admin_prod_id;
    } else if (type === 4) {
        // Update the units of the sub-admin product and trigger change to to reflect the paid / free status accondingly
        const max_sub_admins_to_give_for_free = freeSubAdminAddonsUtils(2);
        // Live class and sub-admin are selectd together
        if (live_class_prod_ids.includes(prod_id) && $(`#non_free_reserved_addon_units_${sub_admin_prod_id}`).val() !== '0') {
            const selected_sub_admin_units = Math.max(parseInt($(`#non_free_reserved_addon_units_${sub_admin_prod_id}`).val()), max_sub_admins_to_give_for_free);
            $(`#non_free_reserved_addon_units_${sub_admin_prod_id}`).val(selected_sub_admin_units).attr('min', freeSubAdminAddonsUtils(2)).trigger('change');
        }
    }
}

function editEmailAddress() {
    // Edit the email address of the customer
    const email_address = $('[name="EmailAddress"]');
    email_address.removeAttr('readonly').focus();
    $('#edit_email_address').hide();
    $('#save_email_address').show();
}

function saveEmailAddress(element) {
    // Get the form closest to the element and validate the email address
    const form = element.closest('form');
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    // Save the email address of the customer
    const email_address = $('[name="EmailAddress"]');
    email_address.attr('readonly', true);
    $('#save_email_address').hide();
    $('#edit_email_address').show();

    // Make an API call to update the email address
    const data = {
        action: 'update_email_address',
        customer_id: CUSTOMER_ID,
        customer_email: email_address.val()
    };
    $.post('/api/v1/global_user/post_sales_automation', data)
        .done((resp_data) => {
            if (resp_data.status) {
                generateAlert(true, 'Email address updated successfully');
                window.location.href = `${window.location.href}?customer_id_post_submit=${CUSTOMER_ID}`;
            } else {
                generateAlert(false, resp_data.msg);
            }
        })
        .fail(() => {
            generateAlert(false, 'Failed to update email address');
        });
}

// ############################################## Event Listeners ##############################################

// Event listener updating the total price on change of the product price
$(document).on('change', '.product_price, .discount_price', updateFianlPricingForFirstDeal);

// #############################################################################################################

// ############################################## Utility Functions ############################################

function getProductDetailsForProductID(search_key) {
    // Recursive flattening function to get product details from the post_sales_products
    function getFlattenedJSON() {
        function recursivelyFlatten(flattened_json, obj) {
            for (const [key, value] of Object.entries(obj)) {
                flattened_json[key] = value;
                if ('descendant' in value) {
                    recursivelyFlatten(flattened_json, value['descendant']);
                }
            }
        }
        let flattened_json = {};
        recursivelyFlatten(flattened_json, post_sales_products);
        return flattened_json;
    }
    return getFlattenedJSON()[search_key];
}

function getSelectedPlanNameOrCard(get_name_over_card=true) {
    const selected_plan = $("[plan_name]");
    if (get_name_over_card) {
        return selected_plan.attr('plan_name');
    } else {
        return selected_plan;
    }
}

function checkAndSubmitForm(element, client_deal_id=null, get_sold_product_ids_only=false) {
    // Check if the form is invalid and if so then show the validation message
    if (!get_sold_product_ids_only && !element.checkValidity()) {
        element.reportValidity();
    }

    let days_to_expiry;
    if (!get_sold_product_ids_only) {
        let isValid = false;
        while (!isValid) {  // Loop until the user provides a valid input or cancels the prompt
            let input = prompt("Number of days after which the link should expire? (Min: 1, Max: 180)");
            if (input === null) return; // User canceled the prompt

            days_to_expiry = parseInt(input);
            // Validate the input to ensure it's an integer between 1 and 180
            if (Number.isInteger(days_to_expiry) && days_to_expiry >= 1 && days_to_expiry <= 180) isValid = true; // Valid input, exit the loop
            else alert("Please enter a valid integer between 1 and 180.");
        }
    }

    // Confirm the submission of the form
    if (!get_sold_product_ids_only && !confirm('Are you sure you want to Create the Deal? Please double check the details before submitting.')) {
        return;
    }

    let final_form_data = {
        'action': 'init_payment',
        'customer_id': CUSTOMER_ID,
        'customer_mobile': $('[name="Mobile"]').val(),
        'customer_name': $('[name="FirstName"]').val(),
        'customer_email': $('[name="EmailAddress"]').val(),
        'customer_deal_owner_email': $('[name="OwnerIdEmailAddress"]').val(),
        'days_to_expiry': days_to_expiry
    };

    if (client_deal_id) {
        final_form_data['client_deal_id'] = client_deal_id;
        final_form_data['amount_to_recieve'] = $(`input[name="amount_to_receive_from_due_amount"]`).val();
    } else {
        const sellable_items_prefix = [
            'free_essential_addon_',
            'non_free_essential_addon_',
            'free_reserved_addon_',
            'non_free_reserved_addon_'
        ];
        const default_deliverables_under_plan = [
            'Website',
            'Android',
            'T+2'
        ];

        let data = {
            'sold_products': {}
        };
        const from_data   = new FormData(element),
              global_keys = ['total_deal_amount', 'amount_to_recieve', 'total_gst', 'gst_exclusive_amount'];

        for (const pair of from_data.entries()) {
            if (pair[1] === "") continue;
            let matched = false;
            for (const prefix of sellable_items_prefix) {
                if (pair[0].includes(prefix)) {
                    const prod_id = pair[0].split('_').pop();
                    data['sold_products'][prod_id] = {
                        'price': parseFloat(pair[1]),
                        'is_delivered': false
                    };
                    if (prod_id === 'gibboncombo') {
                        data['sold_products'][prod_id]['units'] = parseInt($(`input[name="combo_units_sold"]`).val());
                    } else if ($(`input[name="${prod_id}_units_sold"]`).length) {
                        data['sold_products'][prod_id]['units'] = parseInt($(`input[name="${prod_id}_units_sold"]`).val());
                    }
                    matched = true;
                    break;
                }
            }
            if (matched) continue;
            if (!isNaN(parseFloat(pair[1]))) {  // If the value is a number
                data[pair[0]] = parseFloatWithLimitedPrecision(pair[1]);
            } else {
                data[pair[0]] = pair[1];
            }

            // Add the deliverables under the selected plan to the sold_products if plan is being sold
            if (pair[0] === 'selected_plan_name') {
                default_deliverables_under_plan.forEach(deliverable => {
                    data['sold_products'][deliverable] = {
                        'price': 0,
                        'is_delivered': false
                    };
                });
            }
        }

        final_form_data['deal_data'] = {};

        for (const [key, value] of Object.entries(data)) {
            if (global_keys.includes(key)) {
                final_form_data[key] = value;
            } else {
                final_form_data['deal_data'][key] = value;
            }
        }

        if (get_sold_product_ids_only) {
            return Object.keys(final_form_data.deal_data.sold_products);
        }

        final_form_data['deal_data'] = JSON.stringify(final_form_data['deal_data']);
    }

    // Show the loader and submit the form
    $('#ajax_loader').fadeIn();
    $.post(`/api/v1/global_user/post_sales_automation`, final_form_data, function (resp_data) {
        if (resp_data.status) {
            generateAlert(true, 'Form submitted successfully');
            // Add customer_id to query parameters so as to show the client relevant details on reload such as the modal for payment of the deal currently created
            window.location.href = `${window.location.href}?customer_id_post_submit=${CUSTOMER_ID}`;
        } else {
            generateAlert(false, resp_data.msg);
            $('#ajax_loader').fadeOut();
            $('#add_loader').css('display', 'none');
        }
    });
}

function convertToSnakeCase(text) {
    return text.toLowerCase().replaceAll(' ', '_');
}

// #############################################################################################################