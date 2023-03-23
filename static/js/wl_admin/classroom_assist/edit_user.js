"use strict"

let XHR = null;
let SEARCH_TEXT = null;
let CURRENT_USER_ACCESS_LEVEL = null;

function studentSearch(text) {
    if(text.length >= 3) {
        fillSearchTable(text);
    }
}

function fillSearchTable(text) {
    SEARCH_TEXT = text;
    if (XHR) {
        //kill the previous request
        XHR.abort();
    }
    $('#student_suggestions').html("<b>Loading......</b>").fadeIn();
    let url = `/wl_admin/classroom_assist/edit_user?action=student_ajax_search&search_text=${text}`;
    XHR = $.getJSON(url, function(resp) {
        let html = "";
        // Object to map access levels of users to respective Roles 
        let roles = {
            10: 'Live Class Instructor',
            9: 'Subscriber',
            7: 'Teacher',
            6: 'Admin',
        };
        if(resp.result.data.length > 0) {
            CURRENT_USER_ACCESS_LEVEL = resp.result.user.level;
            $.each(resp.result.data, function(idx, student) {
                html += `
                    <tr>
                        <td >${(student[1])}</td>
                        <td>${(student[2])}</td>
                        <td >${(student[3]==null ? 'N/A':student[3])}</td>
                        <td>${roles[(student[4])]}</td>
                        <td ><button class="btn btn-sm btn-primary" onclick="fillDetails('${(student[0])}','${(student[1])}','${(student[2])}', '${(student[3])}', '${(student[4])}');"><i class="fa fa-edit"></i>&nbsp;Edit User Details</button></td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                    <thead>
                        <th>Name</th>
                        <th>Email-id</th>
                        <th>Phone No.</th>
                        <th>Role</th>
                        <th>Action</th>
                    </thead>
                    <tbody >${html}</tbody>
                </table>`;
        }
        else {
            html = '<b>No user Found</b>';
        }
        $('#student_suggestions').html(html).fadeIn();
    });

}

function fillDetails(user_id, user_name, user_email, user_phone, access_level){
    if (CURRENT_USER_ACCESS_LEVEL >= access_level) {
        generateAlert(false, 'You are not authorized to edit the details of this user!');
        return;
    }
    user_phone = user_phone == null ? '' : user_phone;
    let html = `
        <form class="col-md-12">
            <table class="table table-bordered table-responsive-sm animated fadeIn">
                <tr>
                    <td class="align-middle" style="text-align: center;"><b>Name</b></td>
                    <td class=><input class="form-control" type="text" value="${user_name}" readonly></td>
                </tr>
                <tr>
                    <td class="align-middle" style="text-align: center;"><b>Email</b></td>
                    <td><input class="form-control"  type="text" id="user_email" value="${user_email}" required></td>
                </tr>
                <tr>
                    <td class="align-middle" style="text-align: center;"><b>Phone</b></td>
                    <td><input class="form-control"  type="text" id="user_phone" value="${user_phone}" required></td>
                </tr>
                <tr>
                    <td class="align-middle" style="text-align: center;"><b>Role</b></td>
                    <td>
                        <select class="form-control"  type="text" id="access_level" value="${access_level}">
                            <option value="6">Admin</option>
                            <option value="7">Teacher</option>
                            <option value="9">Subscriber</option>
                            <option value="10">Live Class Instructor</option>                    
                        </select>
                    </td>
                </tr>
                <tr>
                    <td class="align-middle" style="text-align: center;"><b>Password</b></td>
                    <td class="align-middle"><button type="button" class="btn btn-sm btn-danger" id="resetPwdBtn" onclick="resetPassword('${user_id}')"><i class="fa fa-refresh" aria-hidden="true"></i>&nbsp;Reset</button></td>
                </tr>
            </table>
            <div class="text-center pt-1">
                <button type="button" class="btn btn-sm btn-primary mr-4" id="updateEmailPhone" onclick="submitAction('${user_id}')"><i class="fa fa-dot-circle-o"></i>&nbsp;Submit</button>
                <button type="button" class="btn btn-sm btn-warning" onclick="backAction()"><i class="fa fa-arrow-left"></i>&nbsp;Back</button>
                <input type="submit" hidden>
            </div>
        </form>
    `;
    $('#search_table, #student_suggestions').hide();
    $('#user_details').show();
    $('#details').html(html).fadeIn();
    $(`#access_level option[value=${access_level}]`).prop('selected', true);
}

function submitAction(user_id) {
    let form_node = $("#user_details form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    let url = '/wl_admin/classroom_assist/edit_user?action=update_email_phone';
    let user_email = $("#user_email").val();
    let user_phone = $("#user_phone").val();
    let access_level = $("#access_level").val();
    $("#updateEmailPhone").prop('disabled', true);
    let data = {
        'user_id': user_id,
        'user_email': user_email,
        'user_phone': user_phone,
        'access_level': access_level
    };
    if (CURRENT_USER_ACCESS_LEVEL >= access_level) {
        generateAlert(false, "You can't change the Roles of users having level above or equal to you!");
        return;
    }
    $.post(url, data, function(response) {
        if (response.status) {
            generateAlert(response.status, "Success!");
        }
        else {
            generateAlert(false, response.msg);
        }
        $("#updateEmailPhone").prop('disabled', false);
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