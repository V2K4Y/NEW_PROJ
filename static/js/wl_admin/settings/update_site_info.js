"use strict";
let TEMPLATE_BRAND_NAME = '';
window.onload = init()
let CHAT_GPT_API;
let GA4_GOOGLE_ANALYTICS_ID_REGEX = /(G)-\w+/i;            //regular expression to find 4th version google analytics ID
let GTM_CODE_REGEX = /(GTM)-\w+/i;                         //regular expression to find GTM code

function init() {
    resetAllowedOtpMethod();
    updateSupportedLanguageList();
    resetCompanyDetails();
    resetUrlDetails();
    resetPaymentInfo();
    resetSEOMetaInfo();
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
    });
}


function updateSupportedLanguageList() {
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    let url = '/static/json/languages_map.json';
    $.getJSON(url, function(json_data) {
        let html = "";
        $.each(json_data, function(key, value) {
            if (['1', '2', '14', '15'].includes(key)) {
                html += `<option value='[${key}, "${value['fullname']}"]'>${value['fullname']}</option>`;
            }
        });
        $('#allowed_languages').html(html);
    });
}

// verifying api key if changes
function verifyApi(button) {
    $(button).prop('disabled', true);
    var apiKey = $('#chatgpt_api').val().trim();
    if(!apiKey) {
        return generateAlert(false, "API key must be filled for verification.");
    }
    $.ajax({
    url: "https://api.openai.com/v1/models",
    type: "GET",
    headers: {
        "Authorization": "Bearer " + apiKey
    },
    success: function(response) {
        generateAlert(true, "Your API is successfully verified. Please submit for changes");
        $('#chatgpt_api').val(apiKey)
    },
    error: function(xhr) {
        if (xhr.status === 401) {
            generateAlert(false, "Sorry! API key is invalid.");
        } else {
            generateAlert(false, "Verification failed. Error: " + xhr.status);
        }
        if(CHAT_GPT_API === '1' ) {
            $("#chatgpt_api").val("")
        }
        else {
            $("#chatgpt_api").val(CHAT_GPT_API)
        }
    }
    })
    .always(function() {
        $('#verifyApi').prop('disabled', false);
        $('#portal_submit_btn').prop('disabled', false);
        $('#verifyApi').addClass('d-none')
    });
}

function resetAllowedOtpMethod() {
    const url = "/api/v1/wl_admin/ajax_update_siteinfo?enabled_otp_delivery_method";
    $.getJSON(url, function(json_data) {
        // If 'enabled_otp_delivery_method' is not available, select edugorilla mail OTP by default
        let is_phone_optional = false
        let otp_method = '5';
        if ('otp_delivery_method' in json_data) {
            otp_method = json_data['otp_delivery_method']
        } 
        if (('signup_form_fields' in json_data) && ('ft_allow_signup_customisation' in json_data)) {
            const field = JSON.parse(json_data['signup_form_fields'])
            if (field[1][3] === false) {   // When Email is not mandatory in signup customization, disable Email OTP
                if (otp_method === '2' || otp_method === '5') {
                    otp_method = '3';
                }
                const email_option = $('#otp_delivery_method option[value="2"]');
                email_option.prop('disabled', true).addClass('disabled-option');
                $('#otp_delivery_method').next('span.text-muted').after('<br><span class="small text-danger">*** Cannot enable Email OTP since Signup customization is enabled and Email is not a mandatory field***</span>');
            }
            if (field[2][3] === false) {   // When Phone is not mandatory in signup customization, disable Phone OTP
                if (otp_method === '1' || otp_method === '4') {
                    otp_method = '5';
                }
                is_phone_optional = true
                const phone_option = $('#otp_delivery_method option[value="1"]');
                phone_option.prop('disabled', true).addClass('disabled-option');
                $('#otp_delivery_method').next('span.text-muted').after('<br><span class="small text-danger">*** Cannot enable SMS OTP since Signup customization is enabled and Phone is not a mandatory field***</span>');
            }
        }
        if (!('ft_allow_sms_provider' in json_data) && !(is_phone_optional)) {
            // When sms provider featuture is not enabled for the client, disable SMS OTP
            const sms_option = $('#otp_delivery_method option[value="1"]');
            sms_option.prop('disabled', true).addClass('disabled-option');
            $('#otp_delivery_method').next('span.text-muted').after('<br><span class="small text-danger">*** Cannot enable SMS OTP since SMS Service Provider Feature is not enabled. <a href="/wl_admin/purchase_add_on?purchase=sms_service_provider">Click</a> to Purchase from Add-ons Marketplace***</span>');
        }
        const delivery_method = otp_method === '4' ? '1' : otp_method === '5' ? '2' : otp_method;
        const service_provider = otp_method === '4' || otp_method === '5' ? 'edugorilla' : 'custom';
        // Set the delivery method and change event
        $('#otp_delivery_method').val(delivery_method).change();
        // Set the service provider and change event
        $('input[name="service_provider"][value="' + service_provider + '"]').prop('checked', true).change();

    });
    resetSmsServiceProviderAndTemplateInfo();
    resetEmailServiceProviderInfo();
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

function AndroidAppLogoCheck(input) {
    let file;
    let URL = window.URL || window.webkitURL;
    if (file = input.files[0]) {
        let img = new Image();
        img.onload = function () {
            let aspect_ratio = img.width/img.height;
            if (img.width < 144 && img.height < 144) {
                generateAlert(false, "Logo dimension should be more than 144x144");
                $(input).val('');
                imageChangeHandlerImageFileChoosen(input);
            }
            else if (aspect_ratio > 6) {
                generateAlert(false, "Image width height ratio should not be more than 6:1");
                $(input).val('');
                imageChangeHandlerImageFileChoosen(input);
            }
            else if (file.type !== 'image/png') {
                generateAlert(false, "Image type should be PNG");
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
        let is_international_client = false;
        if(localStorage.client_features_status !== undefined) {
            let client_features_status = JSON.parse(localStorage.client_features_status);            
            is_international_client = 'currency_symbol' in client_features_status;
        }        
        if (is_international_client || validatePattern($('#bank_ifsc').val())) {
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
    $(`#otp_form input`).prop("required", false);
    $(`#${mail_services_div_ids[val]}`).show();
    $(`#${mail_services_div_ids[val]} input`).prop("required", true);
    toggleRequiredAttributes();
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
                $("#otp_form").prop("disabled", false);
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
                $("#otp_form").prop("disabled", false);
                generateAlert(false, 'Something went wrong! Please try again later.');
            }
        })
    });
    test_email_promise.then((status) => {
        if (status === false) return; // Break out if credentials are wrong
        sendEmailServiceProviderInfo(form_data); // if credentials are valid then write to database
    });
}

