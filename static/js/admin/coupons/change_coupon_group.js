"use strict";

window.onload = init();

function init() {
    updateCouponGroupDropdown();
}

function getCouponDetails() {
    // Hide previous coupon details
    $('#view_area').fadeOut(500);
    if(!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return false;
    }

    var coupon_code = $('#coupon_code').val().toLowerCase();
    var url = `/admin/coupons_home/change_coupon_group?action=get_coupon_details&coupon_code=${coupon_code}`;
    $.get(url, function(resp) {
        if(resp.status) {
            var data = resp.result.data;

            $('span[name="current_coupon_group"]').html(data[2]);                   // Update "current coupon group"
            $('span[name="validity"]').html(`${data[3]} days`);                     // Update "validity"
            $('span[name="total_issueable"]').html(data[4]);                        // Update "total_issueable"
            $('input[name="coupon_id"]').val(data[1]);                              // Store "coupon_id" for identifying coupon at server side
            $('#coupon_group').val(data[0]);                                        // Update "coupon_group" dropdown
            if($('#coupon_group option:selected').val()) {
                // Show coupon details iff current coupon group belongs to the selected coupon group list
                $('#view_area').fadeIn(500);
            } else {
                alert("No coupon group exist for this coupon");
            }
        } else {
            alert(resp.msg);
        }
    });
}

function changeCouponGroup() {
    var request_ds = {
        'coupon_id': $('input[name="coupon_id"]').val(),
        'coupon_group_id': $('#coupon_group').val()
    };
    var url = "/admin/coupons_home/change_coupon_group?action=change_coupon_group";
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            location.reload(true);
        } else {
            alert("Something went wrong");
        }
    }).fail(function() {
        alert("Something went wrong");
    });
}


// ##################################### EVENT LISTENERS ##############################################

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        getCouponDetails();
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ################################################ UTILITY FUNCTION ###################################################

function updateCouponGroupDropdown() {
    var url = `/admin/coupons_home/change_coupon_group?action=get_coupon_groups`;
    $.get(url, function(resp) {
        if(resp.status) {
            var data = resp.result.data;
            var html = "";
            $.each(data, function(_, node) {
                html += `<option value="${node[0]}">${node[1]} | ${node[2]} days</option>`;
            })
            $('#coupon_group').html(html);
            $('#coupon_group')[0].selectedIndex = -1;
        }
    });
}