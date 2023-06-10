window.onload = init;
const ZOOM_URL_DS = JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')));
let PREVIOUS_NETWORK_SPEED_IN_MEGABITS = null;
// Currently we are saving the connection speed when there is a fluctuation of more than 5%.
const NETWORK_FLUCTUATION_THRESHOLD = 5;

function init() {
    zoomInitialize();
}

function zoomInitialize() {
    ZoomMtg.preLoadWasm();
    ZoomMtg.prepareJssdk();

    ZoomMtg.init({
        leaveUrl: "/api/v1/generic_handler?action=live_class&sub_action=zoom_close_page_iframe",
        isSupportAV: true,
        disablePreview: true,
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
        userEmail: "",
        passWord: ZOOM_URL_DS.zoom_meeting_password,
        success: (success) => {
            // Start the service that hides the meeting info container after joining the meeting. This is important to prevent leaking the meeting details which can be shared to other students for joining the session.
            egServiceRemoveMeetingInfoContainer();
            // Start the service that hides the Invite Button. This is important to prevent leaking the meeting details which can be shared to other students for joining the session.
            egServiceRemoveMeetingInviteButton();
            // Start the service that hides the meeting info container after screen sharing has been stopped. Its done for the same reason as the previous one.
            egServiceHideContainerAfterStopScreenShare();
            // Start service that enables auto-joining host's audio.
            // This is very important to make the switcing experience smooth once when the meeting is auto-renewed
            egServiceAudioAutoJoin();
            // Place the listener to detect explicit meeting end by user
            meetingExplicitlyEnded();
            // Start necessary service based on Participant ("role" value 1) vs Host ("role" value 0).
            if (ZOOM_URL_DS.role === "1") {
                // Update server of the join time of the host.
                egHostPingService("update_host_join_time");
                // Call the "update_host_last_ping" action first time as the same action written wuth "setInterval" will not be called immediately.
                egHostPingService("update_host_last_ping");
                // Set background task to update server every "host_ping_duration_second" seconds that the host is active in the meeting.
                // It should be noted that we have specifically added this after the host has joinied the session and not when this page is loaded.
                setInterval(() => {
                    egHostPingService("update_host_last_ping");
                }, ZOOM_URL_DS.host_ping_duration_second * 1000);
                // Send signal to start recording, if it was enabled for the schedule
                if (ZOOM_URL_DS.recording_enabled) {
                    // Added to enable the zoom cloud recording feature. 
                    ZoomMtg.record({
                        record: true
                    });
                    if (ZOOM_URL_DS.recording_type === 1) {
                        egScreenRecordingHandling()
                    } else {
                        egVideoRecordingHandling();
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
            if (PREVIOUS_NETWORK_SPEED_IN_MEGABITS === null) {
                // Explicitly saving the connection speed when the live class is started.
                request_ds.updated_connection_speed_in_megabits = current_network_speed_in_megabits;
                PREVIOUS_NETWORK_SPEED_IN_MEGABITS = current_network_speed_in_megabits;
            } else {
                let percentage_fluctuation_in_network_speed = (Math.abs(current_network_speed_in_megabits - PREVIOUS_NETWORK_SPEED_IN_MEGABITS) / PREVIOUS_NETWORK_SPEED_IN_MEGABITS) * 100;
                // Saving the connection speed when the fluctuation crosses the predefined threshold.
                if (percentage_fluctuation_in_network_speed > NETWORK_FLUCTUATION_THRESHOLD) {
                    request_ds.updated_connection_speed_in_megabits = current_network_speed_in_megabits;
                    PREVIOUS_NETWORK_SPEED_IN_MEGABITS = current_network_speed_in_megabits;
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
            sendMeetingErrorToParentByPostMessage();
            alert(resp.msg);
        }
    }).fail(function () {
        sendMeetingErrorToParentByPostMessage();
        alert("A network error occurred. Please check your internet connection.");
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
            sendMeetingErrorToParentByPostMessage();
            alert(resp.msg);
        }
    }).fail(function () {
        sendMeetingErrorToParentByPostMessage();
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
                sendMeetingErrorToParentByPostMessage();
                // We have used "console.log" instead of "alert" because its very common that meeting id got changed and host will join after few seconds.
                console.log(resp.msg);
                setTimeout(getRenewedZoomMeetingCredentials, recheck_delay);
            }
        }).fail(function () {
            sendMeetingErrorToParentByPostMessage();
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
            sendMeetingErrorToParentByPostMessage();
            alert(resp.msg);
        }
    }).fail(function () {
        sendMeetingErrorToParentByPostMessage();
        alert("Server side error");
    });
}

function egServiceRemoveMeetingInfoContainer() {
    let element = $(".meeting-info-container--left-side");
    if (element.length === 0) {
        // If the meeting info element is not found try agin after 150 ms.
        setTimeout(egServiceRemoveMeetingInfoContainer, 150);
    } else if (element.length === 1) {
        element.hide();
    } else {
        alert("Invalid DOM configuration");
    }
}

function egServiceHideContainerAfterStopScreenShare() {
    if ($("span.sharer-button--stop").length === 1) {
        $("span.sharer-button--stop")[0].addEventListener("click", () => {
            egServiceRemoveMeetingInfoContainer();
        });
    } else {
        // If the stop screen sharing element is not found try again after 150 ms.
        setTimeout(egServiceHideContainerAfterStopScreenShare, 150);
    }
}

function egServiceRemoveMeetingInviteButton() {
    let element = $("div.participants-section-container__participants-footer-bottom.window-content-bottom > button:nth-child(1)");
    if (element.length === 0) {
        // If the invite button is not found try agin after 150 ms
        setTimeout(egServiceRemoveMeetingInviteButton, 150);
    } else if (element.length === 1) {
        element.hide();
    } else {
        alert("Invalid DOM configuration");
    }
}

function egVideoRecordingHandling() {
    let element = $(".send-video-container__btn");
    if (element.length == 0) {
        // If the video button is not found try agin after 150 ms
        setTimeout(egVideoRecordingHandling, 150);
    } else {
        element.click(function () {
            if (element.find('span').html() == 'Start Video') {
                let msg_parent = {
                    'if_action': 'start_recording'
                }
                parent.postMessage(msg_parent, "*");
            } else {
                let msg_parent = {
                    'if_action': 'pause_recording'
                }
                parent.postMessage(msg_parent, "*");
            }
        });
    }
}

function egScreenRecordingHandling() {
    setTimeout(() => {
        $(".sharing-performant-tooltip").hide();        // Added to hide "video disabled" warning popup after 5 seconds.
    }, 5000);
}

function sendMeetingErrorToParentByPostMessage() {
    let msg_parent = {
        'if_action': 'meeting_error'
    };
    parent.postMessage(msg_parent, "*");
}

function meetingExplicitlyEnded() {
    let element = $("button.leave-meeting-options__btn--default");
    if (element.length == 0) {
        // If the leave meeting button is not found try agin after 150 ms
        setTimeout(meetingExplicitlyEnded, 150);
    } else {
        element.click(function () {
            parent.postMessage({
                'if_action': 'meeting_explicitly_ended_by_user'
            }, '*');
        });
    }
}