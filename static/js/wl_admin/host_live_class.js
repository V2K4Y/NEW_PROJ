"use strict";

// Overview:
// The host_live_class.js script facilitates hosting and recording of live classes in web.
// Integrates with a Zoom iframe and supports desktop/mobile environments with browser compatibility handling (e.g., Firefox, Safari).

// Key Features:
// - Recording: Records live classes in WebM format using VP9 codec, supporting simultaneous camera and screen recording with audio.
// - UI Interactions: Manages progress bars, feedback modals, and success messages.
// - Browser Compatibility: Includes workarounds for browser-specific limitations (e.g., wake lock).
// - Event Handling: Listens for messages from the Zoom iframe to control recording and session states.

window.onload = init;

// Global Variables:
// SCREEN_AWAKE: Holds wake lock object to prevent screen sleep (not supported in Firefox/Safari).
let SCREEN_AWAKE = null;
// USER_NAME: Stores user's name for display on canvas during audio-only recordings.
let USER_NAME = null;
let ALLOW_ONLY_CLOUD_RECORDING = null;          // Used to check recording is enabled for the class and recording will be auto pull.

// Preparing data structure to hold recording play/pause data.
const RECORDING_PLAY_PAUSE_DS = {
    'start_time': '',
    'pause_time': [],
    'resume_time': [],
    'end_time': ''
}

async function init() {
    // Here we check this condition because firefox and safari do not support wakeLock.
    if (!(navigator.userAgent.search("Firefox") > -1 || navigator.userAgent.search("Safari") > -1)) {
        SCREEN_AWAKE = await navigator.wakeLock.request('screen');
    }
    // Update the title of the page
    updatePageTitle();

    // Update iframe URL to start the zoom session
    let url = window.location.href;
    let url_for_iframe = getIframeURLFromOriginal(url);
    $("body iframe").attr("src", url_for_iframe);
    let url_ds = JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')));
    
    // Set iFrame message event listener
    let event_method = window.addEventListener ? "addEventListener" : "attachEvent";
    let eventer = window[event_method];
    let message_event = event_method == "attachEvent" ? "onmessage" : "message";
    eventer(message_event, function (e) {
        if (e.data.if_action == 'meeting_autorenew_reload_iframe') {
            $("body iframe").attr("src", getIframeURLFromOriginal(e.data.if_data));
        } else if (e.data.if_action == 'meeting_ended') {
            let live_class_schedule_id = url_ds['live_class_schedule_id'], role = url_ds['role'];
            // Adding recording ended time to RECORDING_PLAY_PAUSE_DS
            if (RECORDING_PLAY_PAUSE_DS['start_time']) {
                RECORDING_PLAY_PAUSE_DS['end_time'] = getUTCTimestamp();
            }
            if (role === "1") {
                // For a host, end mending is multi-step process
                classExplicitlyEndedByUser(live_class_schedule_id, RECORDING_PLAY_PAUSE_DS).then(function (resp) {
                    if (resp.status) {
                        if (SCREEN_AWAKE !== null) {
                            SCREEN_AWAKE.release();
                        }
                        removeEventListenerOnBeforeUnload();
                        /* For www.edu-diet.com, the client requests participant voice in recording; therefore and for those clients using paid pools and enabled multi-res feature or having IOS app, 
                        we will show a clear message that the recording will be auto pulled from cloud. */
                        if (ALLOW_ONLY_CLOUD_RECORDING) {
                            $("body iframe").remove();              // Remove iframe to display message at center.
                            verticalCenterElement("overall_file_upload_progress_area");
                            // Below snippet taken from: https://stackoverflow.com/questions/41078478/css-animated-checkmark#fromHistory
                            let html = `
                                <svg class="checkmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52">
                                    <circle class="checkmark_circle" cx="26" cy="26" r="25" fill="none" />
                                    <path class="checkmark_check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                                </svg>
                                <br/><br/>
                                <h3 style="margin-top: 0; color: #4e3f3f;">Your recording has been saved successfully. For quality optimisation, it will be processed and made available within 24 hours.</h3>`;
                            $("#overall_file_upload_progress_area").html(html).fadeIn();
                            setTimeout(() => {
                                // Show live class feedback modal.
                                $('#live_class_feedback_modal').modal('show');
                            }, 5000);
                        } else {
                            // When recording is not enabled then we directly close the window as meeting is ended and Show live class feedback modal.
                            $('#live_class_feedback_modal').modal('show');
                        }
                    } else {
                        alert(resp.msg);
                    }
                }).fail(function () {
                    alert("Server side error");
                });
            } else if (role === "0") {
                // For normal participant window can be closed directly
                removeEventListenerOnBeforeUnload();
                if (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches) {
                    // Notify the React app that the meeting has ended in the PWA case.
                    let msg_parent = {
                        'if_action': 'pwa_live_class_meeting_ended'
                    }
                    parent.postMessage(msg_parent, "*");
                } else {
                    window.close();
                }
            } else {
                alert("Invalid role provided");
            }
        } else if (e.data.if_action && e.data.if_action.set_user_name) {
            USER_NAME = e.data.if_action.set_user_name;
        } else if (e.data.if_action == 'enabled_cloud_recording') {
            ALLOW_ONLY_CLOUD_RECORDING = true;          // On enabling only cloud recording, mark ALLOW_ONLY_CLOUD_RECORDING as true.
            // Adding recording start time to RECORDING_PLAY_PAUSE_DS
            if (!RECORDING_PLAY_PAUSE_DS['start_time']) {
                RECORDING_PLAY_PAUSE_DS['start_time'] = getUTCTimestamp();
            }
        } else if (e.data.if_action == 'pause_resume_recording_meeting') {
            // Adding pause and resume time to RECORDING_PLAY_PAUSE_DS
            if(e.data.btn_clicked === 'pause') {
                RECORDING_PLAY_PAUSE_DS['pause_time'].push(getUTCTimestamp());
            } else if(e.data.btn_clicked === 'resume') {
                RECORDING_PLAY_PAUSE_DS['resume_time'].push(getUTCTimestamp());
            }
        }
    }, false);
}

