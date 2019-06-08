"use strict";
window.onload = init()

function init() {
    resetCompanyDetails();
    resetUrlDetails();
    resetPaymentInfo();
    resetSEOMetaInfo();
}

$('#seo_google_analytics_id').on('change', function(){
    var regexp = /(UA)-\d+-\d+/i;
    var res = regexp.test($('#seo_google_analytics_id').val());
    if(res) {
        $('#seo_google_analytics_id').css('border-color', 'green');
        $('#seo_google_analytics_id').val( ($('#seo_google_analytics_id').val()).toUpperCase() );
        $('#SEOMetabutton').attr("type", "submit");
    }
    else {
        $('#seo_google_analytics_id').css('border-color', 'red');
        generateAlert(false, "Enter Valid ID");
    }
});

function checkCorrectEntry(id, regex) {
    var regexp = regex;
    var res = regexp.test($(`#${id}`).val());
    if(res) {
      $(`#${id}`).css('border-color', 'green');
      return true;
    } else {
      $(`#${id}`).css('border-color', 'red');
      return false;
    }
}

function checkEmpty(id) {
    var regexp = /^\s*$/;
    var res = regexp.test($(`#${id}`).val());
    if(res) {
      $(`#${id}`).css('border-color', 'green');
      return true;
    } else {
      $(`#${id}`).css('border-color', 'red');
      return false;
    }
}

function validateSocialLoginForm() {
    var fb_id = checkCorrectEntry('social_login_fb_app_id', /^\d{15,}$/);
    var fb_secret = checkCorrectEntry('social_login_fb_secret', /^[a-z0-9A-Z]{20,}$/);
    var fb_version = checkCorrectEntry('social_login_fb_version', /^v(\d\.?)+$/);
    var fb_valid = fb_id & fb_secret & fb_version;
    var google_valid = checkCorrectEntry('social_login_google_cl_id', /^[a-z0-9A-Z\-]+\.apps\.googleusercontent\.com$/, true);

    if(fb_valid && google_valid) {
        return true;
    } else if(fb_valid && checkEmpty('social_login_google_cl_id')) {
        return true;
    } else if(google_valid && checkEmpty('social_login_fb_app_id') && checkEmpty('social_login_fb_secret') && checkEmpty('social_login_fb_version')) {
        return true;
    } else {
        return false;
    }
}

function sendCompanyDetails() {
    var formData = new FormData($('#form_1')[0]);
    var url = "/api/v1/wl_admin/ajax_update_siteinfo";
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

function resetCompanyDetails() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?company_details";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim() && $(`#${key}`)[0].type != 'file') {
                $(`#${key}`).val(value);
            } else if ( $(`#${key}`)[0].type == 'file' ) {
                $(`.img-responsive.${key}`).attr('src', value);
            }
        });
    });
}

function sendUrlDetails() {
    var formData = new FormData($('#form_2')[0]);
    var url = "/api/v1/wl_admin/ajax_update_siteinfo";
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

function resetUrlDetails() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?url_details";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim()) {
                $(`#${key}`).val(value);
            }
        })
    });
}

function faviconCheck(input) {
    var file;
    var URL = window.URL || window.webkitURL;
    if (file = input.files[0]) {
        var img = new Image();
        img.onload = function () {
            if (img.width > 48 || img.height > 48) {
                generateAlert(false, "Favicon dimension shouldn't be more than 48x48");
                $(input).val('');
                imageChangeHandlerImageFileChoosen(input);
            }
            else if (img.width != img.height) {
                generateAlert(false, "Favicon width and height should be equal");
                $(input).val('');
                imageChangeHandlerImageFileChoosen(input);
            }
            else {
                showAddedImage(input);
            }
        };
        img.src = URL.createObjectURL(file);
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

function sendPaymentInfo () {
    var formData = new FormData($('#form_3')[0]);
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?payment_info";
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

function resetPaymentInfo() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?payment_info";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim()) {
                $(`#${key}`).val(value);
            }
        })
    });
}

function sendSocialLoginInfo () {
    if(!validateSocialLoginForm()) {
        return;
    }
    var formData = new FormData($('#form_5')[0]);
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?social_login_info";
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

function resetSocialLoginInfo() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?social_login_info";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim()) {
                $(`#${key}`).val(value);
            }
        })
    });
}

function sendSEOMetaInfo() {
    var formData = new FormData( $('#form_4')[0] );
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?seo_meta_info";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData:false,
        contentType: false,
        cache: false,
        success: function() {
            generateAlert(true, "Succesfully Updated");
        },
        error: function() {
            generateAlert(false, "Something went wrong");
        }
    });
}

function resetSEOMetaInfo() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?seo_meta_info";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value){
            if(value.trim()) {
                $(`#${key}`).val(value);
            }
        })
    })
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('img').fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $(input_obj).parent().find('img').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input) {
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            var img_handle = $(input).parent().parent().find('img');
            console.log($(input).parent().parent());
            img_handle.attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}