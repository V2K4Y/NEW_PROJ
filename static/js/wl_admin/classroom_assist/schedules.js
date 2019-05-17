"use strict";

window.onload = init()

function init() {
    updateL0("L4");
    updateCard1();      // Card for Add / Edit Schedules
    updateCard2();      // card to show Existing Schedules
}

function updateCard1() {
    // Get existing group dropdown
    var url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get"
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            // Update the card if at-least 1 group exists
            var html = "";
            $.each(resp.result.data, function(idx, dt){
                html += `<option value="${dt[0]}">${dt[1]}</option>`;
            });
            $('#user_group').html(html);
            $("#user_group").prop("selectedIndex", -1);
        } else {
            // If no group is created, there is no point of creating schedule. So notify the user for that.
            var html = `
                <div class="text-center text-muted">
                    No user batch exists. Atleast add 1 Batch ( <a class="active" href="/wl_admin/classroom_assist/groups">
                    <i class="nav-icon icon-people"></i> Batch</a> ) before you create schedule
                </div>
                `;
            $('#card_1 .card-body').html(html);
            $('#card_1 .card-footer').hide();
        }
        $('#card_1').fadeIn();
    });
}

function updateCard2() {
    // Updating the existing or Past Schedules
    var url = "/api/v1/wl_admin/classroom_assist/schedules?action=sch_get"
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            $.each(resp.result.data, function(idx, data){
                html += `
                    <tr>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle">${data[4]}</td>
                        <td class="align-middle">${data[5]}</td>
                        <td class="align-middle">${data[1]}</td>
                        <td class="align-middle">${showFormattedDate(data[6])}</td>
                        <td class="align-middle">${showFormattedDate(data[7])}</td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-primary animated fadeIn mt-1" type="button" value="${data[3]}" onclick="fetch_tests(this.value)" href="#myModal" data-toggle="modal">Check Reports</button>
                            <!-- <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" value="${data[3]}" onclick="editSchedule(this.value)">Edit/Create New</button> -->
                            <button class="btn btn-sm btn-danger animated fadeIn mt-1" type="button" value="${data[3]}" onclick="deleteSchedule(this.value)">Delete</button>
                        </td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Name</th>
                            <th class="align-middle">Description</th>
                            <th class="align-middle">Batch Name</th>
                            <th class="align-middle">Start Date-Time</th>
                            <th class="align-middle">End Date-Time</th>
                            <th class="align-middle">Actions</th>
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
                        No schedules created
                    </div>
                </div>`;
        }
        $("#card_2 .card-body").html(html);
        $('#card_2').fadeIn();
    });
}

