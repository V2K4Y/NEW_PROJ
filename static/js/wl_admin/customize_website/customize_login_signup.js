"use strict";

window.onload = init;
let SIGNUP_BUTTON_STATUS = false;

function init() {
    resetLoginSignupImage();
    resetCheckboxForEnableDisableSignup();
    resetLoginSignupText();
    resetSignupCustomisationForm();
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

function resetSignupCustomisationForm() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=customize_signup_form";
    $.get(url, function (response) {
        if (response.result.data){
            if ('ft_allow_signup_customisation' in response.result.data) {
                $('#signup_form_customization_section').show();
                let currency_symbol = getCurrencySymbol();
                if (currency_symbol == "₹") {
                    $('#state_field, #city_field, #district_field').show();
                    $('#country_field').remove();
                } else {
                    $('#country_field').show();
                    $('#state_field, #city_field, #district_field').remove();
                }
                if ('signup_form_fields' in response.result.data) {
                    let signup_fields = JSON.parse(response.result.data.signup_form_fields);
                    $('.custom_field').remove();
                    if (signup_fields.length > 0) {
                         let default_fields_keys = ['country', 'state', 'district', 'city'];
                         signup_fields.forEach(function(signup_field) {
                             if (signup_field[0] === 'email') {
                                $('#field_required_9')[0].checked = signup_field[3];
                             }
                             if (signup_field[0] === 'phone') {
                                $('#field_required_10')[0].checked = signup_field[3];
                             }
                             if (default_fields_keys.includes(signup_field[0]) && signup_field[2] == 'default_dropdown') {
                                 let element = $('#default_fields_box');
                                 let input_element = element.find(`input[name="${signup_field[0]}"]`)
                                 input_element.val(signup_field[1]);
                                 let parent_element = input_element.parent().parent();
                                 parent_element.find('input.enable_disable')[0].checked = true;
                                 parent_element.find('input.field_required')[0].checked = signup_field[3];
                             } else {
                                if (!['full_name', 'email', 'phone', 'password'].includes(signup_field[0])) {
                                    createSignupCustomisationForm();
                                    let element = $('.custom_field:last-child');
                                    let input_element = $(element).find('.field_name');
                                    input_element.val(signup_field[1]);
                                    input_element.prop('disabled', true);
                                    let select_element = $(element).find('select');
                                    select_element.val(signup_field[2]);
                                    select_element.prop('disabled', true);
                                    element.find('input.switch-input')[0].checked = signup_field[3];
                                    if(signup_field[2] === "dropdown") {
                                        if (signup_field[4].includes('option_other_as_text_field')) {
                                            $(element).find('.dropdown_other_option_as_text input')[0].checked = true;
                                            signup_field[4].pop('option_other_as_text_field');
                                        }
                                        createDropdownValueField(element);
                                        let option_html = "";
                                        signup_field[4].forEach(function(value) {
                                            option_html += `<option value="${value}" selected>${value}</option>`;
                                        });
                                        element.find(`.dropdown_value_field select`).html(option_html);
                                    }
                                    if ($('.custom_field').length > 0 && $('#custom_fields_box').attr('display') === 'display:none;') {
                                        $('#custom_fields_box').show();
                                   }
                                }
                             }
                         });
                    }
                }
            } else {
                $('#signup_form_customization_section').remove();
            }
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function createSignupCustomisationForm() {
 let custom_field_index = $('.custom_field').length ? $('.custom_field').length : 0;
 let html = `
            <div class="border container-fluid mb-2 custom_field" id="custom_field_${custom_field_index}">
                <div class="form-group row mt-3" style="margin-bottom:0px !important;">
                    <label class="col-md-2 col-form-label" for="text-input">Field Name</label>
                    <div class="col-md-7">
                        <input type="text" class="form-control field_name" name="field_name_${custom_field_index}" id="field_name_${custom_field_index}" required>
                        <div class="small field_name_help_text text-muted mt-1">It will be reflected as placeholder in signup form and column header name in signup analytics.</div>
                    </div>
                    <div class="col-md-2 text-center field_col">
                        <div class="field_label">
                            <label class="switch-sm switch-label switch-pill switch-primary">
                                <input class="switch-input" type="checkbox" id="field_required_${custom_field_index}" name="field_required_${custom_field_index}">
                                <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                            </label>
                        </div>
                        <input type="text" id="field_required" hidden>
                        <div class="small text-muted">Required</div>
                    </div> 
                </div>
                <div class="form-group row mt-3" id="field_type" style="margin-bottom:0px;">
                    <label class="col-md-2 col-form-label" for="text-input">Field Type</label>
                    <div class="col-md-7">
                        <select class="form-control field_type_dropdown" id="select_field_type_${custom_field_index}" onchange="createDropdownValueField($(this).parent().parent().parent())" name="field_type_${custom_field_index}">
                            <option value="text">Text</option>
                            <option value="dropdown">Dropdown</option>
                            <option value="date">Date</option>
                        </select>
                    </div>
                    <div class="col-md-2 text-center mt-2 dropdown_other_option_as_text field_col" style="display:none;">
                        <div class="field_label">
                            <label class="switch-sm switch-label switch-pill switch-primary">
                                <input class="switch-input" type="checkbox" id="dropdown_other_option_${custom_field_index}" name="field_required_${custom_field_index}">
                                <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                            </label>
                        </div>
                        <div class="small text-muted">Enable other option as text field</div>
                    </div> 
                </div>  
                <div id="dropdown_values_${custom_field_index}" class="dropdown_values"></div>
                <div class="text-center mb-2 mt-2" id="field_add_remove_buttons">
                    <button type="button" class="btn btn-sm btn-danger" id="btn_remove_signup_section_field" onclick="removeSignupCustomisationForm($(this).parent().parent())">Remove Field</button>
                </div>
            </div>`;
    
    $('#signup_custom_fields').append(html);
    custom_field_index += 1;
    if ($('.custom_field').length > 0 && $('#custom_fields_box').attr('style') == 'display: none;') {
        $('#custom_fields_box').show();
    }
}

function removeSignupCustomisationForm(parent_element) {
   if (parent_element.find("input[type='text']").attr("disabled")) {
        $('.signup_automation_loader').css('display', 'flex');
        $('body').css('overflow','hidden');
        let confirm_message = "On confirmation all the data related to this field will be erased.";
        if (['country_default_dropdown', 'state_default_dropdown', 'city_default_dropdown'].includes($(parent_element).attr('id'))) {
            confirm_message = "Are you sure ?";
        }
        if (confirm(confirm_message)) {
            let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=delete_signup_form_field";
            let data = {
                'signup_field_key':  parent_element.find("input").val().toLowerCase().split(' ').join('_')
            }
            $.post(url, data, function (response) {
                if (response.status) {
                    generateAlert(true, response.msg);
                    if ($('.custom_field').length < 1) {
                        createSignupCustomisationForm();
                    }
                    $('.signup_automation_loader').hide();
                    $('body').css('overflow','auto');
                    return;
                } else {
                    redirectIfLoggedOut();
                    generateAlert(false, response.msg);
                    $('.signup_automation_loader').hide();
                    $('body').css('overflow','auto');
                }
            }).fail(function () {
                generateAlert(false, "Something went wrong!");
                $('.signup_automation_loader').hide();
                $('body').css('overflow','auto');
            });
        } else {
            $('.signup_automation_loader').hide();
            $('body').css('overflow','auto');
            return;
        }
   }
   $(parent_element).remove();

   if ($('.custom_field').length === 0) {
        $('#custom_fields_box').hide();
   }
}

function createDropdownValueField(parent_element) {
    let field_type = parent_element.find('select').val();
    if (field_type == 'dropdown') {
        let field_name = parent_element.find("input").val().toLowerCase().split(' ').join('_');
        let custom_field_index = $('.custom_field').length ? $('.custom_field').length : 0
        let value_name = `${field_name}_${field_type}_${custom_field_index}`;
        let html = `
                <div class="form-group row dropdown_value_field">
                    <label class="col-md-2 col-form-label" for="text-input">Enter Dropdown Options </label>
                    <div class="col-md-7">
                        <select class="form-control" type="text" id="${value_name}" name="${value_name}" required></select>
                    </div>
                </div>`;
        $(`#${parent_element.attr('id')} .dropdown_other_option_as_text`).show();
        $(`#${parent_element.attr('id')} .dropdown_values`).append(html);
        parent_element.find('#btn_add_dropdown_value_field, #btn_remove_dropdown_value_field').show();
        if ($(`#${parent_element.attr('id')} .dropdown_value_field`).length > 1) {
            $(`#${parent_element.attr('id')} #btn_remove_dropdown_value_field`).prop('disabled',false);
        }
        initializeSelect2($(`select[name=${value_name}]`));
    } else if ((field_type == 'text' || field_type == 'date') && $(`#${parent_element.attr('id')} .dropdown_value_field`).length >= 1) {
        $(`#${parent_element.attr('id')} .dropdown_value_field`).remove();
        $(`#${parent_element.attr('id')} .dropdown_other_option_as_text`).hide();
        parent_element.find('#btn_add_dropdown_value_field, #btn_remove_dropdown_value_field').hide();
    }
}

function setRequiredField(index) {
    if (!$(`#enable_disable_${index}`)[0].checked) {
        $(`#field_required_${index}`)[0].checked = false;
    }
}

$('#field_required_6').on('change', function () {
    if (!$('#field_required_6')[0].checked) {
        $('#field_required_7, #field_required_8').prop('checked', false);
    }
});

$('#field_required_7, #field_required_8').on('change', function () {
    if ($('#field_required_7')[0].checked || $('#field_required_8')[0].checked) {
        $('#field_required_6')[0].checked = true;
    }
});

function enableState(id, index) {
    if (id.includes('field_required') && !$(`#enable_disable_${index}`)[0].checked) {
            $(`#${id}`)[0].checked = false;
    } else {
        if (!$(`#enable_disable_${index}`)[0].checked) {
            $(`#field_required_${index}`)[0].checked = false;
        }
    }
    if ($('#enable_disable_7')[0].checked == true && $('#enable_disable_6')[0].checked == false || $('#enable_disable_8')[0].checked == true && $('#enable_disable_6')[0].checked == false) {
        $('#enable_disable_6, #field_required_6').prop('checked', true);
    }
}

function disableCityDistrict(id, index) {
    if (id.includes('field_required') && !$(`#enable_disable_${index}`)[0].checked) {
            $(`#${id}`)[0].checked = false;
    } else {
        if (!$(`#enable_disable_${index}`)[0].checked) {
            $(`#field_required_${index}`)[0].checked = false;
        }
    }
    
    if ($('#enable_disable_6')[0].checked == false && $('#enable_disable_7')[0].checked == true) {
        $('#enable_disable_7, #field_required_7').prop('checked', false);
    }

    if ($('#enable_disable_6')[0].checked == false && $('#enable_disable_8')[0].checked == true) {
        $('#enable_disable_8, #field_required_8').prop('checked', false);
    }
}

function fieldValidation() {
    let regex = new RegExp(/^[a-zA-Z ]*$/);
    let validated = true;

    $('.field_name').each(function (_, element) {
        if (!$(element).val()) {
            validated = false;
            generateAlert(false, "Please fill all the fields");
            return validated;
        }
        if (!regex.test($(element).val())) {
            validated = false;
            generateAlert(false, "Please use only alphabets in placeholder name");
            return validated;
        }
    });
    return validated;
}

function fieldValidation() {
    let regex = new RegExp(/^[a-zA-Z' ]*$/);
    let validated = true;

    $('.field_name').each(function (_, element) {
        if (!$(element).val()) {
            validated = false;
            generateAlert(false, "Please fill all the fields");
            return validated;
        }
        if (!regex.test($(element).val())) {
            validated = false;
            generateAlert(false, "Please use only alphabets in placeholder name");
            return validated;
        }
    });
    return validated;
}

function createSignupCustomisationDs() {
    let signup_custom_field_ds = [
        ['full_name', 'Full Name', 'text', true],
        ['email', 'Email Address', 'text', true],
        ['phone', 'Phone', 'text', true],
        ['password', 'Password', 'text', true]
    ];
    if (fieldValidation()) {
        let field_name, key_name, field_type, field_required = '';
        signup_custom_field_ds[1][3] = $('#field_required_9')[0].checked;
        signup_custom_field_ds[2][3] = $('#field_required_10')[0].checked;
        $('.default_fields').each(function (_, element) {
            let field_enable = $(element).find('input.enable_disable')[0].checked;
            if (field_enable) {
                field_name = $(element).find('input').val();
                key_name = $(element).find('input').attr('name');
                if (['city', 'state', 'district', 'country'].includes(key_name)) {
                    field_type ='default_dropdown';
                } else {
                    field_type = 'text';
                }
                field_required = $(element).find('input.field_required')[0].checked;
                signup_custom_field_ds.push([key_name, field_name, field_type, field_required]);
            }
        });
        $('.custom_field').each(function (_, element) {
            let data = [];
            let dropdown_values = [];
            field_name = $(element).find('input').val();
            key_name = field_name.toLowerCase().split(' ').join('_');
            field_type = $(element).find('select').val();
            field_required = $(element).find('input.switch-input')[0].checked;
            data.push(key_name, field_name, field_type, field_required);
            if(field_type === "dropdown") {
                dropdown_values.push(...$(element).find(`.dropdown_value_field select`).val())
                if ($(element).find(`.dropdown_other_option_as_text input`)[0].checked) {
                   dropdown_values.push('option_other_as_text_field');
                }
                data.push(dropdown_values);
            }
            signup_custom_field_ds.push(data);
        });
    } else {
        return;
    }
    return signup_custom_field_ds;
}

function submitFieldsData() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_login_signup&sub_action=customize_signup_form";
    let signup_customisation_ds = createSignupCustomisationDs();
    if (signup_customisation_ds) {
        let data = {
            'signup_custom_field_ds': JSON.stringify(signup_customisation_ds)
        }
        $.post(url, data, function (response) {
            if (response.status) {
                generateAlert(true, response.msg);
                let element = $('#signup_custom_fields');
                element.find('.field_name').prop('disabled', true);
                element.find('.field_type_dropdown').prop('disabled', true);
            } else {
                redirectIfLoggedOut();
                generateAlert(false, response.msg);
            }
        }).fail(function () {
            generateAlert(false, "Something went wrong!");
        });
    }
}

function initializeSelect2(element) {
    element.select2({               // Initialize Select2
        tags: true,
        tokenSeparators: [','],
        multiple: true,
    });
}

function toggling_atleast_one(obj) {
    let email_field = $('#field_required_9')[0];
    let phone_field = $('#field_required_10')[0];
    if (!email_field.checked && !phone_field.checked) {
        obj.checked = true;
        generateAlert(false, "Email or phone, atleast one has to be required.");
    }
}