// Sends POST request to end a live class for the host.
function classExplicitlyEndedByUser(live_class_schedule_id, RECORDING_PLAY_PAUSE_DS){
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'class_explicitly_ended_by_user',
        live_class_schedule_id: live_class_schedule_id,
        recording_play_pause_ds: JSON.stringify(RECORDING_PLAY_PAUSE_DS)
    }
    return $.post(url, request_ds)
}

// Updates HTML <title> with lecture name from URL parameters.
function updatePageTitle() {
    $("title").html(JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')))['lecture_name']);
}

// this function is returning utc timestamp in the format "YYYY-MM-DD HH:MM:SS.mmmmmm+00".
function getUTCTimestamp() {
    const d = new Date();
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mi = String(d.getUTCMinutes()).padStart(2, '0');
    const ss = String(d.getUTCSeconds()).padStart(2, '0');
    const ms = String(d.getUTCMilliseconds()).padStart(3, '0') + '000'; // simulate microseconds
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}.${ms}+00`;
}

// Vertically centers an element on the screen.
function verticalCenterElement(element_id) {
    let element_node = $("#" + element_id);
    let screen_height = window.innerHeight;
    let padding_needed = Math.round((screen_height - element_node.height()) / 2);
    element_node.css('padding-top', `${padding_needed - 100}px`);                // Slight adjustment to make it look more in center
    element_node.css('padding-bottom', `${padding_needed}px`);
    element_node.fadeIn();
}

// getIframeURLFromOriginal(url): Modifies URL for Zoom iframe.
function getIframeURLFromOriginal(url) {
    return url.replace("sub_action=host_live_class&", "sub_action=zoom_live_session_iframe&");
}

// removeEventListenerOnBeforeUnload(): Removes onbeforeunload event listener.
function removeEventListenerOnBeforeUnload() {
    if (window.onbeforeunload != null) {
        window.onbeforeunload = null;
    }
}

function isMobile() {
    let check = false;
    // For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
    (function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
    return check;
}

window.onbeforeunload = (event) => {
    /* 
    Added to prevent accidental closing of live class meeting tab from host.
    Note- In an attempt to restrict the use of this event for the purpose of scamming users, browsers have stopped displaying the string provided by the webpage. Instead, a generic string is used.
    This is the reason why we are not passing a custom message string in the return value here.
    Source- https://bugs.chromium.org/p/chromium/issues/detail?id=587940 
    */
    if (!isMobile) {// onbeforeunload prevention works as expected on desktop, but not when using the mobile back navigation button.
        event.preventDefault();
        event.returnValue = null;
    }
};

// submitLiveClassFeedbackForm(btn_node): Submits user feedback for the live class.
function submitLiveClassFeedbackForm(btn_node) {
    let rating = $("input[name='star']:checked").val();
    if (!rating) {
        return alert("Select stars to rate live class.");
    }
    // Disable the button before making API call
    $(btn_node).prop("disabled", true);
    let url = "/wl_admin/live_classes";
    let request_ds = {
        'action': 'save_client_feedback_live_class',
        'rating': rating,
        'live_class_schedule_id': JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')))['live_class_schedule_id']
    }
    let feedback = $('#live_class_feedback_modal .tS_suggDiv textarea').val();
    if (feedback) {
        request_ds['feedback'] = feedback;
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            $(btn_node).prop("disabled", false);
            $('#live_class_feedback_modal').modal('hide');
            $("body iframe").remove();              // Remove iframe to display message at center.
            // Show message to success feedback.
            $('#feedback_success_msg').css('display', 'flex');
            setTimeout(()=> {
                $('#feedback_success_msg').fadeOut(1000, 'linear', () => window.close());
            }, 2000)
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