"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC * 60;
const CONST_HOUR = CONST_MIN * 60;
const CONST_DAY = CONST_HOUR * 24;
const SCREEN_WIDTH = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
// For iOS mWeb, the cookie value will be '2'. 
// Setting it to null to distinguish between iOS mobile web and iOS/android app cases.
const COOKIE_FOR_IPHONE = getCookie("pextn") === '1' || getCookie("pextn") === '3' ? '1' : null;

let TEMP_DROPBOX_UPLOAD_CONFIG = null;
let LANGUAGE_JSON = null;
let LCCO_BASE_PRICE = 0;
let INTERNATIONAL_CURRENCY = false;
let CURRENCY_SYMBOL = '₹';
let CHECK_YOUTUBE_LIVE_STREAM_ENABLED = false;
let CHECK_RECORDING_FEATURE_ENABLED = false;
let NETWORK_GRAPH = null;
let CHECK_MULTI_RES_VIDEO_FEATURE_ENABLED = false;
let EXCEL_DATA = []; // store data globally for download

$('body').on('website_feature_loaded', function() {
    init();
});

function init() {
    CURRENCY_SYMBOL = getCurrencySymbol();
    INTERNATIONAL_CURRENCY = CURRENCY_SYMBOL === '₹'? false : true;
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        let lang_map = {};
        LANGUAGE_JSON = json_data;
        for(let key in json_data) {
            if (!INTERNATIONAL_CURRENCY || (INTERNATIONAL_CURRENCY & checkInternationalLanguages(json_data[key]['lang_code']))) {
                lang_map[key] = json_data[key]['fullname'];
            }
        }
        resetExistingCoursesFilters();
        showScheduleNewClassCard();
        updateLanguage(lang_map);
    });
    $("input[name=start_date], input[name=end_date]").prop('min', `${new Date().toISOString().split('T')[0]}`);
    if(SCREEN_WIDTH >= 768) {
        // We explicitly need to make the modal width 80% for WebView
        $("#modal_existing_classes_in_selected_course .modal-lg").css("max-width", "80%");
    }
    $('.currency_box').text(CURRENCY_SYMBOL);

    // Initialize the carousel
    $('.carousel').carousel(); 
    // Start auto-scrolling
    setInterval(function() {
        $('.carousel').carousel('next');
    }, 4000);  // Set the interval for auto-scrolling in milliseconds

    if (COOKIE_FOR_IPHONE !== null) {
        // If opened in iPhone, then we are explicitly triggering the window's 'onfocus' function to refresh the live class courses modal once the meeting ends.
        window.addEventListener('message', (e) => {
            if (e.data.if_action === 'live_class_ended') {
                const event = new FocusEvent('focus');
                window.dispatchEvent(event);
            }
        })

        // If opened in iPhone, then we will override the window's alert function and send event to React to open the alert dialog.
        window.alert = (msg) => {
            let msg_parent = {
                'if_action': 'open_alert_dialog',
                'if_data': msg
            }
            parent.postMessage(msg_parent, "*");
        }

        // Adding class on parent to apply the necessary css on the it's targeted child if opened in iPhone.
        $('#card_live_classes, #table_scheduled_classes, #table_existing_classes, #form_create_live_class_course').addClass('opened_in_iphone');
        let msg_parent = {
            'if_action': 'page_loaded_live_class'
        }
        parent.postMessage(msg_parent, "*");
    }
}

function fileValidation(element) {
    let file = element.files;
    // Check if any file is selected
    if (file.length > 0) {
        let file_extension = file.item(0).name.split('.').pop();
        let accepted_extensions = ['jpg', 'jpeg', 'png'];
        if(!accepted_extensions.includes(file_extension)) {
            alert("Invalid File. Please select a JPG or PNG File!");
            $(element).val('');
            return false;
        }
    }
    return true;
}

