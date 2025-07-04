window.onload = init;

// Decoded Zoom session parameters from the URL query string.
const ZOOM_URL_DS = JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')));

// Stores dynamic settings for network monitoring and whiteboard UI.
let NETWORK_AND_WHITEBOARD_SETTINGS = {
    previous_network_speed_in_megabites: null,
    auto_update_whiteboard_height: null,
    ping_failure_count_before_alert: 0
}

//  Threshold in percentage for detecting network speed fluctuations. Currently we are saving the connection speed when there is a fluctuation of more than 5%.
const NETWORK_FLUCTUATION_THRESHOLD = 5;
// Flag to track if the annotation app is installed.
let APP_INSTALLED = false;

// Checks the browser version and returns a warning if outdated.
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

// Verifies system requirements and displays an alert if requirements are not met.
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
    if (alert_message !== '') generateAlert(true, alert_message);
}

// Called when the window is loaded to initialize Zoom.
function init() {
    zoomInitialize();
}

// Initializes the Zoom Meeting SDK and configures join behavior.
function zoomInitialize() {
    ZoomMtg.preLoadWasm();
    /* 
    As per the changelog documentation: https://developers.zoom.us/changelog/meeting-sdk/web/3.0.0
    Removed prepareJssdk, use prepareWebSDK instead. 
    Must call ZoomMtg.i18n.load before ZoomMtg.init to make internationalization and localization (i18n) work. 
    */
    ZoomMtg.prepareWebSDK();
    ZoomMtg.i18n.load();    
    if (ZOOM_URL_DS.role === "1") {
        // Check system requirements and alert the host accordingly.
        checkSystemRequirements(ZoomMtg.checkFeatureRequirements().supportFeatures);
    }

    ZoomMtg.init({
        leaveUrl: "/api/v1/generic_handler?action=live_class&sub_action=zoom_close_page_iframe",
        isSupportAV: true,
        disablePreview: true,
        enableHD: true,      // Used to allow HD video quality in live class. Documentation - https://marketplacefront.zoom.us/sdk/meeting/web/modules.html#InMeetingEvent:~:text=Optional-,enableHD,-%3F%3A%20boolean
        disableZoomLogo: true,      // Used to hide zoom logo in a meetig. Documentation - https://developers.zoom.us/changelog/meeting-sdk/web/3.7.0/
        success: (success) => {
            zoomJoinMeet();
        },
        error: (error) => {
            console.log(error)
        }
    });
}

// Joins the Zoom meeting and configures session-specific features.
function zoomJoinMeet() {
    ZoomMtg.join({
        signature: ZOOM_URL_DS.signature,
        meetingNumber: ZOOM_URL_DS.zoom_meeting_id,
        userName: ZOOM_URL_DS.user_name,
        sdkKey: ZOOM_URL_DS.zoom_sdk_client_id,
        passWord: ZOOM_URL_DS.zoom_meeting_password,
        success: (success) => {
            // Send user name to be set in the canvas
            setUserNameInCanvas();
            if (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches) {
                // Notify the React app that the meeting has started in the PWA case.
                let msg_parent = {
                    'if_action': 'pwa_joined_zoom_meeting'
                }
                parent.parent.postMessage(msg_parent, "*");
            }
            // Start necessary service based on Participant ("role" value 1) vs Host ("role" value 0).
            if (ZOOM_URL_DS.role === "1") {
                // Update server of the join time of the host.
                egHostPingService("update_host_join_time");
                // Call the "update_host_last_ping" action first time as the same action written wuth "setInterval" will not be called immediately.
                egHostPingService("update_host_last_ping");
                // Call the Function used to append Whiteboard button in zoom meet footer.
                whiteboardButtonHandler();
               // Show button to open annotation tool
                annotationButtonHandler();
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
                if (ZOOM_URL_DS.is_account_paid === true) {
                    // Used to hide request cloud recording button from participants availaible for paid accounts
                    hideParticipantsRecordButton();
                }
                // Start the timer for meeting auto-renew
                egParticipantMeetingAutoRenewService();
            } else {
                generateAlert(false, "Invalid role provided");
            }
        },
        error: (error) => {
        }
    })
}

