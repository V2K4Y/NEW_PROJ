"use strict";

window.onload = init()

function init() {
    updateL0("L4");
    updateCard1();      // Card for Add / Edit Schedules
    updateCard2();      // card to show Existing Schedules
    $('[data-toggle="tooltip"]').tooltip();
}

function updateCard1() {
    // Get existing group dropdown
    let url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get"
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            // Update the card if at-least 1 group exists
            let html = "";
            $.each(resp.result.data, function(idx, dt){
                html += `<option value="${dt[0]}">${dt[1]}</option>`;
            });
            $('#user_group').append(html);
            $("#user_group").prop("selectedIndex", -1);
        } else {
            // If no group is created, there is no point of creating schedule. So notify the user for that.
            let html = `
                <div class="text-center text-muted">
                    No user classroom exists. Atleast add 1 Classroom ( <a class="active" href="/wl_admin/classroom_assist/groups">
                    <i class="nav-icon icon-people"></i> Classroom</a> ) before you create schedule
                </div>`;
            $('#card_1 .card-body').html(html);
            $('#card_1 .card-footer').hide();
        }
        $('#card_1').fadeIn();
    });
}

function updateCard2() {
    // Updating the existing or Past Schedules
    let url = "/wl_admin/classroom_assist/schedules?action=get_all_schedules"
    let html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            $.each(resp.result.data, function(idx, data){
                html += `
                    <tr>
                        <td>${idx+1}</td>
                        <td>${data[4]}</td>
                        <td>${data[5]}</td>
                        <td>${data[1]}</td>
                        <td>${showFormattedDate(data[6])}</td>
                        <td>${showFormattedDate(data[7])}</td>
                        <td>
                            <button class="btn btn-sm btn-primary animated fadeIn mt-1" type="button" value="${data[3]}" onclick="scheduleDetails(this.value)" href="#myModal" data-toggle="modal">Details / Reports</button>
                            <button class="btn btn-sm btn-danger animated fadeIn mt-1" type="button" value="${data[3]}" onclick="deleteSchedule(this.value)">Delete</button>
                        </td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th style="min-width: 8em;">Name</th>
                            <th style="min-width: 8em;">Description</th>
                            <th style="min-width: 8em;">Classroom Name</th>
                            <th style="min-width: 8em;">Start Date-Time</th>
                            <th style="min-width: 8em;">End Date-Time</th>
                            <th style="min-width: 8em;">Actions</th>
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
    $(obj).prop("disabled",true);
    // To get all selected L2s
    if (!$.map($('#ML2 option'), (option) => option.value).includes($('#L2').val())) {
        $('#ML2').append(`<option value="${$('#L2').val()}">${$('#L2').find(':selected').text()}</option>`);
    }
    let html = `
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
    $('#btn_add_schedule').prop("disabled", false);
}

function deleteSchedule(sch_id) {
    if (confirm("This will delete the schedule ! Are you sure ?")) {
        let url = `/wl_admin/classroom_assist/schedules?action=sch_del&sch_id=${sch_id}`;
        $.getJSON(url, function() {
            generateAlert(true, "Schedule Deleted");
            window.location = window.location.href;
        });
    }
}

function scheduleDetails(obj) {
    // Fetch Tests for specific schedule
    let NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location
    $('#schedule_report_page').html('');
    $('#sch_tests_table').html('');
    let url = `/wl_admin/classroom_assist/schedules?action=sch_tests_get&sch_id=${obj}`;
    $.getJSON(url, function(resp) {
        let html = ``;
        $.each(resp.result.data, function(idx, dt) {
            html += `
                <tr>
                    <td>${idx+1}</td>
                    <td>${dt.slice(2, 7).reverse().join(NAME_SEPARATORS)}</td>
                    <td>${dt[1]}</td>
                    <td>
                        <button class="btn btn-sm btn-primary mt-1" type="button" value="${dt[0]}" onclick="generateReport(${obj}, this.value)" data-toggle="tooltip" title="" data-original-title="View test report of students that have attempted ${dt[1]}">
                            <i class="fa fa-file-text-o"></i> View Report
                        </button>
                        <button class="btn btn-sm btn-success mt-1" type="button" value="${dt[0]}" onclick="generateReport(${obj}, this.value, true)" data-toggle="tooltip" title="" data-original-title="Download test report PDF of students that have attempted ${dt[1]}">
                            <i class="fa fa-cloud-download"></i> PDF
                        </button>
                        <button class="btn btn-sm btn-success mt-1" type="button" value="${dt[0]}" onclick="generateReport(${obj}, this.value, false, true)" data-toggle="tooltip" title="" data-original-title="Download CSV test report of students that have attempted ${dt[1]}">
                            <i class="fa fa-cloud-download"></i> Download Csv
                        </button>
                        <button class="btn btn-sm btn-warning mt-1 send_mail_disabled" type="button" data-toggle="tooltip" title="" data-original-title="Mail test report to students that have attempted ${dt[1]}" style="opacity: 0.65;">
                        <i class="fa fa-envelope-o"></i> Send Mail
                        </button>
                    </td>
                </tr>`;
        });
        html = `
            <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th style="min-width: 24em;">Location</th>
                        <th style="min-width: 8em;">Test Name</th>
                        <th style="min-width: 8em;">Actions</th>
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

function generateReport(sch_id, test_id, download_pdf=false, download_csv=false) {
    // Generate PDF for schedule showing report of different students according to ranks
    let url = `/wl_admin/classroom_assist/schedules?action=sch_report_data&sch_id=${sch_id}&test_id=${test_id}`;
    $.getJSON(url, function(resp) {
        let raw_data = resp.result.data;
        let html = "";
        let sections_header_keys = [];
        if(Object.keys(raw_data.users).length) {
            let data = sortAccMarkScored(raw_data.users);
            let html_sec_th = "";
            // Extract total sections ids and name to create section headers
            data.forEach((student, index) => {                
                // The section data is in the 4th element (index 3) as a JSON string        
                try {
                    const section_data = JSON.parse(student[4]);
                    // Extract each section's data
                    Object.keys(section_data).forEach(section_key => {                
                        // Add section name and id only if it's not already exists
                        if (!sections_header_keys.includes(section_key)) {
                            sections_header_keys.push(section_key);
                            html_sec_th +=`<th class="align-middle">${section_data[section_key].sec_name}</th>`;
                        }
                    });
                } catch (error) {
                    console.error(`Error parsing JSON for student ${index}:`, error);
                }
            });
            
            let html_clg_name_th = "";
            let count = 1;
            $.each(data, function(key, dt) {
                let total_time_taken = convertSec2time(dt[2]);
                let html_sec_td = "";
                let total_marks = 0;
                let html_clg_name_td = ''
                let section_data = JSON.parse(dt[4]);
                // This loop is used to fill number of sections with names and sectional marks specifically
                $.each(section_data, function(idx, insight) {
                    total_marks +=insight['total_marks'];
                });
                // Used to add students data as per sections name in table
                $.each(sections_header_keys, function(idx, key) {
                    if (key in section_data) {                        
                        html_sec_td +=`<td class="align-middle">${parseFloat(section_data[key]['marks_scored']).toFixed(2)} / ${section_data[key]['total_marks']}</td>`;
                    } else {
                        html_sec_td +=`<td class="align-middle"> - </td>`;
                    }
                })
                
                if(dt[6]){
                    if(count==1) html_clg_name_th +=`<th class="align-middle">College Name</th>`;
                    html_clg_name_td = `<td class="align-middle">${dt[6]}</td>`;
                }
                html += `
                    <tr>
                        <td class="align-middle">${count++}</td>
                        <td class="align-middle">${dt[0]}</td>
                        <td class="align-middle">${dt[5]}</td>
                        ${html_sec_td}
                        <td class="align-middle">${total_time_taken}</td>
                        <td class="align-middle">${dt[1]} / ${total_marks}</td>
                        ${html_clg_name_td}
                    </tr>`;
            });
            html = `
                <table id="sch_data_details" class="table table-responsive-xl" border="0">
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
                        <td>Classroom Name:</td>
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
                            <th class="align-middle">Student Email</th>
                            ${html_sec_th}
                            <th class="align-middle">Total Time Taken</th>
                            <th class="align-middle">Total Marks Scored</th>
                            ${html_clg_name_th}
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
            $('#schedule_report_page').html(html);
            if(download_pdf) {
                // Convert the table into pdf
                let pdf = new jsPDF();
                let pageWidth = pdf.internal.pageSize.width || pdf.internal.pageSize.getWidth();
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
            if (download_csv) {
                let filename = `Schedule Report.csv`;
                let csvData = "";
                let section_name = []
                count = 1;
                $.each(data, function(key, dt) { 
                    let section_data = []
                    let total_marks = 0;
                    // This loop is used to fill number of sections with names and sectional marks specifically
                    $.each(JSON.parse(dt[4]), function(idx, insight) {
                        total_marks +=insight['total_marks'];
                        if(count==1) section_name += insight['sec_name'] + ",";
                        section_data += `${parseFloat(insight['marks_scored']).toFixed(2)} / ${insight['total_marks']},`;
                    });
                    let marks_scored = dt[1] + " / " + total_marks;
                    csvData += `"${count++}","${dt[0]}",${dt[5]},${section_data}"${convertSec2time(dt[2])}",${marks_scored}, ${dt[6] ? dt[6] : ''}\n`
                });
                let csvColumnNames = `Rank,Student Name,User Email,${section_name}Total Time Taken,Total Marks Scored${html_clg_name_th ? ',College Name' : ''}\n`;
                let hiddenElement = document.createElement('a');  
                hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvColumnNames + csvData);  
                hiddenElement.target = '_blank';  
                
                hiddenElement.download = filename;  
                hiddenElement.click();
            }
        } else {
            // If no one has given test till now
            html = `
            <div class="text-center">
                <div>
                    <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                </div>
                <div class="text-muted">No student has given the test</div>
            </div>`;
            $('#schedule_report_page').html(html);
        }
    });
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
    // This code is written to overright the updateL5 function in qs_taxonomy_update.js
    // updateL5 only show the tests created by client but in classroom assistant we need all L5 which belong to the whitelabel priviledge client or the current client.
    L4_id = document.getElementById("L4").value;
    if (!L4_id) return;
    let url = `/wl_admin/classroom_assist/schedules?action=get_l5&L4_id=${L4_id}`;
    $.getJSON(url, function(data) {
        let myArr = data.result.data;
        let options = "";
        for (let idx = 0; idx < myArr.length; ++idx) {
            child = myArr[idx];
            options += `<option value="${child[0]}"> ${child[1]}</option>`;
        }
        obj = document.getElementById('L5');
        obj.innerHTML = options;

        console.log(">> 68 :", 'L5', "cookie value", getCookies()["qs_L5"])
        c_val = getCookies()["qs_L5"];
        if (c_val) {
            obj.value = c_val;
        } else {
            obj.selectedIndex = -1;
        }
        $('.bucket-body').parent().show();
        let html = "";
        $("#L5 option").each(function()
        {
            let vl = $(this).val();
            let nm = $(this).text();
            html +=
                `<label class="btn btn-light" style="margin-bottom: 0; margin: 1px;">
                    <input type="checkbox" name="${nm}" value="${vl}" id="${vl}_ids" onchange="addL5Tests(this)" style="vertical-align: middle;">
                    <span style="vertical-align: middle;"> ${nm}</span>
                </label>`;
        });
        html = html ? html : '<div class="text-center"><div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div><div class="text-muted">No Test Available</div></div>'
        $('.bucket-body').html(html);
    });
});

