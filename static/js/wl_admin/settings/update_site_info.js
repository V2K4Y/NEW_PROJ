"use strict";
window.onload = init()

let GA3_GOOGLE_ANALYTICS_ID_REGEX = /(UA)-\d+-\d+/i;       //regular expression to find 3rd version google analytics ID
let GA4_GOOGLE_ANALYTICS_ID_REGEX = /(G)-\w+/i;            //regular expression to find 4th version google analytics ID
let GTM_CODE_REGEX = /(GTM)-\w+/i;                         //regular expression to find GTM code

function init() {
    resetCompanyDetails();
    resetUrlDetails();
    resetPaymentInfo();
    resetSEOMetaInfo();
    resetEmailServiceProviderInfo();
}

$('#seo_google_analytics_id').on('change', function(){
    let google_analytic_id = $('#seo_google_analytics_id').val();
    let check_google_analytics_id = google_analytic_id == "" ? true : GA3_GOOGLE_ANALYTICS_ID_REGEX.test(google_analytic_id) || GA4_GOOGLE_ANALYTICS_ID_REGEX.test(google_analytic_id);
    if(check_google_analytics_id) {
        $('#seo_google_analytics_id').css('border-color', 'green');
        $('#seo_google_analytics_id').val(($('#seo_google_analytics_id').val()).toUpperCase());
        $('#SEOMetabutton').attr("type", "submit");
    }
    else {
        $('#seo_google_analytics_id').css('border-color', 'red');
        generateAlert(false, "Enter Valid ID");
    }
});

$('#seo_facebook_pixel_id').on('change', function(){
    let facebook_pixel_id = $('#seo_facebook_pixel_id').val();
    let check_facebook_pixel_id = facebook_pixel_id == "" ? true : (isNaN(facebook_pixel_id) === false) && (facebook_pixel_id !== "");
    if(check_facebook_pixel_id) {
        $('#seo_facebook_pixel_id').css('border-color', 'green');
        $('#seo_facebook_pixel_id').val(($('#seo_facebook_pixel_id').val()));
        $('#SEOMetabutton').attr("type", "submit");
    }
    else {
        $('#seo_facebook_pixel_id').css('border-color', 'red');
        generateAlert(false, "Enter Valid ID");
    }
});

$('#seo_gtm_code').on('change', function(){
    let gtm_code = $('#seo_gtm_code').val();
    let check_gtm_code = gtm_code == "" ? true :  GTM_CODE_REGEX.test(gtm_code);
    if(check_gtm_code) {
        $('#seo_gtm_code').css('border-color', 'green');
        $('#seo_gtm_code').val(($('#seo_gtm_code').val()).toUpperCase());
        $('#SEOMetabutton').attr("type", "submit");
    }
    else {
        $('#seo_gtm_code').css('border-color', 'red');
        generateAlert(false, "Enter Valid GTM Code");
    }
});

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
            generateAlert(false, "Something went wrong");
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
            generateAlert(false, "Something went wrong");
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
    if ($("#bank_ac_holder_name").attr("disabled") && $("#bank_ac_no").attr("disabled") && $("#bank_ifsc").attr("disabled") && $("#bank_name").attr("disabled")) {
        generateAlert(false, "Please contact Edugorilla to update your bank details");
    }
    else {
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
                generateAlert(false, "Something went wrong");
            }
        });
    }
}

function resetPaymentInfo() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?payment_info";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim()) {
                $(`#${key}`).val(value);
                if (value.trim() != "nothing") {
                    $(`#${key}`).attr("disabled", "disabled");
                }
            }
        })
    });
}

