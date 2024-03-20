window.onload = init;
const ZOOM_URL_DS = JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')));
let NETWORK_AND_WHITEBOARD_SETTINGS = {
    previous_network_speed_in_megabites: null,
    auto_update_whiteboard_height: null,
    ping_failure_count_before_alert: 0
}
// Currently we are saving the connection speed when there is a fluctuation of more than 5%.
const NETWORK_FLUCTUATION_THRESHOLD = 5;

function checkBrowserVersion() {
    let user_agent = navigator.userAgent;
    let version, is_old_version;
    // As of March 18, 2024, the latest version of Opera, Chrome, Firefox and Safari are mention. User browser version older than the second latest version are considered outdated.
    let latest_versions = {
        "OPR": 108,
        "Chrome": 122,
        "Firefox": 123,
        "Version": 17        // For safari browser, we will check version.
    };
    // Check for different browsers and consider last two latest veriosn as an updated version because of zoom mention in documentation https://developers.zoom.us/docs/meeting-sdk/web/browser-support/
    for (let browser in latest_versions) {
        if (user_agent.indexOf(browser) !== -1) {
            version = user_agent.substring(user_agent.indexOf(browser + "/") + browser.length + 1).split(".")[0];
            is_old_version = parseInt(version) < latest_versions[browser] - 1;
            break;
        }
    }
    if (is_old_version) {
        // Message for older browser version.
        return "Your browser is not updated. Please update it to the latest version for better user experience."
    }
}

function checkSystemRequirements(support_features) {
    // Inform user, if browser version is older than the second latest version.
    let browser_version_message = checkBrowserVersion();
    let requirement_list = ["Audio", "Video", "Screen Share (send)", "Screen Share (receive)"];
    let unsupported_list = [];
    let system_requirement_message, alert_message;
    requirement_list.forEach((feature) => {
        if (!(support_features.includes(feature))) {
            unsupported_list.push(feature);
        }
    });
    if (requirement_list.length > unsupported_list.length && unsupported_list.length > 0) {
        system_requirement_message = 'Your minimum system requirements failed to access ' + unsupported_list.join("& ");
    }
    alert_message = system_requirement_message ? system_requirement_message : '';
    if (alert_message !== '' && browser_version_message) {
        alert_message += ' and ' + browser_version_message;
    } else if (alert_message === '' && browser_version_message) {
        alert_message = browser_version_message
    }
    if (alert_message !== '') alert(alert_message);
}

function init() {
    zoomInitialize();
}

function zoomInitialize() {
    ZoomMtg.preLoadWasm();
    /* 
    As per the changelog documentation: https://developers.zoom.us/changelog/meeting-sdk/web/3.0.0
    Removed prepareJssdk, use prepareWebSDK instead. 
    Must call ZoomMtg.i18n.load before ZoomMtg.init to make internationalization and localization (i18n) work. 
    */
    ZoomMtg.prepareWebSDK();
    ZoomMtg.i18n.load();    
    // Check system requirements and alert users accordingly.
    checkSystemRequirements(ZoomMtg.checkFeatureRequirements().supportFeatures);

    ZoomMtg.init({
        leaveUrl: "/api/v1/generic_handler?action=live_class&sub_action=zoom_close_page_iframe",
        isSupportAV: true,
        disablePreview: true,
        enableHD: true,      // Used to allow HD video quality in live class. Documentation - https://marketplacefront.zoom.us/sdk/meeting/web/modules.html#InMeetingEvent:~:text=Optional-,enableHD,-%3F%3A%20boolean
        success: (success) => {
            zoomJoinMeet();
        },
        error: (error) => {
            console.log(error)
        }
    });
}

