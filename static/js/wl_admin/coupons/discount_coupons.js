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
}


function updateNewDiscountCouponCard() {
    // We get the price constant allocated for this client from server
    updateMinPriceConstant();
    // Make card visible
    $('#create_discount_coupon').fadeTo(500, 1);
    if (location.host === 'g9learning.com') {
        $("input[name='percent_discount']").attr('max', 99);
    } else if (location.host === 'meritbodhi.com') {
        $("input[name='percent_discount']").attr('max', 100);
    } else if (location.host === 'sarkarijobfindtest.com') {
        $("input[name='percent_discount']").attr('max', 100);
    }
}


function updateExistingDiscountCouponCard() {
    // Load all the created discount coupons and make the card visible
    let url = "/wl_admin/coupons/discount_coupons?action=existing_discount_coupons";
    $.get(url, function (resp) {
        if (resp.status) {
            let html = "";
            if (resp.result.data.length) {
                $.each(resp.result.data, function (idx, row) {
                    html += `
                    <tr>
                        <td>${idx+1}</td>
                        <td>${row['coupon_code']}</td>
                        <td>${row['min_cart_value']}</td>
                        <td>${row['percent_discount']}%</td>
                        <td>${row['activation_count']}</td>
                        <td style="min-width: 8em;">
                            <div>${localDatetimeString(row['date_created'])}</div>
                            <div class="small text-muted">${getTimeDifferenceFromCurrentTime(row['date_created'])} ago</div>
                        </td>
                        <td>
                            <button class="btn btn-sm btn-danger" type="button" onclick="deleteCoupon('${row['coupon_code']}')"'>
                                <i class="fa fa-trash"></i>
                            </button>
                        </td>
                    </tr>`;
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


function updateMinPriceConstant() {
    let url = "/wl_admin/coupons/discount_coupons?action=get_min_price_constant";
    $.get(url, function(resp) {
        if (resp.status) {
            // Update global variable
            MIN_PRICE_CONSTANT = resp.result.data;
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
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    if ($('#coupon_code').val().length > 10) {
        generateAlert(false, "Maximum Coupon Code length should be 10.");
        return;
    }
    let formData = new FormData(form_node[0]);
    let url = "/wl_admin/coupons/discount_coupons?action=create_coupon";
    $.post(url, form_node.serialize(), function (resp) {
        if (resp.status) {
            generateAlert(true, "Coupon created successfully");                                 // Show alert
            $('#existing_discount_coupons').fadeTo(500, 0, updateExistingDiscountCouponCard);   // Update the table with newly added coupon (with a slight animation :)
            $('#create_discount_coupon form input').val('')                                     // Empty the input values
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        generateAlert(false, "Server side error");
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