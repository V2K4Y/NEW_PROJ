"use strict";

window.onload = init();

function init() {
    fillCouponDropdown();
}

function fillCouponDropdown() {
    var url = "/api/v1/wl_admin/ajax_allot_activation_key?action=get_coupon_data";
    $.getJSON(url, function(resp) {
        var html = "";
        $.each(resp.result.data, function(idx, dt) {
            html += `<option value="${dt[0]}">${dt[1]}</option>`
        });
        $('#coupongroup_type').html(html);
        $('#coupongroup_type').prop("selectedIndex", -1);
    });
}

function studentSearch(obj) {
    if(obj.length>=3) {
        var url = `/api/v1/wl_admin/ajax_allot_activation_key?action=student_ajax_search&search_text=${obj}`;
        $.getJSON(url, function(resp) {
            var html = "";
            if(resp.result.data.length) {
                $.each(resp.result.data, function(idx, dt) {
                    html += `<option class="btn btn-primary" value="${dt[0]}">${dt[1]} | ${dt[2]} | ${dt[3]}</option>`;
                });
            }
            $('#search_results').html(html);
        });
    }
}

function couponStatus(obj) {
    var url = `/api/v1/wl_admin/ajax_allot_activation_key?action=show_coupon_status&coupongroup_id=${obj}`;
    $.getJSON(url, function(resp) {
        if(resp.status) {
            var pack_data = resp.result.data.pack_data;
            var html = "";
            $.each(pack_data, function(idx, dt) {
                html += `<option value="${dt[0]}">${dt[1]}</option>`
            });
            $('#package').html(html);
            $('#package').prop("selectedIndex", -1);
            var dt = resp.result.data.status_data;
            html = `
                    <ul style="list-style-type:disc;">
                        <li>Active Coupons: ${dt[0]}</li>
                        <li>Total Coupons Issued: ${dt[1]}</li>
                    </ul>
                    `;
            $('#coupon_status').fadeIn(500);
            $('#coupon_status').html(html);
            $('.select_student').fadeIn(600);
            $('#select_package').fadeIn(500);
        }
    });
}

function submitAction() {
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    var coupongroup = $('#coupongroup_type').val();
    var student = $('#student').val();
    var pack_id = $('#package').val();
    console.log(coupongroup, student, pack_id);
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