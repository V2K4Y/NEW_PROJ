"use strict";
let TEMPLATE_BRAND_NAME = '';
window.onload = init()

let GA4_GOOGLE_ANALYTICS_ID_REGEX = /(G)-\w+/i;            //regular expression to find 4th version google analytics ID
let GTM_CODE_REGEX = /(GTM)-\w+/i;                         //regular expression to find GTM code

function init() {
    checkAllowedSMSServiceForClient();
    updateSupportedLanguageList();
    resetCompanyDetails();
    resetUrlDetails();
    resetPaymentInfo();
    resetSEOMetaInfo();
    resetEmailServiceProviderInfo();
    hideUnhideDynamicName();
    resetAllowedSiteSettings();
    $('#allowed_languages').select2({
        placeholder: "Select language"
    });
    if (location.host !== 'testseries.edugorilla.com') {
        $('#support_time_block').show()
        $('#support_time').daterangepicker({
            timePicker: true,
            timePicker24Hour: false,
            timePickerIncrement: 1,
            autoUpdateInput: false,
            locale: {
                format: 'hh:mm A'
            }
        }).on('show.daterangepicker', function (ev, picker) {
            picker.container.find(".calendar-table").hide();
        }).on('apply.daterangepicker', function (ev, picker) {
            $(this).val(`${picker.startDate.format('hh:mm A')} - ${picker.endDate.format('hh:mm A')}`);
            sendCompanyDetails();
        });
    }
}

$('#seo_google_analytics_id').on('change', function(){
    let google_analytic_id = $('#seo_google_analytics_id').val();
    let check_google_analytics_id = google_analytic_id == "" ? true : GA4_GOOGLE_ANALYTICS_ID_REGEX.test(google_analytic_id);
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

function hideUnhideDynamicName() {
    let is_unregistered_client_checked = $('#unregistered_client').is(":checked");
    $('.name-section').toggle(is_unregistered_client_checked);
    $('#dynamic_name').prop("required", is_unregistered_client_checked);
    if (!is_unregistered_client_checked) {
        $('#dynamic_name').val('');
        if (TEMPLATE_BRAND_NAME !== '') {
            updateTemplate('');
        }
    }
}

function validateContactNumber(event) {
    let key = event.keyCode;
    if (!(key == 43 || key == 45 || (key > 47 && key < 58))) {     // Allow only digits and specific characters ('+' and '-')
        event.preventDefault();
        return false;
    }
}

function sendCompanyDetails() {
    let header_logo_redirect_url = $('#header_logo_redirect_url').val();
    if (header_logo_redirect_url !='' && !isUrlValid(header_logo_redirect_url)){
        generateAlert(false, "Enter a valid url");
        return;
    }
    let formData = new FormData($('#form_1')[0]);
    formData.append('show_whatsapp_contact', $("input[name=show_whatsapp_contact]").val());
    if (header_logo_redirect_url == '') {
        formData.set('header_logo_redirect_url', '/')
    }

    if (formData.has('support_time') && formData.get('support_time')) {
        let support_time = formData.get('support_time');
        let start_time = support_time.split(' - ')[0];
        let end_time = support_time.split(' - ')[1];

        function convertIn24hrsFormat(time) {
            return `${parseInt(time.split(':')[0]) + 12}:${time.split(':')[1]}`;
        }
        if (start_time.includes('PM') && start_time.split(':')[0] !== 12) {
            // converting in 24 hrs format
            start_time = convertIn24hrsFormat(start_time)
        }

        if (end_time.includes('PM')  && end_time.split(':')[0] !== 12 ) {
            // converting in 24 hrs format
            end_time = convertIn24hrsFormat(end_time)
        }

        function  convertTimeInUTC(time) {
            // Assuming the given hour and minute
            let hour = time.split(':')[0];
            let minute = time.split(':')[1].slice(0,2);
            // Create a new date object with the given hour and minute in the current timezone
            let local_date = new Date();
            local_date.setHours(hour);
            local_date.setMinutes(minute);
            // Get the UTC equivalent of the given hour and minute
            let utc_hour = local_date.getUTCHours();
            let utc_minute = local_date.getUTCMinutes();
            return utc_hour + ":" + (utc_minute < 10 ? '0' : '') + utc_minute;
        }
        formData.set('support_time', `${convertTimeInUTC(start_time)} - ${convertTimeInUTC(end_time)}`)
    } 
    let url = "/api/v1/wl_admin/ajax_update_siteinfo";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Successfully Updated! The changes will become active for all users after a few minutes.");
            let domain = (new URL(location.href));
            document.cookie = `client_meta=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;domain=${domain.hostname}`;
        },
        error: function (xhr, status, err) {
            if(xhr.status === 413){
                generateAlert(false, "Image size is larger than allowed");
            }
            else{
                generateAlert(false, "Something went wrong");
            }
        }
    });
}

