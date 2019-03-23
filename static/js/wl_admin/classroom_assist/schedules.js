"use strict";

window.onload = init()

function init() {
    updateL0("L4");
    $('.card_001').fadeIn(500);
    grpDropdown();
    my_schedules();
}

function grpDropdown() {
    // Filling group dropdown
    var url = "/api/v1/wl_admin/classroom_assist/groups"
    $.getJSON(url, function(resp){
        var html = "";
        $.each(resp.result.data, function(idx, dt){
            html += `<option value="${dt[0]}">${dt[1]}</option>`;
        });
        $('#user_group').html(html);
        $("#user_group").prop("selectedIndex", -1);
    });
}

$('#L5')[0].addEventListener('taxonomy_dropdown_updated', function() {
    console.log('@@ L5 Updated');
    $('.bucket-body').parent().show();
    var html = "";
    $("#L5 option").each(function()
    {
        var vl = $(this).val();
        var nm = $(this).text();
        html +=
            `<label class="btn btn-default">
                <input type="checkbox" name="${nm}" value="${vl}" id="${vl}_ids" onchange="add_exams(this)"> ${nm}
            </label>`;
    });
    $('.bucket-body').html(html);
})

function add_exams(obj) {
    // this add exams button in selected exams cart
    var html = `
        <button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${obj.value}" ">
            <span>${obj.name}</span>
            <span onclick="removeExams(this)" class="mt-1">
                <i class="mt-1 nav-icon cui-circle-x"></i>
            </span>
        </button>
        <input name="btn_ids" type="text" id="btn_ids" value="${obj.value}" style="display:none;">
        `;
    $('.selected_exams_card').fadeIn(500);
    $('.selected_exams_body').append(html);
    $(obj).parent().fadeOut(500);
    $(obj).prop('checked', false);
}

function my_schedules() {
    // Updating the existing or Past Schedules
    var url = "/api/v1/wl_admin/classroom_assist/schedules?action=sch_get"
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            $.each(resp.result.data, function(idx, data){
                html += `
                    <tr>
                        <td>${idx+1}</td>
                        <td>${data[4]}</td>
                        <td>${data[5]}</td>
                        <td>${showFormattedDate(data[6])}</td>
                        <td>${showFormattedDate(data[7])}</td>
                        <td>
                            <button class="btn btn-sm btn-primary animated fadeIn" type="button" value="${data[3]}" onclick="editSchedule(this.value)">Edit/Reschedule</button>
                            <button class="btn btn-sm btn-danger animated fadeIn" type="button" value="${data[3]}" onclick="deleteSchedule(this.value)">Delete</button>
                        </td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Name</th>
                            <th scope="col">Description</th>
                            <th scope="col">Start Date-Time</th>
                            <th scope="col">End Date-Time</th>
                            <th scope="col">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = '<center><h4 class="text-center text-danger">No schedules created</h4><center>';
        }
        $("#my_schedules").html(html);
    });
}

function editSchedule(sch_id) {
    /*
        For Editing / Rescheduling
        It has following tasks:
            1. Change the action value of form POST request
            2. Get details for the schedule
            3. Update HTML elements
            4. Show notification
    */
    // Get existing POST action URL
    var post_action_url = $('#sch_add_edit_form').prop('action')
    post_action_url = post_action_url.replace('?action=sch_add', '?action=sch_edit')
    // Update with new URL
    $('#sch_add_edit_form').prop('action', post_action_url);
    var url = `/api/v1/wl_admin/classroom_assist/schedules?action=sch_get&sch_id=${sch_id}`;
    // Get schedule id details
    $.getJSON(url, function(resp) {
        var obj = resp.result.data;
        $('#test_name').val(obj[0]);
        $('#test_descr').val(obj[1]);
        $('#test_start_time').val( new Date(obj[2]).toLocaleDateString() + ' ' + edit_sch_time_check( new Date(obj[2]).toLocaleTimeString() ) );
        $('#test_end_time').val( new Date(obj[3]).toLocaleDateString() + ' ' + edit_sch_time_check( new Date(obj[3]).toLocaleTimeString() ) );
        $('#user_group').val(obj[4]);
        var arr = obj[6]
        var html = "";
        $.each(arr, function(idx,ex){
            if(ex) {
                html += 
                `<button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${ex}" ">
                    <span>${obj[7][idx]}</span>
                    <span onclick="removeExams(this)"><i class="nav-icon cui-circle-x"></i>
                    </span>
                </button>
                <input name="btn_ids" type="text" id="btn_ids" value="${ex}" style="display:none;">`;
                $(`.bucket-body input[value="${ex}"]`).parent().fadeOut(500);
            }
        });
        $('.selected_exams_card').fadeIn(500);
        $('.selected_exams_body').html(html);
        $('#update_sch_id').val(sch_id);
        generateAlert(true,"Now you can Edit/Reschedule Tests")
    });
    // Update other HTML elements
    $('#sch_add_edit_form button[type="submit"]').addClass('btn-warning');
    $('#sch_add_edit_form button[type="submit"]').html(`<i class="fa fa-dot-circle-o"></i> Save`);
    $('html, body').animate({scrollTop: '0px'}, 500);
}

function deleteSchedule(sch_id) {
    var url = `/api/v1/wl_admin/classroom_assist/schedules?action=sch_del&sch_id=${sch_id}`;
    $.getJSON(url, function() {
        generateAlert(true, "Schedule Deleted");
        window.location = window.location.href;
    });
}

// ##########################################################################

// Because "required" & "readonly" cannot exist together. We undo any manual input given to the datetime input fields.
$("test_start_time").on('keydown paste', function(e){
    e.preventDefault();
});
// Because "required" & "readonly" cannot exist together. We undo any manual input given to the datetime input fields.
$("test_end_time").on('keydown paste', function(e){
    e.preventDefault();
});

//######## UTILITY FUNCTIONS #################################################
function removeExams(obj) {
    // Removes exams on clicking on cross button
    $(`input#btn_ids[value="${$(obj).parent().val()}"]`).remove();
    $(`.bucket-body input[value="${$(obj).parent().val()}"]`).parent().fadeIn(500);
    $(obj).parent().remove();
}

function edit_sch_time_check(st){
    // format the time in required format
    var nw_st = st.substr(0, 4);
    for ( var i = 4; i < st.length; i++ )
    {
        if( st[i] == ':' )
            break;
        nw_st +=st[i]
    }
    nw_st += ' ' + st.substr(st.length-2);
    return nw_st;
}

function dateCheck() {
    // generateAlert if end_time is smaller than start_time
    var start = $('#test_start_time').val();
    var end = $('#test_end_time').val();
    var eDate = new Date(end);
    var sDate = new Date(start);
    if(start != '' && end != '' && sDate>= eDate) {
        generateAlert(false, "Please ensure that the 'End Time' is greater than 'StartTime'.");
        return false;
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

function showFormattedDate(date) {
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date + " UTC")).toLocaleDateString("en-US", options);
}

//############################################################
