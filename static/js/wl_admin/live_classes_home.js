"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;

window.onload = init;

function init() {
    updateUserBatchDetailsDropdown();
    updateScheduledClassesTable();
}

function updateUserBatchDetailsDropdown() {
    let url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get";
    $.get(url, function(resp) {
        if(resp.status) {
            let batches_data = resp.result.data, html = ``;
            $.each(batches_data, function(_, node) {
                html += `<option value="${node[0]}">${node[1]}</option>`;
            });
            let form_node = $("#card_live_classes form");
            form_node.find("select[name='user_batch']").html(html);
            form_node.find("select[name='user_batch']")[0].selectedIndex = -1;
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        console.log("Server side error");
    });
}

function updateScheduledClassesTable(page_id=1) {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_scheduled_classes_data',
        page_id: `${page_id}`
    }
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            let pagination_html = "", schedule_class_html = "";
            let json_data = resp.result.data
            if(json_data['count'] > 0){
                schedule_class_html = getScheduledClassesDataHTML(json_data['data'], page_id);
                let no_of_pages = Math.ceil(json_data['count'] / json_data['max_row_per_page']);
                if(no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
                    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){     
                        if(isNaN(data)) {
                            pagination_html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            pagination_html += `
                                <li onclick="updateScheduledClassesTable(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    pagination_html = `
                        <div class="row justify-content-center">
                            <nav aria-label="...">
                                <ul class="pagination justify-content-center">
                                    ${pagination_html}
                                </ul>
                            </nav>
                        </div>`;
                }     
            } else {
                schedule_class_html ='<center><h4 class="text-danger">No Data available</h4></center>';
            }
            $("#table_scheduled_classes").html(schedule_class_html);
            $('#footer').html(pagination_html);
            $("#card_scheduled_classes").fadeIn(); 
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}

function getScheduledClassesDataHTML(dataset, page_id){
    let html = "";  
    if(dataset.length > 0) {
        $.each(dataset, function(idx, row) {
            html += `
                <tr>
                    <td>${idx + 1 + (page_id - 1) * 20}</td>
                    <td>${row[1]}</td>
                    <td>${showFormattedDate(row[2], true)}</td>
                    <td>${row[3] ? row[3] + (" minute" + (row[3] <= 1 ? "" : "s")) : '-'}</td>
                    <td>${row[4] ? row[4]: '-'}</td>
                    <td>
                    <div>${showFormattedDate(row[5])}</div>
                    <div class="small text-muted">${getTimeDifference(row[5])}</div>
                    </td>
                    <td>
                        <button class="btn btn-sm btn-primary" type="button" onclick="openScheduledClass(${row[0]})">
                            <i class="fa fa-dot-circle-o"></i> <span>Start Now</span>
                        </button>
                    </td>
                </tr>`
        });
        html = `
            <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Lecture Name</th>
                        <th>Start Date</th>
                        <th>Duration</th>
                        <th>Classroom</th>
                        <th>Date Created</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`; 
    }
    return html;
};


function directGoLive() {
    let form_node = $("#card_live_classes form");
    if(!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    // Disable the schedule later switch slider as it keeps showing over the toggle animation
    form_node.find("input[name='checkbox_schedule_for_later']").prop('disabled', true);
    // Start load animation
    toggleLoadAnimation(document.getElementById("card_live_classes"), "on");

    let user_batch_id = form_node.find("select[name='user_batch']").val();
    let lecture_name = form_node.find("input[name='lecture_name']").val().trim();
    getLiveClasUrl(false, null, user_batch_id, lecture_name).done(function(resp) {
        if (resp.status) {
            updateScheduledClassesTable();
            window.open(resp.result.data, '_blank');
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    }).always(function() {
        form_node.find("input[name='checkbox_schedule_for_later']").prop('disabled', false);
        toggleLoadAnimation(document.getElementById("card_live_classes"), "off");
    });
}

function openScheduledClass(live_class_schedule_id) {
    toggleLoadAnimation(document.getElementById("card_scheduled_classes"), "on");
    getLiveClasUrl(true, live_class_schedule_id).done(function(resp) {
        if (resp.status) {
            window.open(resp.result.data, '_blank');
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    }).always(function() {
        toggleLoadAnimation(document.getElementById("card_scheduled_classes"), "off");
    });
}

function getLiveClasUrl(opening_prescheduled=false, live_class_schedule_id=null, user_batch_id=null, lecture_name=null) {
    // If we are opening pre-scheduled classes, i.e. "opening_prescheduled", the only key that matters is "live_class_schedule_id"
    // Hence everything else apart from that case is written in "else" block of first "if"
    let request_ds = {
        action: 'get_live_class_url'
    }
    if(opening_prescheduled) {
        if(!live_class_schedule_id) {
            alert("live_class_schedule_id cannot be null for scheduled meetings");
            throw "JS Error";
        }
        request_ds['live_class_schedule_id'] = live_class_schedule_id;
    } else {
        // All cases coming here implies they are for direct go live scenarios
        request_ds['lecture_name'] = lecture_name;
        request_ds['user_batch_id'] = user_batch_id;
    }
    let url = "/wl_admin/live_classes";
    return $.post(url, request_ds);
}

function scheduleForLaterSubmitBtnHandler(btn_node) {
    let form_node = $("#card_live_classes form");
    if(!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    // Disable the button before making API call
    $(btn_node).prop("disabled", true);

    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'schedule_new_meeting',
        lecture_name: form_node.find("input[name='lecture_name']").val().trim(),
        user_batch_id: form_node.find("select[name='user_batch']").val(),
        schedule_date: form_node.find("input[name='schedule_date']").val() + "+0530",
        duration_minutes: form_node.find("input[name='duration_minutes']").val(),
    }

    $.post(url, request_ds, function(resp) {
        if (resp.status) {
            updateScheduledClassesTable();
            // This is a special case in which we are enabling button only for success cases,
            // as this API call has a very small rate-limit.
            $(btn_node).prop("disabled", false);
            // Empty the pre-filled fields
            form_node.find("input[name='lecture_name']").val("");
            form_node.find("select[name='user_batch']")[0].selectedIndex = -1;
            form_node.find("input[name='schedule_date']").val("");
            form_node.find("input[name='duration_minutes']").val("");
            form_node.find("input[name='checkbox_schedule_for_later']").click();
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    }).always(function() {
        // Enable the button after API call
        $(btn_node).prop("disabled", false);
    });
}

function scheduleForLaterCheckboxHandler(event) {
    if(event.target.checked) {
        $("#row_checkbox_schedule_for_later").removeClass("mb-0");  // Show standard padding at bottom
        $(".schedule_later_items input").prop('required', true);
        $("#btn_live_class").fadeOut(200, function() {
            $(".schedule_later_items").fadeIn();
        });
    } else {
        $("#row_checkbox_schedule_for_later").addClass("mb-0");     // Remove extra padding at bottom which gets shown when switch is not enabed
        $(".schedule_later_items input").prop('required', false);
        $(".schedule_later_items").fadeOut(200, function() {
            $("#btn_live_class").fadeIn();
        })
    }
}


//################################### UTILITY FUNCTIONS ###############################################


function toggleLoadAnimation(container_node, state) {
    /*  Add remove loading animation on the given "container_node" */
    let cn = $(container_node);
    if (state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function () {
                element.remove();
            });
        });
    } else if (state == 'on') {
        // Add loader (the classes used in the nodes below are explicitly defined in "analytics.css"). Later they would be moved to their separate file.
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    return date;
}

function showFormattedDate(date, include_time=false) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = getStandardDate(date);
    let options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    if(include_time) {
        Object.assign(options, {hour: 'numeric', minute: 'numeric', hour12: true});
    }
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    date = getStandardDate(date);
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    let unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    }
}


function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . . ');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}
function decodeStringToObject(str) {
    let json_str = decodeURIComponent(escape(atob(str)));
    return JSON.parse(json_str);
}

//############################## EVENT LISTENER FUNCTIONS #############################################

// Attach event listener to destroy video player instance when modal is getting closed
$('#video_player_modal').on('hide.bs.modal', function (e) {
    VIDEO_PLAYER_INSTANCE.destroy();
    $("#video_player_modal .modal-body").html("");
})