function generateEmailFormData() {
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
    formdata.append("otp_delivery_method", $('#otp_delivery_method').val())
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
            $("#otp_form").prop("disabled", false);
        },
        error: function() {
            generateAlert(false, "Something went wrong");
            $("#otp_form").prop("disabled", false);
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

function sendSMSServiceProviderAndTemplateInfo(){
    let formdata = new FormData();
    formdata.append("otp_delivery_method", $('#otp_delivery_method').val())
    let agent_code = $("#sms_service_dropdown").val();
    if (agent_code === "Select SMS Service") {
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
    let form_validation_failed = false;
    
    $(`#${html_id_selected_serivce} .msg_template`).each(function(idx, element){
        const temp_msg_id = $(element).find('input[name=temp_msg_id]').val().trim();
        sms_access_key = $(element).parent().parent().find('input[name=sms_access_key]').val().trim();
        sms_sender_id = $(element).parent().parent().find('input[name=sms_sender_id]').val().trim();
        // Check validation after removing extra spaces
        if ([temp_msg_id, sms_access_key, sms_sender_id].includes('')) {
            form_validation_failed = true;
            return;
        }
        sms_template_ids[temp_msg_id] = $(element).find('input[name=verified_temp_id]').val().trim();
    });

    let send_form_ds = {"gateway_credentials": {'agent_code': Number(agent_code), 'access_key': sms_access_key, 'sender_id': sms_sender_id}, "sms_template_ids" : sms_template_ids};
    if ($('#unregistered_client').is(":checked")) {
        if ($('#dynamic_name').val().trim() === '') {
            form_validation_failed = true;
            return;
        }
        send_form_ds['registered_name'] = $('#dynamic_name').val().trim();
        send_form_ds['is_unregistered'] = 1;
    }
    // Prevent form sumission with empty data excluding extra spaces (using trim).
    if (form_validation_failed === true) {
        generateAlert(false, "The fields cannot be empty.");
        return;
    }
    formdata.append("sms_cred_and_templates", JSON.stringify(send_form_ds));
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?send_sms_service";
    $("#otp_form").prop("disabled", true);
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
            $("#otp_form").prop("disabled", false);
        },
        error: function() {
            generateAlert(false, "Something went wrong");
            $("#otp_form").prop("disabled", false);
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
                                <input class="form-control ${key}" type="text" name="verified_temp_id" placeholder="Paste template id here" onkeypress="return event.charCode !== 32;">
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
                let decoded_data = JSON.parse(value);
                if (decoded_data['gateway_credentials']) {
                    delivery_agent = decoded_data;
                }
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
    toggleRequiredAttributes();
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
                            $(`#otp_form input`).prop("required", false);
                            $(`#${selected_service_id}`).prop('selectedIndex', delivery_agent[agent_key]);
                            $(`#${mail_services_div_ids[delivery_agent[agent_key]]}`).show();
                            $(`#${mail_services_div_ids[delivery_agent[agent_key]]} input`).prop("required", true);
                        } else if(agent_key == "agent_data") {
                            for(let agent_data_key in delivery_agent[agent_key]) {
                                $(`#${mail_services_div_ids[delivery_agent["agent_code"]]} input[name=${agent_data_key}]`).val(delivery_agent[agent_key][agent_data_key]);
                            }
                        }
                    }
                }
            }
        });
    });
    toggleRequiredAttributes();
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