function sendSEOMetaInfo() {
    let formData = new FormData( $('#form_4')[0] );
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?seo_meta_info";
    let google_analytic_id = formData.get('seo_google_analytics_id');
    let facebook_pixel_id = formData.get('seo_facebook_pixel_id');
    let gtm_code = formData.get('seo_gtm_code');
    let check_gtm_code = gtm_code == "" ? true : GTM_CODE_REGEX.test(gtm_code);
    let check_google_analytics_id = google_analytic_id == "" ? true :  GA3_GOOGLE_ANALYTICS_ID_REGEX.test(google_analytic_id) || GA4_GOOGLE_ANALYTICS_ID_REGEX.test(google_analytic_id);
    let check_facebook_pixel_id = facebook_pixel_id == "" ? true : (isNaN(facebook_pixel_id) === false) && (facebook_pixel_id !== "");
    $('#SEOMetabutton').attr("disabled", true);
    if (check_google_analytics_id && check_facebook_pixel_id && check_gtm_code){
        $.ajax({
            type: 'POST',
            url: url,
            data: formData,
            processData:false,
            contentType: false,
            cache: false,
            success: function() {
                generateAlert(true, "Succesfully Updated");
                $('#SEOMetabutton').attr("disabled", false);
            },
            error: function() {
                generateAlert(false, "Something went wrong");
                $('#SEOMetabutton').attr("disabled", false);
            }
        });
    } else{
        generateAlert(false, "Enter Valid ID");
        $('#SEOMetabutton').attr("disabled", false);
    }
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

function selectService(val) {
    // Email Service Option id variables
    var gmail_id = "gmail";
    var pulse_id = "sendpulse";
    var aws_id = "aws";
    // Input field id variables
    var u_name_id = "username";
    var pass_id = "password";
    var c_secret_id = "client_secret";
    var c_id = "client_id";
    var a_key_id = "access_key";
    var s_key = "secret_key";
    var aws_region_id = "aws_region";
    // hide all input fields
    $(`#${gmail_id}`).hide();
    $(`#${pulse_id}`).hide();
    $(`#${aws_id}`).hide();
    // Keep al Required attributes false for input fields hide and show
    $(`#${u_name_id}`).prop("required", false);
    $(`#${pass_id}`).prop("required", false);
    $(`#${c_secret_id}`).prop("required", false);
    $(`#${c_id}`).prop("required", false);
    $(`#${a_key_id}`).prop("required", false);
    $(`#${s_key}`).prop("required", false);
    $(`#${aws_region_id}`).prop("required", false);

    if (val == "gmail") {
        $(`#${gmail_id}`).show();
        $(`#${u_name_id}`).prop("required", true);
        $(`#${pass_id}`).prop("required", true);
        
        
    }
    else if (val == "pulse") {
        $(`#${pulse_id}`).show();
        $(`#${c_secret_id}`).prop("required", true);
        $(`#${c_id}`).prop("required", true);
        
    }
    else if (val == "aws") {
        $(`#${aws_id}`).show();
        $(`#${a_key_id}`).prop("required", true);
        $(`#${s_key}`).prop("required", true);
        $(`#${aws_region_id}`).prop("required", true);
    }
}

function sendEmailServiceProviderInfo(e) {
    e.preventDefault();
    $("#card_5_submit").prop("disabled", true);
    var formdata = new FormData();
    var email = $("#notif_email").val();
    var slected_serivce_name = $("#service_name").val();
    var agent_code = null;
    var agent_data = null;
    var send_form_ds = null;
    if (slected_serivce_name == "gmail") {
        agent_code = 0;
        agent_data = {"username": $("#username").val(), "password": $("#password").val()};
    }
    else if (slected_serivce_name == "pulse") {
        agent_code = 1;
        agent_data = {"client_secret": $("#client_secret").val(), "client_id": $("#client_id").val()};
    }
    else if (slected_serivce_name == "aws") {
        agent_code = 2;
        agent_data = {"access_key": $("#access_key").val(), "secret_key": $("#secret_key").val(), "aws_region": $("#aws_region").val()};
    }

    send_form_ds = {"agent_code": agent_code, "agent_data": agent_data}
    formdata.append("notif_email", email);
    formdata.append("notif_delivery_agent", JSON.stringify(send_form_ds));
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?email_service_info";
    $.post({
        url: url,
        data: formdata,
        processData:false,
        contentType: false,
        cache: false,
        success: function(response) {
            if (response) {
                generateAlert(true, "Succesfully Updated");
            }
            else {
                generateAlert(false, "Failed!");
            }
            $("#card_5_submit").prop("disabled", false);
        },
        error: function() {
            generateAlert(false, "Something went wrong");
            $("#card_5_submit").prop("disabled", false);
        }
    });
}

function resetEmailServiceProviderInfo() {
    var selected_service_id = "service_name";
    $(`#${selected_service_id}`).prop('selectedIndex', -1);
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?email_service_info";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value){ 
            if(value.trim()) {
                if(key == "notif_email") {
                    $(`#${key}`).val(value);
                }
                else if(key == "notif_delivery_agent") {
                    var delivery_agent = JSON.parse(value);
                    for(var agent_key in delivery_agent) {
                        if(agent_key == "agent_code") {
                            // Email Service Option id variables
                            var gmail_id = "gmail";
                            var pulse_id = "sendpulse";
                            var aws_id = "aws";
                            // Input field id variables
                            var u_name_id = "username";
                            var pass_id = "password";
                            var c_secret_id = "client_secret";
                            var c_id = "client_id";
                            var a_key_id = "access_key";
                            var s_key = "secret_key";
                            var aws_region_id = "aws_region";
                            // hide all input fields
                            $(`#${gmail_id}`).hide();
                            $(`#${pulse_id}`).hide();
                            $(`#${aws_id}`).hide();
                            // Keep al Required attributes false for input fields hide and show
                            $(`#${u_name_id}`).prop("required", false);
                            $(`#${pass_id}`).prop("required", false);
                            $(`#${c_secret_id}`).prop("required", false);
                            $(`#${c_id}`).prop("required", false);
                            $(`#${a_key_id}`).prop("required", false);
                            $(`#${s_key}`).prop("required", false);
                            $(`#${aws_region_id}`).prop("required", false);
                            
                            if(delivery_agent[agent_key] == 0) {
                                $(`#${selected_service_id}`).prop('selectedIndex', 0);
                                $(`#${gmail_id}`).show();
                                $(`#${u_name_id}`).prop("required", true);
                                $(`#${pass_id}`).prop("required", true);
                            }
                            else if (delivery_agent[agent_key] == 1) {
                                $(`#${selected_service_id}`).prop('selectedIndex', 1);
                                $(`#${pulse_id}`).show();
                                $(`#${c_secret_id}`).prop("required", true);
                                $(`#${c_id}`).prop("required", true);
                            }
                            else if (delivery_agent[agent_key] == 2) {
                                $(`#${selected_service_id}`).prop('selectedIndex', 2);
                                $(`#${aws_id}`).show();
                                $(`#${a_key_id}`).prop("required", true);
                                $(`#${s_key}`).prop("required", true);
                                $(`#${aws_region_id}`).prop("required", true);
                            }
                        }
                        else if(agent_key == "agent_data") {
                            for(var agent_data_key in delivery_agent[agent_key]) {
                                $(`#${agent_data_key}`).val(delivery_agent[agent_key][agent_data_key]);
                        }
                    }
                }
            }
        }});
    });
}