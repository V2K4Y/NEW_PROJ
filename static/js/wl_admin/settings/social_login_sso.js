"use strict";
window.onload = init()

function init() {
    resetSocialLoginInfo();
}


function resetSocialLoginInfo() {
    var url = "/wl_admin/settings/social_login_sso?action=social_login_info";
    $.getJSON(url, function (resp) {
        if(resp.status) {
            $.each(resp.result.data, function(key, value) {
                $(`#${key}`).val(value);
            });
        } else {
            generateAlert(false, resp.msg);
        }
    });
}


function sendSocialLoginInfo () {
    if(!validateSocialLoginForm()) {
        return;
    }
    var formData = new FormData($('#form_1')[0]);
    var url = "/wl_admin/settings/social_login_sso?action=social_login_info";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}


// ####################### UTILITY FUNCTIONS ###########################################

function validateSocialLoginForm() {
    // FB Validation: If any fb_id is filled then all should be filled
    // This is realized by conditionally toggling the required attribute
    var fb_ids = ['#social_login_fb_app_id', '#social_login_fb_secret', '#social_login_fb_version'];
    var any_fb_id_not_empty = fb_ids.some(function(node_id) {
        return Boolean($(node_id).val().trim())
    });
    if(any_fb_id_not_empty) {
        // Make sure that all fb ids have required
        fb_ids.map(function(node_id) {
            $(node_id).prop('required',true);
        });
    } else {
        // Remove required attributes & empty them as well as trim was used to check
        fb_ids.map(function(node_id) {
            $(node_id).val('');
            $(node_id).removeAttr('required');
        });
    }
    // As there exists only 1 element in Google App ID, no need to toggle required attribute

    // Trigger the submit
    if(!$('#form_1')[0].checkValidity()) {
        $("#form_1 input[type='submit']").click();
        return false;
    } else{
        return true;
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