function zoomJoinMeet() {
    ZoomMtg.join({
        signature: ZOOM_URL_DS.signature,
        meetingNumber: ZOOM_URL_DS.zoom_meeting_id,
        userName: ZOOM_URL_DS.user_name,
        sdkKey: ZOOM_URL_DS.zoom_sdk_client_id,
        passWord: ZOOM_URL_DS.zoom_meeting_password,
        success: (success) => {
            // Start service that enables auto-joining host's audio.
            // This is very important to make the switcing experience smooth once when the meeting is auto-renewed
            egServiceAudioAutoJoin();
            // Place the listener to detect explicit meeting end by user
            meetingExplicitlyEnded();
            // Send user name to be set in the canvas
            setUserNameInCanvas();
            // Start necessary service based on Participant ("role" value 1) vs Host ("role" value 0).
            if (ZOOM_URL_DS.role === "1") {
                // Update server of the join time of the host.
                egHostPingService("update_host_join_time");
                // Call the "update_host_last_ping" action first time as the same action written wuth "setInterval" will not be called immediately.
                egHostPingService("update_host_last_ping");
                // Call the Function used to append Whiteboard button in zoom meet footer.
                whiteboardButtonHandler();
                // Set background task to update server every "host_ping_duration_second" seconds that the host is active in the meeting.
                // It should be noted that we have specifically added this after the host has joinied the session and not when this page is loaded.
                setInterval(() => {
                    egHostPingService("update_host_last_ping");
                }, ZOOM_URL_DS.host_ping_duration_second * 1000);
                if (ZOOM_URL_DS.recording_enabled_at_website_level) {   // Add a button to start recording for free zoom accounts
                    addStartRecordingButton();
                    if (ZOOM_URL_DS.recording_enabled) {
                        autoRecording();
                    }
                }
            } else if (ZOOM_URL_DS.role === "0") {
                // Start the timer for meeting auto-renew
                egParticipantMeetingAutoRenewService();
            } else {
                alert("Invalid role provided");
            }
        },
        error: (error) => {
        }
    })
}

function autoRecording() {
   /* 
      We connot not start recording untill zoom connects with the audio device.
      After the conncetion, window.eg_audio_stream gets populated. Hence we are checking for its value.
      If its set then we start the recording.
    */
   if (!window.eg_audio_stream) {
        setTimeout(() => {
            autoRecording();
        }, 300)
   } else {
        startRecording();
   }
}

function egHostPingService(action) {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: action,
        live_class_schedule_id: ZOOM_URL_DS.live_class_schedule_id
    }
    if (action === 'update_host_last_ping') {
        if (navigator.connection && navigator.connection.downlink) {
            // Control here implies that Network Information API is supported.
            let current_network_speed_in_megabits = navigator.connection.downlink;
            if (NETWORK_AND_WHITEBOARD_SETTINGS.previous_network_speed_in_megabites === null) {
                // Explicitly saving the connection speed when the live class is started.
                request_ds.updated_connection_speed_in_megabits = current_network_speed_in_megabits;
                NETWORK_AND_WHITEBOARD_SETTINGS.previous_network_speed_in_megabites = current_network_speed_in_megabits;
            } else {
                let percentage_fluctuation_in_network_speed = (Math.abs(current_network_speed_in_megabits - NETWORK_AND_WHITEBOARD_SETTINGS.previous_network_speed_in_megabites) / NETWORK_AND_WHITEBOARD_SETTINGS.previous_network_speed_in_megabites) * 100;
                // Saving the connection speed when the fluctuation crosses the predefined threshold.
                if (percentage_fluctuation_in_network_speed > NETWORK_FLUCTUATION_THRESHOLD) {
                    request_ds.updated_connection_speed_in_megabits = current_network_speed_in_megabits;
                    NETWORK_AND_WHITEBOARD_SETTINGS.previous_network_speed_in_megabites = current_network_speed_in_megabits;
                }
            }
        }
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            if (action == 'update_host_last_ping') {
                let new_meeting_id = resp.result.data;
                if (new_meeting_id != ZOOM_URL_DS.zoom_meeting_id) {
                    egHostMeetingAutoRenew();
                }
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        // We are showing an alert only after 3 consecutive host ping failures.
        if (NETWORK_AND_WHITEBOARD_SETTINGS.ping_failure_count_before_alert >= 2) {
            alert("A network error occurred. Please check your internet connection.");
            NETWORK_AND_WHITEBOARD_SETTINGS.ping_failure_count_before_alert = 0
        }
        else {
            NETWORK_AND_WHITEBOARD_SETTINGS.ping_failure_count_before_alert++
        }
    });
}

