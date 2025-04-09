"use strict";

// Constants used by function 'getTimeDifferenceFromCurrentTime()' for time beautification 
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
let CURRENCY_SYMBOL = '₹';

var MIN_PRICE_CONSTANT = null;

$('body').on('website_feature_loaded', function() {
    init();
});


function init() {
    updateExistingDiscountCouponCard();
    updateNewDiscountCouponCard();
    CURRENCY_SYMBOL = getCurrencySymbol();
    $('#currency_box').text(CURRENCY_SYMBOL);
    let search_params = new URL(window.location.toLocaleString()).searchParams;
    if (search_params.get('location') == 'bottom') {
        $("html, body").animate({ scrollTop: $(document).height() }, 2000);
    }
    if (location.host === 'learn.oodlesin.com') {
        $('#coupon_code').attr('maxlength', '12');
    }
}

function updateNewDiscountCouponCard() {
    // We get the price constant allocated for this client from server
    updateMinPriceConstant();
    // Make card visible
    $('#create_discount_coupon').fadeTo(500, 1);
    if (location.host === 'g9learning.com') {
        $("input[name='percent_discount']").attr('max', 99);
    } else if (['edu.unomp.com', 'meritbodhi.com', 'sarkarijobfindtest.com', 'netpetest.com', 'eduportalhub.com', 'www.arihantedutech.in', 'letstayari.com', 'testseries.engineersplatform.in', 'edumaxtask.com'].includes(location.host)) {
        $("input[name='percent_discount']").attr('max', 100);
    }
}


function updateExistingDiscountCouponCard(page_id=1) {
    // Load all the created discount coupons and make the card visible
    let url = `/wl_admin/coupons/discount_coupons?action=existing_discount_coupons&page=${page_id}`;
    $.get(url, function (resp) {
        if (resp.status) {
            let html = "";
            if (resp.result.data.length) {
                $.each(resp.result.data, function (idx, row) {
                    let btn_html = 'Not discount coupon'
                    if ([1, 5, 6].includes(row['coupon_type'])) {
                        btn_html = `
                            <button class="btn btn-sm btn-danger" type="button" onclick="deleteCoupon('${row['coupon_code']}')"'>
                                <i class="fa fa-trash"></i>
                            </button>`
                    }
                    html += `
                    <tr>
                        <td>${((page_id-1)*10)+idx+1}</td>
                        <td>${row['coupon_code']}</td>
                        <td>${row['min_cart_value']}</td>
                        <td>${row['percent_discount'] ? row['percent_discount'] + '%' : '-'}</td>
                        <td>${row['activation_count']}</td>
                        <td style="min-width: 8em;">
                            <div>${localDatetimeString(row['date_created'])}</div>
                            <div class="small text-muted">${getTimeDifferenceFromCurrentTime(row['date_created'])} ago</div>
                        </td>
                        <td>
                            ${btn_html}
                        </td>
                    </tr>`;
                    updatePaginationFooter(page_id, resp.result.data[0].total_count);
                });
                html = `
                <table class="table table-responsive-sm table-bordered mb-0" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Coupon Code</th>
                            <th>Minimum Cart Value</th>
                            <th>Percent Discount</th>
                            <th>Number of Activations</th>
                            <th>Date Created</th>
                            <th>Delete</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
            } else {
                html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">No discount coupons created</div>
                </div>`;
            }
            $('#existing_discount_coupons .card-body').html(html);
            $('#existing_discount_coupons').fadeTo(500, 1);
        } else {
            generateAlert(fasle, resp.msg);
        }
    }).fail(function () {
        generateAlert(false, "Server side error");
    });
}