function addL5Tests(obj) {
    // this add exams button in selected exams cart
    var html = `
        <button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${obj.value}" ">
            <span style="vertical-align: middle;">${obj.name}</span>
            <i class="mt-1 nav-icon cui-circle-x" onclick="removeL5Tests(this)" style="vertical-align: middle;"></i>
        </button>
        <input name="btn_ids" type="text" id="btn_ids" value="${obj.value}" style="display:none;">
        `;
    $('#selected_exams_card').fadeIn(500);
    $('#selected_exams_card .card-body').append(html);
    $(obj).parent().fadeOut(500);
    $(obj).prop('checked', false);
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
    // Commented because update schedule has been put aside we've only given to create new test, if client wants to remove last schedule he has to remove it by deleting the schedule
    /*var post_action_url = $('#sch_add_edit_form').prop('action')
    post_action_url = post_action_url.replace('?action=sch_add', '?action=sch_edit')
    // Update with new URL
    $('#sch_add_edit_form').prop('action', post_action_url);*/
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
                    <span onclick="removeL5Tests(this)"><i class="nav-icon cui-circle-x"></i>
                    </span>
                </button>
                <input name="btn_ids" type="text" id="btn_ids" value="${ex}" style="display:none;">`;
                $(`.bucket-body input[value="${ex}"]`).parent().fadeOut(500);
            }
        });
        $('#selected_exams_card').fadeIn(500);
        $('#selected_exams_card .card-body').html(html);
        $('#update_sch_id').val(sch_id);
        generateAlert(true,"Now you can Edit/Reschedule Tests")
    });
    // Update other HTML elements
    //$('#sch_add_edit_form button[type="submit"]').addClass('btn-warning');
    //$('#sch_add_edit_form button[type="submit"]').html(`<i class="fa fa-dot-circle-o"></i> Update`);
    $('html, body').animate({scrollTop: '0px'}, 500);
}

function deleteSchedule(sch_id) {
    if (confirm("This will delete the schedule ! Are you sure ?")) {
        var url = `/api/v1/wl_admin/classroom_assist/schedules?action=sch_del&sch_id=${sch_id}`;
        $.getJSON(url, function() {
            generateAlert(true, "Schedule Deleted");
            window.location = window.location.href;
        });
    }
}

function addScheduleSubmitCheck() {
    // Ensure that atleast 1 L5 is added before the form is submitted
    if (!$('#selected_exams_card .card-body button').length) {
        alert("Please select at-least 1 test for the schedule")
        return false;
    } else { return true; }
}

// ########################## EVENT LISTENERS #################################

// Because "required" & "readonly" cannot exist together. We undo any manual input given to the datetime input fields.
$("test_start_time").on('keydown paste', function(e){
    e.preventDefault();
});
// Because "required" & "readonly" cannot exist together. We undo any manual input given to the datetime input fields.
$("test_end_time").on('keydown paste', function(e){
    e.preventDefault();
});

$('#L5')[0].addEventListener('taxonomy_dropdown_updated', function() {
    $('.bucket-body').parent().show();
    var html = "";
    $("#L5 option").each(function()
    {
        var vl = $(this).val();
        var nm = $(this).text();
        html +=
            `<label class="btn btn-light" style="margin-bottom: 0; margin: 1px;">
                <input type="checkbox" name="${nm}" value="${vl}" id="${vl}_ids" onchange="addL5Tests(this)" style="vertical-align: middle;">
                <span style="vertical-align: middle;"> ${nm}</span>
            </label>`;
    });
    $('.bucket-body').html(html);
});

// ####################### UTILITY FUNCTIONS ##################################

function removeL5Tests(obj) {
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

// #############################################################################

function fetch_tests(obj) {
    // Fetch Tests for specific schedule
    $('#schedule_report_page').html('');
    $('#sch_tests_table').html('');
    var url = `/api/v1/wl_admin/classroom_assist/schedules?action=sch_tests_get&sch_id=${obj}`;
    $.getJSON(url, function(resp) {
        var html = ``;
        $.each(resp.result.data, function(idx, dt) {
            html += `
                    <tr>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle">${dt[1]}</td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-primary" type="button" value="${dt[0]}" onclick="generate_report(${obj}, this.value)">View</button>
                            <button class="btn btn-sm btn-success" type="button" value="${dt[0]}" onclick="generate_report(${obj}, this.value, true)">Download PDF</button>
                            <button class="btn btn-sm btn-warning send_mail_disabled" type="button" data-toggle="tooltip" data-placement="right" title="" data-original-title="Mail test report to students that have attempted ${dt[1]}" style="opacity: 0.65;">Send Mail</button>
                        </td>
                    </tr>`;
        });
        html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Test Name</th>
                            <th class="align-middle">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        $('#sch_tests_table').html(html);
        $('[data-toggle="tooltip"]').tooltip();
    });
}

function generate_report(sch_id, test_id, download_pdf=false) {
    // Generate PDF for schedule showing report of different students according to ranks
    var url = `/api/v1/wl_admin/classroom_assist/schedules?action=sch_report_data&sch_id=${sch_id}&test_id=${test_id}`;
    $.getJSON(url, function(resp) {
        var raw_data = resp.result.data;
        if(Object.keys(raw_data.users).length) {
            var data = sortAccMarkScored(raw_data.users);
            var html = "";
            var html_sec_th = "";
            var count = 1;
            $.each(data, function(key, dt) {
                var total_time_taken = convertSec2time(dt[2]);
                var html_sec_td = "";
                var total_marks = 0;
                // This loop is used to fill number of sections with names and sectional marks specifically
                $.each(JSON.parse(dt[4]), function(idx, insight) {
                    total_marks +=insight['total_marks'];
                    if(count==1)
                        html_sec_th +=`<th class="align-middle">${insight['sec_name']}</th>`;
                    html_sec_td +=`<td class="align-middle">${parseFloat(insight['marks_scored']).toFixed(2)} / ${insight['total_marks']}</td>`;
                });
                html += `
                    <tr>
                        <td class="align-middle">${count++}</td>
                        <td class="align-middle">${dt[0]}</td>
                        ${html_sec_td}
                        <td class="align-middle">${total_time_taken}</td>
                        <td class="align-middle">${dt[1]} / ${total_marks}</td>
                    </tr>`;
            });
            html = `<table id="sch_data_details" class="table table-responsive-xl" border="0">
                        <tr>
                            <td>Schedule Name:</td>
                            <td>${raw_data.details.sch_name}</td>
                            <td>Test Name:</td>
                            <td>${raw_data.details.test_name}</td>
                        </tr>
                        <tr>
                            <td>Start Time:</td>
                            <td>${showFormattedDate(raw_data.details.start_time)}</td>
                            <td>End Time:</td>
                            <td>${showFormattedDate(raw_data.details.end_time)}</td>
                        </tr>
                        <tr>
                            <td>Batch Name:</td>
                            <td>${raw_data.details.batch_name}</td>
                            <td></td>
                            <td></td>
                        </tr>
                    </table>
                    <br>
                    <table id="schedule_report_table" class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                        <thead class="thead-light">
                            <tr>
                                <th>Rank</th>
                                <th class="align-middle">Student Name</th>
                                ${html_sec_th}
                                <th class="align-middle">Total Time Taken</th>
                                <th class="align-middle">Total Marks Scored</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${html}
                        </tbody>
                    </table>`;
            $('#schedule_report_page').html(html);
            if(download_pdf) {
                // Convert the table into pdf
                var pdf = new jsPDF();
                var pageWidth = pdf.internal.pageSize.width || pdf.internal.pageSize.getWidth();
                pdf.setFontType("bold");
                pdf.setFontSize(16);
                pdf.text('Schedule Report \n', pageWidth / 2, 10, 'center');
                pdf.autoTable({
                    html: '#sch_data_details',
                    theme: 'plain',
                    columnStyles: {
                        0: {textColor: 0, fontSize: 13},
                        2: {textColor: 0, fontSize: 13}
                    }
                });
                pdf.autoTable({
                    html: '#schedule_report_table',
                    theme: 'grid',
                    styles: {valign: 'middle', halign: 'center'},
                    columnStyles: {
                        0: {columnWidth: 12}
                    }
                });
                pdf.save('Schedule Report.pdf');
            }
        } else{
            // If no one has given test till now
            $('#schedule_report_page').html(`<div style="text-align: center;"><h4><b>No student has given the test</b></h4></div>`);
        }
    });
}

function sortAccMarkScored(obj) {
    // Used to sort array according to marks_scored to specify ranks of students
    var arr = [];
    $.each(obj, function(key, data) {
        arr.push(data);
    });
    var dt = arr.sort(Comparator);
    return dt;
}

function Comparator(a, b) {
    if (a[1] > b[1]) return -1;
    if (a[1] < b[1]) return 1;
    return 0;
}

function convertSec2time(obj) {
    // Used to convert Seconds into Digital Readable Time
    var time_taken = parseInt(obj);
    var tt_sec = time_taken%60;
    var tt_min = parseInt(time_taken/60);
    var tt_hr = 0;
    if(tt_min>60) {
        tt_hr = parseInt(tt_min/60);
        tt_min = tt_min - tt_hr*60;
    }
    var total_time_taken = "";
    if(tt_hr<10)
        total_time_taken +=`0`;
    total_time_taken +=`${tt_hr} : `;
    if(tt_min<10)
        total_time_taken +=`0`;
    total_time_taken +=`${tt_min} : `;
    if(tt_sec<10)
        total_time_taken +=`0`;
    total_time_taken +=`${tt_sec}`;
    return total_time_taken;
}

function showFormattedDate(date) {
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date + " UTC")).toLocaleDateString("en-US", options);
}