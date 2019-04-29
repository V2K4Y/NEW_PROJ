"use strict";

var COUPON_GROUPS_DATA = {};              // This varibale is used to update to hold the coupon group data, obtained by API call at page load

window.onload = init();

function init() {
    fillCouponDropdown();
}

function fillCouponDropdown() {
    var url = "/api/v1/coupon/status?action=get_coupon_status_data";
    $.getJSON(url, function(resp) {
        var html = "";
        var data = resp.result.data;
        if(data.length) {
            $.each(data, function(_, dt) {
                html += `<option value="${dt[0]}">${dt[1]}</option>`;
                // Update global variable to give live status update to user on coupon change
                COUPON_GROUPS_DATA[dt[0]] = dt;
            });
            $('#coupongroup_type select').html(html);
            $('#coupongroup_type select').prop("selectedIndex", -1);
        } else {
            html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No coupons purchased</div>
                </div>`;
            $('#coupongroup_type').html(html);
        }
    });
}

function couponGroupSelect(coupongroup_id) {
    // Update and show currently active coupons in that group
    var html = `
        <tr>
            <th style="width: 60%;">Currently Active</th>
            <th style="width: 40%;">${COUPON_GROUPS_DATA[coupongroup_id][3]}</th>
        </th>`;
    $('#coupongroup_status tbody').html(html);
    $('#coupongroup_status').fadeIn();
    // Update and show packages in that coupon group
    var url = `/api/v1/wl_admin/ajax_allot_activation_key?action=get_packages_in_coupon_group&coupongroup_id=${coupongroup_id}`;
    $.getJSON(url, function(resp) {
        html = "";
        $.each(resp.result.data, function(_, pack) {
            html += `<option value=${pack[0]}>${pack[1]}</option>`;
        });
        $('#select_package select').html(html);
        $('#select_package select')[0].selectedIndex = -1;
    });
    $('#select_package').fadeIn();
}

function packageSelect() {
    $('#student_search').fadeIn();
}

function studentSearch(text) {
    if(text.length >= 3) {
        var url = `/api/v1/wl_admin/ajax_allot_activation_key?action=student_ajax_search&search_text=${text}`;
        $.getJSON(url, function(resp) {
            var html = "";
            if(resp.result.data.length) {
                $.each(resp.result.data, function(idx, student) {
                    html += `
                        <tr style="cursor: pointer;">
                            <td onclick="studentTDClick(this)">${student[1]}</td>
                            <td onclick="studentTDClick(this)">${student[2]}</td>
                            <td onclick="studentTDClick(this)">${student[3]}</td>
                            <td>
                                <input type="radio" value="${student[0]}" name="student_id" onchange="studentSelect()" required>
                            </td>
                        </tr>`;
                });
            }
            $('#student_suggestions tbody').html(html);
            $('#student_suggestions').fadeIn();
        });
    }
}

function studentTDClick(obj) {
    $(obj).parent().find('input').click();
}

function studentSelect() {
    $('#allot_button').fadeIn();
}

function allotCoupon() {
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }

    var url = `/api/v1/wl_admin/ajax_allot_activation_key`;
    var data = {
        coupongroup_id: $('#coupongroup_type select').val(),
        user_id: $("input[name='student_id']:checked").val(),
        pack_id: $('#select_package select').val()
    }

    $.post(url, data).done(function(resp) {
        console.log(resp);
        if (resp.status) {
            location.reload(true);
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert('Server side error');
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