// ####################### UTILITY FUNCTIONS ##################################

function removeL5Tests(obj) {
    // Removes exams on clicking on cross button
    $(`input#btn_ids[value="${$(obj).parent().val()}"]`).remove();
    $(`.bucket-body input[value="${$(obj).parent().val()}"]`).parent().fadeIn(500);
    $(`.bucket-body input[value="${$(obj).parent().val()}"]`).prop('disabled',false);
    $(obj).parent().remove();
    // Disable "Add Schedule" button when user removes all L5 Tests.
    if ($("input[name = btn_ids]").length == 0) {
        $('#btn_add_schedule').prop("disabled", true);
    }
}

function dateCheck() {
    // generateAlert if end_time is smaller than start_time
    let start = $('#test_start_time').val();
    let end = $('#test_end_time').val();
    let eDate = new Date(end);
    let sDate = new Date(start);
    if(start != '' && end != '' && sDate>= eDate) {
        generateAlert(false, "Please ensure that the 'End Time' is greater than 'StartTime'.");
        return false;
    } 
    return true;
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
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(getStandardDate(date))).toLocaleDateString("en-US", options);
}

function sortAccMarkScored(obj) {
    // Used to sort array according to marks_scored to specify ranks of students
    let arr = [];
    $.each(obj, function(key, data) {
        arr.push(data);
    });
    let dt = arr.sort(function(a, b) {
        if (a[1] > b[1]) return -1;
        if (a[1] < b[1]) return 1;
        return 0;
    });
    return dt;
}

