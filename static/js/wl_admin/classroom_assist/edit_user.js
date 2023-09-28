"use strict"

let XHR = null;
let SEARCH_TEXT = null;
let CURRENT_USER_ACCESS_LEVEL = null;
let USER_OLD_VALUE = {};
let intl_tel_input;
let currency_symbol = '₹';
let VALUE_UPDATE_STATE = {
    'user_email': 0,
    'user_phone': 0,
    'access_level': 0
}

$('body').on('website_feature_loaded', function() {
    init();
});

function init () {
    let url_params = new URLSearchParams(window.location.search);
    if (url_params.get('redirect') && url_params.get('redirect') === 'source') {
        fillSearchTable('admin');
    }
    window.history.replaceState('', '', window.location.href.split('?')[0]);
    currency_symbol = getCurrencySymbol();
}

function searchOnEnterKey(event) {
   event.keyCode === 13 ? fillSearchTable() : '';
}

function checkDataState(element) {
    let current_data = {
        'user_email': USER_OLD_VALUE['current_email'],
        'user_phone': USER_OLD_VALUE['current_phone'],
        'access_level': USER_OLD_VALUE['current_access_role']
    };
    VALUE_UPDATE_STATE[`${$(element).attr('id')}`] = current_data[`${$(element).attr('id')}`] !== $(element).val() ?  1 : 0;
    $('#updateEmailPhone').prop('disabled', Object.values(VALUE_UPDATE_STATE).includes(1) ? false : true);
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
    let currency_symbol_param = currency_symbol !== '₹' ? `&currency_symbol=${currency_symbol}` : '';
    let url = `/wl_admin/classroom_assist/edit_user?action=student_ajax_search&search_text=${email_or_phone_no}${currency_symbol_param}`;
    XHR = $.getJSON(url, function(resp) {
        let html = "";
        // Object to map access levels of users to respective Roles 
        let roles = {
            10: 'Live Class Instructor',
            9: 'User',
            7: 'Teacher',
            4: 'Admin'
        };
        if(resp.result.data.user_details.length > 0) {
            CURRENT_USER_ACCESS_LEVEL = resp.result.user.level;
            let sub_admin_remaining_count = 'sub_admin_access_role_remaining_count' in resp.result.data ? resp.result.data.sub_admin_access_role_remaining_count : 0;
            $.each(resp.result.data.user_details, function(idx, student) {
                let country_code = student[5] ? `+${student[5]}` : "+91";
                html += `
                    <tr>
                        <td class="text-center">${(student[1])}</td>
                        <td class="text-center">${(student[2])}</td>
                        <td class="text-center">${(student[3] === null ? 'N/A' : currency_symbol !== '₹' ? `${country_code}-${student[3]}` : student[3])}</td>
                        <td class="text-center">${roles[student[4]] == undefined ? '-' : roles[student[4]]}</td>
                        <td class="text-center"><button class="btn btn-sm btn-primary" onclick="fillDetails('${(student[0])}','${(student[1])}','${(student[2])}', '${(student[3])}', '${(student[4])}', ${sub_admin_remaining_count}, '${(country_code)}');"><i class="fa fa-edit"></i>&nbsp;Edit User Details</button></td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                    <thead>
                        <th class="text-center">Name</th>
                        <th class="text-center">Email-id</th>
                        <th class="text-center">Phone No.</th>
                        <th class="text-center">Role  
                        <a href="https://docs.google.com/document/u/1/d/17C9rHoGF5jUUBl0DRM-U-EFMkXnTU5BdR82lExCRl0Y" id="documentation_link" target="_blank"  style="text-decoration: none;" class="ml-3">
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

function fillDetails(user_id, user_name, user_email, user_phone, access_level, sub_admin_remaining_count, country_code) {
    USER_OLD_VALUE = {
        'current_email' : user_email,
        'current_phone' : user_phone,
        'current_access_role': access_level
    }
    user_phone = user_phone == null ? '' : currency_symbol !== '₹' ? `${country_code}${user_phone}` : user_phone;
    let access_role_html = `
        <tr id="user_role">
            <th class="text-center">
                <span> Role
                    <a href="https://docs.google.com/document/u/1/d/17C9rHoGF5jUUBl0DRM-U-EFMkXnTU5BdR82lExCRl0Y" id="documentation_link" target="_blank"  style="text-decoration: none;" class="ml-1">
                    <i class="fa fa-info-circle fa-lg" data-toggle="tooltip" data-placement="top" title="Click to see full documentation of user role"></i>
                    </a>
                </span>
            </th>
            <td>
                <select class="form-control"  type="text" id="access_level" value="${access_level}" onchange='checkDataState(this)'>
                    <option value="4">Admin</option>
                    <option value="7">Teacher</option>
                    <option value="10">Live Class Instructor</option>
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
                    <th class="text-center"><span>Name</span></th>
                    <td><input class="form-control" type="text" value="${user_name}" readonly></td>
                </tr>
                <tr>
                    <th class="text-center"><span>Email</b></th>
                    <td><input class="form-control"  type="text" id="user_email" value="${user_email}" onkeyup='checkDataState(this)' required></td>
                </tr>
                <tr>
                    <th class="text-center"><span>Phone</b></th>
                    <td><input class="form-control"  type="text" id="user_phone" value="${user_phone}" onkeyup='checkDataState(this)' required></td>
                </tr>
                ${(sub_admin_remaining_count > 0 || parseInt(access_level) !== 9) ? access_role_html : ''}
                <tr>
                    <th class="text-center"><span>Password</th></td>
                    <td class="align-middle"><button type="button" class="btn btn-sm btn-danger" id="resetPwdBtn" onclick="resetPassword('${user_id}')"><i class="fa fa-refresh" aria-hidden="true"></i>&nbsp;Reset</button></td>
                </tr>
            </table>
            <div class="text-center pt-1">
                <button type="button" class="btn btn-sm btn-warning" onclick="backAction()"><i class="fa fa-arrow-left"></i>&nbsp;Back</button>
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
    if (currency_symbol === '₹') {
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
    let user_phone = $("#user_phone").val().replaceAll(" ",'');
    let access_level = $("#access_level").val();
    $("#updateEmailPhone").prop('disabled', true);
    let data = {
        'user_id': user_id,
        'user_email': user_email,
        'user_phone': user_phone,
        'access_level': access_level
    };

    if (user_phone !== USER_OLD_VALUE['current_phone'] && !intl_tel_input.isValidNumber()) {
        generateAlert(false, "Phone number is invalid");
        return;
    }
    let country_code = intl_tel_input.getSelectedCountryData().dialCode;
    if (country_code !== '91') {
        data['country_code'] = country_code;
    }
    $.post(url, data, function(response) {
        if (response.status) {
            if (access_level && USER_OLD_VALUE['current_access_role'] !== access_level) {
                success_message = "Success! Sub admin role will be updated on user's admin panel after 10 minutes"
            }
            USER_OLD_VALUE['current_email'] = user_email;
            USER_OLD_VALUE['current_phone'] = user_phone;
            USER_OLD_VALUE['current_access_role'] = access_level;
            $('#updateEmailPhone').prop('disabled', true);
            backAction();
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