function resetCompanyDetails() {
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?company_details";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim() && $(`#${key}`)[0].type != 'file') {
                if (key == 'header_logo_redirect_url' && value == '/'){
                    $(`#${key}`).val('');
                } else if (key == 'show_whatsapp_contact' && value == '1') {
                    $("input[name=show_whatsapp_contact]").prop('checked', true).val(value);
                } else if (key === 'support_time') {
                    function convertInCurrentTimezone(open_time, close_time) {
                        const start_time = new Date(), end_time = new Date();
                        const [start_hours, start_minutes] = open_time.split(':').map(Number);
                        const [end_hours, end_minutes] = close_time.split(':').map(Number);
                        start_time.setUTCHours(start_hours, start_minutes, 0, 0);
                        end_time.setUTCHours(end_hours, end_minutes, 0, 0);

                        // Convert UTC time to local time zone.
                        let support_start_time = start_time.toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: 'numeric'});
                        let support_end_time = end_time.toLocaleTimeString('en-US', { hour12: true, hour: 'numeric', minute: 'numeric'});
                        return `${support_start_time} - ${support_end_time}`;
                    }
                    $(`#${key}`).val(`${convertInCurrentTimezone(value.split(' - ')[0], value.split(' - ')[1])}`);
                } else {
                    $(`#${key}`).val(value);
                }
            } else if ( $(`#${key}`)[0].type == 'file' ) {
                $(`.img-responsive.${key}`).attr('src', value);
            }
        });
        resetSmsServiceProviderAndTemplateInfo();
    });
}


function updateSupportedLanguageList() {
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    let url = '/static/json/languages_map.json';
    $.getJSON(url, function(json_data) {
        let html = "";
        $.each(json_data, function(key, value) {
            if (['1', '2', '14'].includes(key)) {
                html += `<option value='[${key}, "${value['fullname']}"]'>${value['fullname']}</option>`;
            }
        });
        $('#allowed_languages').html(html);
    });
}

function checkAllowedSMSServiceForClient() {
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?allowed_sms_provider";
    $.getJSON(url, function (json_data) {
        if (!json_data['enabled_sms_provider']) {
            $('#card_sms_service').remove();
        } else {
            $('#enable_disable_otp_verification').prop("checked", json_data['enabled_sms_provider'] == '2' ? true : false);
        }
    });
}

function validateUrls(url, id) {
    if (url) {
        try {
            new URL(url);
            if ($(`#${id}`).hasClass("border-danger")) {
                $(`#${id}`).removeClass("border border-danger");
                $(`#error_msg_${id}`).remove();
                $('#submit_urls_btn').prop('disabled', false);
            }
        } catch (err) {
            if (!$(`#${id}`).hasClass("border-danger")) {
                $(`#${id}`).addClass("border border-danger");
                let html =`<div id="error_msg_${id}" class='text-danger small mt-2 font-weight-bold'> **Please enter valid url</div>`;
                $(html).insertAfter(`#${id}`);
                $('#submit_urls_btn').prop('disabled', true);
            }
        }
    } else if ($(`#${id}`).hasClass("border-danger")) {
        $(`#${id}`).removeClass("border border-danger");
        $(`#error_msg_${id}`).remove();
        $('#submit_urls_btn').prop('disabled', false);
    }
}

function sendUrlDetails() {
    let formData = new FormData($('#form_2')[0]);
    let url = "/api/v1/wl_admin/ajax_update_siteinfo";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
            let domain = (new URL(location.href));
            document.cookie = `client_meta=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;domain=${domain.hostname}`;
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        }
    });
}