function convertSec2time(obj) {
    // Used to convert Seconds into Digital Readable Time
    let time_taken = parseInt(obj);
    let tt_sec = time_taken%60;
    let tt_min = parseInt(time_taken/60);
    let tt_hr = 0;
    if(tt_min>60) {
        tt_hr = parseInt(tt_min/60);
        tt_min = tt_min - tt_hr*60;
    }
    let total_time_taken = "";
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

function updateCheckbox() {
    let cur_selected_l2_val = $('#ML2').find(':selected').val();
    let current_L2_option_count = $(`#ML5 option.${cur_selected_l2_val}`).length;
    let current_L2_option_count_in_model = $(`#selected_exams_in_modal button.${cur_selected_l2_val}`).length;
    $('input[name="select_all"]').prop('checked', current_L2_option_count === current_L2_option_count_in_model);
}

function getL5FromL2(obj) {
    let url = `/wl_admin/classroom_assist/schedules?action=get_l5_from_L2&L2_id=${obj}`;
    $.getJSON(url, function(resp) {
        if (resp.status) {
            let html="<option style='display:none;'>Select test</option>";
            let scheduled_L2s = [];
            $.each($('input[name="btn_ids"]'), function() {
                scheduled_L2s.push(parseInt($(this).val()));
            });
            
            $.each(resp.result.data, function(idx, value){
                if (!scheduled_L2s.includes(value[0])) {
                    html += `<option class="${obj}" value="${value[0]}" >${value[1]}</option>`;
                }
            });
            $('#ML5').html(html);
            $('input[name="select_all"]').prop('checked', false);
        }
        updateCheckbox();
    });
}

$(document).ready(function() {
    $('input[name="select_all"]').change(function() {
        let cur_selected_l2_val = $('#ML2').find(':selected').val();
        let selected_l5s = [];
        $('#selected_exams_in_modal button').each((_, butn) => {
            selected_l5s.push($(butn).val());
        });
        if($(this).is(':checked')) {
            $(`#ML5 option.${cur_selected_l2_val}`).each(function() {
                $(this).prop('selected', true);
                if (!selected_l5s.includes($(this).val())) {
                    addL5TestsInModal();
                }
            });
        } else {
            $('#ML5 option').each(function() {
                $(this).prop("disabled", false);
            });
            $(`#selected_exams_in_modal button.${cur_selected_l2_val}`).remove();
        }
    });
});

$('#ML5').change(() => {
    let selected_l5s = [];
    $('#selected_exams_in_modal button').each((i, v) => {
        selected_l5s.push($(v).val());
    });
    
    let cur_selected_l5 = $('#ML5').find(':selected');
    if (!selected_l5s.includes(cur_selected_l5.val())) {
        addL5TestsInModal();
        cur_selected_l5.prop("disabled", true);
    }
    updateCheckbox();
});

function addL5TestsInModal() {
    let cur_selected_l5 = $('#ML5').find(':selected');
    let html = `
        <button class="btn btn-outline-primary btn-md animated fadeIn mt-1 ${cur_selected_l5[0].className}" type="button" value="${cur_selected_l5.val()}">
            <span style="vertical-align: middle;">${cur_selected_l5.text()}</span>
            <i class="mt-1 nav-icon cui-circle-x" onclick="removeL5FromOpenTests(this)" style="vertical-align: middle;"></i>
        </button>
        <input name="modal_btn_ids" type="text" class="modal_btn_ids" value="${cur_selected_l5.val()}" style="display:none;">
        `;
    $('#selected_exams_in_modal').fadeIn(500);
    $('#selected_exams_in_modal .card-body').append(html);
}

function removeL5FromOpenTests(obj) {
    $(`#ML5 option[value="${$(obj).parent().val()}"]`).prop("disabled", false);
    $(obj).parent().next().remove();
    $(obj).parent().remove();
    updateCheckbox();
}

function modalClose() {
    $('#selected_exams_in_modal .card-body, #ML5').html('');
    $('#selected_exams_in_modal').hide();
    $('#ML2').prop("selectedIndex", 0);
}

function submitSchedule() {
    let url = '/wl_admin/classroom_assist/schedules?action=sch_add';
    let formData = new FormData($('#sch_add_edit_form')[0]);
    let open_tests = [];
    let data = Object.fromEntries(
        Array.from(formData.keys()).map(key => [
            key, formData.getAll(key).length > 1 || key === 'btn_ids' ? formData.getAll(key) : formData.get(key)
        ])
    );
    $('input[name="modal_btn_ids"]').each(function() {
        open_tests.push($(this).val());
    });
    if (open_tests.length > 0) {
        data['open_tests'] = open_tests;
    }
    $.post(url, JSON.stringify(data), function(response) {
        if(response.status) {
            generateAlert(true, "Schedule Added Successfully");
            setTimeout(function() {
                location.reload();
            }, 1000);
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function showIndependentTestsModal() {
    if($("#sch_add_edit_form")[0].checkValidity() && dateCheck()) {
        $('#openTestModal').modal({backdrop: 'static', keyboard: false});
    }
    else {
        $("#sch_add_edit_form")[0].reportValidity();
    }
}

function checkProctoringEnabled() {
    // Show message if proctoring feature is enabled else create schedule
    const features_cookie_value = getCookie('website_features_status');
    if (!features_cookie_value) {
        submitSchedule();
        return;
    }
    const website_features_status = JSON.parse(features_cookie_value);
    if (website_features_status.ft_test_security_mechanisms) {
        $('#openTestModal').hide();
        $('#ProcotingMessage').modal({ backdrop: 'static', keyboard: false });
    } else {
        submitSchedule();
    }
}