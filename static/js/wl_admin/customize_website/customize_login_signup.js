"use strict";

window.onload = init;

let SIGNUP_BUTTON_STATUS = false;

function init() {
    resetLoginSignupImage();
    resetCheckboxForEnableDisableSignup();
    resetLoginSignupText();
    $('#customize_login_signup').parent().parent().parent().parent().parent().addClass('open');
    $('#customize_login_signup').parent().parent().parent().addClass('open');
    $('#customize_login_signup').addClass('active');
}

function fileValidation (element, event) {
    let file = element.files;
    // Check if any file is selected
    if (file.length > 0) {
        let file_extension = file.item(0).name.split('.').pop();
        let accepted_extensions = $('#login_signup_img').attr('accept').replaceAll('image/','').split(', ');
        if(!accepted_extensions.includes(file_extension)) {
            generateAlert(false, "Invalid File. Please select a JPG or PNG File!");
            $(element).val('');
            return false;
        }
    }
    return true;
}

function resetLoginSignupImage() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=get_login_signup_image";
    if ($('#previous_image_path').val() === ''){
        $.get(url, function (response) {
            if (response.status){
                $('#previous_image_path').val(response.result.data)
                $('#selected_image').prop('src', response.result.data);
            } else {
                $('#previous_image_path').val('/static/images/slice2.png')
                $('#selected_image').prop('src', '/static/images/slice2.png')
            }
        }).fail(function () {
            alert("Server side error");
        });
    } else {
        $('#selected_image').prop('src', $('#previous_image_path').val())
    }
}


function submitLoginSignupBackgroundImage() {
    if(!$('#form_background_img')[0].checkValidity()) {
        generateAlert(false, "Please select image!");
        return false;
    }
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=login_signup_img";
    let form_data = new FormData($('#form_background_img')[0]);
    $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false,
        success: function (response) {
            if(response.status) {
                generateAlert(true, response.msg);
            } else {
                generateAlert(false, response.msg);
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong!");
        }
    });
}

function changeLoginSignupBackgroundImage(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('img').fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function changeSelectedImage(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $(input_obj).parent().find('img').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input, event) {
    let file;
    let file_validation = fileValidation(input, event);
    if (file_validation) {
        if (file = input.files[0]) {
            let reader = new FileReader();
            reader.onload = function(e) {
                let img_handle = $(input).parent().find('img');
                img_handle.attr('src', e.target.result);
                changeSelectedImage(input);
            }
            reader.readAsDataURL(file);
        }
    }
}

function resetCheckboxForEnableDisableSignup() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=get_disable_signup_status";
    if ($('#previous_enable_disable_status').val() === '') {
        $.get(url, function (response) {
            if (response.status) {
                let signup_btn_status = response.result.data;
                SIGNUP_BUTTON_STATUS = signup_btn_status;
                $('#enable_disable_signup').prop("checked", signup_btn_status);
                $('#previous_enable_disable_status').val(`${signup_btn_status ? 'on' : 'off'}`);
            }
        }).fail(function () {
            alert("Server side error");
        });
    } else {
        let disable_checkbox_status = $('#previous_enable_disable_status').val() === 'on' ? true : false;
        $('#enable_disable_signup').prop("checked", disable_checkbox_status)
    }
}

function enableDisableSignupButton() {
    $('#enable_disable_signup_submit_btn').prop('disabled', true);
    if (SIGNUP_BUTTON_STATUS === $('#enable_disable_signup').prop('checked')) {
        generateAlert(false, "Feature Status has not been Changed");
        $('#enable_disable_signup_submit_btn').prop('disabled', false);
        return;
    }
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=disable_signup";
    let data = {
        'disable_signup': $('#enable_disable_signup').prop('checked')
    }
    $.post(url, data, function(response) {
        if(response.status) {
            generateAlert(response.status, response.msg);
            SIGNUP_BUTTON_STATUS = $('#enable_disable_signup').prop('checked');
            if ($('#enable_disable_signup').prop('checked')) {
                $('#previous_enable_disable_status').val('on');
            } else {
                $('#previous_enable_disable_status').val('off');
            }
            $('#enable_disable_signup_submit_btn').prop('disabled', false);
        }
    }).fail(function (error) {
        generateAlert(false, "Server side error");
    });
}


function submitTaglineHeadingText() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=login_signup_tag_line_heading"
    let form_data = new FormData($('#form_tagline_heading')[0]);
    $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false,
        success: function (response) {
            if(response.status) {
                generateAlert(true, response.msg);
                $('#previous_tag_line').val($('#login_signup_tag_line').val());
                $('#previous_heading_1').val($('#login_signup_heading_1').val());
                $('#previous_heading_2').val($('#login_signup_heading_2').val());
            } else {
                generateAlert(false, response.msg);
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong!");
        }
    });
}

function resetLoginSignupText() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=get_login_signup_tag_line_heading";
    if (($('#previous_tag_line').val() == '') || ($('#previous_heading_1').val() == '') || ($('#previous_heading_2').val() == '')) {
        $.get(url, function (response) {
            if (response.status){
                let response_data = JSON.parse(response.result.data);
                $('#login_signup_tag_line').val(response_data.tag_line);
                $('#previous_tag_line').val(response_data.tag_line);
                $('#login_signup_heading_1').val(response_data.heading_1);
                $('#previous_heading_1').val(response_data.heading_1);
                $('#login_signup_heading_2').val(response_data.heading_2);
                $('#previous_heading_2').val(response_data.heading_2);
            }
        }).fail(function () {
            alert("Server side error");
        });
    } else {
        $('#login_signup_tag_line').val($('#previous_tag_line').val());
        $('#login_signup_heading_1').val($('#previous_heading_1').val());
        $('#login_signup_heading_2').val($('#previous_heading_2').val());
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
    } else {
        $('.egAlertTop div').addClass('alert-danger');
    }
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}