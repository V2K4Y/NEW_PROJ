"use strict";

window.onload = init();

function init() {
    getStatus();
    fillCoupons();
}

function getStatus() {
    var url = "/api/v1/coupon/status?action=get_coupon_status_data";
    $.get(url, function(json_data) {
        var html = "";
        if(json_data.length) {
            $.each(json_data, function(_, row) {
                var html_row = "";
                $.each(row, function(_, col) {
                    html_row += `<td>${col}</td>`;
                });
                html += `<tr>${html_row}</tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Coupon Group Name</th>
                            <th>Used Coupons</th>
                            <th>Active Coupons</th>
                            <th>Total Coupons Issued</th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>
                `;
            $('table').html(html);
        } else {
            html = '<b class="text-center text-danger">No coupons alloted</b>';
        }
        $('.coupon_allotment').html(html);
    });
}

function fillCoupons() {
    var url = "/api/v1/coupon/status?action=get_all_coupon_groups"
    $.getJSON(url, function(resp) {
        var html = "";
        $.each(resp.result.data, function(idx, dt) {
            html += `<option value="${dt[0]}">${dt[1]}</option>`
        });
        $('#coupon_name').html(html);
        $('#coupon_name').prop("selectedIndex", -1);
    });
}

function razorpay_response(result) {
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

function payUsingRazorpay() {
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    $("#signupLoadingPayment").show();
    var quantity = $('#coupon_quantity').val();
    var amount = 50;
    var coupon_id = $('#coupon_name').val();
    var url = '/api/v1/coupon/status?action=payment_handler';
    var formData = new FormData();
    formData.append('final_amount', quantity*amount);
    formData.append('coupongroup_id', coupon_id);
    formData.append('gateway_type', 'razor');
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            console.log(resp);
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