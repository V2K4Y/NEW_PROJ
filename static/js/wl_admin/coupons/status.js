"use strict";

var COUPON_GROUP_PRICE = {};            // This will hold the price per coupon for the end user

window.onload = init();

function init() {
    getCouponStatus();
    loadPurchasableCouponGroups();
}

function getCouponStatus() {
    // Update card showing coupon allotment existing status
    var url = "/api/v1/coupon/status?action=get_coupon_status_data";
    $.get(url, function(resp) {
        var html = "";
        var data = resp.result.data;
        if(data.length) {
            $.each(data, function(_, row) {
                html += `
                    <tr>
                        <td class="align-middle">${row[1]}</td>
                        <td class="align-middle">${row[2]}</td>
                        <td class="align-middle">${row[3]}</td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Coupon Group Name</th>
                            <th>Total Issued</th>
                            <th>Currently Available</th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>
                `;
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">No coupons purchased</div>
                </div>`;
        }
        $('#coupon_allotment_status .card-body').html(html);
        $('#coupon_allotment_status').fadeIn(1000);
    });
}

function loadPurchasableCouponGroups() {
    // Update the purchase card
    var url = "/api/v1/coupon/status?action=get_purchasable_coupon_groups"
    $.getJSON(url, function(resp) {
        var html = "";
        $.each(resp.result.data, function(idx, dt) {
            html += `<option value="${dt[0]}">${dt[1]}</option>`;
            COUPON_GROUP_PRICE[dt[0]] = dt[2];
        });
        $('#coupon_group select').html(html);
        $('#coupon_group select').prop("selectedIndex", -1);
        $('#coupon_purchase').fadeIn(1000);
    });
}

function couponQuantityOrGroupChange() {
    // Update the tabke that shows amount to be paid based on coupon group per price value
    var price_per_coupon = COUPON_GROUP_PRICE[$('#coupon_group select').val()];
    var quantity = parseFloat($('#coupon_quantity input').val());
    if(isNaN(quantity)) {
        $('#coupon_quantity input').val("1");
        quantity = 1;
    }
    var total_amount = price_per_coupon*quantity;
    var html = `
        <tr>
            <td>${price_per_coupon}</td>
            <td>${quantity}</td>
            <td>${total_amount}</td>
        </tr>`;
    $('#final_price tbody').html(html);
    $('#final_price').fadeIn();
}

function payUsingRazorpay() {
    // Update back-end server to initiate pre-payment phase and obtain the 
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    $("#signupLoadingPayment").show();
    var coupongroup_id = $('#coupon_group select').val();
    var quantity = $('#coupon_quantity input').val();
    var url = '/api/v1/coupon/status?action=payment_handler';
    var formData = new FormData();
    formData.append('quantity', quantity);
    formData.append('coupongroup_id', coupongroup_id);
    formData.append('gateway_type', 'razor');
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            if(resp.status){
                $("#signupLoadingPayment").hide();
                var data = resp.result.data;
                var options = {
                    'key': data.key,
                    'amount': data.amount,
                    'name': data.name,
                    'description': data.description,
                    'order_id': data.order_id,
                    'prefill': {
                        'name': data.prefil.name,
                        'email': data.prefil.email,
                        'contact': data.prefil.phone
                    },
                    'handler': razorpay_response
                }
                var rzp1 = new Razorpay(options);
                rzp1.open();
            }
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}

function razorpay_response(result) {
    // Update backend with details received, to get it verified with razorpay server, and complete the transaction
    var url = '/api/v1/coupon/status?action=payment_success';
    var formData = new FormData();
    formData.append('order_id', result.razorpay_order_id);
    formData.append('payment_id', result.razorpay_payment_id);
    formData.append('signature', result.razorpay_signature);
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            generateAlert(true, "Succesfully Updated");
            window.location.href = "/wl_admin/coupons/status";
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong! Please try again later!");
        }
    });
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