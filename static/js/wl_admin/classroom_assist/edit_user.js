"use strict"

let XHR = null;
let SEARCH_TEXT = null;
let CURRENT_USER_ACCESS_LEVEL = null;
let USER_OLD_VALUE = {};
let intl_tel_input;
let is_international = false;
let cities = {};
let districts = {};
let countries = {};
let states = {};

$('body').on('website_feature_loaded', function() {
    init();
});

function init () {
    let url_params = new URLSearchParams(window.location.search);
    if (url_params.get('redirect') && url_params.get('redirect') === 'source') {
        fillSearchTable('admin');
    }
    window.history.replaceState('', '', window.location.href.split('?')[0]);
    let client_features_value = getCookie("website_features_status");
    if (client_features_value !== null && JSON.parse(client_features_value).hasOwnProperty('currency_symbol')) {
        is_international = true;
    }
}

function searchOnEnterKey(event) {
   event.keyCode === 13 ? fillSearchTable() : '';
}

function checkDataState(element, old_value) {
    $('#updateEmailPhone').prop('disabled', element.value === decodeStringToObject(old_value));
}

function loadCityDistrict(key, obj=null) {
    if (key === "state") {
        if (!jQuery.isEmptyObject(districts)) {
            loadCityDistrict('district');
        }
        if (!jQuery.isEmptyObject(cities)) {
            loadCityDistrict('city');
        }
    }
    let state_id = $("#state").val();
    if (key === "city") {
        $('#city').empty();
        $.each(cities, function(_, val) {
            if (states[state_id] === val.state_id) {
                $('#city').append(`<option value='${val.name}' ${ obj && obj.value === val.name ? 'selected="true"' : ''}>${val.name}</option>`);
            }
        });
    } else if (key === "district") {
        $('#district').empty();
        $.each(districts, function(_, val) {
            if (states[state_id] === val.state_id) {
                $.each(val.districts, function(_, val) {
                    $('#district').append(`<option value='${val}' ${obj && obj.value === val ? 'selected="true"' : ''}>${val}</option>`);
                });
            }
        });
    }
    if (obj === null || obj.value === '') {
        $(`#${key}`).append(`<option value="" selected="true" disabled style="display:none;"> </option>`);
    }
}

function loadDefaultDropdown(signup_form_fields) {
    $.each(JSON.parse(signup_form_fields), function(_, field) {
        let json_url = {
            'country' : '/static/json/countries.json',
            'state' : '/static/json/states.json',
            'district' : '/static/json/districts.json',
            'city': '/static/json/cities.json'
        };
        if (['country', 'state', 'city', 'district'].includes(field[0])) {
            $.getJSON(json_url[field[0]], function(resp) {
                if (field[0] === "country") {
                    countries = resp;
                } else if (field[0] === "state") {
                    $.each(resp, function(_, val) {
                        states[val.name] = val.id
                    });
                } else if (field[0] === "city") {
                    cities = resp;
                } else if (field[0] === "district") {
                    districts = resp;
                }
            });
        }
    });
}