function getComparableDate(date, time=false) {
    date = new Date(date);
    let comparable_date = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    if (time) {
        comparable_date += `T${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    }
    return (comparable_date);
}

function addMaxParticipantOptions() {
    let max_participant_allowed_html = ""
    let max_participant_allowed = $('#card_live_classes').data('max_participant_allowed');
    if ($('#card_live_classes').data('max_participant_allowed').length > 1) {
        let options_html = '<option value="">Select Max Participants</option>';
        if ($('#card_live_classes').data('max_participant_allowed')) {
            $('#card_live_classes').data('max_participant_allowed').forEach((element) => {
                options_html += `<option ${$('#card_live_classes').data('max_participant_allowed').length == 1 ? 'selected': ''} value="${element}">${element}</option>`;
            })
        }
        max_participant_allowed_html = `<select class="form-control" name="max_participant_allowed" onchange=updateMessagingMaxParticipants() required>${options_html}</select>
        <div class="small field_name_help_text text-muted mt-1">The maximum of <span id="total_participants_count">${max_participant_allowed.at(-1)}</span> participants is allowed in the live class.</div>`;
    } else {
        max_participant_allowed_html = `
        <input type="text" class="form-control" name="max_participant_allowed" value="${max_participant_allowed[0]}" disabled>
        <div class="small field_name_help_text text-muted mt-1">The maximum of ${max_participant_allowed[0]} participants is allowed in the live class.</div>`;
    }
    $('.max_participant_allowed_input_container:last').html(max_participant_allowed_html);
}

function updateMessagingMaxParticipants() {
    $('#total_participants_count').html($('select[name="max_participant_allowed"]').val());
}

function showScheduleNewClassCard() {
        // Update the user batch dropdown
    updateNextTaxonomyDropdownLevels("new_course_target", -1, null);
    // Check if youtube lve stream enabled has to be shown in UI, then show the card accordingly
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'check_live_class_enabled_features'
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let data = resp.result.data;
            if ('ft_allow_youtube_livestreaming' in data) {
                CHECK_YOUTUBE_LIVE_STREAM_ENABLED = true;
            } else {
                $('#checkbox_enable_live_stream').remove();
            }
            if ('ft_allow_live_class_recording' in data) {
                CHECK_RECORDING_FEATURE_ENABLED = true;
                $('.row_checkbox_recording_enabled').show();
            }
            if ('ft_allow_multi_res_video' in data) {
                CHECK_MULTI_RES_VIDEO_FEATURE_ENABLED = true;
            }
            if ('live_class_subscription_expiry_date' in data) {
                $('#live_class_feature_expiry_date').html(showFormattedDate(data['live_class_subscription_expiry_date']));
                $('#participants_count').html(data['ft_paid_zoom_account_live_class'])
                if (('sales_executive_detail' in data)) {
                    $('#sales_representaive_detail').html(`Connect with our sales representative, ${data['sales_executive_detail'].user_name} at <a href="tel:${data['sales_executive_detail'].phone_number}" style="text-decoration:none;">${data['sales_executive_detail'].phone_number}</a>, to renew your Live Class subscription.`)
                } else {
                    $('#sales_representaive_detail').html(`Connect with Customer Support via call on <a href="tel:0522-3514751" style="text-decoration:none;">0522-3514751</a> or WhatsApp on <a href="https://wa.me/+916393209453" style="text-decoration:none;">+91-6393209453</a> for assistance.`)
                }
                $('#feature_expiry_alert_ribbon').show();
            }
            $("#card_live_classes").fadeIn();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function getFormattedDateForDateInput(date = null) {
    // Function used to convert date into input date field format.
    if (date) {
        date = new Date(date);
    } else {
        // Empty date will considered as a current date
        date = new Date();
    }

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}T${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`
}

function toggleScheduleLiveClassCalender(event, view_month='') {
    if (event === 'calendar_view') {
        $("#card_live_class_course_calender").show();
        let calendar_element = document.getElementById('calendar');
        let load_animation_node = $('#card_live_class_course_calender .card-body');
        let user_access_level = null;
        let calendar = new FullCalendar.Calendar(calendar_element, {
            initialView: 'dayGridMonth',
            headerToolbar: {
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,dayGridWeek,dayGridDay'
            },
            buttonText: {
                today: 'Today',
                dayGridMonth: 'Month',
                dayGridWeek: 'Week',
                dayGridDay: 'Day'
            },
            loading: function( isLoading, view ) {
                if(isLoading) {
                    toggleLoadAnimation(load_animation_node, 'on');
                } else {
                    toggleLoadAnimation(load_animation_node, 'off');
                }
            },
            events: function(info, successCallback) {
                let url = "/wl_admin/live_classes";
                let request_ds = {
                    action: 'get_scheduled_classes_for_calendar_view',
                    start_date: info.startStr,
                    end_date: info.endStr
                }
                $.post(url, request_ds, function(response){
                    if (response.status){
                        user_access_level = response.result.user.level;
                        successCallback(response.result.data.scheduled_live_classes_data)
                    }
                });
            },
            eventClick: function(info) {
                let subjects_data = JSON.parse(info.event._def.extendedProps.description).subjects;
                let html_btn_schedule_action = '';
                let html_btn_network_data = '';
                let html_btn_recording_action = '';
                if (!info.event._def.extendedProps.live_stream_id && info.event._def.extendedProps.is_schedule_active) {
                    $('#calendar_view_class_details_modal .modal-body .container div[role="alert"]').show();
                    html_btn_schedule_action = `
                        <button class="btn btn-sm btn-primary disable_button_on_edit_calendar_view" type="button" onclick="openLiveClass(${true}, ${info.event._def.extendedProps.slc_id}, ${info.event._def.extendedProps.course_id}, '${encodeDataToString(info.event._def.title)}', ${null}, ${info.event._def.extendedProps.max_participants_allowed})">
                            <i class="fa fa-dot-circle-o"></i> <span>Start Now</span>
                        </button>
                        <button class="btn btn-sm btn-success disable_button_on_edit_calendar_view" type="button" onclick="copyCourseShareURLOrLiveClassShareUrl(null, ${info.event._def.extendedProps.slc_id})" data-toggle="tooltip" data-placement="top" data-original-title="Copy live class share URL">
                            <i class="fa fa-share-alt"></i>
                        </button>`;
                } else {
                    if (!info.event._def.extendedProps.live_stream_id) {
                        $('#calendar_view_class_details_modal .modal-body .container div[role="alert"]').hide();
                        if (info.event._def.extendedProps.last_ping_from_host) {
                            html_btn_schedule_action = `
                                <button class="btn btn-sm btn-primary disable_button_on_edit_calendar_view" type="button" onclick="getAttendeeStudentData(${info.event._def.extendedProps.slc_id}, '${encodeDataToString(info.event._def.title)}', true)" data-toggle="tooltip" data-placement="top" data-original-title="Attendees Details">
                                    <svg width="18px" height="18px" viewBox="0 0 28 28" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" fill="#ffffff" stroke="#ffffff"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <!-- Uploaded to: SVG Repo, www.svgrepo.com, Generator: SVG Repo Mixer Tools --> <title>ic_fluent_people_community_28_filled</title> <desc>Created with Sketch.</desc> <g id="🔍-Product-Icons" stroke="none" stroke-width="1" fill="none" fill-rule="evenodd"> <g id="ic_fluent_people_community_28_filled" fill="#ffffff" fill-rule="nonzero"> <path d="M17.75,18 C18.7164983,18 19.5,18.7835017 19.5,19.75 L19.5,21.7519766 L19.4921156,21.8604403 C19.1813607,23.9866441 17.2715225,25.0090369 14.0667905,25.0090369 C10.8736123,25.0090369 8.93330141,23.9983408 8.51446278,21.8965776 L8.5,21.75 L8.5,19.75 C8.5,18.7835017 9.28350169,18 10.25,18 L17.75,18 Z M18.2439108,11.9999135 L24.25,12 C25.2164983,12 26,12.7835017 26,13.75 L26,15.7519766 L25.9921156,15.8604403 C25.6813607,17.9866441 23.7715225,19.0090369 20.5667905,19.0090369 L20.3985759,19.007437 C20.0900029,17.9045277 19.1110503,17.0815935 17.9288034,17.0057197 L17.75,17 L16.8277704,17.0007255 C17.8477843,16.1757619 18.5,14.9140475 18.5,13.5 C18.5,12.9740145 18.4097576,12.4691063 18.2439108,11.9999135 Z M3.75,12 L9.75608915,11.9999135 C9.59024243,12.4691063 9.5,12.9740145 9.5,13.5 C9.5,14.8308682 10.0777413,16.0267978 10.996103,16.8506678 L11.1722296,17.0007255 L10.25,17 C8.9877951,17 7.92420242,17.85036 7.60086562,19.0094363 L7.5667905,19.0090369 C4.37361228,19.0090369 2.43330141,17.9983408 2.01446278,15.8965776 L2,15.75 L2,13.75 C2,12.7835017 2.78350169,12 3.75,12 Z M14,10 C15.9329966,10 17.5,11.5670034 17.5,13.5 C17.5,15.4329966 15.9329966,17 14,17 C12.0670034,17 10.5,15.4329966 10.5,13.5 C10.5,11.5670034 12.0670034,10 14,10 Z M20.5,4 C22.4329966,4 24,5.56700338 24,7.5 C24,9.43299662 22.4329966,11 20.5,11 C18.5670034,11 17,9.43299662 17,7.5 C17,5.56700338 18.5670034,4 20.5,4 Z M7.5,4 C9.43299662,4 11,5.56700338 11,7.5 C11,9.43299662 9.43299662,11 7.5,11 C5.56700338,11 4,9.43299662 4,7.5 C4,5.56700338 5.56700338,4 7.5,4 Z" id="🎨-Color"> </path> </g> </g> </g></svg>
                                </button>`;
                            html_btn_network_data = `
                                <button class="btn btn-sm btn-primary disable_button_on_edit_calendar_view" type="button" onclick="getScheduledLiveClassNetworkData(this, ${info.event._def.extendedProps.slc_id}, '${encodeDataToString(info.event._def.title)}', '${encodeDataToString(info.event._def.extendedProps.last_ping_from_host)}', true)" data-toggle="tooltip" data-placement="top" data-original-title="Network Data">
                                    <i class="fa fa-signal"></i>
                                </button>`;
                        }
                    }
                    // Show upload or video play button after scheduled time + duration passed for live stream
                    if (!info.event._def.extendedProps.live_stream_id  || (info.event._def.extendedProps.live_stream_id && (new Date() >= new Date((new Date(info.event.start)).getTime() + info.event._def.extendedProps.duration_minutes*60000)))) {
                        let html_btn_recording = `<i class="fa fa-plus-circle" style="cursor: pointer; font-weight: bold; color: #4dbd74;" onclick="showUploadLiveClassRecordingModal(${info.event._def.extendedProps.slc_id}, '${encodeDataToString(info.event._def.title)}')"></i>`;
                        if (info.event._def.extendedProps.dropbox_video_available) {
                            let delete_button_html = user_access_level !== 10 ? `&nbsp;&nbsp;<i class="fa fa-lg fa-trash-o" style="cursor: pointer; font-weight: bold; color: #ff0000" onclick="deleteRecordedVideo($(this), ${info.event._def.extendedProps.slc_id})"></i>` : '';
                            html_btn_recording = `
                                <i class="fa fa-lg fa-play-circle" style="cursor: pointer; font-weight: bold; color: #2196f3" data-toggle="tooltip" data-original-title="Play recorded video" onclick="playLiveClassRecordedVideo(this, ${info.event._def.extendedProps.slc_id}, '${encodeDataToString(info.event._def.title)}')"></i>
                                ${delete_button_html}`;
                        }
                        html_btn_recording_action = `
                            <div class="row" style="margin-top: 20px;">
                                <div class="col-md-6 event_head">Recording</div>
                                <div class="col-md-6" id="live_class_calender_view_recording_buttons"><span>${html_btn_recording}</span></div>
                            </div>`;
                    }
                }
                let max_participant_allowed = $('#card_live_classes').data('max_participant_allowed');
                let html = `
                    <div class="row" style="margin-top: 10px;">
                        <div class="col-md-6 event_head">Course Name</div>
                        <div class="col-md-6">${info.event._def.extendedProps.course_name}</div>
                    </div>
                    <div class="row" style="margin-top: 20px;">
                        <div class="col-md-6 event_head">Duration (In minutes)</div>
                        <div class="col-md-6">
                            <input class="form-control live_class_duration" type="number" name="live_class_duration" value="${info.event._def.extendedProps.duration_minutes}" min="1" max='1800' required disabled>
                        </div>
                    </div>                    
                    <div class="row" style="margin-top: 20px;">
                        <div class="col-md-6 event_head">Subject (Teacher)</div>
                        <div class="col-md-6"><span class="live_class_subjects">${info.event._def.extendedProps.subject_id ? subjects_data[info.event._def.extendedProps.subject_id][0] + '<br> (' + subjects_data[info.event._def.extendedProps.subject_id][1] + ')' : '-'}</span></div>
                    </div>
                    ${html_btn_recording_action}
                    <div class="row" style="margin-top: 20px;">
                        <div class="col-md-6 event_head">Is Free</div>
                        <div class="col-md-6"><input class="check_isfree" type="checkbox" value="1" ${info.event._def.extendedProps.is_free ? "checked" : ""} disabled></div>
                    </div>
                    <div class="row" style="margin-top: 20px;">
                        <div class="col-md-6 event_head ">Start Date</div>
                        <div class="col-md-6"><div class="live_class_scheduled_date">${showFormattedDate(new Date(info.event.start).toUTCString(), true)}</div></div>
                    </div>
                    <div class="row" style="margin-top: 20px;">
                        <div class="col-md-6 event_head">Date Created</div>
                        <div class="col-md-6">
                            ${showFormattedDate(info.event._def.extendedProps.date_created, false)}
                            <div class="small text-muted">${getTimeDifference(info.event._def.extendedProps.date_created)}</div>
                        </div>
                    </div>
                    ${max_participant_allowed.length  > 0 ? `
                        <div class="row" style="margin-top: 20px;">
                            <div class="col-md-6 event_head">Max Participants Allowed</div>
                            <div class="col-md-6" id="modal_max_participants_allowed_container">
                                <input type="text" value="${info.event._def.extendedProps.max_participants_allowed}" class="form-control" name="max_participants_allowed" disabled>
                            </div>
                        </div>` : ''
                    }
                    <input type="submit" style="display: none;">`;

                let is_date_editable = false;
                let current_date = new Date();
                if (new Date(current_date.setHours(current_date.getHours() + 1)) <= new Date(info.event.start)) {
                    is_date_editable = true;
                }
                html_btn_schedule_action += html_btn_network_data
                html_btn_schedule_action += `
                    <button class="btn btn-sm btn-warning edit_live_class_details" type="button" onclick="editLiveClassByCalendarView('${info.event._def.extendedProps.course_start_date}', '${info.event._def.extendedProps.course_end_date}', '${new Date(info.event.start).toUTCString()}', ${is_date_editable}, '${info.event._def.extendedProps.subject_id}', '${encodeDataToString(subjects_data)}', ${user_access_level})" data-toggle="tooltip" data-placement="top" data-original-title="Edit Live Class details">
                        <i class="fa fa-pencil"></i>
                    </button>
                    <button class="btn btn-sm btn-success save_live_class_details" type="button" onclick="saveEditedLiveClassDetailsByCalendarView(this, ${info.event._def.extendedProps.slc_id}, '${info.event._def.title}', '${info.event.start}', ${info.event._def.extendedProps.course_id})" data-toggle="tooltip" data-placement="top" data-original-title="Save edited live class details" style="display: none;">
                        <i class="fa fa-save"></i>
                    </button>`;
                $('#calendar_view_class_details_modal .modal-body .container form').html(html);
                $('#calendar_view_class_details_modal .card-footer').html(html_btn_schedule_action);
                $('#calendar_view_class_details_modal .modal-title').html(info.event._def.title);
                $('#calendar_view_class_details_modal').modal();
                window.onfocus = function () {
                    calendar.refetchEvents();
                };
            },
            dateClick: function(info) {
                if (getComparableDate(info.date) < getComparableDate(new Date())) {
                    // Prevent selecting past dates
                    return;
                }
                let info_date = new Date(info.date);
                let scheduling_date = `${info_date.getFullYear()}-${(info_date.getMonth() + 1).toString().padStart(2, '0')}-${info_date.getDate().toString().padStart(2, '0')}T${info_date.getHours().toString().padStart(2, '0')}:${info_date.getMinutes().toString().padStart(2, '0')}:${info_date.getSeconds().toString().padStart(2, '0')}`;
                let url = "/wl_admin/live_classes";
                let request_ds = {
                    action: 'get_schedulable_live_class_courses',
                    scheduling_date: scheduling_date
                }
                let option_html = `<option value="" disabled selected>Select Course</option>`;
                let course_data = '';
                let formatted_current_date = getFormattedDateForDateInput();
                toggleLoadAnimation(load_animation_node, 'on');
                $.post(url, request_ds, function(response){
                    if (response.status){
                        $.each(response.result.data, function (id, course_data) {
                            option_html += `<option value="${id}">${course_data[0]}</option>`;
                        });
                        course_data = encodeDataToString(response.result.data)
                    }
                }).then(function () {
                    let max_participant_allowed_html = "";
                    let max_participant_allowed = $('#card_live_classes').data('max_participant_allowed');
                    if ($('#card_live_classes').data('max_participant_allowed').length > 1) {
                        let options_html = '<option value="">Select Max Participants</option>';
                        $('#card_live_classes').data('max_participant_allowed').forEach((element) => {
                            options_html += `<option ${$('#card_live_classes').data('max_participant_allowed').length == 1 ? 'selected': ''} value="${element}">${element}</option>`;
                        }) 
                        max_participant_allowed_html = `<select class="form-control" name="max_participant_allowed" onchange=updateMessagingMaxParticipants() required>${options_html}</select>
                        <div class="small field_name_help_text text-muted mt-1">The maximum of <span id="total_participants_count">${max_participant_allowed.at(-1)}</span> participants is allowed in the live class.</div>`;                       
                    } else {
                        max_participant_allowed_html = `
                        <input type="text" class="form-control" name="max_participant_allowed" value="${max_participant_allowed}" disabled>
                        <div class="small field_name_help_text text-muted mt-1">The maximum of ${max_participant_allowed[0]} participants is allowed in the live class.</div>`;
                    }

                    let html = `
                    <div class="row mb-1">
                        <label class="col-form-label">Course <sup class="red">*</sup></label>
                        <select class="form-control" name="course_id" onchange="onSelectCourseOperation(this.value, '${course_data}')" required>
                            ${option_html}
                        </select>
                    </div>
                    <div class="row mb-1">
                        <label class="col-form-label">Class Name <sup class="red">*</sup></label>
                        <input class="form-control" type="text" name="lecture_name" minlength="4" required="">
                    </div>
                    
                     
                    ${ CHECK_RECORDING_FEATURE_ENABLED ? `
                        <div class="row mb-1 row_checkbox_recording_enabled">
                            <label class="col-md-5 pl-0 col-form-label">Enable Auto Recording <sup class="optional">optional</sup></label>
                            <div class="col mt-1">
                                <label class="switch-sm switch-label switch-pill switch-primary mt-1 mb-0">
                                    <input class="switch-input" type="checkbox" name="checkbox_enable_recording">
                                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                                </label>
                                <div class="small field_name_help_text text-muted">You can also start recording anytime within the class.</div>
                            </div>
                        </div>` : ''}
                    <div class="row mb-1 repeat_schedule_class">
                        <label class="col-md-5 pl-0 col-form-label">Repeat Weekly <sup class="optional">optional</sup></label>
                        <div class="col mt-1">
                            <label class="switch-sm switch-label switch-pill switch-primary mt-1">
                                <input class="switch-input" type="checkbox" name="checkbox_enable_repeat" onchange="selectRepeatClass(this, true)">
                                <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                            </label>
                        </div>
                    </div>
                    <div class="row mb-1" id="choose_weekdays_calender_view" style="display: none;">
                        <label class="col-form-label">Days To Repeat <sup class="red">*</sup></label>
                        <select class="form-control selectpicker_calender_view show-tick select-all" multiple data-width="100%" data-done-button="true" data-container="body" data-actions-box="true">
                            <option value=0>Monday</option>
                            <option value=1>Tuesday</option>
                            <option value=2>Wednesday</option>
                            <option value=3>Thursday</option>
                            <option value=4>Friday</option>
                            <option value=5>Saturday</option>
                            <option value=6>Sunday</option>
                        </select>
                        <small class="text-muted">The classes will be scheduled as per the Start Date's time.</small>
                    </div> 
                    <div class="row mb-1">
                        <label class="col-form-label">Schedule Date <sup class="red">*</sup></label>
                        <input class="form-control iphone_date_time_css" type="datetime-local" name="schedule_date" id="schedule_date" min="${formatted_current_date}" onclick="this.showPicker && this.showPicker();" required>
                    </div>   
                    <div class="row mb-1" style="display: none;">
                        <label class="col-form-label">End Date <sup class="red">*</sup></label>
                        <input class="form-control iphone_date_time_css" type="datetime-local" name="end_date" id="end_date" min="${formatted_current_date}" onclick="this.showPicker && this.showPicker();">
                    </div> 
                    <div class="row mb-1">
                        <label class="col-form-label">Duration (Minutes) <sup class="red">*</sup></label>
                        <input class="form-control" type="number" min="1" max='1800' name="duration_minutes" required>
                    </div>
                    <div class="row mb-1" id="course_sunject" style="display: none;">
                        <label class="col-form-label">Subject <sup class="red">*</sup></label>
                        <select class="form-control" name="subject_id_calender_view" id="subject_id_calender_view">
                        </select>
                    </div>
                    ${ max_participant_allowed ? `
                        <div class="row mb-1">
                            <label class="col-form-label">Max Participants Allowed <sup class="red">*</sup></label>
                            ${max_participant_allowed_html}
                        </div>` : ''}
                    <input type="submit" hidden>`;
                    let html_btn_schedule_action = `
                    <button class="btn btn-sm btn-success schedule_later_items" type="button" onclick="scheduleNewLiveClass(this, '${info.date}')">
                        <i class="fa fa-dot-circle-o"></i>&nbsp; Schedule
                    </button>`;
                $('#calendar_view_schedule_new_class .modal-body .container form').html(html);
                initializeSelectPicker(true); 
                $('#calendar_view_schedule_new_class .card-footer').html(html_btn_schedule_action);
                $('#calendar_view_schedule_new_class .modal-title').html("Schedule New Class");
                $('#schedule_date').val(scheduling_date);
                toggleLoadAnimation(load_animation_node, 'off');
                $('#calendar_view_schedule_new_class').modal();
                }); 
            },
        });

        calendar.changeView('dayGridMonth', new Date(view_month));
        calendar.render();
        $("#card_create_new_live_class_course").hide();
        $("#card_existing_courses").hide();
    } else {
        $("#card_live_class_course_calender").hide();
        window.onfocus = null;
        // On switch to Normal view, reset calendar view html.
        $("#card_live_class_course_calender .card-body").html(`<div id='calendar'></div>`);
        $("#card_create_new_live_class_course").show();
        $("#card_existing_courses").show();
    }
}

function createNetworkGraph(network_graph_ds) {
    if (NETWORK_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        NETWORK_GRAPH.destroy();
    }

    if(!network_graph_ds['date'].length) {
        // Handler No data case
        $('#card_network_graph .canvasAreaWrapper').hide();
        $('#card_network_graph .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_network_graph').fadeIn();      // Show canvas
    $('#card_network_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#card_network_graph .no_data').hide();                  // Hide no-data message
    $('.canvasAreaWrapper canvas').prop('height', 200);             // Explicit height setting

    let ctx = $('#card_network_graph canvas');
    // Prepare chart
    NETWORK_GRAPH = new Chart(ctx, {
        responsive: true,
        type: 'line', // Change the chart type to 'line'
        data: {
            labels: network_graph_ds['date'],
            datasets: [{
                label: 'Connection Speed',
                data: network_graph_ds['connection_speed'],
                borderWidth: 1,
                borderColor: 'blue', // Set the line color
                fill: false // Ensure the area under the line is not filled
            }]
        },
        options: {
            legend: {
                onClick: (e) => e.stopPropagation()
            },
            scales: {
                yAxes: [{
                    type: 'linear',
                    display: true,
                    position: 'left',
                    scaleLabel: {
                        display: true,
                        labelString: 'Connection Speed (mb/s)',
                    }
                }],
            },
            tooltips: {
                mode: 'index',
                intersect: false,
                callbacks: {
                    label: (item, data) => {
                        return `${data.datasets[0].label}: ${item.yLabel} mb/s`;
                    }
                }
            },
        },
    });
}

function onSelectCourseOperation(course_id, course_data) {
    let selected_course_data = decodeStringToObject(course_data)[course_id];
    $('#schedule_date').prop("disabled", false);
    if (new Date(selected_course_data[2]) > new Date()) {
        $("#schedule_date, #end_date").attr("min", selected_course_data[2].split(" ")[0]+ "T00:00");
    }
    $("#schedule_date, #end_date").attr("max", selected_course_data[3].split(" ")[0]+ "T23:59");
    let subjects =  JSON.parse(selected_course_data[1]).subjects;
    if (subjects && Object.keys(subjects).length) {
        let option_html = '<option value="" disabled="" selected="">Select Subject</option>';
        $.each(subjects, function (id, subject_data) {
            option_html += `<option value="${id}">${subject_data[0]} - (${subject_data[0]})</option>`;
        });
        $("#subject_id_calender_view").html(option_html);
        $('#subject_id_calender_view').prop("required", true);
        $("#course_sunject").show();
    } else {
        let option_html = '<option value="" disabled="" selected="">Select Subject</option>';
        $("#subject_id_calender_view").html(option_html);
        $('#subject_id_calender_view').prop("required", false);
        $("#course_sunject").hide();
    }
}

function scheduleNewLiveClass(btn_node, get_current_date) {
    let form_node = $("#calendar_view_schedule_new_class form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    // Prevent user from scheduling the live class before current time
    let [start_date, today_date] = [new Date($("input[name='schedule_date']").val()), new Date()];
    // Reset seconds and miliseconds to 0 for allow to schedule live class in current time
    start_date.setSeconds(0);
    start_date.setMilliseconds(0);
    today_date.setSeconds(0);
    today_date.setMilliseconds(0);
    let course_id = parseInt(form_node.find("select[name='course_id']").val());
    let total_schedule_live_classes_count = 0;

    if (start_date.getTime() < today_date.getTime()) {
        return alert("You can't schedule a live class for a time that has already passed.");
    }
    if ($('.repeat_schedule_class input').prop('checked')) {
        if (new Date($('#end_date').val()) < start_date) {
            return alert("The end date cannot precede the start date.");
        }
    }

    // Create individual form data DS
    let current_live_classes_form_data = {
        lecture_name: form_node.find("input[name='lecture_name']").val().trim(),
        schedule_date: getFormattedDateWithTimezoneOffset(form_node.find("input[name='schedule_date']").val()),
        duration_minutes: form_node.find("input[name='duration_minutes']").val()
    };
    // These are optional arguments in the back-end, and decision is made according to its presence. Thus are conditionally included
    if (form_node.find("input[name='checkbox_enable_recording']").is(':checked')) {
        current_live_classes_form_data['recording_enabled'] = 1;
        current_live_classes_form_data['recording_type'] = form_node.find("input[name='recording_type']:checked").val();
    }
    if (form_node.find("select[name='subject_id_calender_view']").val()) {
        current_live_classes_form_data['subject_id'] = form_node.find("select[name='subject_id_calender_view']").val();
    }
    if (form_node.find("input[name='checkbox_enable_repeat']").is(':checked')) {
        current_live_classes_form_data['end_date'] = getFormattedDateWithTimezoneOffset(form_node.find("input[name='end_date']").val());
        let selectedValues = [];    
        $("#choose_weekdays_calender_view :selected").each(function(){
            let weekday_value = parseInt($(this).val());
            total_schedule_live_classes_count += getWeekdaysBetweenDates(current_live_classes_form_data['schedule_date'], current_live_classes_form_data['end_date'], weekday_value)
            selectedValues.push(weekday_value);
        });
        current_live_classes_form_data['weekly_schedule_live_class_days'] = selectedValues;
    }

    if (parseInt(form_node.find('[name="max_participant_allowed"]').val()) === 500 || ($('#card_live_classes').data('max_participant_allowed').length == 1 && parseInt($('#card_live_classes').data('max_participant_allowed')[0]) === 500)) {
        current_live_classes_form_data['max_participant_allowed'] = form_node.find('[name="max_participant_allowed"]').val() || $('#card_live_classes').data('max_participant_allowed')[0]
    }

    if (total_schedule_live_classes_count) {
        // confirm before schedule with total number of classes to be schedule on weekly basis.
        let schedule_time = new Date(current_live_classes_form_data['schedule_date']).toLocaleString('en-us',{timeStyle:'short'});
         if (!confirm(`Total ${total_schedule_live_classes_count} classes will be scheduled at ${schedule_time}. Confirm?`)) {
            $('#calendar_view_schedule_new_class').modal('hide');
            return alert("Schedule live class operation cancelled.");
         }
    } else if ($('.repeat_schedule_class input').prop('checked')) {
        // No API call on empty total_schedule_live_classes_count.
        return alert("No valid schedules available for the selected days");
    }

    // Disable the button before making API call
    $(btn_node).prop("disabled", true);
    let url = "/wl_admin/live_classes";
    let request_ds = {
        'action': 'schedule_new_meeting',
        'course_id': course_id,
        'scheduled_live_classes_form_data': JSON.stringify([current_live_classes_form_data])
    }

    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            $(btn_node).prop("disabled", false);
            $('#calendar_view_schedule_new_class').modal('hide');
            toggleScheduleLiveClassCalender("calendar_view", get_current_date);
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

function getWeekdaysBetweenDates(start_date, end_date, weekday) {
    // Function used to get number of weekdays between dates.
    let weekday_count = 0;
    start_date = new Date(start_date);
    end_date = new Date(end_date);
    // Shift to next of required days. Added 1 offset since python and JS handle the weekdays diffrently.
    start_date.setDate(start_date.getDate() + (weekday + 1 - start_date.getDay() + 7) % 7);
    // While less than end date, add dates to result array
    while (start_date < end_date) {
        weekday_count += 1;
        start_date.setDate(start_date.getDate() + 7);
    }
    return weekday_count;
  }

function getAttendeeStudentData(live_class_schedule_id, lecture_name, is_calendar_view=false){
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_attendee_students_data',
        live_class_schedule_id: live_class_schedule_id
    }
    $.post(url, request_ds, function(response){
        if (response.status){
            let attendees_data = response.result.data;
            let html = "";
            EXCEL_DATA = []
            if (attendees_data.length){
                html = generateAttendeeStudentsTableHtml(attendees_data);
            } else {
                html = "No record available";
            }

            $('#modal_student_details .modal-body .container').html(html);
            $('#modal_student_details .modal-title').html(`Lecture Name: ${decodeStringToObject(lecture_name)}`);
            $('#modal_student_details').modal();
            if (is_calendar_view) {
                $('#calendar_view_class_details_modal').modal('hide');
            } else {
                $('#modal_existing_classes_in_selected_course').modal('hide');
            }
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(){
        alert("Server side error");
    })
}

function getScheduledLiveClassNetworkData(element, live_class_schedule_id, lecture_name, last_ping_from_host, is_calendar_view=false){
    $(element).prop('disabled', true);
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_scheduled_live_class_network_data',
        scheduled_live_class_id: live_class_schedule_id
    };
    let network_graph_ds = {
        'connection_speed': [],
        'date': [],
    };
    $.post(url, request_ds, function(response){
        if (response.status){
            let network_data = response.result.data;
            let html = "";
            if (network_data.length){
                html = generateNetworkDataTableHtml(network_data);
                $.each(network_data, function(_, data) {
                    network_graph_ds['connection_speed'].push(data[0]);
                    network_graph_ds['date'].push(getTimeStringFromDate(data[1]));
                });
                if (network_graph_ds['connection_speed'].length === 1 || (network_graph_ds['date'][network_graph_ds['date'].length - 1] !== getTimeStringFromDate(decodeStringToObject(last_ping_from_host)))) {
                    network_graph_ds['connection_speed'].push(network_graph_ds['connection_speed'][network_graph_ds['connection_speed'].length - 1]);
                    network_graph_ds['date'].push(getTimeStringFromDate(decodeStringToObject(last_ping_from_host)));
                }
            } else {
                $('#modal_student_details .modal-body .container').html("No record available");
            }
            createNetworkGraph(network_graph_ds);
            $('#modal_student_details .modal-title').html(`Lecture Name: ${decodeStringToObject(lecture_name)}`);
            $('#modal_student_details').modal();
            if (is_calendar_view) {
                $('#calendar_view_class_details_modal').modal('hide');
            } else {
                $('#modal_existing_classes_in_selected_course').modal('hide');
            }
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(){
        alert("Server side error");
    }).always(function () {
        $(element).prop('disabled', false);
    });
}

function generateNetworkDataTableHtml(class_network_data) {
    let table_html = ``;
    $.each(class_network_data, function (index, network_data) {
        table_html += `
            <tr>
                <td>${index + 1}</td>
                <td>${network_data[0]}</td>
                <td>${showFormattedDate(network_data[1], true)}</td>
            </tr>`;
    });
    table_html = `
        <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
            <thead class="thead-light">
                <tr>
                    <th>#</th>
                    <th>Connection Speed in Megabits</th>
                    <th>Time</th>
                </tr>
            </thead>
            <tbody>${table_html}</tbody>
        </table>`;
    return table_html;
}

function generateAttendeeStudentsTableHtml(attendees_data) {
    let table_html = ``;
    EXCEL_DATA = [
        ["#", "Name", "Email", "Joining Time"] // header row
    ];
    $.each(attendees_data, function (index, attendee) {
        let joining_time = (new Date(getStandardDate(attendee[2]))).toLocaleTimeString([], {hour: 'numeric', minute: 'numeric', hour12: true});
        table_html += `
            <tr>
                <td>${index + 1}</td>
                <td>${attendee[0]}</td>
                <td>${attendee[1]}</td>
                <td>${joining_time}</td>
            </tr>`;

        EXCEL_DATA.push([
            index + 1,
            attendee[0],  // Name
            attendee[1],  // Email
            joining_time
        ]);
    });
    // Return HTML table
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

// Calculate column widths automatically
function getAutoColWidth(data) {
    return data[0].map((_, colIndex) => {
        let maxLength = 0;
        data.forEach(row => {
            let cellValue = row[colIndex] ? row[colIndex].toString() : "";
            maxLength = Math.max(maxLength, cellValue.length);
        });
        return { wch: maxLength + 2 }; // extra padding
    });
}

// Handle click to download Excel
document.getElementById("download_attendees_sheet").addEventListener("click", function () {
    if (EXCEL_DATA.length > 1) {
        const ws = XLSX.utils.aoa_to_sheet(EXCEL_DATA);
        ws['!cols'] = getAutoColWidth(EXCEL_DATA); // set auto column width

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Attendees");
        XLSX.writeFile(wb, "Attendance.xlsx");
    } else {
        generateAlert(true, "No data to download!");
    }
});

function deleteRecordedVideo(element, schedule_id){
    if (confirm("Do you really want to delete this recording?")) {
        let url = "/wl_admin/live_classes";
        let request_ds = {
            action: 'delete_recorded_class',
            live_class_schedule_id: schedule_id
        }
        $.post(url, request_ds, function(response){
            if (response.status){
                if ($('#card_live_class_course_calender').is(':hidden')) {         // Check live class calender view open or not.
                    element.parent().fadeOut("normal", function() {
                        this.remove();
                    });
                } else {
                    element.parent().html(`<i class="fa fa-plus-circle" style="cursor: pointer; font-weight: bold; color: #4dbd74;" onclick="showUploadLiveClassRecordingModal(${schedule_id}, '${encodeDataToString($('#calendar_view_class_details_modal').find('.modal-title').html())}')"></i>`);
                    toggleScheduleLiveClassCalender("calendar_view");
                }
                alert(response.msg);
            } else {
                alert(response.msg);
            }
        }).fail(function () {
            alert("Server side error");
        });
    }
}


function directGoLive() {
    let form_node = $("#card_live_classes form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    let lecture_name = form_node.find("input[name='lecture_name']").val().trim();
    openLiveClass(false, null, null, lecture_name);
}

function openLiveClass(opening_prescheduled = false, live_class_schedule_id = null, course_id = null, lecture_name = null, auto_recording=null, max_participants_allowed=null) {
    if ($('#calendar_view_class_details_modal').is(':visible')) {
        $('#calendar_view_class_details_modal').modal('hide');
    }
    if (COOKIE_FOR_IPHONE !== null) {
        // Checking if opened in iPhone, then will send event to React.
        let msg_parent = {
            'if_action': 'start_live_class',
            'if_data': {
                'course_id': course_id,
                'live_class_schedule_id': live_class_schedule_id
            }
        }
        parent.postMessage(msg_parent, "*");
    } else if (typeof Android !== "undefined" && typeof Android.startLiveClass === "function") {
        // Checking if the necessary function exists to start the Zoom meeting from Android.
        Android.startLiveClass(course_id, live_class_schedule_id);
    } else {
        // If we are opening pre-scheduled classes, i.e. "opening_prescheduled" is "true", the only key that matters is "live_class_schedule_id"
        // Hence everything else apart from that case is written in "else" block of first "if"
        let request_ds = {
            action: 'get_live_class_url',
            course_id: course_id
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
        }
        request_ds['max_participants_allowed'] = max_participants_allowed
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
            const live_class_window = window.open(resp.result.data, '_blank');
            // check if the Live class window was blocked and show alert in that case
            if (!live_class_window) {
                alert('Popups are blocked. Kindly enable popups from device settings to start the Live Class');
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
}

//Function used to extract live stream id from youtube live stream URL
function getLiveStreamIdFromURL(url) {
    let url_breaked_arr = url.split("/");
    if (url_breaked_arr.length >= 5) {
        if (url_breaked_arr[4].includes("?")) {
            let url_break_stream_id = url_breaked_arr[4].split("?");
            if (url_break_stream_id[0].length === 11) {
                return url_break_stream_id[0];
            }
        }
    }
    return false;
}

function scheduleForLaterSubmitBtnHandler(btn_node, course_id, encoded_course_name) {
    let form_node = $("#card_live_classes form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    
    $('#checkbox_live_stream').prop("checked", false);
    selectLiveStreamMode($('#checkbox_live_stream'));
    let [scheduled_live_classes_form_data, scheduled_for_past, total_schedule_live_classes_count] = [[], false, 0];
    $('#card_live_classes form').children().each((live_class_schedule_sub_form_index, live_class_schedule_sub_form) => {
        if (scheduled_for_past) return;    // Even if multiple classes were scheduled for past return from function

        // Prevent user from scheduling the live class before current time
        let [start_date, today_date] = [new Date($("input[name='schedule_date']").val()), new Date()];
        // Reset seconds and miliseconds to 0 for allow to schedule live class in current time
        start_date.setSeconds(0);
        start_date.setMilliseconds(0);
        today_date.setSeconds(0);
        today_date.setMilliseconds(0);
        if (start_date.getTime() < today_date.getTime()) {
            scheduled_for_past = true;
            return alert("You can't schedule a live class for a time that has already passed.");
        }
        if ($('.repeat_schedule_class input').prop('checked')) {
            let end_date = new Date($('#card_live_classes').find("input[name='end_date']").val());
            if (end_date < start_date) {
                return alert("The end date cannot precede the start date.");
            }
        }

        // Create individual form data DS
        let current_live_classes_form_data = {
            lecture_name: $(live_class_schedule_sub_form).find("input[name='lecture_name']").val().trim(),
            schedule_date: getFormattedDateWithTimezoneOffset($(live_class_schedule_sub_form).find("input[name='schedule_date']").val()),
            duration_minutes: $(live_class_schedule_sub_form).find("input[name='duration_minutes']").val(),
        };

        if (parseInt(form_node.find('[name="max_participant_allowed"]').val()) === 500 || ($('#card_live_classes').data('max_participant_allowed').length == 1 && parseInt($('#card_live_classes').data('max_participant_allowed')[0]) === 500)) {
            current_live_classes_form_data['max_participant_allowed'] = form_node.find('[name="max_participant_allowed"]').val() || $('#card_live_classes').data('max_participant_allowed')[0]
        }

        // These are optional arguments in the back-end, and decision is made according to its presence. Thus are conditionally included
        if ($(live_class_schedule_sub_form).find("input[name='checkbox_enable_recording']").is(':checked')) {
            current_live_classes_form_data['recording_enabled'] = 1;
            current_live_classes_form_data['recording_type'] = $(live_class_schedule_sub_form).find("input[name='recording_type_" + live_class_schedule_sub_form_index + "']:checked").val();

        }
        if ($(live_class_schedule_sub_form).find("input[name='checkbox_enable_repeat']").is(':checked')) {
            let selectedValues = [];    
            current_live_classes_form_data['end_date'] = getFormattedDateWithTimezoneOffset($(live_class_schedule_sub_form).find("input[name='end_date']").val());
            $("#choose_weekdays :selected").each(function(){
                let weekday_value = parseInt($(this).val());
                total_schedule_live_classes_count += getWeekdaysBetweenDates(current_live_classes_form_data['schedule_date'], current_live_classes_form_data['end_date'], weekday_value)
                selectedValues.push(weekday_value);
            });
            current_live_classes_form_data['weekly_schedule_live_class_days'] = selectedValues;
        }
        if ($(live_class_schedule_sub_form).find("select[name='subject_id']").val()) {
            current_live_classes_form_data['subject_id'] = $(live_class_schedule_sub_form).find("select[name='subject_id']").val();
        }

        if ($(live_class_schedule_sub_form).find("input[name='live_stream_url']").val()) {
             let live_stream_id = getLiveStreamIdFromURL($(live_class_schedule_sub_form).find("input[name='live_stream_url']").val());
            if (live_stream_id === false) {
                alert("Unsupported URL format.\nPlease provide the YouTube Live Stream URL generated by YouTube Studio.");
                return;
            } else {
                current_live_classes_form_data['live_stream_id'] = live_stream_id;
            }
        }
        // Push to the combined DS that is to be sent to backend
        scheduled_live_classes_form_data.push(current_live_classes_form_data);
    });

    if (scheduled_for_past) return;    // Even if multiple classes were scheduled for past return from function

    if (scheduled_live_classes_form_data.length === 0) {
        form_node.html('');
        showAndScheduleLiveClasses(btn_node, course_id, encoded_course_name, 1, false);
        appendLiveClassScheduleHTML();
        return;
    }

    if (total_schedule_live_classes_count) {
        let schedule_time = new Date(scheduled_live_classes_form_data[0]['schedule_date']).toLocaleString('en-us',{timeStyle:'short'});
        if (!confirm(`Total ${total_schedule_live_classes_count} classes will be scheduled At ${schedule_time}. Confirm?`)) {
            // Empty the pre-filled fields
            form_node.html('');
            showAndScheduleLiveClasses(btn_node, course_id, encoded_course_name, 1, false);
            appendLiveClassScheduleHTML();
            return alert("Schedule live class operation cancelled.");
        }
    } else if ($('.repeat_schedule_class input').prop('checked')) {
        // Empty the pre-filled fields
        form_node.html('');
        showAndScheduleLiveClasses(btn_node, course_id, encoded_course_name, 1, false);
        appendLiveClassScheduleHTML();
        // No API call on empty total_schedule_live_classes_count.
        return alert("No valid schedules available for the selected days");
    }
    // Disable the button before making API call
    $(btn_node).prop("disabled", true);

    let url = "/wl_admin/live_classes";
    let request_ds = {
        'action': 'schedule_new_meeting',
        'course_id': course_id,
        'scheduled_live_classes_form_data': JSON.stringify(scheduled_live_classes_form_data)
    }
    
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            $(btn_node).prop("disabled", false);
            showAndScheduleLiveClasses(btn_node, course_id, encoded_course_name, 1, false);
            appendLiveClassScheduleHTML(form_node);
            // Smoothly scrolls to the element with ID 'card_scheduled_classes' on form successfully submit
            document.getElementById('card_scheduled_classes').scrollIntoView({ behavior: 'smooth' });
            // When pagination will not be available below line will become NaN
            let current_pagination_page_number = parseInt($("#table_existing_classes .pagination li.active").text().trim());
            if (isNaN(current_pagination_page_number)) {
                current_pagination_page_number = 1;
            }
            updateExistingCoursesCard(current_pagination_page_number);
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
    // Start load animation
    toggleLoadAnimation(document.getElementById("modal_existing_classes_in_selected_course"), "on");   
    let api_response_cache_attribute_name = "video-data-response-cache";
    let api_response_encoded_data = $(html_play_button_node).attr(api_response_cache_attribute_name);
    if (api_response_encoded_data) {
        updateEgVideoPlayerHTML(decodeStringToObject(api_response_encoded_data), encoded_lecture_name, false, true);
        toggleLoadAnimation(document.getElementById("modal_existing_classes_in_selected_course"), "off");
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
                updateEgVideoPlayerHTML(data, encoded_lecture_name, false, true);
            } else {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        }).always(function () {
            toggleLoadAnimation(document.getElementById("modal_existing_classes_in_selected_course"), "off");
        });
    }
    $('#video_player_modal .modal-header button.close').attr('onclick', 'triggerVideoPlayerModalClose(true);');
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

function showFormattedDate(date, include_time = false, include_weekday = true) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = getStandardDate(date);
    let options = { year: 'numeric', month: 'long', day: 'numeric' };
    if (include_weekday) {
        options['weekday'] = 'long';
    }
    if (include_time) {
        Object.assign(options, { hour: 'numeric', minute: 'numeric', hour12: true });
    }
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeStringFromDate(date) {
    date = getStandardDate(date);
    let options = { hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleTimeString("en-US", options);
}

function getTimeDifference(date, time_difference_only=false) {
    date = getStandardDate(date);
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    
    if (time_difference_only) return difference_ms;
    
    let unit_val = 0;
    if (difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val > 0 ? unit_val : 0} second${unit_val > 1 ? 's' : ''} ago`;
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


function selectRepeatClass(enable_repeat_toggle_button_reference, check_calender_view = false) {
    let calendar_view_element = check_calender_view ? $('#choose_weekdays_calender_view') : $('#choose_weekdays');
    if ($(enable_repeat_toggle_button_reference).prop('checked')) {
        calendar_view_element.find('select').prop('required', true);
        calendar_view_element.next().find('label').html(`Start Date <sup class="red">*</sup>`);
        if (!check_calender_view) {
            $('.add_more_classes_button, #checkbox_enable_live_stream, .schedule_card_number').hide();
            $('#choose_weekdays').parent().find('div').first().css('padding-top', '21px');
        }
        calendar_view_element.show();
        calendar_view_element.next().next().find('input').prop('required', true);
        calendar_view_element.next().next().show();
    } else {
        calendar_view_element.find('select').prop('required', false);
        calendar_view_element.next().find('label').html(`Schedule Date <sup class="red">*</sup>`);
        if (!check_calender_view) {
            $('.add_more_classes_button, .schedule_card_number').show();
            if (CHECK_YOUTUBE_LIVE_STREAM_ENABLED) {
                $(`#checkbox_enable_live_stream`).show();
            }
            $('#choose_weekdays').parent().find('div').css('padding-top', 0);
        }
        calendar_view_element.hide();
        calendar_view_element.next().next().find('input').prop('required', false);
        calendar_view_element.next().next().hide();
    }
}

function selectLiveStreamMode(obj) {
    if($(obj).prop('checked')) {
        $('#live_stream_url').show();
        $('.row_checkbox_recording_enabled, .add_more_classes_button, .repeat_schedule_class, #screen_camera_together_alert_msg, .row_checkbox_recording_enabled').hide();
        $("input[name='live_stream_url'").attr("required", true);
        $('#max_participant_allowed').hide()
    } else {
        $('#live_stream_url').hide();
        $('.add_more_classes_button, .repeat_schedule_class, #screen_camera_together_alert_msg').show();
        $("input[name='live_stream_url'").attr("required", false);
        if (CHECK_RECORDING_FEATURE_ENABLED) {
            $('.row_checkbox_recording_enabled').show();
        }
        $('#max_participant_allowed').show()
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

function updateNextTaxonomyDropdownLevels(id_prefix, selected_level, selected_level_value) {
    function cascadeClear() {
        // In case any dropdown is updated, this call the concerned update, and clears the subsequent selections.
        for (let temp_level = 0; temp_level <= 2; temp_level++) {
            if (temp_level > selected_level + 1) {
                $(`#${id_prefix}_L${temp_level}`).html('').prop('disabled', true);
            }
        }
    }

    let url = `/admin/updateAjaxL${selected_level + 1}?L${selected_level}_id=${selected_level_value}`;
    let html = '';
    $.getJSON(url, function (data) {
        $.each(data, function (_, value) {
            html += `<option value="${value[0]}">${value[1]}</option>`;
        });
        $(`#${id_prefix}_L${selected_level + 1}`).prop('disabled', false).html(html);
        $(`#${id_prefix}_L${selected_level + 1}`)[0].selectedIndex = -1;
        cascadeClear();
    });
}

function showImagePreview(input_object, type) {
    if (fileValidation(input_object)) {
        if(input_object.files[0].size >= 1024 * 1024) {
            alert("Image size must be less than 1 MB.");
            input_object.value = "";
            return;
        }
        // This function update the "preview_container" to show the uploaded image
        function setPreview() {
            function getPreviewImageHTML(img_src) {
                let html = `
                    <div class="row">
                        <div class="col-md-12">
                            <img class="img-responsive" src="${img_src}" style="max-width: 100%;"/>
                            <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('${input_object.name}')">Change Image</button>
                        </div>
                    </div>`;
                return html;
            }

            let file = null;
            if (file = input_object.files[0]) {
                let reader = new FileReader();
                reader.onload = function (e) {
                    let html = getPreviewImageHTML(e.target.result);
                    let preview_container = getInputPreviewContainerByName(input_object.name);
                    preview_container.html(html);                           // Update preview container HTML
                    $(input_object).parent().fadeOut(400, function () {      // Fade out upolad input container
                        preview_container.fadeIn();                         // Fade in preview container
                    });
                };
                reader.readAsDataURL(file);
            }
        }
        checkImageResolution(input_object, type, null, setPreview);
    }
}

function addNewSubjectRow(element) {
    let table_body = $("#subjects_table tbody");
    let table_row_last_idx = table_body.find('tr').length + 1;
    let new_table_row_html = `
        <tr>
            <td>${table_row_last_idx}</td>
            <td><input class="form-control" type="text" name="subject_name_${table_row_last_idx}" required></td>
            <td><input class="form-control" type="text" name="teacher_name_${table_row_last_idx}" required></td>
        </tr>`;
    table_body.append(new_table_row_html);
    $("#total_subjects_count").val(parseInt($("#total_subjects_count").val()) + 1);
}

function removeSubjectRowFromTable(element) {
    let table_body = $("#subjects_table tbody");
    let table_row_last_idx = table_body.find('tr').length;
    if (table_row_last_idx === 1) {
        return false;
    }
    $('#subjects_table tbody tr:last').remove();
    $("#total_subjects_count").val(parseInt($("#total_subjects_count").val()) - 1);
}

function resetUploadedImage(input_object_name) {
    let input_object = $(`input[name="${input_object_name}"]`);
    input_object.prop('required', true);                            // We add "required" because if offer type 2 was used, then "required" attribute is removed because we are generating image automatically
    let preview_container = getInputPreviewContainerByName(input_object_name);
    preview_container.fadeOut(400, function () {                     // Fade out preview container
        preview_container.html('');                                 // Empty preview container HTML
        input_object.val('');                                       // Delete the original file in input container
        input_object.parent().fadeIn();                             // Fade in input container
    });
}

function calculateDurationOfCourse() {
    let start_date = $('input[name=start_date]').val();
    let end_date = $('input[name=end_date]').val();
    if (!start_date || !end_date) {
        return false;
    }
    let start_date_obj =  new Date(start_date);
    let end_date_obj = new Date(end_date);
    if (start_date_obj > end_date_obj) {
        alert(`Please select end date of course equal or later than ${start_date}`);
        end_date = $('input[name=end_date]').val('');
        return false;
    }
    let total_days = (end_date_obj - start_date_obj) / CONST_DAY;
    let days = 0, years = 0, months = 0;

    while(total_days) {
        if(total_days >= 365){
            years++;
            total_days -= 365;
        }else if(total_days >= 30) {
            months++;
            total_days -= 30;
        }else {
            days++;
            total_days--;
        }
    };

    if (years) {
        $('#total_duration').html(`${years} years ${months} months ${days} days`);
    } else if (months) {
        $('#total_duration').html(`${months} months ${days} days`);
    } else if (days) {
        $('#total_duration').html(`${days + 1} days`);
    }
}

function getInputPreviewContainerByName(input_object_name) {
    // Function to return the preview container of the input object. This preview container is placed inside the parent of parent where the
    // "input_object_name" resides. In case this convention changes, only this function needs to be modified.
    return $(`input[name="${input_object_name}"]`).parent().parent().find('.preview_image_container');
}

function submitCourseDetails(btn_node) {
    $(btn_node).prop('disabled', true);
    let form_node = $("#form_create_live_class_course");
    let orig_price = parseFloat(form_node.find("input[name='original_price']").val());
    form_node.find("input[name='original_price']").attr("min", LCCO_BASE_PRICE);
    form_node.find("input[name='current_price']").attr("max", orig_price);
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        $(btn_node).prop('disabled', false);
        return;
    }
    let form_data = new FormData(form_node[0]);
    form_data.append('total_subjects_count', $("#total_subjects_count").val());
    form_data.append('enable_disable_subjects', $("input[name=enable_disable_subjects]").val());
    form_data.append('action','add_new_live_class_course');

    let start_date = new Date($("input[name=start_date]").val());
    let end_date = new Date($("input[name=end_date]").val());
    end_date.setHours(23, 59, 59);                                        // Course will be end at the end of the day.

    form_data.set('start_date', start_date.toISOString());
    form_data.set('end_date', end_date.toISOString());

    let url = "/wl_admin/live_classes";
    $.ajax({
        url: url,
        type: "POST",
        data: form_data,
        contentType: false,
        processData: false,
        success: function (response) {
            if (response.status) {
                resetExistingCoursesFilters();
                alert("Successfully updated!");
            } else {
                alert(response.msg);
            }
        },
        error: function () {
            alert("Server side error");
        }
    }).always(function () {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        // Hide the tooltip after click as it doesnt gets hidden automatically until clicking on it again
        $(btn_node).tooltip("hide");
    });

}

function updateExistingSchedulesCourseCard( course_id, encoded_course_name, page_id, allow_scheduling, is_reset_clicked, course_start_date , course_end_date , subjects_data , max_participants_allowed) {
    // Search functionality on live schedules classes to perform searching
    // Get search input value (trim whitespace)
    let schedule_class_name = $("#card_scheduled_classes input[name='schedule_class_name']").val().trim();
    if (is_reset_clicked) {
        // Clear input if reset button was clicked
        $("#card_scheduled_classes input[name='schedule_class_name']").val('');
    }
    let request_ds = {
        'course_id': course_id,
        'action': 'get_scheduled_classes_data',
        'page_id': page_id
    }
    if (schedule_class_name) {
        // Include search keyword in request ds if provided
        request_ds['lecture_name'] = is_reset_clicked ? '' : schedule_class_name;
    }
    let url = "/wl_admin/live_classes";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let json_data = resp.result.data;
            let schedule_class_html = '';
            if (json_data['count'] > 0) {
                // Generate scheduled class table HTML
                schedule_class_html = getScheduledLiveClassesDataHTML(
                    json_data['scheduled_live_classes_data'],
                    page_id,
                    course_id,
                    resp.result.user.level,
                    encoded_course_name,
                    allow_scheduling,
                    course_start_date,
                    course_end_date,
                    subjects_data,
                    max_participants_allowed
                );
            } else {
                schedule_class_html =
                    `<div class="text-center my-4">
                        <div class="text-muted">
                            Search scheduled class not found.
                        </div>
                        <div>
                            <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                        </div>
                    </div>`
            }
            // Render the schedule class HTML in tabl
            $("#table_scheduled_classes").html(schedule_class_html);
            // Scroll to the updated section
            document.getElementById('card_scheduled_classes')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            // Toggle pagination visibility based on search input
           if (is_reset_clicked || schedule_class_name === '') {
                $('#card_scheduled_classes .card-footer').show();
            } else {
                $('#card_scheduled_classes .card-footer').hide();
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function updateExistingCoursesCard(page_id) {
    let selcted_l0_id = $(`#existing_courses_L0 option:selected`).val();
    let selcted_l1_id = $(`#existing_courses_L1 option:selected`).val();
    let selcted_l2_id = $(`#existing_courses_L2 option:selected`).val();
    let exam_filter_level = selcted_l2_id ? 2 : (selcted_l1_id ? 1 : (selcted_l0_id ? 0 : null));
    let exam_filter_level_id = selcted_l2_id ? selcted_l2_id : (selcted_l1_id ? selcted_l1_id : selcted_l0_id);
    let course_name = $("#card_existing_courses input[name='course_name']").val().trim();
    let request_ds = {
        'action': 'get_existing_courses',
        'page_id': page_id
    }

    // Adding optional filters in DS
    if (exam_filter_level !== null) {
        request_ds['exam_filter_level'] = exam_filter_level;
        request_ds['exam_filter_level_id'] = exam_filter_level_id;
    }
    if (course_name) {
        request_ds['course_name'] = course_name;
    }

    let url = "/wl_admin/live_classes";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let html_pagiation = "", html_existing_courses = "";
            let json_data = resp.result.data;
            $('#card_live_classes').data('max_participant_allowed', json_data['max_participants_allowed']);
            LCCO_BASE_PRICE = INTERNATIONAL_CURRENCY ? 1 : json_data.lcco_base_price;
            $("input[name='current_price']").attr("min", LCCO_BASE_PRICE);
            $("input[name='original_price']").attr("min", LCCO_BASE_PRICE);
            if (json_data['count'] > 0) {
                html_existing_courses = getExistingCoursesHTML(json_data['courses_data'], json_data['max_row_per_page'], page_id, resp.result.user.level);
                html_pagiation = getPaginationHTML(json_data['count'], json_data['max_row_per_page'], page_id, "updateExistingCoursesCard");
            } else {
                html_existing_courses = `
                    <div class="text-center">
                        <div class="text-muted">
                            Course Not Found.
                        </div>
                        <div>
                            <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                        </div>
                    </div>`;
            }
            let html = `<div class="mt-4">${html_existing_courses}</div>`;
            if (html_pagiation) {
                html += `<div class="mt-1">${html_pagiation}</div>`
            }
            $("#table_existing_classes").html(html);        // Add HTML to DOM
            $('[data-toggle="tooltip"]').tooltip();         // Enable the tooltip present in the HTML
            $("#card_existing_courses").fadeIn();           // Fade in the card
            if (resp.result.user.level === 10) {
                $("#card_create_new_live_class_course").remove();
            } else {
                $("#card_create_new_live_class_course").fadeIn();
            }
            appendLiveClassScheduleHTML();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
    window.scrollTo(0, 700);
}

function resetExistingCoursesFilters() {
    if ($("input[name=enable_disable_subjects]").prop('checked')){
        $("#subjects_table input").prop('required', false);
        let table_body =  $("#subjects_table tbody tr");
        let subject_table_row_count = table_body.length;
        if (subject_table_row_count > 1) {
            table_body.slice(1 - subject_table_row_count).remove();
        }
    }
    updateNextTaxonomyDropdownLevels("existing_courses", -1, null);
    $("#card_existing_courses input[name='course_name'], input[name=course_image_mobile]").val("");
    $("#card_existing_courses input[name='course_name'], input[name=course_image_desktop]").val("");
    $('#form_create_live_class_course').trigger("reset");
    $('input[name=course_image_mobile]').parent().show();
    $('input[name=course_image_desktop]').parent().show();
    $('.preview_image_container').hide();
    $('#total_duration').html('0 days');
    $("#subjects_table").parent().hide();
    $("#subjects_table input").prop('required', false);
    updateNextTaxonomyDropdownLevels("new_course_target", -1, null);
    updateExistingCoursesCard(1);
}

function getExistingCoursesHTML(dataset, max_entries_per_page, current_selected_page, user_access_level) {
    let html = "";
    if (dataset.length > 0) {
        $.each(dataset, function (idx, row) {
            `
            "row" DS is an array having below indexes:
                0:  id
                1:  course_name
                2:  orig_price
                3:  curr_price
                4:  active
                5:  exam_name
                6:  exam_url
                7:  date_created
                8:  course_banner_url
                9:  demo_video_thumbnail_preview_url
                10: lang_code
                11: course_start_date
                12: course_end_date
                13: live_classes_count
                14: course_logo_desktop
                15: description
            `
            let lang_code = row[10].toString();
            let html_img = '';
            let mobile_img_style = '';
            let desktop_img_style = '';
            let carousel_class = "carousel slide";
            let carousel_item = "carousel-item";
            let arrow_scroll_style = "";
            if (row[9]) {
                // Since www.dropbox.com doesn't allow CORS, we are using dl.dropbox.com here so that the demo video thumbnail is also visible in iOS devices. 
                html_img = `<img src="${getDropboxDownloadURL(row[9])}" name="video_thumbnail_${row[0]}" style="max-width: 9em; cursor: pointer;" onclick="playRecordedVideo(this, ${row[0]}, '${encodeDataToString(row[1])}')" title="Click to play video" thumbnail_video_id="${row[0]}"/>`;
            }
            if (row[14] === null) {
                desktop_img_style = "display: none;";
                carousel_class = "";
                carousel_item = "";
                arrow_scroll_style = "display: none;";
            }
            let live_class_course_share_url = '';
            // share link will show only for active courses and which have at least one live class data in Scheduled Classes Model.
            if (row[4] && row[13] !== 0) {
                // Using the link copied from this button, we can directly open the live class course in the Android app.
                live_class_course_share_url = `
                <button class="btn btn-sm btn-success mt-1" type="button" onclick="copyCourseShareURLOrLiveClassShareUrl(${row[0]}, null, '${row[6]}')" data-toggle="tooltip" data-placement="top" data-original-title="Copy live class course share URL">
                    <i class="fa fa-share-alt"></i>
                </button>`;
            }
            let delete_and_edit_live_class_button_html = user_access_level !== 10 ? `
                <button class="btn btn-sm btn-warning edit_course_details mt-1" type="button" onclick="editSelectedCourseDetails(${row[0]}, '${encodeDataToString(row[1])}', ${row[2]}, ${row[3]}, ${row[4]}, '${getComparableDate(row[11])}', '${getComparableDate(row[12])}', '${row[14]}', '${row[8]}', '${encodeDataToString(JSON.parse(row[15]))}')" data-toggle="tooltip" data-placement="top" data-original-title="Edit course details">
                    <i class="fa fa-pencil"></i>
                </button>
                <button class="btn btn-sm btn-danger mt-1 iphone_not_compatible" type="button" onclick="deleteSelectedCourseOrLiveClass(this, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete course">
                    <i class="fa fa-trash"></i>
                </button>` : '';
            html += `

            <tr id="tr_existing_course_id_${row[0]}">
                    <td>${idx + 1 + (current_selected_page - 1) * max_entries_per_page}</td>
                    <td>${row[1]}</td>
                    <td>
                        <div class="d-flex justify-content-center align-items-center">
                            <div class="lang_style" title="${LANGUAGE_JSON[lang_code]['fullname']}">${LANGUAGE_JSON[lang_code]['symbol']}</div>                        
                        </div>
                    </td>
                    <td>${row[2]}</td>
                    <td>${row[3]}</td>
                    <td>
                        <div class="${row[4] ? 'bg-success' : 'bg-danger'}" style="padding: 2px 5px; font-size: 8px; border-radius: 3px" disabled>${row[4] ? 'Active' : 'Inactive'}</div>
                    </td>
                    <td style="max-width:120px;">
                        <div id="carouselExampleIndicators${row[0]}" class="${carousel_class} logo_img py-1" data-ride="carousel"> 
                            <ol class="carousel-indicators" style="${arrow_scroll_style}">
                                <li data-target="#carouselExampleIndicators${row[0]}" data-slide-to="0" class="active"></li>
                                <li data-target="#carouselExampleIndicators${row[0]}" data-slide-to="1"></li>
                            </ol>
                            <div class="carousel-inner">
                                <div class="${carousel_item} desktop_carousel_div active" style="${desktop_img_style}">
                                    <div class="desktop_logo_name mb-1" ><strong>Desktop</strong></div>
                                    <a href="${row[14]}" class="course_desktop_hyperlink" target="_blank">
                                        <img src="${row[14]}" class="course_banner_desktop_img d-block" height="50" width="80" style="object-fit: contain;">
                                    </a>
                                </div>
                                <div class="${carousel_item}" mobile_carousel_div style="${mobile_img_style}">
                                    <div class="mobile_logo_name mb-1"><strong>Mobile</strong></div>
                                    <a href="${row[8]}" class="course_mobile_hyperlink" target="_blank">
                                        <img src="${row[8]}" class="course_banner_img d-block" height="50" width="80" style="object-fit: contain;">
                                    </a>
                                </div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div class="mb-3" id="add_input_fields_${row[0]}" style="display:none;"></div>
                        <div class="d-flex justify-content-center" style="display:${row[9] ? 'none !important': 'block'}">
                            <button class="btn btn-sm btn-success btn_add_file" type="button" name="btn_add_input_field_${row[0]}" onclick="addInputFeild(this, ${row[0]})" style="border-radius:50%"><i class="fa fa-plus"></i></button>
                        </div>
                        <div class="img_loading_background" style="display:${row[9] ? 'block !important': 'none'}">
                                ${html_img}
                        </div>
                    </td>
                    <td><a href="${row[6]}" target="_blank">${row[5]}</a></td>
                    <td>
                        <div>${showFormattedDate(row[7], true)}</div>
                        <div class="small text-muted">${getTimeDifference(row[7])}</div>
                    </td>
                    <td>
                        <div style="text-wrap: nowrap;">${showFormattedDate(row[11], false, false)}</div> To <div style="text-wrap: nowrap;">${showFormattedDate(row[12], false, false)}</div>
                    </td>
                    <td>
                        <!-- We have given mb-1 to each button because when screen is small and alignemnet becomes vertical, then their boundaries overlap -->
                        <button class="btn btn-sm btn-primary" type="button" onclick="showAndScheduleLiveClasses(this, ${row[0]}, '${encodeDataToString(row[1])}', 1, true, ${getTimeDifference(row[12], true) < 0}, true, true)" data-toggle="tooltip" data-placement="top" data-original-title="Show and schedule classes in course" style="width:100px">
                            <span>Classes (${row[13]})</span>
                        </button>
                        <br>
                        ${delete_and_edit_live_class_button_html}
                        ${live_class_course_share_url}
                    </td>
                </tr>`;
        });
        html = `
            <form style="width: 100%; overflow-x: auto;">
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Name</th>
                            <th>Language</th>
                            <th style="width: 8%;">Original Price (${CURRENCY_SYMBOL})</th>
                            <th style="width: 8%;">Current Price (${CURRENCY_SYMBOL})</th>
                            <th>Active</th>
                            <th>Course Banner</th>
                            <th>Demo Video</th>
                            <th>Target Exam</th>
                            <th>Date Created</th>
                            <th>Batch</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
                <input type="submit" style="display: none;">
            </form>`;
    }
    return html;
}

function loadUploadedImageFile(event, row_id, tag_name, input_object) {
    if (fileValidation(input_object)) {
        if(input_object.files[0].size >= 1024 * 1024) {
            alert("Image size must be less than 1 MB.");
            input_object.value = "";
            return;
        }
        $(`img[name=${tag_name+row_id}`).show();
        let img_file = event.target.files[0];
        if(img_file){
            let reader = new FileReader();
            reader.onload = function(){
                $(`img[name=${tag_name+row_id}`).attr("src", reader.result);
            }
            reader.readAsDataURL(img_file);
        }
    }
};

function removeInputFeild(element, course_id){
    $(`#add_input_fields_${course_id}`).html('');
    $(`button[name=btn_add_input_field_${course_id}]`).show();
    $(`button[name=btn_submit_demo_video_${course_id}], #add_input_fields_${course_id}`).hide();
    $(element).hide();
    $('.btn_add_file').prop('disabled', false);
}

function addInputFeild(element, course_id){
    $("#add_demo_video_modal").modal('show');
    $("input[name=demo_video_file]").attr("onchange", `uploadNewVideo(this, ${course_id})`);
    $("#add_demo_video_modal .btn-primary").attr("onclick", `finalizeTempUploadedDemoVideo(this, ${course_id})`);
}

function uploadNewVideo(file_node, course_id) {
    let form_node = $("#add_demo_video_modal form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        $(file_node).val('');
        return;
    }
    let video_file_object = $(file_node)[0].files[0];
    if (!video_file_object.name.split(".").pop().toLocaleLowerCase().includes("mp4")) {
        alert("Only MP4 video file is supported.");
        $(file_node).val('');
        return false;
    }
    $("#add_demo_video_modal").modal('hide')
    // Before triggering file select, make sure that we have obtaoned the dropbox file upload configuration
    if (TEMP_DROPBOX_UPLOAD_CONFIG === null) {
        updateTempDropBoxConfigVariable(function () {
            getThumbnailFromVideoAndDoCallback(video_file_object, function (thumbnail_file_object, video_duration) {
                uploadFileToDropBox(course_id, video_file_object, video_duration, thumbnail_file_object);
            });
        });
    } else {
        getThumbnailFromVideoAndDoCallback(video_file_object, function (thumbnail_file_object, video_duration) {
            uploadFileToDropBox(course_id, video_file_object, video_duration, thumbnail_file_object);
        });
    }
}

function getThumbnailPathFromVideoPath(file_path) {
    let file_path_parts = file_path.split("/");
    file_path_parts[file_path_parts.length - 1] = `EG_TBN - ${file_path_parts[file_path_parts.length - 1]}.jpg`
    return file_path_parts.join("/");
}

function uploadFileToDropBox(course_id, video_file_object, video_duration, thumbnail_file_object) {
    function uploadVideoThumbnail(dbx, dropbox_video_file_path, dropbox_video_file_id, dropbox_thumbnail_file_path, demo_video_title) {
        $("#overall_file_upload_progress_area h2").html("Generating thumbnail and finalizing upload.");
        dbx.filesUpload({ path: dropbox_thumbnail_file_path, contents: thumbnail_file_object }).then(function (response) {
            let temp_dropbox_upload_data = {
                dropbox_video_file_path: dropbox_video_file_path,
                dropbox_video_file_id: dropbox_video_file_id,
                video_duration: video_duration,
                dropbox_thumbnail_file_path: dropbox_thumbnail_file_path,
                dropbox_thumbnail_file_id: response.result.id,
                demo_video_title: demo_video_title
            }
            $(`#add_demo_video_modal`).find("input[name=temp_dropbox_upload_data]").val(JSON.stringify(temp_dropbox_upload_data));
            $(`#add_input_fields_${course_id} .upload_btn_wrapper`).children().prop('disabled', true);
            $(`#add_input_fields_${course_id} .btn_upload_files`).html(`<i class="fa fa-youtube-play fa-lg" aria-hidden="true" style="color:red;"></i>`);
            $(`button[name=btn_submit_demo_video_${course_id}]`).prop('disabled', false);
            setTimeout(() => {
                $("#overall_file_upload_progress_area").fadeOut(200, () => {
                    // Below snippet taken from: https://stackoverflow.com/questions/41078478/css-animated-checkmark#fromHistory
                    let html = `
                        <svg class="checkmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52">
                            <circle class="checkmark_circle" cx="26" cy="26" r="25" fill="none" />
                            <path class="checkmark_check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                        </svg>
                        <br/>
                        <h3 style="margin-top: 0; color: #4e3f3f;">Done! Closing pop-up in 5 seconds.</h3>`;
                    $("#overall_file_upload_progress_area").html(html).show();
                    setTimeout(() => {
                        $("#modal_new_video_upload").modal("hide");
                        $("#add_demo_video_modal").modal('show')
                    }, 5000);
                });
            }, 1850);
        }).catch(function (error) {
            console.log(error);
            alert("Error uploading file");
        });
    }

    // Update modal HTML and show it
    let html = `
    <h2 style="margin-top: 0; color: #4e3f3f;">Uploading file. Please wait!</h2>
    <div class="mt-4 mb-4" id="progress_bar_area">
        <div id="progress_bar"></div>
    </div>`;
    $("#overall_file_upload_progress_area").html(html);
    $("#modal_new_video_upload").modal("show");
    $("#overall_file_upload_progress_area h2").html("Initializing upload and generating thumbnail.");

    // Initialize dropbox service. This code is taken from the official dropbox JS SDK documentation: https://github.com/dropbox/dropbox-sdk-js/blob/main/examples/javascript/upload/index.html
    let dropbox_video_file_path = `/${TEMP_DROPBOX_UPLOAD_CONFIG.media_dump_path}/${Date.now()} - ${video_file_object.name}`;
    let dropbox_thumbnail_file_path = getThumbnailPathFromVideoPath(dropbox_video_file_path);
    let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });

    // Initialize video file upload
    const UPLOAD_FILE_SIZE_LIMIT = 10 * 1024 * 1024;
    let demo_video_title = $("#add_demo_video_modal form")[0].course_name.value;
    if (video_file_object.size < UPLOAD_FILE_SIZE_LIMIT) {
        // File is smaller than 10 Mb - use filesUpload API
        updateProgressBarWidth(50);
        dbx.filesUpload({ path: dropbox_video_file_path, contents: video_file_object }).then(function (response) {
            updateProgressBarWidth(100);
            uploadVideoThumbnail(dbx, dropbox_video_file_path, response.result.id, dropbox_thumbnail_file_path, demo_video_title);
        }).catch(function (error) {
            alert("Error uploading file");
        });
    } else {
        // File is bigger than 10 MB - use filesUploadSession API
        const max_blob = 4 * 1024 * 1024; // 4MB - Dropbox JavaScript API suggested max file / chunk size and also suggested by dropbox support team.
        let work_items = [], offset = 0;
        while (offset < video_file_object.size) {
            let chunk_size = Math.min(max_blob, video_file_object.size - offset);
            work_items.push(video_file_object.slice(offset, offset + chunk_size));
            offset += chunk_size;
        }

        const task = work_items.reduce((acc, blob, idx, items) => {
            if (idx == 0) {
                // Starting multipart upload of file
                return acc.then(function () {
                    return dbx.filesUploadSessionStart({ close: false, contents: blob }).then(response => response.result.session_id);
                });
            } else if (idx < items.length - 1) {
                // Append part to the upload session
                return acc.then(function (session_id) {
                    let progress_width_percent = Math.round(idx * 100 / work_items.length);
                    updateProgressBarWidth(progress_width_percent);
                    let cursor = { session_id: session_id, offset: idx * max_blob };
                    return dbx.filesUploadSessionAppendV2({ cursor: cursor, close: false, contents: blob }).then(() => session_id);
                });
            } else {
                // Last chunk of data, close session
                return acc.then(function (session_id) {
                    updateProgressBarWidth(100);
                    let cursor = { session_id: session_id, offset: video_file_object.size - blob.size };
                    let commit = { path: dropbox_video_file_path, mode: 'add', autorename: true, mute: false };
                    return dbx.filesUploadSessionFinish({ cursor: cursor, commit: commit, contents: blob });
                });
            }
        }, Promise.resolve());

        task.then(function (response) {
            uploadVideoThumbnail(dbx, dropbox_video_file_path, response.result.id, dropbox_thumbnail_file_path, demo_video_title);
        }).catch(function (error) {
            alert("Error uploading file");
        });
    }
    return false;
}

function getThumbnailFromVideoAndDoCallback(video_file_object_or_url, callback) {
    function getVideoThumbnail(video_element) {
        // When creating thumbnail, make sure that its size doesn't increase more than 400 pixel in size
        let max_image_width = 400;
        let temp_canvas_element = document.createElement('canvas');
        let adjusted_width = Math.min(video_element.videoWidth, max_image_width);
        let adjusted_height = Math.round(video_element.videoHeight * adjusted_width / video_element.videoWidth);
        temp_canvas_element.width = adjusted_width;
        temp_canvas_element.height = adjusted_height;
        let ctx = temp_canvas_element.getContext("2d");
        temp_canvas_element.style.display = 'inline';
        ctx.drawImage(video_element, 0, 0, adjusted_width, adjusted_height);
        return temp_canvas_element.toDataURL("image/jpeg");
    }

    function loadedVideoDataCallback(video_element) {
        let base64_img = getVideoThumbnail(video_element);
        // We are checking if the thumbnail obtained was correct by seeing the length of the base64 image obtained.
        // Additionally we also check if current time has elapsed by more than 3 seconds, because in some cases the image size can be less than our assumed threshold due to poor video quality and we might end up in infinite loop.
        // Finally we also check for "first_frame_read" because by the time we stop the video, the event "ontimeupdate" would have called "loadedVideoDataCallback" twice.
        let empty_image_threshold = 25000;
        let success = base64_img.length > empty_image_threshold;
        if ((success || video_element.currentTime > 3) && !first_frame_read) {
            first_frame_read = true;
            video_element.pause();
            window.URL.revokeObjectURL(video_element.src);
            // Convert base64 to File to support uploading on dropbox
            fetch(base64_img).then(res => res.blob()).then(function (thumbnail_blob_object) {
                let thumbnail_file_object = new File([thumbnail_blob_object], `${Date.now()}.jpg`, { lastModified: new Date().getTime(), type: thumbnail_blob_object.type });
                callback(thumbnail_file_object, video_element.duration);
            });
        }
    }

    let first_frame_read = false;
    let temp_video_element = document.createElement('video');
    temp_video_element.crossOrigin = "anonymous";
    temp_video_element.ontimeupdate = () => { loadedVideoDataCallback(temp_video_element) };
    temp_video_element.onerror = function (event) {
        if (video_file_object_or_url instanceof File && video_file_object_or_url.name.split(".").pop().toLocaleLowerCase().includes("mp4")) {
            alert("Invalid MP4 file.");
        } else {
            alert("Only MP4 video file is supported.");
        }
    };
    if (video_file_object_or_url instanceof File) {
        temp_video_element.src = URL.createObjectURL(video_file_object_or_url);
    } else {
        temp_video_element.src = video_file_object_or_url;
    }
    temp_video_element.muted = true;
    temp_video_element.playsInline = true;
    temp_video_element.play();
}

function updateProgressBarWidth(width_percentage) {
    if (width_percentage >= 1) {
        // The default width is set to 1% for progress bar. Hence we shoudn't be setting any width less than that.
        document.getElementById("progress_bar").style.width = width_percentage + "%";
    }
}

function updateTempDropBoxConfigVariable(callback) {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_temp_dropbox_upload_config',
    };
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            TEMP_DROPBOX_UPLOAD_CONFIG = {
                'dropbox_access_token': resp["result"]["data"]["dropbox_access_token"],
                'media_dump_path': resp["result"]["data"]["media_dump_path"]
            };
            callback();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function finalizeTempUploadedDemoVideo(btn_node, course_id) {
    let form_node = $("#add_demo_video_modal form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        $(file_node).val('');
        return;
    }
    $(btn_node).prop('disabled', true);
    let url = "/wl_admin/live_classes";
    let demo_video_data = form_node.find("input[name=temp_dropbox_upload_data]").val();
    let request_ds = {
        action: 'finalize_temp_uploaded_demo_video',
        course_id: course_id,
        demo_video_data: demo_video_data
    };
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            alert("Successfully added!");
            let dropbox_video_thumbnail_preview_url = getDropboxDownloadURL(resp.result.data);
            let course_name = $(`#tr_existing_course_id_${course_id}`).find('input[name=course_name]').val();
            let html_img = `<img src="${dropbox_video_thumbnail_preview_url}" name="video_thumbnail_${course_id}" style="max-width: 9em; cursor: pointer;" onclick="playRecordedVideo(this, ${course_id}, '${encodeDataToString(course_name)}')" title="Click to play video" thumbnail_video_id="${course_id}"/>`;
            $(`#tr_existing_course_id_${course_id}`).find('.img_loading_background').show().html(html_img);
            $(`#tr_existing_course_id_${course_id} .btn_add_file`).hide();
            $(`#add_input_fields_${course_id}`).hide();
            form_node[0].reset();
            $("#add_demo_video_modal").modal('hide');
            $('.btn_add_file').prop('disabled', false);
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        $(btn_node).prop('disabled', false);
    });
}

function playRecordedVideo(html_play_button_node, course_id, encoded_video_name) {
    // Start load animation
    toggleLoadAnimation(html_play_button_node, "on");

    let api_response_cache_attribute_name = "video-data-response-cache";
    let api_response_encoded_data = $(html_play_button_node).attr(api_response_cache_attribute_name);
    if (api_response_encoded_data) {
        updateEgVideoPlayerHTML(decodeStringToObject(api_response_encoded_data), encoded_video_name);
        toggleLoadAnimation(html_play_button_node, "off");
    } else {
        // Make API call and get data
        let url = "/wl_admin/live_classes";
        let request_ds = {
            action: 'get_demo_video_data_by_course_id',
            course_id: course_id
        };
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                let data = resp.result.data;
                // Add API response to the HTML node so that it can be cached response can be used to reduce API call
                $(html_play_button_node).attr(api_response_cache_attribute_name, encodeDataToString(data));
                // Update video player in HTML
                updateEgVideoPlayerHTML(data, encoded_video_name);
            } else {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        }).always(function () {
            toggleLoadAnimation(html_play_button_node, "off");
        });
    }
    $('#video_player_modal .modal-header button.close').attr('onclick', 'triggerVideoPlayerModalClose(false);');
}

function uploadNewLiveClassrecording() {
    let live_class_schedule_id = $('#live_class_schedule_id').val();
    let scheduled_class_name = $('#scheduled_class_name').val();
    let form_node = $('#live_class_upload_file');
    if ($(form_node).val() === '') {
        alert("Please select a file to continue!");
        return false;
    }
    // Check for video bitrate before upload and inform client with alert which doesn't have multi-quality feature.
    checkUploadingVideoBitRate(form_node, CHECK_MULTI_RES_VIDEO_FEATURE_ENABLED).then((message) => {        
        // Check if the returned message indicates a 'high_bitrate_video' then block the uploading video.
        if (message === "high_bitrate_video") {
            // Show alert message to user
            generateAlert(false, "Upload failed: The video bitrate is too high. Please upload a lower-bitrate video.");
            // Reset file input
            file_node.val("");
            return;
        }
        // Handle the resolved promise
        if (message == 1) {
            let video_file_object = $(form_node)[0].files[0];
            let file_extention = (video_file_object.name).split('.').pop();
            if (file_extention !== 'mp4' && file_extention !== 'webm') {
                alert("Please select a valid file!");
                $(form_node).val('');
                return false;
            }
            let temp_video_element = document.createElement('video');
            temp_video_element.src = URL.createObjectURL(video_file_object);
            temp_video_element.onloadedmetadata = (function() {
                let video_duration_seconds = temp_video_element.duration;
                $("#upload_live_class_video_modal").modal('hide');
                // Before triggering file select, make sure that we have obtaoned the dropbox file upload configuration
                if (TEMP_DROPBOX_UPLOAD_CONFIG === null) {
                    updateTempDropBoxConfigVariable(function () {
                        uploadLiveClassRecordingToDropBox(video_file_object, live_class_schedule_id, video_duration_seconds, file_extention, scheduled_class_name);
                    });
                } else {
                    uploadLiveClassRecordingToDropBox(video_file_object, live_class_schedule_id, video_duration_seconds, file_extention, scheduled_class_name);
                }
            });
        } else {
            $(form_node).val('');
        }
    })
    .catch((error) => {
        // Handle the rejected promise
        if (error instanceof Error) {
            console.error('Error:', error.message);
        } else {
            console.log('Bitrate is within acceptable limits.');
        }
    });
}

function showUploadLiveClassRecordingModal(live_class_schedule_id, scheduled_class_name, is_pdf_upload = false) {
    if (is_pdf_upload) {
        $('#live_class_upload_file').replaceWith(`
            <input id="live_class_upload_file" type="file" accept="application/pdf" required>
            <input type="text" name="temp_dropbox_upload_data" value="" hidden>
        `);
        $('#live_class_upload_submit_btn').attr('onclick', `uploadStudyMaterialFileToDropBox(this, ${live_class_schedule_id})`);
    } else {
        $('#live_class_upload_file').replaceWith(`<input class="form-control-file" type="file" id="live_class_upload_file" accept="video/mp4, video/webm" required>`);
        $('#upload_live_class_video_modal input[name="temp_dropbox_upload_data"]').remove();
        $('#live_class_upload_submit_btn').attr('onclick', 'uploadNewLiveClassrecording()');
    }
    $('#live_class_schedule_id').val(live_class_schedule_id);
    $('#scheduled_class_name').val(scheduled_class_name);
    $("#upload_live_class_video_modal").modal('show');
    $("#class_name").html(decodeStringToObject(scheduled_class_name));
    if ($('#card_live_class_course_calender').is(':hidden')) {           // Check live class calender view open or not.
        $('#modal_existing_classes_in_selected_course').modal('hide');
    } else {
        $('#calendar_view_class_details_modal').modal('hide');
    }
}

function uploadLiveClassRecordingToDropBox(video_file_object, live_class_schedule_id, video_duration_seconds, file_extention, scheduled_class_name=null) {
    // This is added to get the duration of live class downloaded video from file name where video duration comes infinity for webm files. 
    if (file_extention === 'webm' && video_duration_seconds === Infinity) {
        try {
            let file_name_properties = (video_file_object.name).match(/- ([0-9.]+)\.([a-zA-Z0-9]+)/);
            video_duration_seconds = parseFloat(file_name_properties[1]);
        } catch (error) {
            alert("This file is not supported.");
            return false;
        }
    }
    let html = `
        <h2 style="margin-top: 0; color: #4e3f3f;">Uploading file. Please wait!</h2>
        <div class="mt-4 mb-4" id="progress_bar_area">
            <div id="progress_bar"></div>
        </div>`;
    $("#overall_file_upload_progress_area").html(html);
    $("#modal_new_video_upload").modal("show");

    // Initialize dropbox service. This code is taken from the official dropbox JS SDK documentation: https://github.com/dropbox/dropbox-sdk-js/blob/main/examples/javascript/upload/index.html
    let dropbox_video_file_path = `/${TEMP_DROPBOX_UPLOAD_CONFIG.media_dump_path}/${live_class_schedule_id}/${Date.now()} - ${video_duration_seconds}.${file_extention}`;
    let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });

    // Initialize video file upload
    const UPLOAD_FILE_SIZE_LIMIT = 10 * 1024 * 1024;
    if (video_file_object.size < UPLOAD_FILE_SIZE_LIMIT) {
        // File is smaller than 10 Mb - use filesUpload API
        updateProgressBarWidth(50);
        dbx.filesUpload({ path: dropbox_video_file_path, contents: video_file_object }).then(function (response) {
            updateProgressBarWidth(100);
            updateDropBoxFileUploadData(dropbox_video_file_path, response.result.id, live_class_schedule_id, scheduled_class_name);
        }).catch(function (error) {
            console.log(error);
            alert("Error uploading file");
        });
    } else {
        // File is bigger than 10 MB - use filesUploadSession API
        const max_blob = 4 * 1024 * 1024; // 4MB - Dropbox JavaScript API suggested max file / chunk size and also suggested by dropbox support team.
        let work_items = [], offset = 0;
        while (offset < video_file_object.size) {
            let chunk_size = Math.min(max_blob, video_file_object.size - offset);
            work_items.push(video_file_object.slice(offset, offset + chunk_size));
            offset += chunk_size;
        }

        const task = work_items.reduce((acc, blob, idx, items) => {
            if (idx == 0) {
                // Starting multipart upload of file
                return acc.then(function () {
                    return dbx.filesUploadSessionStart({ close: false, contents: blob }).then(response => response.result.session_id);
                });
            } else if (idx < items.length - 1) {
                // Append part to the upload session
                return acc.then(function (session_id) {
                    let progress_width_percent = Math.round(idx * 100 / work_items.length);
                    updateProgressBarWidth(progress_width_percent);
                    let cursor = { session_id: session_id, offset: idx * max_blob };
                    return dbx.filesUploadSessionAppendV2({ cursor: cursor, close: false, contents: blob }).then(() => session_id);
                });
            } else {
                // Last chunk of data, close session
                return acc.then(function (session_id) {
                    updateProgressBarWidth(100);
                    let cursor = { session_id: session_id, offset: video_file_object.size - blob.size };
                    let commit = { path: dropbox_video_file_path, mode: 'add', autorename: true, mute: false };
                    return dbx.filesUploadSessionFinish({ cursor: cursor, commit: commit, contents: blob });
                });
            }
        }, Promise.resolve());

        task.then(function (response) {
            updateDropBoxFileUploadData(dropbox_video_file_path, response.result.id, live_class_schedule_id, scheduled_class_name);
        }).catch(function (error) {
            console.log(error);
            alert("Error uploading file");
        });
    }
    return false;
}

function updateDropBoxFileUploadData(dropbox_file_path, dropbox_file_id, live_class_schedule_id, scheduled_class_name=null) {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'update_dropbox_file_upload_data',
        live_class_schedule_id: live_class_schedule_id,
        dropbox_file_id: dropbox_file_id,
        dropbox_file_path: dropbox_file_path
    };
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let  user_access_level = resp.result.user.level;
            // In this case we are showing update ~2 second, because the progress transition gets completed to 100% after 2 second.
            setTimeout(() => {
                $("#overall_file_upload_progress_area").fadeOut(200, () => {
                    // Below snippet taken from: https://stackoverflow.com/questions/41078478/css-animated-checkmark#fromHistory
                    let html = `
                        <svg class="checkmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52">
                            <circle class="checkmark_circle" cx="26" cy="26" r="25" fill="none" />
                            <path class="checkmark_check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                        </svg>
                        <br/><br/>
                        <h3 style="margin-top: 0; color: #4e3f3f;">Done! Closing popup in 5 seconds.</h3>`;
                    $("#overall_file_upload_progress_area").html(html).show();
                    setTimeout(() => {
                        // Replacing upload video button with play recorded video button.
                        $("#modal_new_video_upload").modal('hide');
                        let html = `<i class="fa fa-lg fa-play-circle" style="cursor: pointer; font-weight: bold; color: #2196f3" data-toggle="tooltip" data-original-title="Play recorded video" onclick="playLiveClassRecordedVideo(this, ${live_class_schedule_id}, '${scheduled_class_name}')"></i>`;
                        if (user_access_level !== 10) {
                            html += `&nbsp;&nbsp;<i class="fa fa-lg fa-trash-o" style="cursor: pointer; font-weight: bold; color: #ff0000" data-toggle="tooltip" data-original-title="Delete recorded video" onclick="deleteRecordedVideo($(this), ${live_class_schedule_id})"></i>`;
                        }
                        if ($('#card_live_class_course_calender').is(':hidden')) {          // Check live class calender view open or not.
                            $(`#live_class_upload_btn_${live_class_schedule_id}`).parent().html(`&nbsp;&nbsp;${html}`);
                            $('#modal_existing_classes_in_selected_course').modal('show');
                        } else {
                            $(`#live_class_calender_view_recording_buttons`).html(`<span>${html}</span>`);
                            $('#calendar_view_class_details_modal').modal('show');
                            toggleScheduleLiveClassCalender("calendar_view");
                        }
                    }, 5000);
                });
            }, 1850);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function showAndScheduleLiveClasses(element, course_id, encoded_course_name, page_id, show_modal=true, allow_scheduling=true, subject_reset=true, auto_scroll=false) {
    if (show_modal) {
        $("input[name=schedule_date]").val('');
        $('#modal_existing_classes_in_selected_course').modal('show');
        $(element).prop('disabled', true).tooltip("hide");
        if (CHECK_YOUTUBE_LIVE_STREAM_ENABLED) {
            $(`#checkbox_enable_live_stream`).show();
        }
    }
    
    let course_name = decodeStringToObject(encoded_course_name);
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_scheduled_classes_data',
        course_id: course_id,
        page_id: page_id
    }
    $.post(url, request_ds, function (response) {
        if (response.status) {
            let json_data = response.result.data;
            let course_start_date = json_data.course_start_date.split(" ")[0];
            let course_end_date = json_data.course_end_date.split(" ")[0];
            if (allow_scheduling) {
                $('#card_live_classes .card-footer button').attr('onclick', `scheduleForLaterSubmitBtnHandler(this, ${course_id}, '${encoded_course_name}')`);
                $('#card_live_classes').show();
            } else {
                $('#card_live_classes').hide();
            }
            let subject_node = $('select[name=subject_id]');
            let course_description = JSON.parse(json_data.course_description);
            let subjects_data = course_description.subjects;
            let schedule_class_html = '';
            let pagination_html = '';
            $("input[name=schedule_date], input[name='end_date']").prop({
                'max': course_end_date + "T23:59"
            });
            if (new Date(course_start_date) > new Date()) {
                $("input[name=schedule_date], input[name='end_date']").prop({
                    'min': course_start_date + "T00:00"
                });
            }

            if (subjects_data && Object.keys(subjects_data).length !== 0) {
                if(subject_reset) {
                    let select_options_html = '<option value="" disabled selected>Select Subject</option>';
                    for (let key in subjects_data) {
                        select_options_html += `<option value="${key}">${subjects_data[key][0]} - (${subjects_data[key][1]})</option>`
                    }
                    subject_node.html(select_options_html).prop('required', true);
                    subject_node.parent().parent().show();
                }
            } else {
                subject_node.parent().parent().hide();
                subject_node.html('').prop('required', false);;
            }

            let subjects_data_str = JSON.stringify(subjects_data);

            // Add click event listener for the search or reset schedule button
            let card_scheduled_classes = $('#card_scheduled_classes button');
            card_scheduled_classes ? card_scheduled_classes.attr(
                'onclick',
                `updateExistingSchedulesCourseCard(
                    ${course_id},
                    '${encoded_course_name}',
                    ${page_id},
                    ${true}, // allow scheduling
                    ${false} , // reset search false
                    ${course_start_date} ,
                    ${course_end_date} ,
                    ${subjects_data_str} ,
                    ${json_data['max_participants_allowed']}
                )`) : '';

            let reset_schedule_search_btn = $('#reset_schedule_search_btn');
            reset_schedule_search_btn ? reset_schedule_search_btn.attr(
                'onclick',
                `updateExistingSchedulesCourseCard(
                    ${course_id},
                    '${encoded_course_name}',
                    ${page_id},
                    ${true}, //allow scheduling
                    ${true}, //reset search CASE
                    ${course_start_date},
                    ${course_end_date},
                    ${subjects_data_str},
                    ${json_data['max_participants_allowed']}
                )`) : '';

            // Bind keydown event to the search input field
            $(document).on('keydown', 'input[name="schedule_class_name"]', function (e) {
                // Check if the pressed key is Enter
                if (e.key === 'Enter' || e.keyCode === 13) {
                    e.preventDefault();
                    // Manually trigger click event on the search button
                    $('#search_schedule_class_btn').click();
                }
            });
            // Toggle the search container
            toggleSearchContainer(json_data['count'] < 2)

            if (json_data['count'] > 0) {
                schedule_class_html = getScheduledLiveClassesDataHTML(json_data['scheduled_live_classes_data'], page_id, course_id, response.result.user.level, encoded_course_name, allow_scheduling, course_start_date, course_end_date, subjects_data, json_data['max_participants_allowed']);
                let no_of_pages = Math.ceil(json_data['count'] / json_data['max_row_per_page']);
                if (no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
                    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function (_, data) {
                        if (isNaN(data)) {
                            pagination_html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            pagination_html += `
                                <li onclick="showAndScheduleLiveClasses(this, ${course_id}, '${encodeDataToString(course_name)}', ${data}, ${false}, ${allow_scheduling}, ${true}, ${true});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                            $('#card_scheduled_classes .card-footer').show();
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
            }  else {
                schedule_class_html = '<center class="mt-2"><h4 class="text-danger">No classes scheduled till now</h4></center>';
            }
            if (show_modal !== null) {
                $('#modal_existing_classes_in_selected_course .modal-title').html(course_name);
            }
            $("#table_scheduled_classes").html(schedule_class_html);
            $('#card_scheduled_classes .card-footer').html(pagination_html);
            $("#card_scheduled_classes").fadeIn();
            $('[data-toggle="tooltip"]').tooltip({ trigger: "hover" });               // Enable tooltips in general
            $('[data-toggle="tooltip"]').on('click', function () {                  // Hide the tooltip once the user has clicked on it. This is needed because once the user has clicks, a file-upload window opens, and the tooltip remains visible during that period, which doesn't looks good.
                $(this).tooltip('hide');
            });
            window.onfocus = function () {
                if (document.visibilityState === 'visible') {
                    // Clear input if reset button was clicked
                    $("#card_scheduled_classes input[name='schedule_class_name']").val('');
                    showAndScheduleLiveClasses(element, course_id, encodeDataToString(course_name), page_id, false, allow_scheduling, false);
                }
            };
        } else {
            alert(response.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        if (show_modal) {
            $(element).prop('disabled', false);
        }
    });
    if (auto_scroll) {
        $('.modal-body').animate({scrollTop: 0});
    }
}

function toggleSearchContainer(list_length) {
    const eg_search_container = $('#eg_search_container');
    setTimeout(() => {
        if (list_length) {
            eg_search_container.hide();
        } else {
            eg_search_container.show();
        }
    }, 100);
}

function getScheduledLiveClassesDataHTML(dataset, page_id, course_id, user_access_level, encoded_course_name, allow_scheduling, course_start_date, course_end_date, subjects_data=null, max_participant_allowed) {
    let html = "";
    if (dataset.length > 0) {
        $.each(dataset, function (idx, row) {
            `
            "row" DS is an array having below indexes:
                0:  schedule id
                1:  lecture_name
                2:  meeting_scheduled_date
                3:  duration_minutes
                4:  date_created
                5:  dropbox_video_available
                6:  recording_enabled
                7:  is_schedule_active
                8:  user_name
                9:  subject_id
                10: is_free
                11: live_stream_id
                12: last_ping_from_host
                13: study_material
                14: max_participants_allowed
            `
            let [html_btn_recording_and_delete, html_btn_schedule_action, html_btn_share_url, html_btn_network_data, show_study_material_file_html] = ['', '', '', '', ''];
            let is_date_editable = false;
            let current_date = new Date();
            if (new Date(current_date.setHours(current_date.getHours() + 1)) <= new Date(row[2])) {
                is_date_editable = true;
            }
            let formated_start_date = `${new Date(row[2]).getFullYear()}-${String(new Date(row[2]).getMonth() + 1).padStart(2,'0')}-${String(new Date(row[2]).getDate()).padStart(2,'0')}T${String(new Date(row[2]).getHours()).padStart(2,'0')}:${String(new Date(row[2]).getMinutes()).padStart(2,'0')}`
            let html_btn_live_class_edit_details = `
                <button class="btn btn-sm btn-warning edit_live_class_details mt-1" type="button" onclick="editSelectedLiveClassDetails(${row[0]}, '${course_start_date}', '${course_end_date}', '${formated_start_date}', ${is_date_editable}, '${row[9]}', ${user_access_level})" data-toggle="tooltip" data-placement="top" data-original-title="Edit Live Class details">
                    <i class="fa fa-pencil"></i>
                </button>
                <button class="btn btn-sm btn-success save_live_class_details mt-1" type="button" onclick="saveEditedLiveClassDetails(this, ${row[0]}, ${course_id}, '${encoded_course_name}', ${allow_scheduling}, ${page_id}, '${row[2]}')" data-toggle="tooltip" data-placement="top" data-original-title="Save edited live class details" style="display: none;">
                    <i class="fa fa-save"></i>
                </button>`;
            if (row[5]) {
                // Control here implies that there is already a recording available for this class
                let delete_button_html = user_access_level !== 10 ? `&nbsp;&nbsp;<i class="fa fa-lg fa-trash-o" style="cursor: pointer; font-weight: bold; color: #ff0000" data-toggle="tooltip" data-original-title="Delete recorded video" onclick="deleteRecordedVideo($(this), ${row[0]})"></i>` : '';
                html_btn_recording_and_delete = `
                    <i class="fa fa-lg fa-play-circle" style="cursor: pointer; font-weight: bold; color: #2196f3" data-toggle="tooltip" data-original-title="Play recorded video" onclick="playLiveClassRecordedVideo(this, ${row[0]}, '${encodeDataToString(row[1])}')"></i>
                    ${delete_button_html}`;
            }
            if (!row[11]) {
                if (row[7]) {
                    // Control here implies that class isn't over
                    html_btn_schedule_action = `
                    <button class="btn btn-sm btn-primary mt-1 disable_live_class_button_on_edit" type="button" onclick="openLiveClass(${true}, ${row[0]}, ${course_id}, '${encodeDataToString(row[1])}', ${row[6]}, ${row[14]})">
                        <i class="fa fa-dot-circle-o"></i> <span>Start Now</span>
                    </button>`;
                    // Using the link copied from this button, we can directly open the live class in the Android app. Also this button should be visible only as long as class isn't over.
                    html_btn_share_url = `
                    <button class="btn btn-sm btn-success mt-1 disable_live_class_button_on_edit" type="button" onclick="copyCourseShareURLOrLiveClassShareUrl(null, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Copy live class share URL">
                        <i class="fa fa-share-alt"></i>
                    </button>`;
                } else {
                    if (row[12]) {
                        html_btn_schedule_action = `
                            <button class="btn btn-sm btn-primary mt-1 disable_live_class_button_on_edit" type="button" onclick="getAttendeeStudentData(${row[0]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="Attendees Details">
                                <svg width="18px" height="18px" viewBox="0 0 28 28" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" fill="#ffffff" stroke="#ffffff"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <!-- Uploaded to: SVG Repo, www.svgrepo.com, Generator: SVG Repo Mixer Tools --> <title>ic_fluent_people_community_28_filled</title> <desc>Created with Sketch.</desc> <g id="🔍-Product-Icons" stroke="none" stroke-width="1" fill="none" fill-rule="evenodd"> <g id="ic_fluent_people_community_28_filled" fill="#ffffff" fill-rule="nonzero"> <path d="M17.75,18 C18.7164983,18 19.5,18.7835017 19.5,19.75 L19.5,21.7519766 L19.4921156,21.8604403 C19.1813607,23.9866441 17.2715225,25.0090369 14.0667905,25.0090369 C10.8736123,25.0090369 8.93330141,23.9983408 8.51446278,21.8965776 L8.5,21.75 L8.5,19.75 C8.5,18.7835017 9.28350169,18 10.25,18 L17.75,18 Z M18.2439108,11.9999135 L24.25,12 C25.2164983,12 26,12.7835017 26,13.75 L26,15.7519766 L25.9921156,15.8604403 C25.6813607,17.9866441 23.7715225,19.0090369 20.5667905,19.0090369 L20.3985759,19.007437 C20.0900029,17.9045277 19.1110503,17.0815935 17.9288034,17.0057197 L17.75,17 L16.8277704,17.0007255 C17.8477843,16.1757619 18.5,14.9140475 18.5,13.5 C18.5,12.9740145 18.4097576,12.4691063 18.2439108,11.9999135 Z M3.75,12 L9.75608915,11.9999135 C9.59024243,12.4691063 9.5,12.9740145 9.5,13.5 C9.5,14.8308682 10.0777413,16.0267978 10.996103,16.8506678 L11.1722296,17.0007255 L10.25,17 C8.9877951,17 7.92420242,17.85036 7.60086562,19.0094363 L7.5667905,19.0090369 C4.37361228,19.0090369 2.43330141,17.9983408 2.01446278,15.8965776 L2,15.75 L2,13.75 C2,12.7835017 2.78350169,12 3.75,12 Z M14,10 C15.9329966,10 17.5,11.5670034 17.5,13.5 C17.5,15.4329966 15.9329966,17 14,17 C12.0670034,17 10.5,15.4329966 10.5,13.5 C10.5,11.5670034 12.0670034,10 14,10 Z M20.5,4 C22.4329966,4 24,5.56700338 24,7.5 C24,9.43299662 22.4329966,11 20.5,11 C18.5670034,11 17,9.43299662 17,7.5 C17,5.56700338 18.5670034,4 20.5,4 Z M7.5,4 C9.43299662,4 11,5.56700338 11,7.5 C11,9.43299662 9.43299662,11 7.5,11 C5.56700338,11 4,9.43299662 4,7.5 C4,5.56700338 5.56700338,4 7.5,4 Z" id="🎨-Color"> </path> </g> </g> </g></svg>
                            </button>`;
                        html_btn_network_data = `
                            <button class="btn btn-sm btn-primary mt-1 disable_live_class_button_on_edit" type="button" onclick="getScheduledLiveClassNetworkData(this, ${row[0]}, '${encodeDataToString(row[1])}', '${encodeDataToString(row[12])}')" data-toggle="tooltip" data-placement="top" data-original-title="Network Data">
                                <i class="fa fa-signal"></i>
                            </button>`;
                    }
                    if (!row[5]) {
                        // Neither 'dropbox_video_available' nor 'is_schedule_active' exist, implying that meeting ended but no recorded video is available
                        html_btn_recording_and_delete += `<i class="fa fa-plus-circle" style="cursor: pointer; font-weight: bold; color: #4dbd74;" data-toggle="tooltip" data-original-title="Upload recorded video" id="live_class_upload_btn_${(row[0])}" onclick="showUploadLiveClassRecordingModal(${(row[0])}, '${encodeDataToString(row[1])}')"></i>`;
                    }
                }
            } else if (!row[5] && (new Date() >= new Date((new Date(row[2])).getTime() + row[3]*60000))) {      // Show upload or video play button after scheduled time + duration passed for live stream
                html_btn_recording_and_delete += `<i class="fa fa-plus-circle" style="cursor: pointer; font-weight: bold; color: #4dbd74;" data-toggle="tooltip" data-original-title="Upload recorded video" id="live_class_upload_btn_${(row[0])}" onclick="showUploadLiveClassRecordingModal(${(row[0])}, '${encodeDataToString(row[1])}')"></i>`;
            }
            if (row[13]) {
                let dropbox_file_id = JSON.parse(row[13])[0][0];    // This need to be changed when multiple files are allowed to add
                show_study_material_file_html = `
                    <span id="study_material_delete_${row[0]}"></span>
                    <div id="show_study_material_${row[0]}">
                        <i class="fa fa-file-pdf-o" style="font-size:2.5em; color:red; cursor:pointer;" onclick="getAttachedStudyMaterial(this, ${row[0]}, '${dropbox_file_id}')"></i>
                    </div>`;
            } else {
                show_study_material_file_html = `
                    <span id="study_material_delete_${row[0]}"></span>
                    <div id="show_study_material_${row[0]}"></div>`;
            }
            let delete_scheduled_class_html = user_access_level !== 10 ? `
                <button class="btn btn-sm btn-danger iphone_not_compatible mt-1 disable_live_class_button_on_edit" type="button" onclick="deleteSelectedCourseOrLiveClass(this, ${course_id}, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete Class">
                    <i class="fa fa-trash"></i>
                </button>` : '';
            html += `
                <tr id="tr_live_class_id_${row[0]}">
                    <td>${idx + 1 + (page_id - 1) * 20}</td>
                    <td style="padding-top:25px;">
                        <input class="form-control mb-2 scheduled_live_class_name" style="width: auto; max-width:200px;" type="text" name="live_class_name" value="${scapeSequence(row[1])}" title="${scapeSequence(row[1])}" required disabled>
                        <span>(${row[8]})</span><div class="mx-1" style="display:inline-block;">${html_btn_recording_and_delete}</div>
                    </td>
                    <td><span class="live_class_subjects">${row[9] ? subjects_data[row[9]][0] + '<br> (' + subjects_data[row[9]][1] + ')' : '-'}</span></td>
                    <td><div class="live_class_scheduled_date">${showFormattedDate(row[2], true)}</div></td>
                    <td>${row[3] ? `<input class="form-control live_class_duration" type="number" name="live_class_duration" value="${row[3]}"  min="1" max='1800' required disabled>` : '-'}</td>
                    ${max_participant_allowed.length > 0 ? `<td class="max_participants_allowed_cell_container"><input type="text" value="${row[14]}" class="form-control" name="max_participants_allowed" disabled></td>` : ``}
                    <td><input class="check_isfree" type="checkbox" value="1" ${row[10] ? "checked" : ""} disabled></td>
                    <td ${row[13] ? 'data-dropboxfileid=' + JSON.parse(row[13])[0][0] : ''}>
                        <div class="d-flex justify-content-center" id="study_material_btn_div_${row[0]}" style="display:${row[13] ? 'none !important': 'block'}">
                            <div class="btn btn-sm btn-success" onclick="showUploadLiveClassRecordingModal(${row[0]}, '${encodeDataToString(row[1])}', true)" style="border-radius:50%"><i class="fa fa-plus"></i></div>
                        </div>
                        ${show_study_material_file_html}
                    </td>
                    <td>
                        <div>${showFormattedDate(row[4])}</div>
                        <div class="small text-muted">${getTimeDifference(row[4])}</div>
                    </td>
                    <td>
                        ${html_btn_schedule_action}
                        ${html_btn_share_url}
                        ${html_btn_network_data}
                        ${html_btn_live_class_edit_details}
                        ${delete_scheduled_class_html}
                    </td>
                </tr>`
        });
        html = `
            <form>
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Lecture Name (Scheduler)</th>
                            <th>Subject (Teacher)</th>
                            <th>Start Date</th>
                            <th>Duration <p>(In minutes)</p></th>
                            ${max_participant_allowed.length > 0 ? '<th>Max Participants Allowed</th>' : ''}
                            <th>Is Free</th>
                            <th>Study Material</th>
                            <th>Date Created</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
                <input type="submit" style="display: none;">
            </form>`;
    }
    return html;
};

function editSelectedLiveClassDetails(live_class_id, course_start_date, course_end_date, live_class_start_date, is_date_editable, subject_id, user_access_level) {
    let tr_live_class = $(`#tr_live_class_id_${live_class_id}`);
    tr_live_class.find("input, .check_isfree").attr("disabled", false);
    // Hide action buttons except edit
    tr_live_class.find(".disable_live_class_button_on_edit").attr("disabled", true);
    if (user_access_level === 10) {
        tr_live_class.find(".check_isfree").attr("disabled", true);
    }
    tr_live_class.find(".edit_live_class_details").hide();
    tr_live_class.find(".save_live_class_details").show();
    if (is_date_editable) {
        tr_live_class.find('.live_class_scheduled_date').replaceWith(`<input class="form-control" type="datetime-local" name="schedule_date" required value=${live_class_start_date} min=${course_start_date + "T00:00"} max=${course_end_date + "T23:59"} onclick="this.showPicker && this.showPicker();">`);
    } else {
        tr_live_class.find('.live_class_scheduled_date').replaceWith(`<span tabindex="0" data-toggle="tooltip" data-original-title="The Start Date can only be modified up to one hour before the original scheduled time"><input class="form-control" type="datetime-local" name="schedule_date" required disabled style="pointer-events: none;" value=${live_class_start_date} min=${course_start_date + "T00:00"} max=${course_end_date + "T23:59"} onclick="this.showPicker && this.showPicker();"></span>`);
        $('[data-toggle="tooltip"]').tooltip({trigger: "hover"});
    }
    if (subject_id !== 'null') {
        tr_live_class.find('.live_class_subjects').replaceWith(`<select class="form-control" name="subject_id" required>${$('select[name=subject_id]').html()}</select>`);
        tr_live_class.find(`option[value=${subject_id}]`).prop('selected', true); 
    }
    let dropbox_file_id = $(`#study_material_btn_div_${live_class_id}`).parent().data('dropboxfileid');
    if (dropbox_file_id) {
        $(`#study_material_delete_${live_class_id}`).html(`<i class="fa fa-trash-o" style="color: red; font-size:2.5em; color:red; cursor:pointer;" onclick="removeAttachedStudyMaterial(this, ${live_class_id}, '${dropbox_file_id}')" data-toggle="tooltip" title="Delete study material"></i>`);
        tr_live_class.find('.fa-trash-o').show();
        tr_live_class.find('.fa-file-pdf-o').hide();
    }

    let max_participant_options_html = "";
    let max_participant_allowed = $('#card_live_classes').data('max_participant_allowed');
    let max_participant_select_html = ""
    if (max_participant_allowed.length > 1) {
        max_participant_allowed.forEach((element) => {
            max_participant_options_html += `<option value="${element}">${element}</option>`
        })
        max_participant_select_html = `<select class="form-control" name="max_participants_allowed">${max_participant_options_html}</select>`;
    } else {
        max_participant_select_html = `<select class="form-control" name="max_participants_allowed" disabled><option value="${max_participant_allowed[0]}" selected>${max_participant_allowed[0]}</option></select>`;
    }
    $(`#tr_live_class_id_${live_class_id} .max_participants_allowed_cell_container`).html(max_participant_select_html);
}

function editLiveClassByCalendarView(course_start_date, course_end_date, live_class_start_date, is_date_editable, subject_id, subject_data, user_access_level) {
    let form_live_class = $("#calendar_view_class_details_modal .modal-body .container form");
    form_live_class.find("input, .check_isfree").attr("disabled", false);
    // Hide action buttons except edit
    $("#calendar_view_class_details_modal .card-footer").find(".disable_button_on_edit_calendar_view").attr("disabled", true);
    if (user_access_level === 10) {
        form_live_class.find(".check_isfree").attr("disabled", true);
    }
    $("#calendar_view_class_details_modal .edit_live_class_details").hide();
    $("#calendar_view_class_details_modal .save_live_class_details").show();
    if (is_date_editable) {
        form_live_class.find('.live_class_scheduled_date').replaceWith(`<input class="form-control" type="datetime-local" name="schedule_date" required value="${getComparableDate(live_class_start_date, true)}" min=${getComparableDate(course_start_date) + "T00:00"} max=${getComparableDate(course_end_date) + "T23:59"}>`);
    } else {
        form_live_class.find('.live_class_scheduled_date').replaceWith(`<span tabindex="0" data-toggle="tooltip" data-original-title="The Start Date can only be modified up to one hour before the original scheduled time"><input class="form-control" type="datetime-local" name="schedule_date" required disabled style="pointer-events: none;" value="${getComparableDate(live_class_start_date, true)}" min=${getComparableDate(course_start_date) + "T00:00"} max=${getComparableDate(course_end_date) + "T23:59"} onclick="this.showPicker && this.showPicker();"></span>`);
        $('[data-toggle="tooltip"]').tooltip({trigger: "hover"});
    }
    if (subject_id !== 'null') {
        let select_option_html = `<option value="" disabled selected>Select Subject</option>`;
        $.each(decodeStringToObject(subject_data), function (key, value) {
            select_option_html += `<option value="${key}">${value[0]} - (${value[0]})</option>`;
        });
        form_live_class.find('.live_class_subjects').replaceWith(`<select class="form-control" name="subject_id_calender_view" required>${select_option_html}</select>`);
        form_live_class.find(`option[value=${subject_id}]`).prop('selected', true); 
    }

    let max_participant_options_html = ""; 
    let max_participant_select_html = "";
    let max_participant_allowed = $('#card_live_classes').data('max_participant_allowed');
    if (max_participant_allowed.length > 1) {
        max_participant_allowed.forEach((element) => {
            max_participant_options_html += `<option value="${element}">${element}</option>`
        })
        max_participant_select_html = `<select class="form-control" name="max_participants_allowed">${max_participant_options_html}</select>`;
    } else {
        max_participant_options_html = `<option value="${max_participant_allowed[0]}" selected>${max_participant_allowed[0]}</option>`
        max_participant_select_html = `<select class="form-control" name="max_participants_allowed" disabled>${max_participant_options_html}</select>`;
    }
    $(`#modal_max_participants_allowed_container`).html(max_participant_select_html);
}

function saveEditedLiveClassDetailsByCalendarView(btn_node, live_class_id, live_class_name, meeting_scheduled_date, course_id) {
    let live_class_form_node = $(`#calendar_view_class_details_modal form`);
    if (!live_class_form_node[0].checkValidity()) {
        live_class_form_node.find(':submit').click();
        return;
    }
    let subject_id = live_class_form_node.find("select[name='subject_id_calender_view']").val();
    let live_class_start_date = getFormattedDateWithTimezoneOffset($(live_class_form_node).find("input[name='schedule_date']").val());
    let time_duration = live_class_form_node.find("input[name='live_class_duration']").val().trim();
    let [start_date, today_date] = [new Date($(live_class_form_node).find("input[name='schedule_date']").val()), new Date()];
    if ((start_date.getTime() < today_date.getTime()) && (start_date.getTime() !== new Date(meeting_scheduled_date).getTime())) {
        return alert("You can't schedule a live class for a time that has already passed.");
    }
    let scheduled_date_changed = start_date.getTime() === new Date(meeting_scheduled_date).getTime() ? 0 : 1;

    // Disable button to prevent repeated inputs
    $(btn_node).attr("disabled", true);
    let request_ds = {
        "action": "edit_scheduled_classes",
        "live_class_id": live_class_id,
        "live_class_name": live_class_name,
        "time_durations": time_duration,
        "live_class_start_date": live_class_start_date,
        "scheduled_date_changed": scheduled_date_changed,
        "updated_live_class_status": live_class_form_node.find("input.check_isfree").is(":checked"),
        "course_id": course_id
    }
    if (subject_id) {
        request_ds['subject_id'] = subject_id
    }
    if (parseInt(live_class_form_node.find('[name="max_participants_allowed"]').val()) === 500 || ($('#card_live_classes').data('max_participant_allowed').length == 1 && parseInt($('#card_live_classes').data('max_participant_allowed')[0]) === 500)) {
        request_ds['max_participants_allowed'] = live_class_form_node.find('[name="max_participants_allowed"]').val() || $('#card_live_classes').data('max_participant_allowed')[0];
    }
    let url = "/wl_admin/live_classes";
    $.post(url, request_ds, function (response) {
        if (response.status) {
            $('#calendar_view_class_details_modal').modal('hide');
            toggleScheduleLiveClassCalender("calendar_view", meeting_scheduled_date);
            alert("Successfully updated!");
        } else {
            alert(response.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        $("#calendar_view_class_details_modal .card-footer").find(".disable_button_on_edit_calendar_view").attr("disabled", false);
    });
}

function getAttachedStudyMaterial(element, live_class_id, dropbox_file_id){
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_study_material_data_by_live_class_id',
        live_class_id: live_class_id,
        dropbox_file_id: dropbox_file_id
    }

    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let dropbox_file_url = resp.result.data;
            $(element).removeAttr('onclick');
            let study_material_node = $(element).parent();
            let study_material_html = study_material_node.html();
            study_material_node.html(`<a href="${dropbox_file_url}" target="_blank">${study_material_html}</a>`);
            window.open(dropbox_file_url, '_blank');
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function checkInputFilesType(element){
    if (!$(element).val().length) {
        alert("Please add a file!");
        return false;
    }
    let study_material_object = $(element).prop('files')[0];
    let file_extention = (study_material_object.name).split('.').pop();
    if (file_extention !== 'pdf'){
        alert("Selected wrong file! Only '.pdf' files are allowed.");
        $(element).val('');
        return false;
    }

    let study_material_file_size = study_material_object.size / 1024 / 1024;    // Converting file size in MB
    if (study_material_file_size > 15) {
        alert('Maximum 15 MB size file is allowed.');
        $(element).val('');
        return false;
    }
    $(element).prop('disabled', true);
}

function uploadStudyMaterialFileToDropBox(element, live_class_id){
    let pdf_input_element = $(element).parent().parent().find('input[type="file"]');
    checkInputFilesType(pdf_input_element);
    let study_material_object = $(pdf_input_element).prop('files')[0];
    if (study_material_object) {
        // Update modal HTML and show it
        let html = `
            <h2 style="margin-top: 0; color: #4e3f3f;">Uploading file. Please wait!</h2>
            <div class="mt-4 mb-4" id="progress_bar_area">
                <div id="progress_bar"></div>
            </div>`;
        $("#overall_file_upload_progress_area").html(html);
        $('#upload_live_class_video_modal').modal('hide');
        $("#modal_new_video_upload").modal("show");
        $("#overall_file_upload_progress_area h2").html("Checking file and initializing upload.");
        updateTempDropBoxConfigVariable(function() {
            let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });
            let dropbox_study_material_path = `/${TEMP_DROPBOX_UPLOAD_CONFIG.media_dump_path}/${Date.now()} - ${study_material_object.name}`;
            updateProgressBarWidth(50);
            dbx.filesUpload({ path: dropbox_study_material_path, contents: study_material_object }).then(function (dbx_response) {
                $(pdf_input_element).parent().find("input[name=temp_dropbox_upload_data]").val(JSON.stringify([dbx_response.result.id, study_material_object.name, dropbox_study_material_path]));
                updateProgressBarWidth(100);
                submitStudyMaterial(pdf_input_element, live_class_id);
            })
        })
    }
}

function submitStudyMaterial(element, live_class_id){
    let study_material_data = $(element).parent().find("input[name=temp_dropbox_upload_data]").val();
    let request_ds = {
        action: 'add_live_class_study_material_files',
        live_class_id: live_class_id,
        study_material_data: study_material_data
    }

    let url = "/wl_admin/live_classes";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            $("#overall_file_upload_progress_area").fadeOut(200, () => {
                // Below snippet taken from: https://stackoverflow.com/questions/41078478/css-animated-checkmark#fromHistory
                let html = `
                    <svg class="checkmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52">
                        <circle class="checkmark_circle" cx="26" cy="26" r="25" fill="none" />
                        <path class="checkmark_check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                    </svg>
                    <br/>
                    <h3 style="margin-top: 0; color: #4e3f3f;">Done! Closing pop-up in 5 seconds.</h3>`;
                $("#overall_file_upload_progress_area").html(html).show();
                setTimeout(() => {
                    $("#modal_new_video_upload").modal("hide");
                    $('#modal_existing_classes_in_selected_course').modal('show');
                }, 5000);
            });
            let dropbox_file_id = JSON.parse(study_material_data)[0];    // Need to changed later when multiple files are allowed
            $(`#study_material_btn_div_${live_class_id}`).parent().data('dropboxfileid', dropbox_file_id);
            $(`#study_material_btn_div_${live_class_id}`).prop("style", "display:none !important;");
            $(`#show_study_material_${live_class_id}`).html(`<i class="fa fa-file-pdf-o" style="font-size:2.5em; color:red; cursor:pointer;" onclick="getAttachedStudyMaterial(this, ${live_class_id}, '${dropbox_file_id}')"></i>`);
            $(`#show_study_material_${live_class_id}`).show();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function removeAttachedStudyMaterial(element, live_class_id, dropbox_file_id){
    $(element).css('pointer-events', 'none');
    if (window.confirm("Do you really want to remove this file?")) {
        let url = "/wl_admin/live_classes";
        let request_ds = {
            'action': 'delete_live_class_study_material_file',
            'live_class_id': live_class_id,
            'dropbox_file_id': dropbox_file_id
        };
        $('#add_loader').css('display', 'flex');
        $.post(url, request_ds, function(response){
            $('#add_loader').hide('fade', () => {
                if (response.status) {
                    $(`#study_material_btn_div_${live_class_id}`).show();
                    $(`#show_study_material_${live_class_id}, #study_material_delete_${live_class_id} .fa-trash-o`).hide();
                    $(element).parent().parent().removeData('dropboxfileid');
                    alert("Successfully Deleted!");
                } else {
                    alert(response.msg);
                    $(element).css('pointer-events', 'auto');
                }
            });
        }).fail(function () {
            $('#add_loader').hide('fade', () => {
                alert("Server side error");
            });
        })
    } else {
        $(element).css('pointer-events', 'auto');
    }
}

function saveEditedLiveClassDetails(btn_node, live_class_id, course_id, encoded_course_name, allow_scheduling, page_id, meeting_scheduled_date) {
    let tr_live_class = $(`#tr_live_class_id_${live_class_id}`);
    let form_node = tr_live_class.parents("form");
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    let live_class_name = tr_live_class.find("input[name='live_class_name']").val().trim();
    let subject_id = tr_live_class.find("select[name='subject_id']").val();
    let live_class_start_date = getFormattedDateWithTimezoneOffset($(tr_live_class).find("input[name='schedule_date']").val());
    let time_duration = tr_live_class.find("input[name='live_class_duration']").val().trim();
    let [start_date, today_date] = [new Date($(tr_live_class).find("input[name='schedule_date']").val()), new Date()];
    if ((start_date.getTime() < today_date.getTime()) && (start_date.getTime() !== new Date(meeting_scheduled_date).getTime())) {
        return alert("You can't schedule a live class for a time that has already passed.");
    }
    let scheduled_date_changed = start_date.getTime() === new Date(meeting_scheduled_date).getTime() ? 0 : 1;
    // Disable button to prevent repeated inputs
    $(btn_node).attr("disabled", true);
    let request_ds = {
        "action": "edit_scheduled_classes",
        "live_class_id": live_class_id,
        "live_class_name": live_class_name,
        "time_durations": time_duration,
        "live_class_start_date": live_class_start_date,
        "scheduled_date_changed": scheduled_date_changed,
        "updated_live_class_status": tr_live_class.find("input.check_isfree").is(":checked"),
        "course_id": course_id
    }
    if (subject_id) {
        request_ds['subject_id'] = subject_id
    }

    if (parseInt(tr_live_class.find("select[name='max_participants_allowed']").val()) == 500 || ($('#card_live_classes').data('max_participant_allowed').length == 1 && parseInt($('#card_live_classes').data('max_participant_allowed')[0]) === 500)) {
        request_ds['max_participants_allowed'] = tr_live_class.find("select[name='max_participants_allowed']").val() || $('#card_live_classes').data('max_participant_allowed')[0];
    }


    let url = "/wl_admin/live_classes";
    $.post(url, request_ds, function (response) {
        if (response.status) {
            showAndScheduleLiveClasses(this, course_id, encoded_course_name, page_id, true, allow_scheduling)
            alert("Successfully updated!");
        } else {
            alert(response.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        tr_live_class.find(".disable_live_class_button_on_edit").attr("disabled", false);
    });
}

function getPaginationHTML(total_entries, max_entries_per_page, current_selected_page, callback_function_name) {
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

    let no_of_pages = Math.ceil(total_entries / max_entries_per_page);
    let html_pagiation = "";
    if (no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
        let pages_with_pagination = getPaginationArrayWithDots(current_selected_page, no_of_pages);
        $.each(pages_with_pagination, function (_, page_value) {
            if (isNaN(page_value)) {
                html_pagiation += `<li class="page-item"><a class="page-link dot-pagination">${page_value}</a></li>`;
            } else {
                html_pagiation += `
                <li onclick="${callback_function_name}(${page_value});" class="page-item ${(current_selected_page == page_value) ? 'active' : ''}">
                    <a class="page-link">${page_value}</a>
                </li>`;
            }
        });
        html_pagiation = `
        <div class="row justify-content-center">
            <nav aria-label="...">
                <ul class="pagination justify-content-center" style="margin: auto;">
                    ${html_pagiation}
                </ul>
            </nav>
        </div>`;
    }
    return html_pagiation;
}

function setMinEndDate() {
    let form_node = $('#edit_live_class_course_modal form');
    let course_start_date = new Date(form_node.find("input[name='live_class_course_start_date']").val());
    if (course_start_date > new Date()) {
        form_node.find("input[name='live_class_course_end_date']").attr('min', `${getComparableDate(course_start_date)}`);
    }
}

function editSelectedCourseDetails(course_id, course_name, original_price, current_price, is_active, course_start_date, course_end_date, desktop_image_url, mobile_image_url, description) {
    course_name = decodeStringToObject(course_name);
    let subjects_list = description ? (decodeStringToObject(description).subjects ? decodeStringToObject(description).subjects : {}) : {};
    let live_class_course_details_html = `
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Course Name <sup class="red">*</sup></label>
            <div class="col-md-6">
                <input class="form-control" type="text" name="course_name" minlength="4" value="${scapeSequence(course_name)}" title="${scapeSequence(course_name)}" required>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Active <sup class="red">*</sup></label>
            <div class="col-md-6">
                <input type="checkbox" name="active" value="1" ${is_active ? "checked" : ""}>    
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Original Price <sup class="red">*</sup></label>
            <div class="col-md-6 form-inline">
                <div class="currency_box">${CURRENCY_SYMBOL}</div>
                <input class="form-control d-inline" style="width:calc(100% - 30px);" type="number" min="${LCCO_BASE_PRICE}" step="0.01" max="999999" name="orig_price" value="${original_price}" required>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Current Price <sup class="red">*</sup></label>
            <div class="col-md-6 form-inline">
                <div class="currency_box">${CURRENCY_SYMBOL}</div>
                <input class="form-control d-inline" style="width:calc(100% - 30px);" type="number" min="${LCCO_BASE_PRICE}" step="0.01" name="curr_price" value="${current_price}" required>
            </div>
        </div>
        <div class="form-group row justify-content-center" id="update_image_upload">
            <label class="col-md-3 col-form-label">Upload Course Banner Image <sup class="red">*</sup><br>
                <span class="small text-muted">Image size must be less than 1 MB.</span>
            </label>
            <div class="col-md-6">
                <div class="form-group">
                <!-- The upload icon will become visible once the image is uploaded, allowing for the option to replace it by re-uploading. -->
                    <div class="mb-1" ><strong>Desktop</strong></div>
                    <div class="preview_image_container desktop_banner_image">
                        <div class="row">
                            <div class="col-md-12">
                                <img class="img-responsive" src="${desktop_image_url}" style="max-width: 100%;"/>
                                <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('edit_course_image_desktop')">Change Image</button>
                            </div>
                        </div>
                    </div>
                    <div class="input_image_container desktop_banner_image" style="display: none;">
                        <input class="custom-form-file" type="file" name="edit_course_image_desktop" accept=".png, .jpg" onchange="showImagePreview(this, 'desktop')">
                        <span class="small text-muted">Desktop screen image (Recommended size: 1000 x 500)</span>
                    </div>
                </div>
                <div class="form-group">
                    <!-- In case you relocate the position of "preview_image_container" please update the logic of function "getInputPreviewContainerByName()" defined in JS -->
                    <div class="mb-1"><strong>Mobile</strong></div>
                    <div class="preview_image_container" style="max-width: 50%;">
                        <div class="row">
                            <div class="col-md-12">
                                <img class="img-responsive" src="${mobile_image_url}" style="max-width: 100%;"/>
                                <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('edit_course_image_mobile')">Change Image</button>
                            </div>
                        </div>
                    </div>
                    <div class="input_image_container" style="display: none;">
                        <input class="custom-form-file" type="file" name="edit_course_image_mobile" accept=".png, .jpg" onchange="showImagePreview(this, 'mobile')">
                        <span class="small text-muted">Mobile screen image (Recommended size: 600 x 300)</span>
                    </div>
                </div>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Course Duration <sup class="red">*</sup></label>
            <div class="col-md-6">
                <div class="row">
                    <div class="col-md-5">
                        <input class="form-control" type="date" name="live_class_course_start_date" value="${course_start_date}" min="${course_start_date}" onchange="setMinEndDate()" onclick="this.showPicker && this.showPicker();" required>
                    </div>
                    <div class="col-md-2">
                        <div style="text-align:center; padding-top:4px;">To</div>
                    </div> 
                    <div class="col-md-5">
                        <input class="form-control" type="date" name="live_class_course_end_date" onchange="calculateDurationOfCourse();" value="${course_end_date}" min="${getComparableDate(new Date())}" onclick="this.showPicker && this.showPicker();" required>
                    </div>
                </div>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">About Course <sup class="red">*</sup></label>
            <div class="col-md-6">
                <textarea class="form-control" rows="4" name="about_course" data-value="${description}" required>${(decodeStringToObject(description)).about}</textarea>
            </div>
        </div>
        <div class="row form-group justify-content-center" ${Object.keys(subjects_list).length > 0 ? '' : 'style="display: none;"'}>
            <label class="col-md-3 col-form-label">Subjects <sup class="red">*</sup></label>
            <div class="col-md-6 text-center">
                <table class="table table-sm table-smtable-responsive-sm mb-0 text-center table-bordered" style="text-align: center; border: none;" id="subjects_table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Subject Name</th>
                            <th>Teacher Name</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
                <button class="btn btn-sm btn-success mt-3 mr-2" type="button" style="border-radius: 50%;" onclick="addSubjectRowEditCourse(this)"><i class="fa fa-plus" aria-hidden="true"></i></button>
            </div>
        </div>
        <div class="text-center">
            <button class="btn btn-success" onclick="saveEditedCourseDetails(this, ${course_id})">Save</button>
        </div>
        <input type="submit" hidden>`;

    $('#edit_live_class_course_modal form').html(live_class_course_details_html);
    if (Object.keys(subjects_list).length > 0) {
        let count = 0;
        let subject_rows = ""
        $.each(subjects_list, function (key, value) {
            count += 1;
            subject_rows += `
                <tr data-subjectid="${key}">
                    <td>${count}</td>
                    <td><input class="form-control" type="text" name="subject_name_${count}" value="${value[0]}" required></td>
                    <td><input class="form-control" type="text" name="teacher_name_${count}" value="${value[1]}" required></td>
                    <td style="border:none;"><button class="btn btn-sm btn-danger"  type="button"  style="border-radius: 50%;" onclick="removeSubjectRowEditCourse(this, ${value[2]})" ${value[2] ? 'disabled data-toggle="tooltip" data-placement="top" data-original-title="This subject cannot be deleted as it is already being used in live classes."' : ''}><i class="fa fa-trash" aria-hidden="true"></i></button></td>
                </tr>`;
        });
        $('#edit_live_class_course_modal form tbody').html(subject_rows);
    }
    $('#edit_live_class_course_modal').modal('show');
    $('[data-toggle="tooltip"]').tooltip({trigger: "hover"});
    // Hide desktop image icon if image url is not available
    if (desktop_image_url === 'null') {
        $('#update_image_upload div.preview_image_container.desktop_banner_image').hide();
        $('#update_image_upload div.input_image_container.desktop_banner_image').show();
    }
}

function addSubjectRowEditCourse(element) {
    let table_body = $(element).parent().find('tbody');
    let table_row_last_idx = table_body.find('tr').length + 1;
    let new_table_row_html = `
        <tr>
            <td>${table_row_last_idx}</td>
            <td><input class="form-control" type="text" name="subject_name_${table_row_last_idx}" required></td>
            <td><input class="form-control" type="text" name="teacher_name_${table_row_last_idx}" required></td>
            <td style="border:none;"><button class="btn btn-sm btn-danger"  type="button"  style="border-radius: 50%;" onclick="removeSubjectRowEditCourse(this)"><i class="fa fa-trash" aria-hidden="true"></i></button></td>
        </tr>`;
    table_body.append(new_table_row_html);
}

function removeSubjectRowEditCourse(element, prevent_delete = false) {
    let table_row_last_idx = $(element).parent().parent().parent().find('tr').length;
    if (table_row_last_idx === 1) {
        return alert("Atleast 1 subject required.");
    }
    if ($(element).parent().parent().data('subjectid') && prevent_delete) {
        return alert("This subject cannot be deleted as it is already being used in live classes.");
    } else {
        $(element).parent().parent().remove();
    }
}

function deleteSelectedCourseOrLiveClass(btn_node, course_id, scheduled_live_class_id) {
    /*
    This function does course/live_class deletion in 2 steps:
    > STEP 1: Do an API call to checks if the current course's live class videos are being used in video courses.
              This allows making the correct decision in the next step.
    > STEP 2: If the course had live class videos that were being used in video courses, then we ask the user if he wants those videos to
              be deleted or not. If the course videos weren't used in any place, we directly delete the live class videos associated with the course.

    Whether a "live class" or a "course" has to be deleted is decide by the argument "scheduled_live_class_id". When "scheduled_live_class_id" is "null" then its considered to be a case of course deletion.
    And when its not "null" its considered to be a case of deleting only a video inside the course.
    */
    function btnAfterSubmitAction() {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        // Hide the tooltip after click as it doesnt gets hidden automatically until clicking on it again
        $(btn_node).tooltip("hide");
    }
    $(btn_node).attr("disabled", true);
    // Do API call for step 1 to check if the live class recorded video is being used in any video course.
    let request_ds = {
        "action": "delete_live_class_course",
        "sub_action": "step_1_check_usage_in_video_course",
        "course_id": course_id,
    }
    // "scheduled_live_class_id" is an optional argument and should only be passed when its not "null"
    if (scheduled_live_class_id) {
        request_ds["scheduled_live_class_id"] = scheduled_live_class_id;
    }
    let url = "/wl_admin/live_classes";
    $('#add_loader').css('display', 'flex');
    $.post(url, request_ds, function (resp) {
        $('#add_loader').hide('fade', () => {
            if (resp.status) {
                let course_usage_list = resp.result.data;
                let confirm_msg, skip_deleting_recorded_video_if_used_in_video_course = true;
                if (course_usage_list.length > 0) {
                    confirm_msg = `${scheduled_live_class_id ? "Selected live class recorded video from this course is" : "Some live class recorded videos from this course are"} being used in video courses listed below:\n${course_usage_list.map((name, idx) => `${idx + 1}. ${name}`).join("\n")}\n\nDo you want to delete the copies of ${scheduled_live_class_id ? "this" : "this course's"} recorded video being used in above listed courses as well ?`;
                    skip_deleting_recorded_video_if_used_in_video_course = !confirm(confirm_msg);
                }
                // Prepare "request_ds" for step 2 course deletion
                if (skip_deleting_recorded_video_if_used_in_video_course) {
                    request_ds["skip_deleting_recorded_video_if_used_in_video_course"] = 1;
                } 
                // Take final confirmation
                let final_confirmation_msg;
                if (course_usage_list.length > 0) {
                    if (skip_deleting_recorded_video_if_used_in_video_course) {
                        final_confirmation_msg = `You have chosen to delete the ${scheduled_live_class_id ? "live class" : "course"} but exclude deleting ${scheduled_live_class_id ? "its recorded video copies" : "the copy of its recorded videos"} which are being used in video courses. Confirm ?`;
                    } else {
                        final_confirmation_msg = `You have chosen to delete the ${scheduled_live_class_id ? "recorded video including its copies" : "course and also delete its recorded videos that are"} being used in video courses. Confirm ?`;
                    }
                } else {
                    final_confirmation_msg = `You have chosen to delete the ${scheduled_live_class_id ? "selected live class" : "course"}. Confirm ?`;
                }
                if (confirm(final_confirmation_msg)) {
                    request_ds["sub_action"] = "step_2_delete_live_class_course"
                    $('#add_loader').css('display', 'flex');
                    $.post(url, request_ds, function (resp) {
                        $('#add_loader').hide('fade', () => {
                            if (resp.status) {
                                // When pagination will not be available below line will become NaN
                                let current_pagination_page_number = parseInt($("#table_existing_classes .pagination li.active").text().trim());
                                if (isNaN(current_pagination_page_number)) {
                                    current_pagination_page_number = 1;
                                }
                                updateExistingCoursesCard(current_pagination_page_number);
                                // Show friendly neighbourhood alert.
                                alert(`${scheduled_live_class_id ? "Live class" : "Course"} deleted.`);
                                btnAfterSubmitAction();
                            } else {
                                alert(resp.msg);
                            }
                        });
                    }).fail(function () {
                        $('#add_loader').hide('fade', () => {
                            alert("Server side error");
                        });
                    }).always(function () {
                        btnAfterSubmitAction();
                    });;
                } else {
                    alert("Delete operation cancelled.");
                    btnAfterSubmitAction();
                }
            } else {
                alert(resp.msg);
                btnAfterSubmitAction();
            }
        });
    }).fail(function () {
        $('#add_loader').hide('fade', () => {
            alert("Server side error");
            btnAfterSubmitAction();
        });
    });
}

function saveEditedCourseDetails(btn_node, course_id) {
    let form_node = $('#edit_live_class_course_modal form');
    let course_name = form_node.find("input[name='course_name']").val().trim();
    let is_active = form_node.find("input[name='active']").is(":checked");
    let orig_price = parseFloat(form_node.find("input[name='orig_price']").val());
    let curr_price = parseFloat(form_node.find("input[name='curr_price']").val());
    let course_start_date = new Date(form_node.find("input[name='live_class_course_start_date']").val());
    let course_end_date = new Date(form_node.find("input[name='live_class_course_end_date']").val());
    let about_course = form_node.find('textarea[name="about_course"]').val().trim();
    let description = decodeStringToObject(form_node.find('textarea[name="about_course"]').data("value"));
    // Empty course name or about course, if its have only blank spaces
    if (!course_name) form_node.find("input[name='course_name']").val("");
    if (!about_course) form_node.find('textarea[name="about_course"]').val("");
    // Validate input
    form_node.find("input[name='orig_price']").attr("min", LCCO_BASE_PRICE);
    form_node.find("input[name='curr_price']").attr("max", orig_price);
    if (!form_node[0].checkValidity()) {
        form_node.find('input[type="submit"]').click();
        return;
    }
    let subjects_ds = {}
    form_node.find('tbody tr').each(function (index, element) {
        let subject_id = $(element).data('subjectid');
        let subject_name = $(element).find(`input[name="subject_name_${index + 1}"]`).val();
        let teacher_name = $(element).find(`input[name="teacher_name_${index + 1}"]`).val();
        if (subject_id) {
            subjects_ds[subject_id] = [subject_name, teacher_name];
        } else {
            if (subjects_ds.new) {
                subjects_ds['new'].push([subject_name, teacher_name]);
            } else {
                subjects_ds['new'] = [[subject_name, teacher_name]];
            }
        }
    });
    description.about = about_course;
    description.subjects = subjects_ds;
    description = JSON.stringify(description);
    if (course_start_date > course_end_date) {
        alert(`Please select the end date of the course equal to or later than the start date`);
        return;
    }
    course_end_date.setHours(23, 59, 59);        // Set last hours minute and second because the user can access the course whole end day.
    // Disable button to prevent repeated inputs
    $(btn_node).attr("disabled", true);
    let request_ds = {
        "action": "save_edited_live_class_course_details",
        "course_id": course_id,
        "course_name": course_name,
        "orig_price": orig_price,
        "curr_price": curr_price,
        "is_active": is_active ? 1 : 0,
        "course_start_date": course_start_date.toISOString(),
        "course_end_date": course_end_date.toISOString(),
        "description": description
    }

    let course_banner_image = form_node.find("input[type=file]")[1].files[0];
    let course_banner_desktop_image = form_node.find("input[type=file]")[0].files[0];
    let previous_course_banner_img_path = $(`#tr_existing_course_id_${course_id}`).find(".course_banner_img").prop('src');
    let previous_course_desktop_banner_img_path = $(`#tr_existing_course_id_${course_id}`).find(".course_banner_desktop_img").prop('src');
    if (course_banner_image) {
        request_ds['course_banner_image'] = course_banner_image;
        request_ds['previous_course_banner_img_path'] = previous_course_banner_img_path;
    }
    if (course_banner_desktop_image) {
        request_ds['course_banner_desktop_image'] = course_banner_desktop_image;
        request_ds['previous_course_desktop_banner_img_path'] = previous_course_desktop_banner_img_path;
    }

    let form_data = new FormData();
    $.each(request_ds, function (key, value) {
        form_data.append(key, value);
    });
    let url = "/wl_admin/live_classes";
    $.ajax({
        url: url,
        type: "POST",
        data: form_data,
        contentType: false,
        processData: false,
    }).done(function(response) {
        if (response.status) {
            // When pagination will not be available below line will become NaN
            let current_pagination_page_number = parseInt($("#table_existing_classes .pagination li.active").text().trim());
            if (isNaN(current_pagination_page_number)) {
                current_pagination_page_number = 1;
            }
            updateExistingCoursesCard(current_pagination_page_number);
            // Close edit live class course details modal.
            $('#edit_live_class_course_modal').modal('hide');
            alert("Successfully updated!");
        } else {
            alert(response.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        // Hide the tooltip after click as it doesnt gets hidden automatically until clicking on it again
        $(btn_node).tooltip("hide");
    });
}

function enableDisableSubjectsInCourse(element) {
    if ($(element).prop('checked')) {
        $("#subjects_table").parent().show();
        $("#subjects_table input").prop('required', true);
        $(element).val(1);
    } else {
        $("#subjects_table").parent().hide();
        $("#subjects_table input").prop('required', false);
        $(element).val(0);
    }
}

function showHideScheduleClassModal(show) {
    $('#card_network_graph').hide();
    $('#modal_student_details .modal-body .container').html("");
    if ($("#card_live_class_course_calender").is(":visible")) {
        if (show)   $('#calendar_view_class_details_modal').modal('show');
        else        $('#calendar_view_class_details_modal').modal('hide');
    } else {
        if (show)   $('#modal_existing_classes_in_selected_course').modal('show');
        else        $('#modal_existing_classes_in_selected_course').modal('hide');
    }
}

function updateLanguage(lang_map) {
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    let select_option_html = `<option value="" disabled selected>Select Language</option>`;
    for (let key in lang_map) {
        select_option_html += `<option value="${key}">${lang_map[key]}</option>`;
    }
    $("select[name=lang_code]").html(select_option_html);
}

function copyCourseShareURLOrLiveClassShareUrl(course_id, live_class_schedule_id, exam_url=null) {
    if (course_id !== null) {
        let data = {"act_code": 1, "act_data": course_id, "exam_url": exam_url}             // exam_url used to redirect live class course on L2 page for web
        let share_url = window.origin + `/static/media/appx_dl.html?digest=${btoa(JSON.stringify(data))}`;
        if (COOKIE_FOR_IPHONE !== null) {
            // In case of iPhone, it will send event to React to copy the url.
            let msg_parent = {
                'if_action': 'copy_share_url',
                'if_data': share_url
            }
            parent.postMessage(msg_parent, "*");
        } else {
            navigator.clipboard.writeText(share_url);
        }
        generateAlert(true, "Course share URL copied to clipboard.");
    } else if (live_class_schedule_id !== null) {
        // Check clients have iOS app
        let is_ios_app = false;
        let client_features_status = localStorage.getItem('client_features_status') ? JSON.parse(localStorage.getItem('client_features_status')) : null;
        if (client_features_status !== null && 'ft_ios_app_created' in client_features_status && client_features_status["ft_ios_app_created"]) {
            is_ios_app = true;
        }
        let data = {"act_code": 2, "act_data": live_class_schedule_id, "is_ios_app": is_ios_app}
        let share_url = window.origin + `/static/media/appx_dl.html?digest=${btoa(JSON.stringify(data))}`;
        if (COOKIE_FOR_IPHONE !== null) {
            // In case of iPhone, it will send event to React to copy the url.
            let msg_parent = {
                'if_action': 'copy_share_url',
                'if_data': share_url
            }
            parent.postMessage(msg_parent, "*");
        } else {
            navigator.clipboard.writeText(share_url);
        }
        generateAlert(true, "Live class share URL copied to clipboard.");
    }
}

function appendLiveClassScheduleHTML(previous_form_node=null) {
    let live_class_cards_count = $('#card_live_classes .callout.callout-info').length;
    let live_class_card_index = 0;
    let form_node = $("#card_live_classes form");
    let course_end_date;
    let course_start_date = getFormattedDateForDateInput();
    if (!form_node[0].checkValidity()) {
        form_node.find('input[type="submit"]').click();
        return;
    }
    // It is used to allot live_class_card_index in sequential manner.
    if (live_class_cards_count !== 0) {
        live_class_card_index = parseInt($(`#card_live_classes .callout.callout-info`).last().data("value")) + 1;
        course_start_date = $(`#card_live_classes .callout.callout-info .live_class_schedule_date input`).attr('min');
        course_end_date = $(`#card_live_classes .callout.callout-info .live_class_schedule_date input`).attr('max');
    }
    let subject_node = $('select[name=subject_id]')[0];
    let subject_avail_in_course = subject_node && subject_node.children.length > 0;

    let html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1 live_class_${live_class_card_index} px-3 pb-3" data-value="${live_class_card_index}">
            <button type="button" class="close close_form bulk_schedule_close_button p-2" onclick="removeSchedule(${live_class_card_index})"style="font-size: 14px">&#10005;</button>
            <small class="text-muted schedule_card_number">Schedule ${live_class_cards_count + 1}</small>
            <div class="row form-group justify-content-center">
                <label class="col-md-3 col-form-label">Class Name <sup class="red">*</sup></label>
                <div class="col-md-6">
                    <input class="form-control" type="text" name="lecture_name" required>
                </div>
            </div>
            <div class="row form-group justify-content-center" style="${subject_avail_in_course ? '': 'display: none;'}">
                <label class="col-md-3 col-form-label">Subject <sup class="red">*</sup></label>
                <div class="col-md-6">
                    <select class="form-control" name="subject_id" ${subject_avail_in_course ? 'required' : ''}>
                    ${subject_avail_in_course ? $('select[name=subject_id]').html() : ''}
                    </select>
                </div>
            </div>
            <div class="row form-group justify-content-center" id="live_stream_url" style="display: none;">
                <label class="col-md-3 col-form-label">YouTube Live Stream URL<sup class="red">*</sup></label>
                <div class="col-md-6">
                    <input class="form-control" type="text" name="live_stream_url">
                    <p class="small text-muted">Please provide the YouTube Live Stream URL generated by YouTube Studio&#183; <br>For Example&#58; [https://youtube.com/live/XXXXXXXXXXX?feature=share]</p>
                </div>
            </div>

            ${(CHECK_RECORDING_FEATURE_ENABLED || live_class_cards_count === 0) ? `
                <div class="row form-group justify-content-center mb-0 row_checkbox_recording_enabled" ${CHECK_RECORDING_FEATURE_ENABLED ? '' : 'style="display:none;"'}>
                    <label class="col-md-3 col-form-label">Enable Auto Recording <sup class="optional">optional</sup></label>
                    <div class="col-md-6 mt-1">
                        <label class="switch-sm switch-label switch-pill switch-primary mt-1 mb-0">
                            <input class="switch-input" type="checkbox" name="checkbox_enable_recording" onchange="hideLiveStreamOptionOnEnable(this)">
                            <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                        </label>
                        <div class="small field_name_help_text text-muted">You can also start recording anytime within the class.</div>
                    </div>
                </div>` : ''}
            <div class="row form-group justify-content-center mb-0 repeat_schedule_class">
                <label class="col-md-3 col-form-label">Repeat Weekly <sup class="optional">optional</sup></label>
                <div class="col-md-6 mt-1">
                    <label class="switch-sm switch-label switch-pill switch-primary mt-1">
                        <input class="switch-input" type="checkbox" name="checkbox_enable_repeat" onchange="selectRepeatClass(this)">
                        <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                    </label>
                </div>
            </div>
            <div class="row form-group justify-content-center" id="choose_weekdays" style="display:none;">
                <label class="col-md-3 col-form-label">Days To Repeat <sup class="red">*</sup></label>
                <div class="col-md-6 select-days">
                    <select class="selectpicker show-tick select-all" multiple data-width="100%" data-done-button="true" data-container="body" data-actions-box="true">
                        <option value=0>Monday</option>
                        <option value=1>Tuesday</option>
                        <option value=2>Wednesday</option>
                        <option value=3>Thursday</option>
                        <option value=4>Friday</option>
                        <option value=5>Saturday</option>
                        <option value=6>Sunday</option>
                    </select>
                    <small class="text-muted">The classes will be scheduled as per the Start Date's time</small>
                </div>
            </div>
            <div class="row form-group justify-content-center schedule_later_items live_class_schedule_date">
                <label class="col-md-3 col-form-label">Schedule Date <sup class="red">*</sup></label>
                <div class="col-md-6">
                    <input class="form-control iphone_date_time_css" type="datetime-local" name="schedule_date" min="${course_start_date}" max="${course_end_date ? course_end_date : ''}" onclick="this.showPicker && this.showPicker();" required>
                </div>
            </div>
            <div class="row form-group justify-content-center schedule_later_items" style="display:none;">
                <label class="col-md-3 col-form-label">End Date <sup class="red">*</sup></label>
                <div class="col-md-6">
                    <input class="form-control iphone_date_time_css end_date" type="datetime-local" name="end_date"  min="${course_start_date}" max="${course_end_date ? course_end_date : ''} onclick="this.showPicker && this.showPicker();"">
                </div>
            </div>
            <div class="row form-group justify-content-center schedule_later_items">
                <label class="col-md-3 col-form-label">Duration (minutes) <sup class="red">*</sup></label>
                <div class="col-md-6">
                    <input class="form-control" type="number" min="1" max='1800' name="duration_minutes" required>
                </div>
            </div>
            <div class="row form-group justify-content-center" id="max_participant_allowed">
                <label class="col-md-3 col-form-label">Max Participants Allowed <sup class="red">*</sup></label>
                <div class="col-md-6 max_participant_allowed_input_container"></div>
            </div>
            <input type="submit" hidden>
        </div>`;
    // Here we are making empty previous schedule form node html
    if (previous_form_node) {
        // Empty the pre-filled fields
        previous_form_node.html('');
    }
    $(`#card_live_classes form`).append(html);
    addMaxParticipantOptions()
    // Initiating the selectpicker for weekly schedule options.
    initializeSelectPicker();
    // Show Screen camera together alert message on load schedule live class card
    $('#screen_camera_together_alert_msg').show();
    if (live_class_cards_count > 0) {
        $(`#checkbox_enable_live_stream, .repeat_schedule_class`).hide();
        $(`.bulk_schedule_close_button`).css("display", "flex");
    } else {
        if (CHECK_YOUTUBE_LIVE_STREAM_ENABLED) {
            $(`#checkbox_enable_live_stream`).show();
        }
        $('.repeat_schedule_class').show();
    }
}

function hideLiveStreamOptionOnEnable(obj) {
    if($(obj).prop('checked')) {
        $('#checkbox_enable_live_stream').hide();
    } else {
        $('#checkbox_enable_live_stream').show();
    }
}

function initializeSelectPicker(check_calender_view = false) {
    let select_picker_element;
    if (check_calender_view) {
        select_picker_element = $('.selectpicker_calender_view');
    } else {
        select_picker_element = $('.selectpicker');
    }
    // Initialize bootstrap selectpicker select to each select dropdown
    select_picker_element.selectpicker({
        noneSelectedText: 'Select days'
    });
    // When select dropdown show add two button for "apply" and "close" at the end
    select_picker_element.on('shown.bs.select', function() {
        $( ".bs-donebutton" ).html(`
            <div class="btn-group btn-block">
                <button type="button" class="btn btn-sm btn-light btn-bs-apply">Apply</button>
                <button type="button" class="btn btn-sm btn-light btn-bs-close">Close</button>
            </div>`
        );
    });

    select_picker_element.on('hide.bs.select', function(e, target_event) {
        if(target_event.clickEvent != null && $(target_event.clickEvent.target).hasClass('btn-bs-apply')) {
            // update dropdown and save changes to Select column
            $(this).triggerNative('change');
        }
    });
}

function removeSchedule(live_class_card_index) {
    $(`.live_class_${live_class_card_index}`).remove();
    if ($('#card_live_classes .callout.callout-info').length === 1) {
        $(`.bulk_schedule_close_button`).hide();
        if (CHECK_YOUTUBE_LIVE_STREAM_ENABLED) {
            $(`#checkbox_enable_live_stream`).show();
        }
        $('.repeat_schedule_class').show();
    }
    $('#card_live_classes .callout.callout-info .schedule_card_number').each(function(index,element){
        $(element).text(`Schedule ${index + 1}`);
    });
}

function clearSchedules() { 
    // Storing subjects data to restore into live class form
    let subject_node = $('select[name=subject_id]');
    // Clear and append a single live class schedule html
    $(`#card_live_classes form`).html('');
    appendLiveClassScheduleHTML();
    // Clear search input
    $("#card_scheduled_classes input[name='schedule_class_name']").val('');
    // Restore subjects if it is already available in the live class modal.
    if (subject_node[0] && subject_node[0].children.length > 0) {
        $('select[name=subject_id]').html(subject_node.html()).prop('required', true);
        $('select[name=subject_id]').parent().parent().show();
    }
    //Unchecked YouTube Lime Stream Checkbox
    $('#checkbox_live_stream').prop("checked", false);
    selectLiveStreamMode($('#checkbox_live_stream'));
    // Remove the onfocus event which used to update live class modals with the latest data upon closing the live class details modal.
    window.onfocus = null;
}

//Function to check whether the user is on Mobile or not
function isMobile() {
    let check = false;
    // For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
    (function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
    return check;
}

function triggerVideoPlayerModalClose(show_previous_modal=true) {
    $('#video_player_modal .modal-body').html('');
    showHideScheduleClassModal(show_previous_modal);
}

// Function used to reopen Live class modal in Normal view or Calendar view accordingly on closing upload recording modal.
function reopenRecentClosedModal() {
    if ($('#card_live_class_course_calender').is(':hidden')) {
        $('#modal_existing_classes_in_selected_course').modal('show');
    } else {
        $('#calendar_view_class_details_modal').modal('show');
    }
}

function playTeaserVideo(which_video=null) {
    if (which_video == 'schedule_live_class') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('Tutorial On How To Create And Schedule Live Class Course');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/mMFz-mGXROY?si=BGNdEqKnLNWEVbKF');
    } else if (which_video == 'using_annotation') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('Tutorial On How To Install And Use Annotation');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/52A6jApg2B8?si=lRWpTVE92sHrMd0E');
    }
    $('#teaser_modal').modal('show');
}

//############################## EVENT LISTENER FUNCTIONS #############################################

// Clearing form data after closing of "live classes schedule" modal
$("#modal_existing_classes_in_selected_course").on("hidden.bs.modal", function(){
    $('#card_live_classes form').trigger("reset");
    clearSchedules();
});

$('#video_player_modal').on('hidden.bs.modal', function () {
    $('#video_player_modal button.close').trigger('click');
});

$('#modal_student_details').on('hidden.bs.modal', function () {
    $('#modal_student_details button.close').trigger('click');
});

$('#calendar_view_class_details_modal').on('hidden.bs.modal', function () {
    $('#calendar_view_class_details_modal button.close').trigger('click');
});

$('#calendar_view_schedule_new_class').on('hidden.bs.modal', function () {
    $('#calendar_view_schedule_new_class button.close').trigger('click');
});

// On page load, auto scroll it to top.
$("html, body").animate({ scrollTop: 0 }, "slow");
// Filter coursers on "enter" keypress by selecting Existing Live Class Courses modal search
$('.filter_courses').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        updateExistingCoursesCard(1);           // Call the custom filter handler
        e.preventDefault();                     // Prevent default behaviour
        return false;
    }
});

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});