function updatePaginationFooter(page_id, data_count) {
    if(data_count === 0) {
        let html = `
            <div class = "text-center" style="width:100%;">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No Packages Available</div>
            </div>`;
        $('.data_area').html(html);
        $('.pagination_footer').hide();             // Hide pagination footer
        return;
    }

    let no_of_pages = Math.ceil(data_count / 10);
    if(no_of_pages === 1) {
        $('.pagination_footer').hide();             // If there is only one page data then don't show pagination
        return;
    }

    let html_footer = "";
    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
    $.each(pages_with_pagination, function(_, data) {
        if(isNaN(data)) {
            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
        } else {
            html_footer += `
                <li onclick="updateExistingDiscountCouponCard(${data});" class="page-item ${page_id == data ? 'active' : ''}">
                    <a class="page-link">${data}</a>
                </li>`;
        }
    });
    html_footer = `
        <nav aria-label="..." style="float: inline-end;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}


function updateMinPriceConstant() {
    let url = "/wl_admin/coupons/discount_coupons?action=get_min_price_constant";
    $.get(url, function(resp) {
        if (resp.status) {
            // Update global variable
            MIN_PRICE_CONSTANT = resp.result.data.min_value_discount;
            if ('ft_allow_affiliated_dashboard' in resp.result.data) {
                let ft_allow_affiliated_dashboard = resp.result.data['ft_allow_affiliated_dashboard'];
                let remaining_allotment = resp.result.data['remaining_allotment'];
                $('input[name="alloted_user_mail"]').parent().show();
                let tooltip_element = `
                    <a class="btn btn-sm" type="button" data-toggle="tooltip" data-placement="top" data-original-title="This feature enables affiliates to distribute coupons to end users." style="border-radius: 50%;">
                        <i class="fa fa-info-circle fa-lg text-primary"></i>
                    </a>`;
                $('#tooltip').html(tooltip_element);
                let search_params = new URL(window.location.toLocaleString()).searchParams;
                if (search_params.get('location') == 'bottom') {
                    $('#tooltip a').addClass('btn_ripple');
                }
                $('[data-toggle="tooltip"], #copy_url').tooltip();
                window.history.replaceState('', '', window.location.href.split('?')[0]);
                $('#remaining_allotment_count span').text(remaining_allotment < 0 ? 0 : remaining_allotment);
                $('#total_count').text(ft_allow_affiliated_dashboard);
                if (remaining_allotment <= 0) {
                    $('input[name="alloted_user_mail"]').prop('disabled', true);
                }
            } else {
                $('#email_field_for_coupon_affiliate').remove();
            }
            if (MIN_PRICE_CONSTANT == 0) {
                $('#create_discount_coupon input[name="min_cart_value"]').prop({
                    'disabled': false,
                    'required': true
                });
            }
            discountPercentChange();
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Server side error");
    });
}

function copyUrl() {
    navigator.clipboard.writeText(`${window.location.origin}/analytics/used_coupons`);
    $('#copy_url').tooltip('hide');
    $('#copy_url').attr('data-original-title', 'Copied!');
    $('#copy_url').tooltip('show');
}

function resetTooltip() {
    $('#copy_url').attr('data-original-title', `Coupon usage tracking can be accessed through the URL : ${window.location.origin}/analytics/used_coupons and only the specified user will be granted access to it. Click to copy the url.`);
}

function deleteCoupon(coupon_code) {
    if (!confirm('Are you sure?')) return;
    let url = "/wl_admin/coupons/discount_coupons?action=delete_coupon";
    $.post(url, {'coupon_code': coupon_code}, function(resp) {
        if(resp.status) {
            generateAlert(true, "Coupon deleted");                                              // Show alert
            $('#existing_discount_coupons').fadeTo(500, 0, updateExistingDiscountCouponCard);   // Update the table with newly added coupon (with a slight animation :)
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Server side error");
    })
}


function createCoupon() {
    let form_node = $('form');
    let max_coupon_length = 10;
    if (location.host === 'learn.oodlesin.com') {
        max_coupon_length = 12;
    }
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    if ($('#coupon_code').val().length > max_coupon_length) {
        generateAlert(false, `Maximum Coupon Code length should be ${max_coupon_length}.`);
        return;
    }
    let formData = new FormData(form_node[0]);
   formData.append('coupon_type', 5);
    let url = "/wl_admin/coupons/discount_coupons?action=create_coupon";
    $.ajax({  
        url: url,
        type: 'POST',
        data: formData,
        processData: false,  // Prevents jQuery from automatically transforming the data into a query string
        contentType: false,  // The content type will be set automatically based on the FormData object
        success: function(resp) {
            if (resp.status) {
                generateAlert(true, "Coupon created successfully");                                 // Show alert
                updateMinPriceConstant();
                $('#existing_discount_coupons').fadeTo(500, 0, updateExistingDiscountCouponCard);   // Update the table with newly added coupon (with a slight animation :)
                $('#create_discount_coupon form input').val('')                                     // Empty the input values
                window.location.reload();
            } else {
                generateAlert(false, resp.msg);
            }
        },
        error: function() {
            generateAlert(false, "Server side error");
        }
    });
}
// ########################################## UTILS ############################################

function discountPercentChange() {
    // This function updates the miunimum cart value as per the discount % entered by the user.
    let current_percentage = parseFloat($('#create_discount_coupon input[name="percent_discount"]').val());
    let min_cart_value = roundDecimals(MIN_PRICE_CONSTANT * 100 / (100 - current_percentage));
    if(current_percentage <= 0) {
        // This is to prevent directly exposing constant value for "MIN_PRICE_CONSTANT" in the UI, or becoming invalid 
        $('#create_discount_coupon input[name="percent_discount"]').val('1');
        discountPercentChange();
    } else if((MIN_PRICE_CONSTANT === 0 && current_percentage > 100) || (MIN_PRICE_CONSTANT != 0 && current_percentage >= 100)) {
        // This is to prevent "min_cart_value" to become negative or invalid
        $('#create_discount_coupon input[name="percent_discount"]').val(MIN_PRICE_CONSTANT === 0 ? '100' : '99');
        discountPercentChange();
    }
    else {
        $('#create_discount_coupon input[name="min_cart_value"]').val(min_cart_value);
    }
}


function roundDecimals(x) {
    // Round a given number to 2 decimal places
    return Number(Math.round(x+'e2')+'e-2'); 
}


function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}


function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    function genMessage(unit) {
        var handle = combination_pairs[unit]; var unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            var remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
    }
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


function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    let diff = 3, left = current - diff, right = current + diff + 1, pagination_data = [], prev_i;
    for (let i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                pagination_data.push(' . . . . ');
            }
            pagination_data.push(i);
            prev_i = i;
        }
    }
    return pagination_data;
}

function playTeaserVideo(which_video=null) {
    if (which_video == 'discount_with_min_price') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('How to Create Discount Coupons (with feature of setting minimum price value)');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/w7I3QpMV9tk?start=36&amp;autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1');
    } else if (which_video == 'discount') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('How to Create Discount Coupons');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/PT2xqO5ZJj4?start=41&amp;autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1');
    }
    $('#teaser_modal').modal('show');
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});