/* 
   We connot not start recording untill zoom connects with the audio device.
   After the conncetion, window.eg_audio_stream gets populated. Hence we are checking for its value.
   If its set then we start the recording.
 */
function autoRecording() {
    if (!window.eg_audio_stream) {
        console.log("Audio stream is not available yet, please connect your audio device (Earphone/Headphone).");
        setTimeout(() => {
            autoRecording();
            // Function to add onclick event to the pause/resume recording button
            addPauseResumeRecording();
        }, 300)
   } else {
        startRecording();
   }
}

/**
 * Sends periodic updates from the host to the server, including network status if available.
 * Triggers a meeting reload if the meeting ID has changed.
 */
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
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        // We are showing an alert only after 3 consecutive host ping failures.
        if (NETWORK_AND_WHITEBOARD_SETTINGS.ping_failure_count_before_alert >= 2) {
            generateAlert(false, "A network error occurred. Please check your internet connection and refresh the page to rejoin.");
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
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        console.log("Server side error");
    });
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
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        generateAlert(false, "Server side error");
    });
}

function hideParticipantsRecordButton() {
    let request_record_button = $('div.footer-record-button');
    if (request_record_button.length === 1) {
        request_record_button.addClass('participants_record_button');
    } else {
        setTimeout(() => {
            hideParticipantsRecordButton();
        }, 300);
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
                                <path d="M15.989,4 L14.486,5.5 L5.25,5.5 L5.10647279,5.5058012 C4.20711027,5.57880766 3.5,6.3318266 3.5,7.25 L3.5,9.49 L6.11032966,7.8500658 C7.11458474,7.21884459 8.42578385,7.4788108 9.11805049,8.41878234 L9.21263533,8.55766707 C9.60754263,9.18595342 9.66531956,9.96466959 9.37643726,10.6398047 L9.29698911,10.8062836 L8.08925622,13.0916763 C7.8957274,13.4579003 8.03572001,13.911669 8.4019376,14.1051994 C8.59519714,14.2073288 8.82158817,14.2192865 9.02227723,14.1418514 L9.12020755,14.0956881 L10.8791978,13.102709 C11.2392458,12.8979206 11.6971362,13.0237834 11.9019246,13.3838314 C12.0896473,13.7138755 11.9995312,14.1261343 11.7058795,14.3502913 L11.6208022,14.4065583 L9.85592161,15.4028701 C9.18921021,15.7781116 8.37750848,15.7888601 7.70109472,15.4314042 C6.6502057,14.8760541 6.22026466,13.6064091 6.69296688,12.535549 L6.76304763,12.3908405 L7.97078427,10.1054407 C8.09599053,9.86851294 8.08527176,9.58278305 7.94266635,9.35590187 C7.74227866,9.03709073 7.34143087,8.9208341 7.00672527,9.06794099 L6.90856446,9.12003478 L3.5,11.262 L3.5,16.754591 C3.5,17.7210893 4.28350169,18.504591 5.25,18.504591 L18.75,18.504591 C19.7164983,18.504591 20.5,17.7210893 20.5,16.754591 L20.5,9.443 L22,7.946 L22,16.754591 C22,18.5495164 20.5449254,20.004591 18.75,20.004591 L5.25,20.004591 C3.45507456,20.004591 2,18.5495164 2,16.754591 L2,7.25 C2,5.51696854 3.35645477,4.10075407 5.06557609,4.00514479 L5.25,4 L15.989,4 Z M21.175499,3.54486123 L21.3057053,3.66549405 L21.4262125,3.79573486 C22.1894032,4.68737541 22.1487912,6.0305334 21.3046801,6.87410524 L17.0238193,11.1477533 C16.760843,11.4102865 16.4369385,11.6036013 16.0810348,11.7104319 L13.7534665,12.409092 C13.224498,12.5678711 12.6669685,12.2677732 12.5081894,11.7388048 C12.4499495,11.54478 12.4520104,11.3376424 12.5140993,11.1448148 L13.2530235,8.84996054 C13.3626608,8.50946335 13.5519023,8.20001385 13.805051,7.94727999 L18.095697,3.66366511 C18.9405104,2.82023607 20.2840592,2.78081537 21.175499,3.54486123 Z M19.155487,4.72519469 L14.864841,9.00880957 C14.7804581,9.09305419 14.7173776,9.19620402 14.6808318,9.30970309 L14.2335301,10.6988744 L15.6497924,10.2737587 C15.768427,10.2381485 15.8763951,10.1737102 15.9640539,10.0861992 L20.244074,5.81339079 L20.3188279,5.72689957 C20.5422483,5.42598751 20.517571,4.99885441 20.2447063,4.72581529 C19.9440539,4.42497074 19.456482,4.42469294 19.155487,4.72519469 Z" fill="#000001"></path>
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
    // Add onclick function to append whiteborad option in more button dropup. (Dropup options of more button render on click)
    $('#moreButton button[aria-label="More meeting control"]').attr('onClick', 'addOptionsInDropDown()');
}

function addPIPButton() {
    if ('documentPictureInPicture' in window) {
        // Add PIP button if "documentPictureInPicture" is supported. Documentation-https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API
        let html =`
            <div feature-type="pip" class="footer__button-wrap" id="footer-pip-button">
                <div class="custom-pip-button" onclick="togglePIP()">
                    <button type="button" class="footer-button-base__button ax-outline footer-button__button" tabindex="0" aria-label="pip">
                        <div class="footer-button-base__img-layer">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="SvgPipHovered">
                                <path d="M3.737 14.805c-.92 0-1.611-.226-2.074-.677-.457-.457-.685-1.14-.685-2.048V3.186c0-.909.228-1.588.685-2.04C2.126.69 2.817.461 3.737.461h12.824c.914 0 1.6.228 2.056.685.463.458.694 1.137.694 2.04v5.168h-1.415v-5.09c0-.456-.12-.802-.36-1.036-.234-.235-.568-.352-1.002-.352H3.754c-.439 0-.775.117-1.01.352-.234.234-.351.58-.351 1.037V12c0 .457.117.803.351 1.037.235.235.571.352 1.01.352h6.487v1.415H3.737Zm8.622 4.069c-.92 0-1.611-.229-2.074-.685-.457-.452-.685-1.131-.685-2.04v-5.695c0-.908.228-1.588.685-2.039.463-.457 1.155-.686 2.074-.686H21c.914 0 1.6.229 2.057.686.463.451.694 1.13.694 2.04v5.694c0 .903-.231 1.582-.694 2.04-.457.456-1.143.685-2.057.685h-8.64ZM4.335 7.062 3.843 3.88a.448.448 0 0 1 .123-.396.46.46 0 0 1 .404-.123l3.173.493c.135.017.249.1.343.246.093.146.052.301-.123.465l-.967.976 1.441 1.441a.526.526 0 0 1 .159.387.526.526 0 0 1-.159.387.526.526 0 0 1-.386.158.526.526 0 0 1-.387-.158L6.03 6.314l-.975.967c-.17.176-.328.217-.475.123-.146-.093-.228-.208-.246-.342Z" fill="#fff" fill-opacity="0.8"></path>
                            </svg>
                        </div>
                        <span class="footer-button-base__button-label">Pop Out Speaker</span>
                    </button>
                </div>
            </div>`;
        // This is done since pause sharing button takes a little time to be rendered.
        setTimeout(() => {
            $('[feature-type="chat"]').before(html);
        }, 100);
    }
}

function removePIPButton() {
    $('#footer-pip-button').remove();
}

function addOptionsInDropDown() {
    // Function used setTimeout because of the drop-up options of the "More" button take time to render
    setTimeout(() => {
        if ($('#moreButton a[aria-label="open the whiteboard"]').length === 0) {
            let whiteborad_dropdown_html =`
                <a tabindex="-1" aria-label="open the whiteboard" aria-selected="false" data-rr-ui-dropdown-item="" class="dropdown-item whiteboard-in-dropdown" role="button" href="#" onclick="renderWhiteboard()">Whiteboard</a>
                <div class="common-ui-component__dropdown-divider2 whiteboard-in-dropdown"></div>`;
            $("#moreButton div.more-button__pop-menu").prepend(whiteborad_dropdown_html);
        }
        // Add custom record button if Zoom account is not paid (This will be the case for Free Pools).
        if (ZOOM_URL_DS.is_account_paid === false && !$('a[aria-label="Record"]').length && !$('button[aria-label="Record"]').length) {
            let record_dropdown_html =`
                <a tabindex="-1" aria-label="Record" aria-selected="false" data-rr-ui-dropdown-item="" class="dropdown-item dropdown_recording_button" role="button" href="#" onclick="startRecording()">Record</a>
                <div class="common-ui-component__dropdown-divider2 whiteboard-in-dropdown"></div>`;
            $("#moreButton div.more-button__pop-menu").prepend(record_dropdown_html);   // For mobile view attach the buttons
        } else {
            $('a[aria-label="Record"]').attr('onClick', 'clickedOnstartRecordingBtn()');
        }
    }, 10);
}

function annotationButtonHandler() {
    let html = `
        <div feature-type="Annotation" class="footer__button-wrap">
            <a href="myapp://x" onclick="checkAndOpenAnnotation(this)">
                <div class="custom-annotation-button">
                    <button type="button" class="footer-button-base__button ax-outline footer-button__button" tabindex="0" aria-label="annotation">
                        <div class="footer-button-base__img-layer">
                        <svg width="24px" height="24px" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="#ffffff" stroke="#ffffff" stroke-width="0.00024000000000000003"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round" stroke="#CCCCCC" stroke-width="0.144"></g><g id="SVGRepo_iconCarrier"><path d="M7.52 15H1V1h16v4.52l-1 1V2H2v7.2l1.4-1.4a.377.377 0 0 1 .533 0 .377.377 0 0 0 .534 0l2.69-2.69a.377.377 0 0 1 .508-.023l2.706 2.256a.377.377 0 0 0 .468.012l1.633-1.225a.377.377 0 0 1 .493.035L14.66 7.86l-.707.707-1.313-1.313-1.2.9a1.375 1.375 0 0 1-1.71-.044L7.461 6.22 5.173 8.509a1.37 1.37 0 0 1-.973.402 1.387 1.387 0 0 1-.429-.068L2 10.614V14h6.52zM10.5 3.479v.043a.981.981 0 0 0 .979.978h.043a.979.979 0 0 0 .978-.979A1.021 1.021 0 0 0 11.479 2.5a.979.979 0 0 0-.979.979zM21.536 4.52a.965.965 0 0 0-1.385-.03L6.998 17.644 5.242 21.74a.371.371 0 0 0 .488.487l4.096-1.756L22.979 7.32a.965.965 0 0 0-.03-1.385zM6.78 20.688l.962-2.24 1.28 1.28zm3.015-1.6l-1.413-1.414L18.679 7.376l1.414 1.414zM21.952 6.932L20.8 8.083l-1.414-1.414L20.555 5.5a.42.42 0 0 1 .599.007l.804.838a.42.42 0 0 1-.006.587z"></path><path fill="none" d="M0 0h24v24H0z"></path></g></svg>
                        </div>
                        <span class="footer-button-base__button-label">Annotation</span>
                    </button>
                </div>
            </a>
        </div>`;
    $('.footer__btns-container').prepend(html);
}

function renderWhiteboard() {
    $('#show_fullscreen_whiteboard_button').show();
    $('#hide_fullscreen_whiteboard_button').hide();
    if (NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height) {
        clearInterval(NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height);
        NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = null;
        // Hide the whiteboard.
        $('.whiteboard-parent-container').hide();
    } else {
        // Check if the screen share button is available and whether the screen is already being shared.
        let sharescreen_button = $('#sharing-entry-button-container-dropdown button');
        if (sharescreen_button.length !== 0 && $('div[feature-type="sharingPause"]').length === 0) {
            // Confirm about to sharescreen on whiteboad open for web.
            if (confirm("Your whiteboard is about to open, but screen sharing is not enabled. Would you like to share your screen?")) {
                sharescreen_button.click();
            }
        }
        $('.whiteboard-parent-container').css({'height': 'calc(100vh - 50px)', 'width': '100vw', "top": '0px'});
        $('#moreButton').removeAttr('open');
        NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = intervalTrigger();
        // Show the whiteboard.
        $('.whiteboard-parent-container').show();
    }
}

function togglePIP() {
    $('#fullscreen-pip-btn').click();
}

function checkAndOpenAnnotation(e) {
    window.addEventListener('blur', customBlurDetector);
    setTimeout(() => {
        window.removeEventListener('blur', customBlurDetector);
        if (!APP_INSTALLED) {
            generateAlert(true,  'Please install the Annotation app to use this feature.')
        }
    }, 200);
}

function customBlurDetector() {
    APP_INSTALLED = true;
}

function closeWhiteBoard() {    
    clearInterval(NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height);
    NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = null;
    // Hide the whiteboard.
    $('.whiteboard-parent-container').hide();
}

function showFullscreenWhiteboard() {
    clearInterval(NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height);
    NETWORK_AND_WHITEBOARD_SETTINGS.auto_update_whiteboard_height = null;
    $('#show_fullscreen_whiteboard_button').hide();
    $('#hide_fullscreen_whiteboard_button').show();
    $('.whiteboard-parent-container').css({'height': '100vh', 'width': '100vw', "top": '0px'});
}

function autoAdjustWhiteboard () {
    let participant_video_container_height = $('div.speaker-bar-container__video-frame').length ? $('div.speaker-bar-container__video-frame').height() + $('div.zoom-meetingsdk-meeting-header').height() : $('div.zoom-meetingsdk-meeting-header').height();
    let participants_container_width = $('#participants-ul').length ? (Math.round($('#participants-ul').width()) === 396 ? $('#participants-ul').width() : 0) : 0;
    let chat_container_width = $('div#chat-window').length ? 0 : ($('div.chat-container--normal').length ? $('div.chat-container--normal').width() : 0);
    let estimated_width = 0;
    if (participants_container_width) {
        estimated_width = participants_container_width
    } else if (chat_container_width) {
        estimated_width = chat_container_width
    }

    if (($('#moreButton').hasClass('show dropup')) || ($('#audioOptionMenu').hasClass('show dropup')) || ($('#videoOptionMenu').hasClass('show dropup')) || ($('#sharePermissionMenu').hasClass('show dropup')) || ($('#footer-chat-button-dropdown').hasClass('show dropup')) || ($('#full-screen-dropdown').hasClass('show dropdown')) || ($('div.leave-option-container__btns').length) || ($('div.security-option-menu').length) || ($('#reactionPicker').length) || ($('div.tip-wrapper').length)) {
        $('.whiteboard-parent-container').hide();
    } else {
        $('.whiteboard-parent-container').show();
    }
    $('.whiteboard-parent-container').css('top', `${participant_video_container_height}px`);
    $('.whiteboard-parent-container').css({ 'height': `calc(100vh - ${participant_video_container_height}px - ${50}px)`});
    $('.whiteboard-parent-container').css({ 'width': `calc(100vw - ${estimated_width}px)`});
}

function intervalTrigger() {
    // Adjust whiteboad height and width instantly before setInterval execution.
    autoAdjustWhiteboard();
    return setInterval(() => {
        autoAdjustWhiteboard();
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
        if (!(['www.edu-diet.com', 'student.thebschooler.com'].includes(window.location.hostname) || ZOOM_URL_DS.allow_only_cloud_recording)) {
            let msg_parent = {
                'if_action': 'start_recording_meeting'
            };
            parent.postMessage(msg_parent, '*');
        } else {
            $('button[aria-label="Record"]').prop('disabled', true)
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
                generateAlert(false,  resp.msg);
            }
        }).fail(function () {
            generateAlert(false,  "Server side error");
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
    if (ZOOM_URL_DS.is_account_paid === false) {    // Add custom record button if Zoom account is not paid (This will be the case for Free Pools).
        let html = `
            <div feature-type="record" style="position: relative; display: none;">
                <div class="footer-record-button">
                    <button type="button" class="footer-button-base__button ax-outline footer-button__button" tabindex="0" aria-label="Record" onclick=startRecording()>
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

        // Add onclick function to append record option in more button dropup. (Dropup options of more button render on click)
        $('#moreButton button[aria-label="More meeting control"]').attr('onClick', 'addOptionsInDropDown()');

        if ($('button[aria-label="Record"]')) {  // For desktop view if the button is present then attach the buttons
            $('div[feature-type="chat"]').after(html);
            $('div[feature-type="record"]').show();
        }
    } else {
        setTimeout(() => {
            $('button[aria-label="Record"]').attr('onClick', 'clickedOnstartRecordingBtn()');
        }, 500);
    }
}

function clickedOnstartRecordingBtn() {
    const interval_id = setInterval(() => {
        const record_to_cloud_btn = $('a[aria-label="Record to the Cloud"]');
        if (record_to_cloud_btn.length) {
            record_to_cloud_btn.attr('onClick', 'startRecording()');
            const native_btn = record_to_cloud_btn[0];
            native_btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            clearInterval(interval_id);
        }
    }, 100); // check every 100ms
    addPauseResumeRecording();
}

// Function to add onclick event to the pause/resume recording button
function addPauseResumeRecording() {
    const set_interval_id = setInterval(() => {
        const resume_recording_btn = $('button[aria-label="Resume Recording"]');
        if (resume_recording_btn.length) {
            resume_recording_btn.attr('onClick', 'capturePauseResumeTime(this)');
            clearInterval(set_interval_id);
        }
    }, 100);
} 

function enablePauseResumeBtn(pause_resume_btn, current_state) {
    const set_interval_id = setInterval(() => {
        if ($(pause_resume_btn).attr('aria-label') !== current_state) {
            $(pause_resume_btn).removeAttr("disabled");
            clearInterval(set_interval_id);
        }
    }, 100);
}

// Function to capture the clicked button and send the message to the parent window
function capturePauseResumeTime(pause_resume_btn) {
    // Disabling the Pause/Resume button immediately after it is clicked to prevent multiple double-clicking.
    $(pause_resume_btn).attr("disabled", "disabled");
    let msg_parent = {
        'if_action': 'pause_resume_recording_meeting'
    };
    if ($(pause_resume_btn).attr('aria-label') === 'Resume Recording') {
        enablePauseResumeBtn(pause_resume_btn, 'Resume Recording');
        msg_parent['btn_clicked'] = 'pause';
    } else if ($(pause_resume_btn).attr('aria-label') === 'Pause Recording') {
        enablePauseResumeBtn(pause_resume_btn, 'Pause Recording');
        msg_parent['btn_clicked'] = 'resume';
    }
    parent.postMessage(msg_parent, '*');
}


function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-info');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-info');
        $('.egAlertTop #alert_message').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop #alert_message').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
} 