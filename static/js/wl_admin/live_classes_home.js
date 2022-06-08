"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC * 60;
const CONST_HOUR = CONST_MIN * 60;
const CONST_DAY = CONST_HOUR * 24;

let VIDEO_PLAYER_INSTANCE = null;

window.onload = init;

function init() {
    showScheduleNewClassCard();
    showUpdateScheduledClassesCard();
}

function showScheduleNewClassCard() {
    // Update the user batch dropdown
    updateUserBatchDetailsDropdown();
    // For Android WebView we don't support recording
    if (!IS_ANDROID_WEBVIEW) {
        // Check if recording switch has to be shown in UI, then show the card accordingly
        let url = "/wl_admin/live_classes";
        let request_ds = {
            action: 'check_if_recording_feature_enabled',
        }
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                if (resp.result.data) {
                    $("#row_checkbox_recording_enabled").show();
                } else {
                    $("#row_checkbox_recording_enabled").hide();
                }
                $("#card_live_classes").fadeIn();
            } else {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        });
    } else {
        $("#card_live_classes").fadeIn();
    }
}

function updateUserBatchDetailsDropdown() {
    let url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get";
    $.get(url, function (resp) {
        if (resp.status) {
            let batches_data = resp.result.data, html = ``;
            $.each(batches_data, function (_, node) {
                html += `<option value="${node[0]}">${node[1]}</option>`;
            });
            let form_node = $("#card_live_classes form");
            form_node.find("select[name='user_batch']").html(html);
            form_node.find("select[name='user_batch']")[0].selectedIndex = -1;
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function showUpdateScheduledClassesCard(page_id = 1) {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_scheduled_classes_data',
        page_id: `${page_id}`
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let pagination_html = "", schedule_class_html = "";
            let json_data = resp.result.data
            if (json_data['count'] > 0) {
                schedule_class_html = getScheduledClassesDataHTML(json_data['scheduled_live_classes_data'], page_id);
                let no_of_pages = Math.ceil(json_data['count'] / json_data['max_row_per_page']);
                if (no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
                    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function (_, data) {
                        if (isNaN(data)) {
                            pagination_html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            pagination_html += `
                                <li onclick="showUpdateScheduledClassesCard(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    pagination_html = `
                        <div class="row justify-content-center">
                            <nav aria-label="...">
                                <ul class="pagination justify-content-center" style="margin: auto;">
                                    ${pagination_html}
                                </ul>
                            </nav>
                        </div>`;
                }
            } else {
                schedule_class_html = '<center><h4 class="text-danger">No classes scheduled till now</h4></center>';
            }
            $("#table_scheduled_classes").html(schedule_class_html);
            $('#card_scheduled_classes .card-footer').html(pagination_html);
            $("#card_scheduled_classes").fadeIn();
            $('[data-toggle="tooltip"]').tooltip({ trigger: "hover" });               // Enable tooltips in general
            $('[data-toggle="tooltip"]').on('click', function () {                  // Hide the tooltip once the user has clicked on it. This is needed because once the user has clicks, a file-upload window opens, and the tooltip remains visible during that period, which doesn't looks good.
                $(this).tooltip('hide')
            });
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function getScheduledClassesDataHTML(dataset, page_id) {
    let html = "";
    if (dataset.length > 0) {
        $.each(dataset, function (idx, row) {
            `
            "row" DS is an array having below indexes:
                0: schedule id
                1: lecture_name
                2: meeting_scheduled_date
                3: duration_minutes
                4: batch_name
                5: date_created
                6: dropbox_video_available
                7: recording_enabled
                8: is_schedule_active
                9: user_name
                10: recording_type
            `
            let html_recording_and_delete_button = "";
            let schedule_action_btn = "";
            if (row[7]) {
                // Control here implies that this schedule had recording option enabled
                if (row[6]) {
                    // Control here implies that there is already a recording available for this class
                    html_recording_and_delete_button = `
                        &nbsp;&nbsp;<i class="fa fa-lg fa-play-circle" style="cursor: pointer; font-weight: bold; color: #2196f3" data-toggle="tooltip" data-original-title="Play ${row[10] === 1 ? "screen" : "camera"} recorded video" onclick="playLiveClassRecordedVideo(this, ${row[0]}, '${encodeDataToString(row[1])}')"></i>
                        &nbsp;&nbsp;<i class="fa fa-lg fa-trash-o" style="cursor: pointer; font-weight: bold; color: #ff0000" data-toggle="tooltip" data-original-title="Delete recorded video" onclick="deleteRecordedVideo($(this), ${row[0]})"></i>`;
                } else {
                    // We will only show red dot in HTML, for classes which have not expired. Otherwise it can confuse users that a live class is going on.
                    if (row[8]) {
                        html_recording_and_delete_button = `&nbsp;&nbsp;<i class="fa fa-circle" style="font-weight: bold; color: red" data-toggle="tooltip" data-original-title="${row[10] === 1 ? "Screen recording" : "Camera recording"} is enabled for this schedule"></i>`;
                    }
                }
            }
            if (row[8]) {
                schedule_action_btn = `
                    <button class="btn btn-sm btn-primary" type="button" onclick="openScheduledClass(${row[0]}, ${row[10]})">
                        <i class="fa fa-dot-circle-o"></i> <span>Start Now</span>
                    </button>`
            } else {
                schedule_action_btn = `
                    <button class="btn btn-sm btn-success" type="button" onclick="getAttendeeStudentData(${row[0]}, '${row[1]}')">
                        <i class="fa fa-users"></i> <span>Attendees Details</span>
                    </button>`
            }
            html += `
                <tr>
                    <td>${idx + 1 + (page_id - 1) * 20}</td>
                    <td style="padding-top:25px;">
                        <b>${row[1]}</b><span>${html_recording_and_delete_button}</span>
                        <p>(${row[9]})</p>
                    </td>
                    <td>${showFormattedDate(row[2], true)}</td>
                    <td>${row[3] ? row[3] + (" minute" + (row[3] <= 1 ? "" : "s")) : '-'}</td>
                    <td>${row[4] ? row[4] : '-'}</td>
                    <td>
                        <div>${showFormattedDate(row[5])}</div>
                        <div class="small text-muted">${getTimeDifference(row[5])}</div>
                    </td>
                    <td>
                        ${schedule_action_btn}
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

function getAttendeeStudentData(live_class_schedule_id, lecture_name){
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_attendee_students_data',
        live_class_schedule_id: live_class_schedule_id
    }
    $.post(url, request_ds, function(response){
        if (response.status){
            let attendees_data = response.result.data;
            let html = "";
            if (attendees_data.length){
                html = generateAttendeeStudentsTableHtml(attendees_data);
            } else {
                html = "No record available";
            }

            $('#modal_student_details .modal-body .container').html(html);
            $('#modal_student_details .modal-title').html(`Lecture Name: ${lecture_name}`);
            $('#modal_student_details').modal();
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(){
        alert("Server side error");
    })
}

function generateAttendeeStudentsTableHtml(attendees_data) {
    let table_html = ``;
    $.each(attendees_data, function (index, attendee) {
        let joining_time = (new Date(getStandardDate(attendee[2]))).toLocaleTimeString([], {hour: 'numeric', minute: 'numeric', hour12: true});
        table_html += `
            <tr>
                <td>${index + 1}</td>
                <td>${attendee[0]}</td>
                <td>${attendee[1]}</td>
                <td>${joining_time}</td>
            </tr>`;
    });
    table_html = `
        <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
            <thead class="thead-light">
                <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Joining Time</th>
                </tr>
            </thead>
            <tbody>${table_html}</tbody>
        </table>`;
    return table_html;
}

function deleteRecordedVideo(element, schedule_id){
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'delete_recorded_class',
        live_class_schedule_id: schedule_id
    }
    $.post(url, request_ds, function(response){
        if (response.status){
            element.parent().fadeOut("normal", function() {
                this.remove();
            });
            generateAlert(true, response.msg)
        } else {
            generateAlert(false, response.msg)
        }
    }).fail(function () {
        alert("Server side error");
    })
}


function directGoLive() {
    let form_node = $("#card_live_classes form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    let user_batch_id = form_node.find("select[name='user_batch']").val();
    let lecture_name = form_node.find("input[name='lecture_name']").val().trim();
    let recording_enabled = form_node.find("input[name='checkbox_enable_recording']").is(':checked');
    let recording_type = form_node.find("input[name='recording_type']:checked").val();
    openLiveClass(false, null, user_batch_id, lecture_name, recording_enabled, recording_type);
}

function showScreenSharingInstructionsModal() {
    $('#screen_recording_info_modal .modal-footer').hide();
    $('#screen_recording_info_modal').modal("show");
}

function openScheduledClass(live_class_schedule_id, recording_type) {
    if (recording_type === 1) {
        let start_btn_html = `<button class="btn btn-success" type="button" data-dismiss="modal" onclick="openLiveClass(${true}, ${live_class_schedule_id});"> Start </button>`;
        $('#screen_recording_info_modal .modal-footer').html(start_btn_html).show();
        $('#screen_recording_info_modal').modal("show");
    } else{
        openLiveClass(true, live_class_schedule_id);
    }
}

function openLiveClass(opening_prescheduled = false, live_class_schedule_id = null, user_batch_id = null, lecture_name = null, recording_enabled = null, recording_type = null) {
    // If we are opening pre-scheduled classes, i.e. "opening_prescheduled" is "true", the only key that matters is "live_class_schedule_id"
    // Hence everything else apart from that case is written in "else" block of first "if"
    let request_ds = {
        action: 'get_live_class_url'
    }
    if (opening_prescheduled) {
        if (!live_class_schedule_id) {
            alert("live_class_schedule_id cannot be null for scheduled meetings");
            throw "JS Error";
        }
        request_ds['live_class_schedule_id'] = live_class_schedule_id;
    } else {
        // All cases coming here implies they are for direct go live scenarios
        request_ds['lecture_name'] = lecture_name;
        request_ds['user_batch_id'] = user_batch_id;
        if (recording_enabled) {
            // This is an optional argument in back-end, and decision is made according to its presence. Hence we add it conditionally.
            request_ds['recording_enabled'] = 1;
            request_ds['recording_type'] = recording_type;
        }
    }
    // If the window was opened inside the WebView, then it should be passed in the request, so that correct response data-structure can be obtained as per the requirement.
    if (IS_ANDROID_WEBVIEW) {
        // Also checking if the necessary interface exists to start the Zoom meeting from WebView. Otherwise if the developer has not implemented it, there is no point to do an API call as well.
        if (typeof Android === "undefined" || typeof Android.webViewInterfaceCallback !== "function") {
            return alert("Required function interface to start the meeting not found.");
        }
        request_ds['is_android_webview'] = true;
    }

    // Start load animation
    let toggle_animation_card_id = opening_prescheduled ? 'card_scheduled_classes' : 'card_live_classes';
    toggleLoadAnimation(document.getElementById(toggle_animation_card_id), "on");

    let url = "/wl_admin/live_classes";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            if (!opening_prescheduled) {
                // When we were not opening a pre-scheduled class, this implies that we were directly going live, and hence we should update the scheduled classes card as well.
                showUpdateScheduledClassesCard();
            }
            if (IS_ANDROID_WEBVIEW) {
                let data = resp.result.data;
                let web_view_interface_data = {
                    'live_class_schedule_id': data['live_class_schedule_id'],
                    'zoom_meeting_id': data['zoom_meeting_id'],
                    'zoom_account_email': data['zoom_account_email'],
                    'zoom_account_password': data['zoom_account_password'],
                    'host_ping_duration_second': data['host_ping_duration_second']
                }
                Android.webViewInterfaceCallback(JSON.stringify(web_view_interface_data));
            } else {
                window.open(resp.result.data, '_blank');
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        toggleLoadAnimation(document.getElementById(toggle_animation_card_id), "off");
    });
}

function scheduleForLaterSubmitBtnHandler(btn_node) {
    let form_node = $("#card_live_classes form");
    if (!form_node[0].checkValidity()) {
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
    if (form_node.find("input[name='checkbox_enable_recording']").is(':checked')) {
        // This is an optional argument in back-end, and decision is made according to its presence. Hence we add it conditionally.
        request_ds['recording_enabled'] = 1;
        request_ds['recording_type'] = form_node.find("input[name='recording_type']:checked").val();
    }

    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            showUpdateScheduledClassesCard();
            // This is a special case in which we are enabling button only for success cases,
            // as this API call has a very small rate-limit.
            $(btn_node).prop("disabled", false);
            // Empty the pre-filled fields
            form_node.find("input[name='lecture_name']").val("");
            form_node.find("select[name='user_batch']")[0].selectedIndex = -1;
            form_node.find("input[name='schedule_date']").val("");
            form_node.find("input[name='duration_minutes']").val("");
            form_node.find("input[name='checkbox_schedule_for_later']").click();
            // If recording was enabled then, click to disable it, as the default state should be off
            if (form_node.find("input[name='checkbox_enable_recording']").is(':checked')) {
                form_node.find("input[name='checkbox_enable_recording']").click();
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        // Enable the button after API call
        $(btn_node).prop("disabled", false);
    });
}

function scheduleForLaterCheckboxHandler(event) {
    if (event.target.checked) {
        $("#row_checkbox_schedule_for_later").removeClass("mb-0");  // Show standard padding at bottom
        $(".schedule_later_items input").prop('required', true);
        $("#btn_live_class").fadeOut(200, function () {
            $(".schedule_later_items").fadeIn();
        });
    } else {
        $("#row_checkbox_schedule_for_later").addClass("mb-0");     // Remove extra padding at bottom which gets shown when switch is not enabed
        $(".schedule_later_items input").prop('required', false);
        $(".schedule_later_items").fadeOut(200, function () {
            $("#btn_live_class").fadeIn();
        })
    }
}

function playLiveClassRecordedVideo(html_play_button_node, live_class_schedule_id, encoded_lecture_name) {
    function updatePlayerHTML(api_response_data) {
        let lecture_name = decodeStringToObject(encoded_lecture_name);
        let html = `
            <video>
                <source src="${api_response_data.temp_link}" type="video/${api_response_data.container_format}" />
            </video>`;
        $("#video_player_modal .modal-title").html(lecture_name);
        $("#video_player_modal .modal-body").html(html);
        VIDEO_PLAYER_INSTANCE = new Plyr($("#video_player_modal video")[0], {
            'title': lecture_name,
            'duration': api_response_data.duration_seconds
        });
        // If its being opened in mobile view ("xs" and "sm"), then enable video in full screen because the modal doesn't scales properly in mobile view
        // Also it makes more sense to open video in full screen mobile view compared to desktop view
        const screen_width = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
        if(screen_width <= 768) {
            // We need to explicitly make the modal width 100% otherwise full-screen doesn't occupies the full-width inside Android WebView
            $("#video_player_modal .modal-dialog").css("max-width", "100%");
            // Trigger full-screen by default
            VIDEO_PLAYER_INSTANCE.fullscreen.enter();
            // Add event listener on "VIDEO_PLAYER_INSTANCE" to also hide the modal when exiting full screen
            VIDEO_PLAYER_INSTANCE.on("exitfullscreen", function() {
                $('#video_player_modal').modal("hide");
            });
        } else {
            // For desktop view, we open the video first in modal and then user can choose to go full screen, which is an optimal experience given the large screen size.
            // Adding a 60% width to modal allows proper sizing of the modal. It was arrived after experimenting with Plyr JS as well.
            $("#video_player_modal .modal-dialog").css("max-width", "60%");
        }
        $('#video_player_modal').modal("show");
    }
    // Start load animation
    toggleLoadAnimation(document.getElementById("card_scheduled_classes"), "on");

    let api_response_cache_attribute_name = "video-data-response-cache";
    let api_response_encoded_data = $(html_play_button_node).attr(api_response_cache_attribute_name);
    if (api_response_encoded_data) {
        updatePlayerHTML(decodeStringToObject(api_response_encoded_data));
        toggleLoadAnimation(document.getElementById("card_scheduled_classes"), "off");
    } else {
        // Make API call and get data
        let url = "/wl_admin/live_classes";
        let request_ds = {
            action: 'get_dropbox_recorded_video_data',
            live_class_schedule_id: live_class_schedule_id
        }
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                let data = resp.result.data;
                // Add API response to the HTML node so that it can be cached response can be used to reduce API call
                $(html_play_button_node).attr(api_response_cache_attribute_name, encodeDataToString(data));
                // Update video player in HTML
                updatePlayerHTML(data);
            } else {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        }).always(function () {
            toggleLoadAnimation(document.getElementById("card_scheduled_classes"), "off");
        });;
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

function showFormattedDate(date, include_time = false) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = getStandardDate(date);
    let options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    if (include_time) {
        Object.assign(options, { hour: 'numeric', minute: 'numeric', hour12: true });
    }
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    date = getStandardDate(date);
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    let unit_val = 0;
    if (difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's' : ''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's' : ''} ago`;
    }
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    let diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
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

function encodeDataToString(custom_object) {
    let json_str = JSON.stringify(custom_object);
    // We need to escape the UTF-8 sequences as "btoa" only deals with ASCII
    return btoa(unescape(encodeURIComponent(json_str)));
}

function decodeStringToObject(str) {
    let json_str = decodeURIComponent(escape(atob(str)));
    return JSON.parse(json_str);
}

function selectRecordingType() {
    let element = $("#select_recording_type");
    if ($("input[name='checkbox_enable_recording']").is(':checked')) {
        element.find("input").prop('required', true);
        element.show();
    }  else {
        element.find("input").prop('required', false);
        element.hide();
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

//############################## EVENT LISTENER FUNCTIONS #############################################

// Attach event listener to destroy video player instance when modal is getting closed
$('#video_player_modal').on('hide.bs.modal', function (e) {
    VIDEO_PLAYER_INSTANCE.destroy();
    $("#video_player_modal .modal-body").html("");
})
