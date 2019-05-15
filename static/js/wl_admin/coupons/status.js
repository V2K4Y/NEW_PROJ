"use strict";

var COUPON_GROUP_EXAM_LOCATION_DETAILS = {};    // This will hold the name of levels applciable by the coupon groups
var COUPON_GROUP_PRICE = {};                    // This will hold the price per coupon for the end user - {'coupon_group_id': 'price_per_coupon'}

window.onload = init();

function init() {
    initializeCouponGroupExamsCoveredDetails();             // Initialize the data in global variable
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
                    <tr id="cgid_${row[0]}">
                        <td class="align-middle">${row[1]}</td>
                        <td class="align-middle">${row[5]}</td>
                        <td class="align-middle">
                            <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="">
                                <i class="fa fa-info-circle fa-lg"></i>
                            </button>
                        </td>
                        <td class="align-middle">${row[2]}</td>
                        <td class="align-middle">${row[3]}</td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Coupon Group Name</th>
                            <th>Level Applicable</th>
                            <th>Exams Covered</th>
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
        $('#coupon_allotment_status').fadeIn(1000);             // Fade in card
        // Update tooltip hover data only if global variabl 'COUPON_GROUP_EXAM_LOCATION_DETAILS' is initialized.
        // This is written in this way because the update depends on the success of 2 API calls happening in "current function" & "initializeCouponGroupExamsCoveredDetails()".
        function updateToolTip() {
            $.each(COUPON_GROUP_EXAM_LOCATION_DETAILS, function(cgid, array_data) {
                $(`#cgid_${cgid} button[data-toggle="tooltip"]`).attr('data-original-title', array_data.join(', '));
            });
            $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
        }
        if(Object.keys(COUPON_GROUP_EXAM_LOCATION_DETAILS).length) {
            updateToolTip();
        } else {
            // If the global data wasn't initialized at this point try again after 1 second
            setTimeout(updateToolTip, 1000);
        }
    });
}

function loadPurchasableCouponGroups() {
    // Update the purchase card
    // Its not obtained from API call: initializeCouponGroupExamsCoveredDetails()
    // for maximum generalization and also the fact that its resposne needs no grouping.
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

function initializeCouponGroupExamsCoveredDetails() {
    // Get a general detail of exams covered by the coupongrpoups.
    // Currently its not obtained with the API call: loadPurchasableCouponGroups()
    // for maximum generalization and also the fact this API calls result needs to group the data obtained by coupon-groups
    var url = "/api/v1/coupon/status?action=get_unlockable_levels_by_cgs"
    $.getJSON(url, function(resp) {
        // Update global variable for later re-use
        $.each(resp.result.data, function(_, cg) {
            // If id is not present create an array
            if(!(cg['id'] in COUPON_GROUP_EXAM_LOCATION_DETAILS)) {
                COUPON_GROUP_EXAM_LOCATION_DETAILS[cg['id']] = []
            }
            // Either "exam_name" or "section_name" can be present, not both
            if(cg['exam_name']) {
                COUPON_GROUP_EXAM_LOCATION_DETAILS[cg['id']].push(cg['exam_name'])
            } else {
                COUPON_GROUP_EXAM_LOCATION_DETAILS[cg['id']].push(cg['section_name'])
            }
        });
    });
}

function couponQuantityOrGroupChange() {
    // Update the tabke that shows amount to be paid based on coupon group per price value
    var price_per_coupon = COUPON_GROUP_PRICE[$('#coupon_group select').val()];
    var quantity = parseFloat($('#coupon_quantity input').val());
    var tooltip_data = COUPON_GROUP_EXAM_LOCATION_DETAILS[$('#coupon_group select').val()].join(', ');
    if(isNaN(quantity)) {
        $('#coupon_quantity input').val("1");
        quantity = 1;
    }
    var total_amount = price_per_coupon*quantity;
    var html = `
        <tr>
            <td class="align-middle">
                <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${tooltip_data}">
                    <i class="fa fa-info-circle fa-lg"></i>
                </button>
            </td>
            <td class="align-middle">${price_per_coupon}</td>
            <td class="align-middle">${quantity}</td>
            <td class="align-middle">${total_amount}</td>
        </tr>`;
    $('#final_price tbody').html(html);
    $('#final_price').fadeIn();
    $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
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