function delayInputFieldValidation() {
    let entered_time_delay = $('#time_delay_input').val()
    let entered_time_delay_unit = $('#time_dropdown').val()
    // validating entered time in input field is valid or not.
    if (!(entered_time_delay) || parseInt(entered_time_delay) <= 0 || entered_time_delay.includes('.')) {
        $('#portal_submit_btn').prop('disabled', true);
        generateAlert(false, "Please enter a valid number.");
        return false;
    } else if (entered_time_delay_unit === null) {
        $('#portal_submit_btn').prop('disabled', true);
        generateAlert(false, "Please choose a valid duration.");
        return false;
    }
    if (entered_time_delay === '1'){
        // Here we want to store 1 DAY or 1 HOUR for 1 input.
        entered_time_delay_unit = entered_time_delay_unit.slice(0, -1); 
    }
    return `${entered_time_delay} ${entered_time_delay_unit}`;
}

function showHideDelayInputFields() {
    let is_checked = $('#delay_checkbox').prop('checked');
    $('#time_delay_input_fields').children().each(function() {
        $(this).toggle(is_checked);
    });
}

function updatePortalSettings(btn) {
    $(btn).prop('disabled', true);
    let formData = new FormData();
    if(document.getElementById('delay_checkbox').checked) {
        let entered_delay_input =  delayInputFieldValidation();
        if(!entered_delay_input) { 
            $('#portal_submit_btn').prop('disabled', false);
            return;
        }
        formData.append('ft_time_delay', entered_delay_input);
    }
    formData.append('ft_hide_packages', $('input[name="enable_disable_packages_pricing"').is(':checked'));
    formData.append('ft_active_creator_mode', $('input[name="update_content_course_with_exam"').is(':checked'));
    formData.append('allowed_languages', JSON.stringify($('#allowed_languages').val()));
    formData.append('ft_restrict_test_report', $('input[name="enable_disable_restrict_tests_report"]').is(':checked'));
    formData.append('ft_disallow_test_reattempt', $('input[name="disallow_test_reattempt"]').is(':checked'));
    if ($('#chatgpt_section').length) {
        if( $('input[name="ft_allow_chatgpt"]').val() == '') {
            formData.append('ft_allow_chatgpt', 1);
        }
        else {
        formData.append('ft_allow_chatgpt', $('input[name="ft_allow_chatgpt"]').val());
        }
    }
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?action=update_portal_settings";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            if (localStorage.client_meta_data) {
                document.cookie = `client_meta=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;domain=.${window.location.hostname};`
                // API call to update local storage client_meta_data
                let url = "/api/v1/generic_handler?action=get_client_meta";
                $.get(url, function(resp) {
                    if(resp.status) {
                        let api_response_data = resp.result.data;
                        localStorage.setItem('client_meta_data', JSON.stringify(api_response_data.local_storage_data));
                        setTimeout(() => {
                            window.location.reload();
                        }, 1000);
                    } else {
                        console.log(resp.msg);
                    }
                }).fail(function() {
                    console.log("Server side error");
                });
            }
            generateAlert(true, "Successfully Updated! The changes will become active for all users after a few minutes.");
            $(btn).prop('disabled', false);
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
            $(btn).prop('disabled', false);
        }
    });
}