function egHostMeetingAutoRenew() {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_live_class_url',
        live_class_schedule_id: ZOOM_URL_DS.live_class_schedule_id,
        course_id: ZOOM_URL_DS.course_id
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let msg_parent = {
                'if_action': 'meeting_autorenew_reload_iframe',
                'if_data': resp.result.data
            }
            parent.postMessage(msg_parent, "*");
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        console.log("Server side error");
    });
}

function egServiceAudioAutoJoin(element_found_and_click_done = false) {
    /*
    Auto-select join-by-audio UI. Idea is to find the "Join-by-Audio" button in DOM, and then click on it.
    While implementing this below things have to be addressed:
        1. We are continuously searching for this element in DOM every 300 ms.
        2. When we find it in DOM, then the element might not be clickable immediately.
        3. Therefore we are keeping an additional argument "element_found_and_click_done" to function "egServiceAudioAutoJoin". It adds value in below way:
           >> We need to detect when it got added in DOM and then after our clicking it disappeared.
           >> Therefore when "egServiceAudioAutoJoin" is called with "element_found_and_click_done" as true, and the control enters a place
              such that it is no longer available in DOM, it implies that we had successfully removed it.
    */
    let element = $("#voip-tab div button");
    if (element.length == 0) {
        if (!element_found_and_click_done) {
            setTimeout(egServiceAudioAutoJoin, 300);
        }
    } else if (element.length == 1) {
        element.click();
        // The timeout for below can be substantially less than 300 ms, because now we just need to wait for the elemenet to become clickable.
        setTimeout(() => {
            egServiceAudioAutoJoin(true);
        }, 150);
    } else {
        alert("Invalid DOM configuration");
    }
}