function resetUrlDetails() {
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?url_details";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value && value !== null && value.trim()) {
                $(`#${key}`).val(value);
            }
        })
    });
}

function faviconCheck(input) {
    let file;
    let URL = window.URL || window.webkitURL;
    if (file = input.files[0]) {
        let img = new Image();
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
    } else {
        if (!document.getElementById('form_3').checkValidity()) {
            document.getElementById('form_3').reportValidity()
            return;
        }
        let formData = new FormData($('#form_3')[0]);
        if (validatePattern($('#bank_ifsc').val())) {
            let url = "/api/v1/wl_admin/ajax_update_siteinfo?payment_info";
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
}

function resetPaymentInfo() {
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?payment_info";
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
    let check_google_analytics_id = google_analytic_id == "" ? true :  GA4_GOOGLE_ANALYTICS_ID_REGEX.test(google_analytic_id);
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
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?seo_meta_info";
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
    let file;
    if (file = input.files[0]) {
        let reader = new FileReader();
        reader.onload = function(e) {
            let img_handle = $(input).parent().parent().find('img');
            console.log($(input).parent().parent());
            img_handle.attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}

function selectService(val) {
    let mail_services_div_ids = {
        "gmail": "gmail",
        "pulse": "sendpulse",
        "aws": "aws",
        "gmail_with_host": "gmail_with_host",
        "smtp_without_ssl": "smtp_without_ssl"
    }
    // hide all input fields
    $('.mail_service').hide();
    // Keep all Required attributes false for input fields hide and show
    $(`#form_5 input`).prop("required", false);
    $(`#${mail_services_div_ids[val]}`).show();
    $(`#${mail_services_div_ids[val]} input`).prop("required", true);
}

function testAndSaveEmailServiceProviderInfo(form_data) {
    // Does a test for the validity of mail credentials before writing to database
    let url = `/api/v1/wl_admin/ajax_update_siteinfo?action=test_email_service`;
    let test_email_promise = new Promise((resolve, reject) => {
        $.post({
            url: url,
            data: form_data,
            processData: false,
            contentType: false,
            cache: false,
            success: function (response) {
                $("#card_5_submit").prop("disabled", false);
                if (response.result.data === false) {
                    generateAlert(false, 'Wrong credentials entered! Kindly recheck and submit again.');
                    resolve(false);
                } else if (response.status) {
                    generateAlert(true, 'Credentials Valid');
                    resolve(true);
                } else {
                    generateAlert(false, response.msg);
                    resolve(true);
                }
            },
            error: function () {
                $("#card_5_submit").prop("disabled", false);
                generateAlert(false, 'Something went wrong! Please try again later.');
            }
        })
    });
    test_email_promise.then((status) => {
        if (status === false) return; // Break out if credentials are wrong
        sendEmailServiceProviderInfo(form_data); // if credentials are valid then write to database
    });
}

function generateFormData(e) {
    // From the data coming from form generates data in the required form for further processing in API 
    e.preventDefault();
    $("#card_5_submit").prop("disabled", true);
    let formdata = new FormData();
    let email = $("#notif_email").val();
    let html_id_selected_serivce = $("#service_name").val();
    let agent_code = null;
    let agent_data = null;
    let send_form_ds = null;
    if (html_id_selected_serivce == "gmail") {
        agent_code = 0;
        agent_data = {"username": $("#gmail input[name='username']").val(), "password": $("#gmail input[name='password']").val()};
    }
    else if (html_id_selected_serivce == "pulse") {
        agent_code = 1;
        agent_data = {"client_secret": $("#sendpulse input[name='client_secret']").val(), "client_id": $("#sendpulse input[name='client_id']").val()};
    }
    else if (html_id_selected_serivce == "aws") {
        agent_code = 2;
        agent_data = {"access_key": $("#aws input[name='access_key']").val(), "secret_key": $("#aws input[name='secret_key']").val(), "aws_region": $("#aws input[name='aws_region']").val()};
    }
    else if (html_id_selected_serivce == "gmail_with_host") {
        agent_code = 3;
        agent_data = {"username": $(`#${html_id_selected_serivce} input[name='username']`).val(), "password": $(`#${html_id_selected_serivce} input[name='password']`).val(), "hostname": $(`#${html_id_selected_serivce} input[name='hostname']`).val()};
    }
    else if (html_id_selected_serivce == "smtp_without_ssl") {
        agent_code = 4;
        agent_data = {"username": $(`#smtp_without_ssl input[name='username']`).val(), "password": $(`#smtp_without_ssl input[name='password']`).val(), "hostname": $(`#smtp_without_ssl input[name='hostname']`).val()};
    }
    send_form_ds = {"agent_code": agent_code, "agent_data": agent_data}
    formdata.append("notif_email", email);
    formdata.append("notif_delivery_agent", JSON.stringify(send_form_ds));
    testAndSaveEmailServiceProviderInfo(formdata);
}


function sendEmailServiceProviderInfo(formData) {
    // A simple function to push data to database
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?email_service_info";
    $.post({
        url: url,
        data: formData,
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

function selectSMSService(val){
    let sms_services_div_ids = {
        0 : "SMS_service_fast2sms",
        1 : "SMS_service_EDMARC"
    };
    $('.sms_service').hide();
    // Remove required from all input
    $('.sms_service input').prop("required", false);
    $(`#${sms_services_div_ids[val]}`).show();
    // Add required to current visible inputs
    $(`#${sms_services_div_ids[val]} input`).prop("required", true);
}

function sendSMSServiceProviderAndTemplateInfo(e){
    e.preventDefault();    
    let formdata = new FormData();
    formdata.append("otp_verification_status", $('#enable_disable_otp_verification').is(":checked") ? '2' : '1')
    let agent_code = $("#sms_service_dropdown").val();
    if ($('#enable_disable_otp_verification').is(":checked") && agent_code === "Select SMS Service") {
        generateAlert(false, "Please configure SMS delivery service.");
        $('#enable_disable_otp_verification').prop('checked', false);
        return;
    }
    let html_id_selected_serivce = null;
    if (agent_code == 0) {
        html_id_selected_serivce = "SMS_service_fast2sms";
    } else if (agent_code == 1) {
        html_id_selected_serivce = "SMS_service_EDMARC"
    }
    let sms_access_key = null;
    let sms_sender_id = null;
    let sms_template_ids = {};
    
    $(`#${html_id_selected_serivce} .msg_template`).each(function(idx, element){
        sms_template_ids[$(element).find('input[name=temp_msg_id]').val()] = $(element).find('input[name=verified_temp_id]').val();
        sms_access_key = $(element).parent().parent().find('input[name=sms_access_key]').val();
        sms_sender_id = $(element).parent().parent().find('input[name=sms_sender_id]').val();
    });

    let send_form_ds = {"gateway_credentials": {'agent_code': Number(agent_code), 'access_key': sms_access_key, 'sender_id': sms_sender_id}, "sms_template_ids" : sms_template_ids};
    if ($('#unregistered_client').is(":checked")) {
        send_form_ds['registered_name'] = $('#dynamic_name').val();
        send_form_ds['is_unregistered'] = 1;
    }
    formdata.append("sms_cred_and_templates", JSON.stringify(send_form_ds));
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?send_sms_service";
    $("#card_6_submit").prop("disabled", true);
    $.post({
        url: url,
        data: formdata,
        processData:false,
        contentType: false,
        cache: false,
        success: function(response) {
            if (response) {
                resetSmsServiceProviderAndTemplateInfo();
                generateAlert(true, "Succesfully Updated");
            }
            else {
                generateAlert(false, "Failed!");
            }
            $("#card_6_submit").prop("disabled", false);
        },
        error: function() {
            generateAlert(false, "Something went wrong");
            $("#card_6_submit").prop("disabled", false);
        }
    });
}

function resetSmsServiceProviderAndTemplateInfo() {
    let html = '';
    let sms_services_divs_id = {
        0 : "SMS_service_fast2sms",
        1 : "SMS_service_EDMARC"
    };
    $.ajax({
        type: 'GET',
        url: "/api/v1/wl_admin/ajax_update_siteinfo?get_allowed_msg_templates",
        success: function (resp) {
            let caption_html = `<span class="small text-muted">Verify Your SMS Template <a target="_blank" href="https://smartping.live/entity/">here</a> and Paste Template ID</span>`
            TEMPLATE_BRAND_NAME = $('#name_brand').val();
            $.each(resp, function(key, val) {
                html +=`<div class="form-group row msg_template">
                            <div class="col-md-7 mb-1">  
                                <input class="temp_msg_id" name="temp_msg_id" style="display: none;" value="${key}">
                                <textarea class="temp_msg form-control" rows="3" cols="50" style="text-align: justify; " disabled>${val.replace('name_brand_for_otp_template', TEMPLATE_BRAND_NAME)}</textarea>
                            </div>
                            <div class="col-md-5">
                                <input class="form-control ${key}" type="text" name="verified_temp_id" placeholder="Paste template id here">
                                ${caption_html}
                            </div>
                        </div>`;    
            });
            $(`.templates`).html(html);
        }
    });
    
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?sms_service_info";
    $.getJSON(url, function (json_data) {
        if(Object.keys(json_data).length != 0){
            let delivery_agent;
            $.each(json_data, function(key, value) {
                delivery_agent = JSON.parse(value);
            });
            if (delivery_agent['is_unregistered']) {
                $('#unregistered_client').prop("checked", true)
                $('.name-section').show();
                $('#dynamic_name').val(delivery_agent['registered_name']);
                updateTemplate(delivery_agent['registered_name']);
            }
            let agent_code = delivery_agent['gateway_credentials']['agent_code'];
            let sender_id = delivery_agent['gateway_credentials']['sender_id'];
            let access_key = delivery_agent['gateway_credentials']['access_key'];
            $(`#${sms_services_divs_id[agent_code]}`).fadeIn();
            $(`#sms_service_dropdown option[value="${agent_code}"]`).attr('selected','selected');
            $(`#${sms_services_divs_id[agent_code]}`).find('input[name=sms_access_key]').val(access_key);
            $(`#${sms_services_divs_id[agent_code]}`).find('input[name=sms_sender_id]').val(sender_id);
            $(`#${sms_services_divs_id[agent_code]} input`).prop("required", true);
            $(`#unregistered_client`).prop("required", false);
            $.each(delivery_agent['sms_template_ids'], function(key, value) {
                $(`#${sms_services_divs_id[agent_code]}`).find(`.${key}`).val(value);
            });
        }
    });
}

function updateTemplate(dynamic_brand_name) {
    let new_brand_name = dynamic_brand_name === '' ? $('#name_brand').val() : dynamic_brand_name;
    $.each($('.temp_msg'), function(key, value) {
        value.value = value.value.replace(TEMPLATE_BRAND_NAME, new_brand_name);
    });
    TEMPLATE_BRAND_NAME = new_brand_name;
}

function resetEmailServiceProviderInfo() {
    let selected_service_id = "service_name";
    $(`#${selected_service_id}`).prop('selectedIndex', -1);
    let mail_services_div_ids = ["gmail", "sendpulse", "aws", "gmail_with_host", "smtp_without_ssl"]
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?email_service_info";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim()) {
                if(key == "notif_email") {
                    $(`#${key}`).val(value);
                }
                else if(key == "notif_delivery_agent") {
                    let delivery_agent = JSON.parse(value);
                    for(let agent_key in delivery_agent) {
                        if(agent_key == "agent_code") {
                            // hide all input fields
                            $('.mail_service').hide();
                            // Keep al Required attributes false for input fields hide and show
                            $(`#form_5 input`).prop("required", false);
                            $(`#${selected_service_id}`).prop('selectedIndex', delivery_agent[agent_key]);
                            $(`#${mail_services_div_ids[delivery_agent[agent_key]]}`).show();
                            $(`#${mail_services_div_ids[delivery_agent[agent_key]]} input`).prop("required", true);
                        }

                        else if(agent_key == "agent_data") {
                            for(let agent_data_key in delivery_agent[agent_key]) {
                                $(`#${mail_services_div_ids[delivery_agent["agent_code"]]} input[name=${agent_data_key}]`).val(delivery_agent[agent_key][agent_data_key]);
                            }
                        }
                    }
                    $('#test_email_service_btn').css('display', 'inline-block');
                }
            }
        });
    });
}

function testEmailService(){
    let url = `/api/v1/wl_admin/ajax_update_siteinfo?action=test_email_service&sub_action=send_test_mail`;
    $.post(url).done(function(response) {
        if (response.status) {
            generateAlert(true, 'Mail sent to your registered email-id');
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(error) {
        generateAlert(false, 'Something went wrong! Please try again later.');
    });
}


function isUrlValid(url_str) {
    /*
    This regex restricts http/https followed by www. and special characters except dot character.Only in between of domain name dot is allowed.
    Reference link for regex upto www\. part -> "https://stackoverflow.com/questions/18568244/url-validation-regex-url-just-valid-with-http" and rest part of regex is restricting special charcters.
    */
    let url_validity = url_str.match(/(http(s)?:\/\/.)?(www\.)?[-a-zA-Z0-9@:%._\+~#=]{2,256}\.[a-z]{2,6}\b([-a-zA-Z0-9@:%_\+.~#?&//=]*)/g);
    if(url_validity == null) {
        return false;
    }
    return true;
}

function changeInputBorderColorByValidatingDomain(elem_id) {
    let url_str = $(`#${elem_id}`).val();
    if(url_str == '') {
        $(`#${elem_id}`).css('border-color', '#e4e7ea');
        return true;
    } else if (isUrlValid(url_str)) {
        $(`#${elem_id}`).css('border-color', 'green');
        return true;
    } else {
        $(`#${elem_id}`).css('border-color', 'red');
        return false;
    }
}

function toggleWhatsappChatAndStandardCalling(element) {
    if ($(element).prop('checked')) {
        $(element).val(1);
    } else {
        $(element).val(0);
    }
}

function togglePassword(node) {
    let password_field = $("#password");
    let eye_icon = $(node).children();

    if (password_field.attr("type") === "password") {
        password_field.attr("type", "text");
        eye_icon.removeClass("fa fa-eye-slash").addClass("fa fa-eye");
    } else {
        password_field.attr("type", "password");
        eye_icon.removeClass("fa fa-eye").addClass("fa fa-eye-slash");
    }
}

function updatePortalSettings(btn) {
    $(btn).prop('disabled', true);
    let formData = new FormData();
    formData.append('ft_hide_packages', $('input[name="enable_disable_packages_pricing"').is(':checked'));
    formData.append('ft_active_creator_mode', $('input[name="update_content_course_with_exam"').is(':checked'));
    formData.append('allowed_languages', JSON.stringify($('#allowed_languages').val()));
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?action=update_portal_settings";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Successfully Updated! The changes will become active for all users after a few minutes.");
            $(btn).prop('disabled', false);
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
            $(btn).prop('disabled', false);
        }
    });
}

function resetAllowedSiteSettings() {
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?allowed_portal_settings";
    $.getJSON(url, function (json_data) {
        if (json_data['ft_hide_packages']) {
            $('input[name="enable_disable_packages_pricing"').prop('checked', true);
        } else {
            $('input[name="enable_disable_packages_pricing"').prop('checked', false);
        }
        if (json_data['ft_active_creator_mode']) {
            $('input[name="update_content_course_with_exam"').prop('checked', true);
        } else {
            $('input[name="update_content_course_with_exam"').prop('checked', false);
        }

        if (json_data['allowed_languages']) {
            let selected_languages = [];
            $.each(JSON.parse(json_data['allowed_languages']), function (idx, value) {
                value = JSON.parse(value);
                selected_languages.push(`[${value[0]}, "${value[1]}"]`);
            });
            $('#allowed_languages').val(selected_languages);
            $('#allowed_languages').trigger('change');
        }
    });
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});

function validatePattern(ifsc_code) {
    var pattern = /[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!pattern.test(ifsc_code)) {
      alert("IFSC must be as it is given in passbook.");
      return false; // Prevent form submission
    }
    return true; // Allow form submission
}

$("#teaser_modal_2").on("hidden.bs.modal", function() {
    $("#teaser_modal_2 iframe").attr("src", $("#teaser_modal_2 iframe").attr("src"));
});
