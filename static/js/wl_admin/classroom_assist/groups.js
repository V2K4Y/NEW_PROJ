"use strict";

var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;

window.onload = init()

function init() {
    existingGroupUpdate();
}

function existingGroupUpdate() {
    // Fills the existing groups table with details
    var url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get"
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            $.each(resp.result.data, function(idx, dt){
                    html +=`
                    <tr>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle">${dt[1]}</td>
                        <td class="align-middle">${dt[2]}</td>
                        <td class="align-middle">
                            <div>${showFormattedDate(dt[3])}</div>
                            <div class="small text-muted">${getTimeDifference(dt[3])}</div>
                        </td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-primary animated fadeIn" type="button" value="${dt[0]}" onclick="modalInfo(this.value)">
                                Details
                            </button>
                            <button class="btn btn-sm btn-danger animated fadeIn" type="button" value="${dt[0]}" onclick="deleteGroup(this.value)">
                                Delete
                            </button>
                        </td>
                    </tr>
                    `;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Classroom Name</th>
                            <th class="align-middle">Classroom Description</th>
                            <th class="align-middle">Date Created</th>
                            <th class="align-middle">Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No Classroom created
                    </div>
                </div>`;
        }
        $('#existing_groups').html(html);
    });
}

function deleteGroup(grp_id) {
    if (confirm("This will delete the Classroom as well as all the Users and Test schedules linked with this Classroom will be deleted ! Are you sure ?")) {
        var url = `/api/v1/wl_admin/classroom_assist/groups?action=grp_del&group_id=${grp_id}`;
        $.getJSON(url, function() {
            generateAlert(true, "Classroom Deleted");
            window.location = window.location.href;
        });
    }
}

function modalInfo(obj) {
    // This will be called for specific group details, for scheduled tests and alloted student
    $('#myModal').modal("show");
    var g_id = obj
    var url = `/api/v1/wl_admin/classroom_assist/groups?action=grp_info&group_id=${g_id}`;
    var html_sch = ""
    var html_stu = ""
    $.getJSON(url, function(resp) {
        $.each(resp.result.data, function(idx, vl) {
            if(idx=='scheduled_tests') {
                $.each(vl, function(id, dt) {
                    html_sch += `
                    <tr>
                        <td>${id+1}</td>
                        <td>${dt[1]}</td>
                        <td>${dt[2]}</td>
                        <td>${new Date(dt[3]).toLocaleDateString()}&nbsp;${new Date(dt[3]).toLocaleTimeString()}</td>
                        <td>${new Date(dt[4]).toLocaleDateString()}&nbsp;${new Date(dt[4]).toLocaleTimeString()}</td>
                    </tr>`;
                });
            }
            if(idx=='alloted_students') {
                $.each(vl, function(id, dt) {
                    html_stu += `
                    <tr>
                        <td>${id+1}</td>
                        <td>${dt[1]}</td>
                        <td>${dt[2]}</td>
                        <td>${dt[3]}</td>
                    </tr>`;
                });
            }
        });
        if( resp.result.data['alloted_students'].length > 0 ) {
            html_stu = `
            <table class="table table-hover table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th scope="col">#</th>
                        <th scope="col">User Name</th>
                        <th scope="col">User Email</th>
                        <th scope="col">User Phone</th>
                    </tr>
                </thead>
                <tbody>
                    ${html_stu}
                </tbody>
            </table>`;
            $('#alloted_student_table').html(html_stu);
        } else{
            var empty_html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No students alloted
                    </div>
                </div>`;
            $('#alloted_student_table').html(empty_html);
        }
        if( resp.result.data['scheduled_tests'].length > 0 ) {
            html_sch = `
            <table class="table table-hover table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th scope="col">#</th>
                        <th scope="col">Schedule Name</th>
                        <th scope="col">Schedule Description</th>
                        <th scope="col">Start-Time</th>
                        <th scope="col">End-Time</th>
                    </tr>
                </thead>
                <tbody>
                    ${html_sch}
                </tbody>
            </table>`;
            $('#schedule_table').html(html_sch);
        } else{
            var empty_html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No schedules alloted
                    </div>
                </div>`;
            $('#schedule_table').html(empty_html);
        }
    });
}


//######## UTILITY FUNCTIONS #################################

function showFormattedDate(date) {
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(getStandardDate(date))).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    
    let difference_ms = (new Date()).getTime() - (new Date(getStandardDate(date))).getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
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
    $(".egAlertTop").fadeIn(700).delay(6000).fadeOut();
}

//############################################################