function fillSearchTable(search_type = null) {
    let email_or_phone_no = $('#search_txt').val();
    if (search_type === 'admin') {
        email_or_phone_no = search_type;
    }
    SEARCH_TEXT = email_or_phone_no;
    if (XHR) {
        //kill the previous request
        XHR.abort();
    }
    $('#student_suggestions').html("<b>Loading......</b>").fadeIn();
    let url = `/wl_admin/classroom_assist/edit_user?action=student_ajax_search&search_text=${email_or_phone_no}`;
    XHR = $.getJSON(url, function(resp) {
        let html = "";
        // Object to map access levels of users to respective Roles 
        let roles = {
            12: 'Educator',
            11: 'Assistant',
            10: 'Live Class Instructor',
            9: 'User',
            7: 'Teacher',
            4: 'Admin'
        };
        if(resp.result.data.user_details.length > 0) {
            let signup_form_fields = JSON.parse(resp.result.data.signup_form_fields);
            loadDefaultDropdown(resp.result.data.signup_form_fields);
            CURRENT_USER_ACCESS_LEVEL = resp.result.user.level;
            let sub_admin_remaining_count = 'sub_admin_access_role_remaining_count' in resp.result.data ? resp.result.data.sub_admin_access_role_remaining_count : 0;
            $.each(resp.result.data.user_details, function(idx, student) {
                let user_meta = student[0] in resp.result.data.user_meta ? resp.result.data.user_meta[student[0]] : {};
                let country_code = student[5] ? `+${student[5]}` : "+91";
                html += `
                    <tr>
                        <td class="text-center">${(student[1])}</td>
                        <td class="text-center">${(student[2])}</td>
                        <td class="text-center">${(student[3] === null ? 'N/A' : is_international === true ? `${country_code}-${student[3]}` : student[3])}</td>
                        <td class="text-center">${roles[student[4]] == undefined ? '-' : roles[student[4]]}</td>
                        <td class="text-center"><button class="btn btn-sm btn-primary" onclick="fillDetails('${(student[0])}','${(student[1])}','${(student[2])}', '${(student[3])}', '${(student[4])}', ${sub_admin_remaining_count}, '${(country_code)}', '${encodeDataToString(user_meta)}', '${encodeDataToString(signup_form_fields)}');"><i class="fa fa-edit"></i>&nbsp;Edit User Details</button></td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                    <thead>
                        <th class="text-center">Name</th>
                        <th class="text-center">Email-id</th>
                        <th class="text-center">Phone No.</th>
                        <th class="text-center">Role  
                        <a href="https://drive.google.com/file/d/1YR_hfrJNrIhxGvSaq3Kf0Ykg1NOk9S5x/view?usp=sharing" id="documentation_link" target="_blank"  style="text-decoration: none;" class="ml-3">
                        <i class="fa fa-info-circle fa-lg" data-toggle="tooltip" data-placement="top" title="Click to see full documentation of user role"></i>
                        </a></th>
                        <th class="text-center">Action</th>
                    </thead>
                    <tbody >${html}</tbody>
                </table>`;
        }
        else {
            html = '<b>No user Found</b>';
        }
        $('#student_suggestions').html(html).fadeIn();
        $('[data-toggle="tooltip"]').tooltip();
    });

}

function decodeStringToObject(str) {
    return JSON.parse(decodeURIComponent(atob(str)));
}

function encodeDataToString(custom_object) {
    //We need to escape the UTF-8 sequences as "btoa" only deals with ASCII
    return btoa(encodeURIComponent(JSON.stringify(custom_object)));
}

function fillDetails(user_id, user_name, user_email, user_phone, access_level, sub_admin_remaining_count, country_code, user_meta, signup_form_fields) {
    USER_OLD_VALUE = {
        'current_email' : user_email,
        'current_phone' : user_phone,
        'current_access_role': access_level
    }
    user_meta = decodeStringToObject(user_meta);
    signup_form_fields = decodeStringToObject(signup_form_fields);
    let custom_form_html = '';
    let email_props;
    $.each(signup_form_fields, function(_, field) {
        if (field[0] === 'email') {
            email_props = field;
        }
        if (!['full_name', 'email', 'phone', 'password'].includes(field[0])) {
            let field_html = '';
            let field_value = field[0] in user_meta ? user_meta[field[0]] : '';
            if (field[2] === 'text') {
                field_html = `<input class="form-control" type="text" id="${field[0]}" value="${field_value}" onkeyup="checkDataState(this, '${encodeDataToString(field_value)}');" ${field[3] ? 'required' : ''}>`;
            } else if (field[2] === 'date') {
                let dateParts = field_value.split('/');
                field_value = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;
                field_html = `<input class="form-control" type="date" id="${field[0]}" value="${field_value}" onchange="checkDataState(this, '${encodeDataToString(field_value)}');" onclick="this.showPicker();" ${field[3] ? 'required' : ''}>`;
            } else if (field[2] === 'dropdown') {
                let dropdown_value = !(field[0] in user_meta) ? `<option value="" selected="true" disabled style="display:none;"> </option>` : '';
                $.each(field[4], function(_, val) {
                    dropdown_value += `<option value='${val}' ${field[0] in user_meta && val == user_meta[field[0]] ? 'selected="true"' : ''}>${val}</option>`;
                });
                field_html = `
                    <select class="form-control" type="text" id="${field[0]}" value="${field_value}" onchange="checkDataState(this, '${encodeDataToString(field_value)}');" ${field[3] ? 'required' : ''}>
                        ${dropdown_value}
                    </select>`;
            } else if (field[2] === 'default_dropdown') {
                let dropdown_value = !(field[0] in user_meta) ? `<option value="" selected="true" disabled style="display:none;"> </option>` : '';
                if (field[0] === 'country') {
                    $.each(countries, function(_, val) {
                        dropdown_value += `<option value='${val.text}' ${field[0] in user_meta && val.text == user_meta[field[0]] ? 'selected="true"' : ''}>${val.text}</option>`;
                    });
                    field_html = `
                        <select class="form-control" type="text" id="${field[0]}" value="${field_value}" onchange="checkDataState(this, '${encodeDataToString(field_value)}');" ${field[3] ? 'required' : ''}>
                            ${dropdown_value}
                        </select>`;
                } else if (field[0] === 'state') {
                    $.each(states, function(index, val) {
                        dropdown_value += `<option value='${index}' ${field[0] in user_meta && user_meta[field[0]] === index ? 'selected="true"' : ''}>${index}</option>`;
                    });
                    field_html = `
                        <select class="form-control" type="text" id="${field[0]}" value="${field_value}" onchange="loadCityDistrict('${field[0]}', this);checkDataState(this, '${encodeDataToString(field_value)}');" ${field[3] ? 'required' : ''}>
                            ${dropdown_value}
                        </select>`;
                } else {
                        field_html = `<select class="form-control" type="text" id="${field[0]}" value="${field_value}" onchange="checkDataState(this, '${encodeDataToString(field_value)}');" ${field[3] ? 'required' : ''}></select>`;
                }
            }
            custom_form_html += `
                <tr class="custom_fields">
                    <th class="text-center"><span>${field[1]}${field[3] ? '*' : ''}</b></th>
                    <td>${field_html}</td>
                </tr>`;
        }
    });
    user_phone = user_phone == null ? '' : is_international === true ? `${country_code}${user_phone}` : user_phone;
    let access_role_html = `
        <tr id="user_role">
            <th class="text-center">
                <span> Role
                    <a href="https://drive.google.com/file/d/1YR_hfrJNrIhxGvSaq3Kf0Ykg1NOk9S5x/view?usp=sharing" id="documentation_link" target="_blank"  style="text-decoration: none;" class="ml-1">
                    <i class="fa fa-info-circle fa-lg" data-toggle="tooltip" data-placement="top" title="Click to see full documentation of user role"></i>
                    </a>
                </span>
            </th>
            <td>
                <select class="form-control"  type="text" id="access_level" value="${access_level}" onchange="checkDataState(this, '${encodeDataToString(access_level)}')">
                    <option value="4">Admin</option>
                    <option value="7">Teacher</option>
                    <option value="10">Live Class Instructor</option>
                    <option value="11">Assistant</option>
                    <option value="12">Educator</option>
                    <option value="9">User ( Signed up user without any access )</option>
                    <option value="" selected="true" disabled style="display:none;"> </option>
                </select>
                <span class="text-muted">Remaining count of role updation: ${sub_admin_remaining_count > 0 ? sub_admin_remaining_count : '0'}</span>
            </td>
        </tr>`;

    let html = `
        <form class="col-md-12">
            <table class="table table-bordered table-responsive-sm animated fadeIn user_detail">
                <tr>
                    <th class="text-center"><span>Name*</span></th>
                    <td><input class="form-control" type="text" id="user_name" value="${user_name}" onkeyup="checkDataState(this, '${encodeDataToString(user_name)}');" required></td>
                </tr>
                <tr>
                    <th class="text-center"><span>Email${email_props[3] ? '*' : ''}</b></th>
                    <td><input class="form-control" type="email" id="user_email" value="${user_email.includes('@random.com') ? '' : user_email}" onkeyup="checkDataState(this, '${encodeDataToString(user_email)}');" ${email_props[3] ? 'required' : ''}></td>
                </tr>
                <tr>
                    <th class="text-center"><span>Phone*</b></th>
                    <td><input class="form-control"  type="text" id="user_phone" value="${user_phone}" onkeyup="checkDataState(this, '${encodeDataToString(user_phone)}');" required></td>
                </tr>
                ${(sub_admin_remaining_count > 0 || parseInt(access_level) !== 9) ? access_role_html : ''}
                <tr>
                    <th class="text-center"><span>Password</th></td>
                    <td class="align-middle">
                        <button type="button" class="btn btn-sm btn-danger" id="resetPwdBtn" onclick="resetPassword('${user_id}')"><i class="fa fa-refresh" aria-hidden="true"></i>&nbsp;Reset</button><br>
                        <span class="text-muted">A new password will be sent to the user ${email_props[3] ? 'email' : ''}</span>
                    </td>
                </tr>
                ${custom_form_html}
            </table>
            <div class="text-center pt-1">
                <button type="button" class="btn btn-sm btn-warning" id="edit_back_button" onclick="backAction()"><i class="fa fa-arrow-left"></i>&nbsp;Back</button>
                <button type="button" class="btn btn-sm btn-primary mr-4" id="updateEmailPhone" onclick="submitAction('${user_id}')" disabled><i class="fa fa-dot-circle-o"></i>&nbsp;Submit</button>
                <input type="submit" hidden>
            </div>
        </form>
    `;
    $('#documentation_link').remove();
    $('#search_table, #student_suggestions').hide();
    $('#user_details').show();
    $('#details').html(html).fadeIn();
    $(`#access_level option[value=${access_level}]`).prop('selected', true);
    $('[data-toggle="tooltip"]').tooltip();
    if (is_international === false) {
        intl_tel_input = window.intlTelInput($('#user_phone')[0], {
            initialCountry: "IN",
            allowDropdown: false,
            autoPlaceholder: "off",
            formatOnDisplay: false,
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
        $('.iti__flag-container').remove();
    } else {
        intl_tel_input = window.intlTelInput($('#user_phone')[0], {
            initialCountry: "auto",
            autoPlaceholder: "off",
            formatOnDisplay: false,
            separateDialCode: true,
            geoIpLookup: function (callback) {
                $.get('https://ipinfo.io', function () {}, "jsonp").always(function (resp) {
                    let country_code = (resp && resp.country) ? resp.country : "IN";
                    callback(country_code);
                });
            },
            utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }
    $.each(user_meta, function(key, val) {
        if (key === 'state') {
            loadCityDistrict(key, {'value' : val});
        } else if (['city', 'district'].includes(key)) {
            setTimeout(() => {loadCityDistrict(key, {'value' : val});}, 0);
        }
    });
    $('.iti').css({'display': 'block'});
    $('#user_phone').on("countrychange", function() {
        checkDataState({'value': country_code.slice(1)}, encodeDataToString(intl_tel_input.getSelectedCountryData().dialCode));
    });
}

function submitAction(user_id) {
    let form_node = $("#user_details form");
    let success_message = "Success!";
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    let url = '/wl_admin/classroom_assist/edit_user?action=update_email_phone';
    let user_email = $("#user_email").val();
    let user_name = $("#user_name").val();
    let user_phone = $("#user_phone").val().replaceAll(" ",'');
    let access_level = $("#access_level").val();
    $("#updateEmailPhone").prop('disabled', true);
    let data = {
        'user_id': user_id,
        'user_name': user_name,
        'user_email': user_email,
        'user_phone': user_phone,
        'access_level': access_level
    };

    if (!intl_tel_input.isValidNumber()) {
        generateAlert(false, "Phone number is invalid");
        return;
    }
    let country_code = intl_tel_input.getSelectedCountryData().dialCode;
    if (is_international === true) {
        data['country_code'] = country_code;
    }
    let remove_field = [];
    let custom_fields = {};
    $.each($(".custom_fields td").children(), function(_, field) {
        let value = field.value;
        if (value) {
            if (field.type ==='date') {
                let date = new Date(value);
                if (date.toString() === "Invalid Date") {
                    generateAlert(false, "Invalid Date");
                    return;
                }
                let isoDate = date.toISOString().split('T')[0];
                date = new Date(isoDate);
                value = date.toLocaleDateString('en-GB');
            }
            custom_fields[field.id] = value;
        } else {
            remove_field.push(field.id)
        }
    });
    if (Object.keys(custom_fields).length > 0) {
        data['custom_fields'] = JSON.stringify(custom_fields);
    }
    data['remove_fields'] = JSON.stringify(remove_field);
    $.post(url, data, function(response) {
        if (response.status && response.code === 200) {
            if (access_level && USER_OLD_VALUE['current_access_role'] !== access_level) {
                success_message = "Success! Sub admin role will be updated on user's admin panel after 10 minutes"
            }
            USER_OLD_VALUE['current_email'] = user_email;
            USER_OLD_VALUE['current_phone'] = user_phone;
            USER_OLD_VALUE['current_access_role'] = access_level;
            $('#updateEmailPhone').prop('disabled', true);
            if (window.location.href.includes('signup')) {
                $('#edituser').modal('hide');
                loadTableData();
            } else {
                backAction();
            }
            generateAlert(response.status, success_message);
        }
        else {
            generateAlert(false, response.msg);
        }
    });
}

function resetPassword(user_id) {
    if (!confirm("Want to reset password?")) {
        return;
    }
    $("#resetPwdBtn").prop('disabled', true);
    let url = '/wl_admin/classroom_assist/edit_user?action=reset_password';
    let data = {
        'user_id': user_id
    };
    $.post(url, data, function(response) {
        if (response.status) {
            generateAlert(true, `Success! The password has been sent to the user's ${response.msg}!`);
        }
        else {
            generateAlert(false, response.msg);
        }
        $("#resetPwdBtn").prop('disabled', false);
    });
}

function backAction() {
    $('#user_details, #details').hide();
    $('#details').html('');
    $('#search_table').fadeIn();
    fillSearchTable(SEARCH_TEXT);
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(`${status ? 'alert-success': 'alert-danger'}`);
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}