function checkApi() {
    setTimeout(() => {
        const value = $('#chatgpt_api').val().trim();
        
        if (value === '') {
            $('#verifyApi').addClass('d-none');
            $('#portal_submit_btn').prop('disabled', false);
        } else {
            $('#verifyApi').removeClass('d-none');
            $('#portal_submit_btn').prop('disabled', true);
        }
    }, 0); // Wait for DOM to update input value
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
        if (json_data['ft_allow_restrict_test_report']) {
            $('input[name="enable_disable_restrict_tests_report"]').prop('checked', true);
        } else {
            $('input[name="enable_disable_restrict_tests_report"]').prop('checked', false);
        }
        if (json_data['ft_disallow_test_reattempt']) {
            $('input[name="disallow_test_reattempt"]').prop('checked', true);
        } else {
            $('input[name="disallow_test_reattempt"]').prop('checked', false);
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
        if (json_data['time_delay']) {
            $('#delay_checkbox').prop('checked', true);
            let is_checked = $('#delay_checkbox').prop('checked');
            let children = $('#time_delay_input_fields').children();
            children.each(function() {
                $(this).toggle(is_checked);
            });
            let [time_delay_input_fields, entered_time_delay_unit] = json_data['time_delay'].split(" ");
            $('#time_delay_input').val(time_delay_input_fields);
            // Conditionally append 'S' to entered_time_delay_unit and set the value
            $('#time_dropdown').val(time_delay_input_fields === '1' ? `${entered_time_delay_unit}S` : entered_time_delay_unit);
        } else {
            $('#delay_checkbox').prop('checked', false);
            let children = $('#time_delay_input_fields').children();
            children.each(function() {
                $(this).val('');
                $(this).hide();
            });
        }
        CHAT_GPT_API = json_data["ft_allow_chatgpt"] ? json_data["ft_allow_chatgpt"] : "";
        if(!json_data["ft_allow_chatgpt"]) {
           $("#chatgpt_section").remove();
        }

        else if(json_data["ft_allow_chatgpt"] === '1') {
             $("#chatgpt_api").val("");
        }
        else {
            $("#chatgpt_api").val(json_data["ft_allow_chatgpt"]);
        }
    });
    $('#verifyApi').hasClass('d-none') || $('#verifyApi').addClass('d-none');
    $('#portal_submit_btn').prop('disabled', false);
}

function toggleServiceProvider(selected) {
    const custom_sms_configuration = $("#custom_sms_configuration");
    const custom_email_configuration = $("#custom_email_configuration");
    const selected_delivery_method = $('#otp_delivery_method').val();
    if (selected === 'custom') {
        if (selected_delivery_method === '1') {
            custom_sms_configuration.show();
            custom_email_configuration.hide();
        } else if (selected_delivery_method === '2') {
            custom_email_configuration.show();
            custom_sms_configuration.hide();
        }
    } else {
        custom_sms_configuration.hide();
        custom_email_configuration.hide();
    }
    toggleRequiredAttributes();
}



function toggleOtpMethod(selected_method) {
    const otp_service_provider_section = $("#otp_service_provider_section");
    const custom_sms_configuration = $("#custom_sms_configuration");
    const custom_email_configuration = $("#custom_email_configuration");
    const selected_provider = $('input[name="service_provider"]:checked').val();
    if (selected_method !== '3') {
        otp_service_provider_section.show();
        if (selected_provider === 'custom') {
            if (selected_method === '1') {
                custom_sms_configuration.show();
                custom_email_configuration.hide();
            } else if (selected_method === '2') {
                custom_email_configuration.show();
                custom_sms_configuration.hide();
            }
        } else {
            custom_sms_configuration.hide();
            custom_email_configuration.hide();
        }
    } else {
        otp_service_provider_section.hide();
        custom_sms_configuration.hide();
        custom_email_configuration.hide();
    }
    toggleRequiredAttributes();
}


function toggleRequiredAttributes() {
    $('#otp_form').find('input, select').each(function() {
        if ($(this).is(':visible')) {
            $(this).prop('required', true);
        } else {
            $(this).prop('required', false);
        }
    });
}

function saveOtpConfiguration(event) {
    event.preventDefault();
    let otp_delivery_method = $('#otp_delivery_method').val();
    let service_provider = $('input[name="service_provider"]:checked').val();

    if (otp_delivery_method === '1' && service_provider === 'custom') {
        sendSMSServiceProviderAndTemplateInfo();
    } else if (otp_delivery_method === '2' && service_provider === 'custom') {
        generateEmailFormData();
    } else {
        saveUpdatedOtpDeliveryMethod();
    }
}


function saveUpdatedOtpDeliveryMethod() {
    let otp_method = $('#otp_delivery_method').val();
    const method_mapping = {
        '1': '4', // EduGorilla SMS
        '2': '5'  // EduGorilla Email
    };
    let mapped_method = method_mapping[otp_method] || otp_method;
    let form_data = new FormData();
    form_data.append("otp_delivery_method", mapped_method);
    let url = "/api/v1/wl_admin/ajax_update_siteinfo?update_otp_delivery_method";
    $("#otp_form").prop("disabled", true);
    $.ajax({
        url: url,
        type: 'POST',
        data: form_data,
        processData: false,
        contentType: false,
        cache: false,
        success: function(response) {
            generateAlert(response ? true : false, response ? "Successfully Updated" : "Failed!");
        },
        error: function() {
            generateAlert(false, "Something went wrong");
        },
        complete: function() {
            $("#otp_form").prop("disabled", false);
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