function egParticipantMeetingAutoRenewService() {
    function getStandardDate(date) {
        // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
        // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
        // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
        // be omitted.
        date = (date.split('.')[0].replace(/\-/g, '/') + " UTC");
        return date;
    }
    function getRenewedZoomMeetingCredentials() {
        let url = "/api/v1/android/generic_handler";
        let request_ds = {
            action: "get_renewed_zoom_meeting_credentials",
            live_class_schedule_id: ZOOM_URL_DS.live_class_schedule_id
        }
        let recheck_delay = 2000;
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                let new_url_ds = JSON.parse(atob((new URLSearchParams(resp.result.data)).get("digest")));
                if (new_url_ds.zoom_meeting_id === ZOOM_URL_DS.zoom_meeting_id) {
                    setTimeout(getRenewedZoomMeetingCredentials, recheck_delay);
                } else {
                    let msg_parent = {
                        'if_action': 'meeting_autorenew_reload_iframe',
                        'if_data': resp.result.data
                    }
                    parent.postMessage(msg_parent, "*");
                }
            } else {
                // We have used "console.log" instead of "alert" because its very common that meeting id got changed and host will join after few seconds.
                console.log(resp.msg);
                setTimeout(getRenewedZoomMeetingCredentials, recheck_delay);
            }
        }).fail(function () {
            // We have used "console.log" instead of "alert" because for the sake of robustness (a server may have some seconds of downtime), and that is why its also coupled with calling itself again.
            console.log("Server side error");
            setTimeout(getRenewedZoomMeetingCredentials, recheck_delay);
        });
    }

    let url = "/api/v1/android/generic_handler";
    let request_ds = {
        action: "get_meeting_autorenew_time_and_zoom_host_id",
        live_class_schedule_id: ZOOM_URL_DS.live_class_schedule_id
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let meeting_end_date = new Date(getStandardDate(resp.result.data.meeting_autorenew_time));
            let difference_ms = meeting_end_date.getTime() - (new Date()).getTime();
            setTimeout(getRenewedZoomMeetingCredentials, difference_ms);
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function meetingExplicitlyEnded() {
    let element = $("button.leave-meeting-options__btn--default");
    let meet_end_btn_element = $('button.leave-meeting-options__btn--default.leave-meeting-options__btn--danger');
    if (element.length == 0) {
        // If the leave meeting button is not found try agin after 150 ms
        setTimeout(meetingExplicitlyEnded, 150);
    } else {
        element.click(function () {
            parent.postMessage({
                'if_action': 'meeting_explicitly_ended_by_user'
            }, '*');
        });
        // End live class on click of end meeting button
        if (ZOOM_URL_DS.role === "1" && meet_end_btn_element.length === 1) {
            meet_end_btn_element.click(function () {
                let msg_parent = {
                    'if_action': 'meeting_ended',
                    'allow_meeting_end': true            // allow_meeting_end will enable the meeting to be ended instead of closing duplicate window.
                }
                parent.postMessage(msg_parent, "*");
            })
        }
    }
}

function whiteboardButtonHandler() {
    let html =`
        <div feature-type="whiteboards" class="footer__button-wrap">
            <div class="custom-whiteboard-button" onclick="renderWhiteboard()">
                <button type="button" class="footer-button-base__button ax-outline footer-button__button" tabindex="0" aria-label="Whiteboards">
                    <div class="footer-button-base__img-layer">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="SvgWhiteboardsDefault">
                            <mask id="___SVG_ID__58__0___" style="mask-type: alpha;" maskUnits="userSpaceOnUse" x="2" y="3" width="20" height="18">
                                <path d="M6.775 5.125h10.45c.793 0 1.305.001 1.694.033.374.03.512.082.58.117.259.132.47.342.601.6.035.069.087.207.117.58.032.39.033.902.033 1.695v5.637a.687.687 0 1 0 1.375 0V8.15c0-1.54 0-2.31-.3-2.898a2.75 2.75 0 0 0-1.201-1.202c-.589-.3-1.359-.3-2.899-.3H6.775c-1.54 0-2.31 0-2.898.3a2.75 2.75 0 0 0-1.202 1.202c-.3.588-.3 1.358-.3 2.898v6.325c0 1.54 0 2.31.3 2.899a2.75 2.75 0 0 0 1.202 1.201c.502.256 1.941.294 3.31.3a.688.688 0 0 0 0-1.375c-.81-.002-1.81-.009-2.106-.033-.374-.03-.512-.082-.58-.117a1.374 1.374 0 0 1-.601-.6c-.035-.069-.087-.207-.117-.58-.032-.39-.033-.902-.033-1.695V8.15c0-.793.001-1.305.033-1.694.03-.374.082-.512.117-.58.132-.259.342-.47.6-.601.069-.035.207-.087.58-.117.39-.032.902-.033 1.695-.033Z" fill="#000001"></path>
                                <path d="M13.337 16.125c-.427 0-.848.1-1.23.29L9.937 17.5a.769.769 0 0 0 0 1.375l2.17 1.085c.382.19.803.29 1.23.29h6.913c.76 0 1.375-.616 1.375-1.375V17.5c0-.76-.616-1.375-1.375-1.375h-6.913Z" fill="#000001"></path>
                            </mask>
                            <g mask="url(#___SVG_ID__58__0___)">
                                <rect x="1" y="1" width="22" height="22" fill="#fff" fill-opacity="0.62"></rect>
                            </g>
                        </svg>
                    </div>
                    <span class="footer-button-base__button-label">Whiteboard</span>
                </button>
            </div>
        </div>`;
    $('.footer__btns-container').prepend(html);
    let dropdown_html =`
        <li class="whiteboard-in-dropdown" role="whiteboard" onclick="renderWhiteboard()">
            <a tabindex="-1" aria-label="open the whiteboard" role="menuitem" href="#">Whiteboard</a>
        </li>
        <div class="common-ui-component__dropdown-divider whiteboard-in-dropdown"></div>`;
    $('ul.more-button__pop-menu').prepend(dropdown_html);
}

function renderWhiteboard() {
    $('#show_fullscreen_whiteboard_button').show();
    $('#hide_fullscreen_whiteboard_button').hide();
    if (NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height) {
        clearInterval(NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height);
        NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = null;
        // Hide the whiteboard.
        $('.resizable').hide();
    } else {
        $('.resizable').css({'height': 'calc(100vh - 50px)', 'width': '100vw', "top": '0px'});
        $('#moreButton').removeAttr('open');
        NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = intervalTrigger();
        // Show the whiteboard.
        $('.resizable').show();
    }
}

function closeWhiteBoard() {    
    clearInterval(NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height);
    NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = null;
    // Hide the whiteboard.
    $('.resizable').hide();
}

function showFullscreenWhiteboard() {
    clearInterval(NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height);
    NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = null;
    $('#show_fullscreen_whiteboard_button').hide();
    $('#hide_fullscreen_whiteboard_button').show();
    $('.resizable').css({'height': '100vh', 'width': '100vw', "top": '0px'});
}

function intervalTrigger() {
    return setInterval(() => {
        let participant_video_container_height = $('div.speaker-bar-container__video-frame').length ? $('div.speaker-bar-container__video-frame').height() : 0;
        let participants_container_width = $('#participants-ul').length ? ($('#participants-ul').width() === 396 ? $('#participants-ul').width() : 0) : 0;
        let chat_container_width = $('div#chat-window').length ? 0 : ($('div.chat-container--normal').length ? $('div.chat-container--normal').width() : 0);
        let estimated_width = 0;
        if (participants_container_width) {
            estimated_width = participants_container_width
        } else if (chat_container_width) {
            estimated_width = chat_container_width
        }

        if (($('#moreButton').attr('open')) || ($('#audioOptionMenu').attr('open')) || ($('#videoOptionMenu').attr('open')) || ($('#sharePermissionMenu').attr('open')) || ($('#footer-chat-button-dropdown').attr('open')) || ($('div.footer__leave-btn-container button').attr('aria-expanded') === 'true') || ($('div.security-option-menu').length) || ($('#reactionPicker').length) || ($('div.new-LT__tip-wrapper').length)) {
            $('.resizable').hide();
        } else {
            $('.resizable').show();
        }
        $('.resizable').css('top', `${participant_video_container_height}px`);
        $('.resizable').css({ 'height': `calc(100vh - ${participant_video_container_height}px - ${50}px)`});
        $('.resizable').css({ 'width': `calc(100vw - ${estimated_width}px)`}); 
    }, 1000);
};

function setUserNameInCanvas() {
    let msg_parent = {
        if_action: {
            set_user_name: ZOOM_URL_DS.user_name
        }
    };
    parent.postMessage(msg_parent, '*');
}

function startRecording() {   
        // For Desktop view
    $('div[feature-type="record"]').hide();
    $('button[aria-label="Resume Recording"]').attr('onClick', 'pauseRecording()');
    $('div[feature-type="pasue-stop-record"]').show();
    // For Mobile view
    $('li.dropdown_recording_button a').html('Pause Recording').attr('onClick', 'pauseRecording()').attr('aria-label', 'Pause Recording');
        /* For www.edu-diet.com, the client requests participant voice in recording; therefore, local recording is unnecessary as we'll retrieve it from Zoom Cloud for the client 
        and for those clients using paid pools and enabled multi-res feature or having IOS app, we are migrating to the server side recordings instead of client side recording. 
        This is the first step towards that migration. */
        if (!(['www.edu-diet.com'].includes(window.location.hostname) || ZOOM_URL_DS.allow_only_cloud_recording)) {
            let msg_parent = {
                'if_action': 'start_recording_meeting'
            };
            parent.postMessage(msg_parent, '*');
        } else {
            let msg_parent = {
                'if_action': 'enabled_only_cloud_recording'
            };
            parent.postMessage(msg_parent, '*');
        }

    // If recording is alredy enabled the we do not need to call this  post API for enable recording
    if (!ZOOM_URL_DS.recording_enabled) {
        let url = "/wl_admin/live_classes";
        let request_ds = {
            action: "enable_recording_for_active_live_class ",
            live_class_schedule_id: ZOOM_URL_DS.live_class_schedule_id
        };
        $.post(url, request_ds, function (resp) {
            if (!resp.status) {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        });
    }
}

function pauseRecording() {
    let resume_button_svg = `
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M4 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H4Zm11.375 10.65a.75.75 0 0 0 0-1.3l-5.25-3.03A.75.75 0 0 0 9 8.968v6.062a.75.75 0 0 0 1.125.65l5.25-3.031Z" fill="#fff" fill-opacity="0.62"></path>
        </svg>`;
    // For Desktop view
    $('div[feature-type="pasue-stop-record"]').hide();
    $('button[aria-label="Record"]').attr('onClick', 'startRecording()');
    // After initiating the recording, we will resume recording other that start recording.
    if ($('div[feature-type="record"] span.footer-button-base__button-label').text() === 'Record') {
        $('div[feature-type="record"] svg').replaceWith(resume_button_svg);
        $('div[feature-type="record"] span.footer-button-base__button-label').text('Resume')
    }
    $('div[feature-type="record"]').show();
    // For Mobile view
    $('li.dropdown_recording_button a').html('Resume').attr('onClick', 'startRecording()').attr('aria-label', 'Record');
    let msg_parent = {
        'if_action': 'pause_recording_meeting'
    };
    parent.postMessage(msg_parent, '*');
}

function addStartRecordingButton() {
    let record_button = $('button[aria-label="Record"]');
    let pause_recording_button = $('button[aria-label="Pause Recording"]');
    if (!(record_button.length || pause_recording_button.length)) {    // Add custom record button if not provided by Zoom (This will be the case for Free Pools).
        let html = `
            <div feature-type="record" style="position: relative; display: none;">
                <div class="footer-record-button">
                    <button type="button" class="footer-button-base__button ax-outline footer-button__button" tabindex="0" aria-label="Record">
                        <div class="footer-button-base__img-layer">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path fill-rule="evenodd" clip-rule="evenodd" d="M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0Zm1.5 0c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10Zm-10 7a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z" fill="#fff" fill-opacity="0.62"></path>
                            </svg>
                        </div>
                        <span class="footer-button-base__button-label">Record</span>
                    </button>
                </div>
            </div>
            <div feature-type="pasue-stop-record" style="position: relative; display: none;">
                <div class="footer-button-pause-stop-recording">
                    <button type="button" class="footer-button-base__button ax-outline" aria-label="Resume Recording">
                        <div class="footer-button-base__img-layer">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path fill-rule="evenodd" clip-rule="evenodd" d="M4 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H4Zm4 6.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-7Zm6 0a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-7Z" fill="#fff" fill-opacity="0.62"></path>
                            </svg>
                        </div>
                        <span class="footer-button-base__button-label">Pause</span>
                    </button>
                </div>
            </div>`;

        let dropdown_html = `
            <li role="presentation" class="dropdown_recording_button">
                <a aria-label="Record" role="menuitem" tabindex="-1" href="#">Record</a>
            </li>
            <div class="common-ui-component__dropdown-divider dropdown_recording_divider"></div>`;

        if ($('button[aria-label="Record"]')) {  // For desktop view if the button is present then attach the buttons
            $('div[feature-type="chat"]').after(html);
            $('div[feature-type="record"]').show();
        }
        if (!$('a[aria-label="Record"]').length && !$('button[aria-label="Record"]').length) {
            $('ul.more-button__pop-menu').prepend(dropdown_html);   // For mobile view attach the buttons
        }
    }
    setTimeout(() => {  // Attach onClick event listener functions for recording and pausing
        // For Desktop view, Mobile view
        $('button[aria-label="Record"], a[aria-label="Record"]').attr('onClick', 'startRecording()');
    }, 500);
}