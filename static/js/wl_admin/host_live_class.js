"use strict";

window.onload = init;

let EG_MEDIA_STREAMS = {
    media_stream: null,
    audio_stream: null,
    media_recorder: null,
    current_timestamp: null,
    recording_duration: 0
}
let DROPBOX_VARS = {
    'access_token': null,
    'upload_directory': null
}
let SCREEN_AWAKE = null;
let AUDIO_CONTEXT = null;
let SYSTEM_AUDIO_NODE = null;
let MIC_AUDIO_NODE = null;
let AUDIO_DESTINATION_NODE = null;
let CHUNKS = [];

let STREAM_RECORDING_STATUS = { // Used to get the current recording statuses of the streams. True indicating that the recording is going on while False shows that it has been stopped.
    meeting: false,
    camera: false,
    screen: false
};
let USER_NAME = null;
let CANVAS_VIDEO_TRACKS = null; // Used for holding canvas video tracks placed in DOM for audio only recording
let HOST_END_MEETING = false;
let ALLOW_ONLY_CLOUD_RECORDING = null;          // Used to check recording is enabled for the class and recording will be auto pull.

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
        if (STREAM_RECORDING_STATUS.meeting) {
            let track_settings = null;
            if (['start_recording_screen', 'start_recording_camera', 'record_anything_everything'].includes(e.data.if_action) && url_ds.recording_enabled_at_website_level) {
                // Audio Source selection
                if (window[0].eg_media_stream && window[0].eg_media_stream.active && window[0].eg_media_stream.getAudioTracks()[0]) {   // If sharing system audio, connect system audio source node to audio destination node, else connect mic audio source node to audio destination node.
                    SYSTEM_AUDIO_NODE = AUDIO_CONTEXT.createMediaStreamSource(window[0].eg_media_stream);
                    if (MIC_AUDIO_NODE) {
                        MIC_AUDIO_NODE.disconnect();
                    }
                    SYSTEM_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
                } else {
                    if (SYSTEM_AUDIO_NODE) {
                        SYSTEM_AUDIO_NODE.disconnect();
                    }
                    MIC_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
                }
                EG_MEDIA_STREAMS.audio_stream = AUDIO_DESTINATION_NODE.stream;

                // Video Source selection
                if (window[0].eg_media_stream && window[0].eg_media_stream.active && window[0].eg_video_stream && window[0].eg_video_stream.active) {   // Record both camera and screen in a single frame
                    STREAM_RECORDING_STATUS.camera = STREAM_RECORDING_STATUS.screen = true;
                    let screen_updated_tracks = [...window[0].eg_media_stream.getVideoTracks()];
                    let camera_updated_tracks = [...window[0].eg_video_stream.getVideoTracks()];    
                    if (window[0].eg_media_stream.getAudioTracks()[0]) {    // Add system audio along with the screen recording
                        screen_updated_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
                    } else {    // Add mic audio along with the camera recording
                        camera_updated_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
                    }
                    let [camera_stream, screen_stream] = [new MediaStream(camera_updated_tracks), new MediaStream(screen_updated_tracks)];
                    screen_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
                    // Painting canvas to make camera stream play at lower right of the screen
                    [screen_stream.width, screen_stream.height, camera_stream.width, camera_stream.height] = [track_settings.width, track_settings.height, track_settings.width / 5, track_settings.height / 5];
                    screen_stream.fullcanvas = true;
                    [camera_stream.top, camera_stream.left] = [screen_stream.height - camera_stream.height, screen_stream.width - camera_stream.width]
                    let multiple_stream_array = [camera_stream, screen_stream];
                    EG_MEDIA_STREAMS.media_stream = multiple_stream_array;  // Pass updated combined stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                    EG_MEDIA_STREAMS.media_recorder.resetVideoStreams(multiple_stream_array);   // Reset video stream to the frame
                } else if (window[0].eg_media_stream || window[0].eg_video_stream) {   // Record either camera or screen
                    let updated_tracks;
                    if (window[0].eg_media_stream && window[0].eg_media_stream.active) {    // Record Screen
                        STREAM_RECORDING_STATUS.screen = true;
                        updated_tracks = [...window[0].eg_media_stream.getVideoTracks()];
                    } else if (window[0].eg_video_stream && window[0].eg_video_stream.active) { // Record Camera
                        STREAM_RECORDING_STATUS.camera = true;
                        updated_tracks = [...window[0].eg_video_stream.getVideoTracks()];
                    } else if (document.getElementById('user_canvas_to_go_with_audio').captureStream().getVideoTracks()) {  // Audio only recording with canvas
                        updated_tracks = CANVAS_VIDEO_TRACKS;
                    }
                    updated_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
                    let updated_media_stream = new MediaStream(updated_tracks);
                    updated_media_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
                    [updated_media_stream.width, updated_media_stream.height] = [track_settings.width, track_settings.height];
                    EG_MEDIA_STREAMS.media_stream = updated_media_stream;   // Pass updated stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                    EG_MEDIA_STREAMS.media_recorder.resetVideoStreams([EG_MEDIA_STREAMS.media_stream]); // Reset video stream to the frame
                } else if (document.getElementById('user_canvas_to_go_with_audio').captureStream().getVideoTracks()) {  // Audio only recording with canvas
                    let updated_tracks = CANVAS_VIDEO_TRACKS;
                    updated_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
                    let updated_media_stream = new MediaStream(updated_tracks);
                    updated_media_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
                    [updated_media_stream.width, updated_media_stream.height] = [track_settings.width, track_settings.height];
                    EG_MEDIA_STREAMS.media_stream = updated_media_stream;   // Pass updated stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                    EG_MEDIA_STREAMS.media_recorder.resetVideoStreams([EG_MEDIA_STREAMS.media_stream]); // Reset video stream to the frame
                } else {    // For redundancy, if everything goes wrong
                    return;
                }
                if (EG_MEDIA_STREAMS.current_timestamp === null) {  // This is to check that both camera and screen recording was stopped
                    EG_MEDIA_STREAMS.current_timestamp = Date.now();
                    EG_MEDIA_STREAMS.media_recorder.resume();
                }
            } else if (e.data.if_action == 'stop_recording_camera') {
                STREAM_RECORDING_STATUS.camera = false;
                if (EG_MEDIA_STREAMS.media_stream !== null) {
                    if (EG_MEDIA_STREAMS.current_timestamp !== null && !(STREAM_RECORDING_STATUS.camera || STREAM_RECORDING_STATUS.screen)) {
                        EG_MEDIA_STREAMS.media_recorder.pause();
                        EG_MEDIA_STREAMS.recording_duration += parseInt((Date.now() - EG_MEDIA_STREAMS.current_timestamp) / 1000);
                        EG_MEDIA_STREAMS.current_timestamp = null;
                    }
                    if (window[0].eg_media_stream && window[0].eg_media_stream.active) {    // Record Screen
                        STREAM_RECORDING_STATUS.screen = true;
                        let updated_tracks = [...window[0].eg_media_stream.getVideoTracks(), ...AUDIO_DESTINATION_NODE.stream.getAudioTracks()];
                        let updated_media_stream = new MediaStream(updated_tracks);
                        updated_media_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
                        [updated_media_stream.width, updated_media_stream.height] = [track_settings.width, track_settings.height];
                        EG_MEDIA_STREAMS.media_stream = updated_media_stream;   // Pass updated stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                    } else if (document.getElementById('user_canvas_to_go_with_audio').captureStream().getVideoTracks()) {  // Audio only recording with canvas
                        let updated_tracks = CANVAS_VIDEO_TRACKS;
                        updated_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
                        let updated_media_stream = new MediaStream(updated_tracks);
                        EG_MEDIA_STREAMS.media_stream = updated_media_stream;   // Pass updated stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                    }
                    EG_MEDIA_STREAMS.media_recorder.resetVideoStreams([EG_MEDIA_STREAMS.media_stream]); // Reset video stream to the frame
                }
            } else if (e.data.if_action == 'stop_recording_screen' || e.data.if_action == 'pause_recording_screen') {
                STREAM_RECORDING_STATUS.screen = false;
                if (EG_MEDIA_STREAMS.media_stream !== null) {
                    if (EG_MEDIA_STREAMS.current_timestamp !== null && !(STREAM_RECORDING_STATUS.camera || STREAM_RECORDING_STATUS.screen)) {
                        EG_MEDIA_STREAMS.media_recorder.pause();
                        EG_MEDIA_STREAMS.recording_duration += parseInt((Date.now() - EG_MEDIA_STREAMS.current_timestamp) / 1000);
                        EG_MEDIA_STREAMS.current_timestamp = null;
                    }
                    if (window[0].eg_video_stream && window[0].eg_video_stream.active) {    // Record Camera
                        STREAM_RECORDING_STATUS.camera = true;
                        let updated_tracks = [...window[0].eg_video_stream.getVideoTracks(), ...AUDIO_DESTINATION_NODE.stream.getAudioTracks()];
                        let updated_media_stream = new MediaStream(updated_tracks);
                        updated_media_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
                        [updated_media_stream.width, updated_media_stream.height] = [track_settings.width, track_settings.height];
                        EG_MEDIA_STREAMS.media_stream = updated_media_stream;   // Pass updated stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                    } else if (document.getElementById('user_canvas_to_go_with_audio').captureStream().getVideoTracks()) {  // Audio only recording with canvas
                        let updated_tracks = CANVAS_VIDEO_TRACKS;
                        updated_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
                        let updated_media_stream = new MediaStream(updated_tracks);
                        EG_MEDIA_STREAMS.media_stream = updated_media_stream;   // Pass updated stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                    }
                    EG_MEDIA_STREAMS.media_recorder.resetVideoStreams([EG_MEDIA_STREAMS.media_stream]); // Reset video stream to the frame
                }
            } else if (e.data.if_action == 'mute_audio') {
                if (EG_MEDIA_STREAMS.media_stream !== null) {
                    MIC_AUDIO_NODE.disconnect();
                }
            } else if (e.data.if_action == 'unmute_audio') {
                if (EG_MEDIA_STREAMS.media_stream !== null) {
                    MIC_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
                }
            } else if (e.data.if_action == 'join_system_audio') {
                if (EG_MEDIA_STREAMS.media_stream !== null) {
                    // When join system audio, connect to system audio node.
                    SYSTEM_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
                }
            } else if (e.data.if_action == 'leave_system_audio') {
                if (EG_MEDIA_STREAMS.media_stream !== null) {
                    // When leave system audio, disconnect to system audio node
                    SYSTEM_AUDIO_NODE.disconnect();
                }
            } else if (e.data.if_action == 'connect_mic_audio') {
                if (EG_MEDIA_STREAMS.media_stream !== null && MIC_AUDIO_NODE) {
                    // Reconnect MIC Audio Node When eg_audio_stream Changes During Microphone Switch
                    MIC_AUDIO_NODE = AUDIO_CONTEXT.createMediaStreamSource(window[0].eg_audio_stream);
                    MIC_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
                }
            }
        }
        if (e.data.if_action == 'meeting_autorenew_reload_iframe') {
            $("body iframe").attr("src", getIframeURLFromOriginal(e.data.if_data));
        } else if (e.data.if_action == 'meeting_ended') {
            let live_class_schedule_id = url_ds['live_class_schedule_id'], role = url_ds['role'];
            if (role === "1") {
                if (e.data.allow_meeting_end) {
                    // HOST_END_MEETING will be true if host explicitely ended meeting.
                    HOST_END_MEETING = true
                    // For a host, end mending is multi-step process
                    classExplicitlyEndedByUser(live_class_schedule_id).then(function (resp) {
                        if (resp.status) {
                            if (SCREEN_AWAKE !== null) {
                                SCREEN_AWAKE.release();
                            }
                            // Stop EduGorilla recording service if it was running
                            if (EG_MEDIA_STREAMS.media_recorder !== null) {
                                egRecordingStop();
                            } else {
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
                                        <h3 style="margin-top: 0; color: #4e3f3f;">Your recording has been saved successfully. For quality optimization, it will be processed and made available within 24 hours.</h3>`;
                                    $("#overall_file_upload_progress_area").html(html).fadeIn();
                                    setTimeout(() => {
                                        removeEventListenerOnBeforeUnload();
                                        // Show live class feedback modal.
                                        $('#live_class_feedback_modal').modal('show');
                                    }, 5000);
                                } else {
                                    // When recording is not enabled then we directly close the window as meeting is ended and Show live class feedback modal.
                                    $('#live_class_feedback_modal').modal('show');
                                }
                            }
                        } else {
                            alert(resp.msg);
                        }
                    }).fail(function () {
                        alert("Server side error");
                    });
                } else {
                    setTimeout(() => {
                        // Zoom leaveURL will call this action to close meeting. On host ending meeting, HOST_END_MEETING will be true and no need to close the window.
                        if (!HOST_END_MEETING) {
                            // Close duplicate window.
                            removeEventListenerOnBeforeUnload();
                            window.close();
                        }
                    }, 150);
                }
            } else if (role === "0") {
                // For normal participant window can be closed directly
                removeEventListenerOnBeforeUnload();
                window.close();
            } else {
                alert("Invalid role provided");
            }
        } else if (e.data.if_action == 'meeting_explicitly_ended_by_user') {
            removeEventListenerOnBeforeUnload();
        } else if (e.data.if_action && e.data.if_action.set_user_name) {
            USER_NAME = e.data.if_action.set_user_name;
        } else if (e.data.if_action == 'start_recording_meeting') {
            STREAM_RECORDING_STATUS.meeting = true;
            // Before starting to record, we are doing extra checks that recording was not already going on.
            // Such a situation can arise, when the current live session gets renewed.
            if (EG_MEDIA_STREAMS.media_recorder === null && DROPBOX_VARS.access_token === null) {
                updateDropboxConfig(() => egRecordingStart());
            } else {
                let msg_parent = {  // Fake action to induce running of the same code again
                    'if_action': 'record_anything_everything'
                };
                parent.postMessage(msg_parent, '*');
                EG_MEDIA_STREAMS.media_recorder.resume();
                EG_MEDIA_STREAMS.current_timestamp = Date.now();
            }
        } else if (e.data.if_action == 'pause_recording_meeting') {
            STREAM_RECORDING_STATUS.meeting = false;
            if (EG_MEDIA_STREAMS.media_stream !== null && EG_MEDIA_STREAMS.current_timestamp !== null) {
                EG_MEDIA_STREAMS.media_recorder.pause();
                EG_MEDIA_STREAMS.recording_duration += parseInt((Date.now() - EG_MEDIA_STREAMS.current_timestamp) / 1000);
                EG_MEDIA_STREAMS.current_timestamp = null;
            }
        } else if (e.data.if_action == 'enabled_only_cloud_recording') {
            ALLOW_ONLY_CLOUD_RECORDING = true;          // On enabling only cloud recording, mark ALLOW_ONLY_CLOUD_RECORDING as true.
        }
    }, false);
}

function classExplicitlyEndedByUser(live_class_schedule_id){
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'class_explicitly_ended_by_user',
        live_class_schedule_id: live_class_schedule_id
    }
    return $.post(url, request_ds)
}

function updateDropboxConfig(callback) {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_temp_dropbox_upload_config',
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            DROPBOX_VARS.access_token = resp.result.data.dropbox_access_token;
            DROPBOX_VARS.upload_directory = resp.result.data.media_dump_path;
            callback();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function updatePageTitle() {
    $("title").html(JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')))['lecture_name']);
}

async function egRecordingStart() {
    const canvas2d = document.createElement('canvas');
    canvas2d.setAttribute('id', 'user_canvas_to_go_with_audio');
    canvas2d.style.display = 'none';
    canvas2d.width = window.screen.width;
    canvas2d.height = window.screen.height;

    (document.body || document.documentElement).appendChild(canvas2d);

    const ctx = canvas2d.getContext('2d');
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, canvas2d.width, canvas2d.height);
    ctx.font = '10vmin Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'white';
    ctx.fillText(USER_NAME, canvas2d.width / 2, canvas2d.height / 2);
    let track_settings = null;
    CANVAS_VIDEO_TRACKS = [...document.getElementById('user_canvas_to_go_with_audio').captureStream().getVideoTracks()]

    async function getRecordingStream() {
        // Audio Source selection
        AUDIO_CONTEXT = new (window[0].AudioContext || window[0].webkitAudioContext);          // Using audio context here, since we have to handle system audio and mic audio both.
        MIC_AUDIO_NODE = AUDIO_CONTEXT.createMediaStreamSource(window[0].eg_audio_stream);
        AUDIO_DESTINATION_NODE = AUDIO_CONTEXT.createMediaStreamDestination();
        if (window[0].eg_media_stream && window[0].eg_media_stream.getAudioTracks()[0]) {
            // If sharing system audio, connect system audio source node to audio destination node, else connect mic audio source node to audio destination node.
            SYSTEM_AUDIO_NODE = AUDIO_CONTEXT.createMediaStreamSource(window[0].eg_media_stream);
            SYSTEM_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
        } else {
            MIC_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
        }
        EG_MEDIA_STREAMS.audio_stream = AUDIO_DESTINATION_NODE.stream;

        // Video Source selection
        if (window[0].eg_media_stream && window[0].eg_video_stream) {   // Record both camera and screen in a single frame
            STREAM_RECORDING_STATUS.camera = STREAM_RECORDING_STATUS.screen = true;
            let screen_tracks = [...window[0].eg_media_stream.getVideoTracks()];
            let camera_tracks = [...window[0].eg_video_stream.getVideoTracks()];
            if (window[0].eg_media_stream.getAudioTracks()[0]) {    // Add system audio along with the screen recording
                screen_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
            } else {    // Add mic audio along with the camera recording
                camera_tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
            }
            let [camera_stream, screen_stream] = [new MediaStream(camera_tracks), new MediaStream(screen_tracks)];
            screen_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
            // Painting canvas to make camera stream play at lower right of the screen
            [screen_stream.width, screen_stream.height, camera_stream.width, camera_stream.height] = [track_settings.width, track_settings.height, track_settings.width / 5, track_settings.height / 5];
            screen_stream.fullcanvas = true;
            [camera_stream.top, camera_stream.left] = [screen_stream.height - camera_stream.height, screen_stream.width - camera_stream.width]
            let multiple_stream_array = [camera_stream, screen_stream];
            return multiple_stream_array
        } else if (window[0].eg_media_stream || window[0].eg_video_stream) {    // Record either camera or screen
            let tracks;
            if (window[0].eg_media_stream) {    // Record Screen
                STREAM_RECORDING_STATUS.screen = true;
                tracks = [...window[0].eg_media_stream.getVideoTracks(), ...AUDIO_DESTINATION_NODE.stream.getAudioTracks()];
            } else if (window[0].eg_video_stream) { // Record Camera
                STREAM_RECORDING_STATUS.camera = true;
                tracks = [...window[0].eg_video_stream.getVideoTracks(), ...AUDIO_DESTINATION_NODE.stream.getAudioTracks()];
            }
            EG_MEDIA_STREAMS.media_stream = new MediaStream(tracks);
            EG_MEDIA_STREAMS.media_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
            return [EG_MEDIA_STREAMS.media_stream]
        } else if (document.getElementById('user_canvas_to_go_with_audio').captureStream().getVideoTracks()) {  // Audio only recording with canvas
            let tracks = CANVAS_VIDEO_TRACKS;
            tracks.push(...AUDIO_DESTINATION_NODE.stream.getAudioTracks());
            EG_MEDIA_STREAMS.media_stream = new MediaStream(tracks);
            EG_MEDIA_STREAMS.media_stream.getVideoTracks().forEach((track) => track_settings = track.getSettings());
            return [EG_MEDIA_STREAMS.media_stream]
        }
    }
    let streams_array = await getRecordingStream();
    // Create a new MediaRecorder instance. We prefer "webm" with "vp9" codec as it has better compression than "mp4" with "H.264" codec thereby reducing the bandwidth requirements.
    // Also do note that it is important to mention the codec explicitly otherwise, browsers start to take their respective default value, creating issues while playing the video.
    let constraints = {
        mimeType: "video/webm;codecs=vp9",
        frameInterval: track_settings.frameRate,
        video: {
            width: track_settings.width,
            height: track_settings.height
        },
        timeSlice: 10000,   // Timeslice prameter decides the interval at which blob chunks will be available to ondataavailable function.
        ondataavailable: (data) => {    // Concatenating intervals based blob chunks.
            if (data.size > 0) {
                CHUNKS.push(data);
            }
        }
    };
    const media_recorder = new MultiStreamRecorder(streams_array, constraints);
    EG_MEDIA_STREAMS.media_recorder = media_recorder;
    EG_MEDIA_STREAMS.current_timestamp = Date.now();
    media_recorder.record();
}

function egRecordingStop() {
    // Resuming the recording before stopping explicitly to cover the case in which user has not resumed recording after stopping it.
    EG_MEDIA_STREAMS.media_recorder.resume();
    // Stop the recording
    EG_MEDIA_STREAMS.media_recorder.stop(() => {
        const blob = new Blob(CHUNKS, { type: 'video/webm' });
        CHUNKS = [];
        if (EG_MEDIA_STREAMS.current_timestamp) {
            EG_MEDIA_STREAMS.recording_duration += parseInt((Date.now() - EG_MEDIA_STREAMS.current_timestamp)/1000);
        }
        let video_duration_seconds = EG_MEDIA_STREAMS.recording_duration;
        // We are providing the feature to auto download the live class recorded video before uploading for the client 'thevyasa.com'.
        if (window.location.hostname === 'thevyasa.com') {
            downloadVideoLocally(blob, video_duration_seconds);
        }
        uploadFileToDropBox(blob, video_duration_seconds, true);
    });
}

function verticalCenterElement(element_id) {
    let element_node = $("#" + element_id);
    let screen_height = window.innerHeight;
    let padding_needed = Math.round((screen_height - element_node.height()) / 2);
    element_node.css('padding-top', `${padding_needed - 100}px`);                // Slight adjustment to make it look more in center
    element_node.css('padding-bottom', `${padding_needed}px`);
    element_node.fadeIn();
}

function uploadFileToDropBox(original_video_blob, video_duration_seconds, over_ride_ui_with_file_progress = false, upload_failure_counter = 0) {
    function updateProgressBarWidth(width_percentage) {
        if (width_percentage >= 1) {
            // The default width is set to 1% for progress bar. Hence we shoudn't be setting any width less than that.
            document.getElementById("progress_bar").style.width = width_percentage + "%";
        }
    }


    function updateEgServerOfDropboxUploadSuccess(dropbox_file_path, dropbox_file_id, live_class_schedule_id) {
        let url = "/wl_admin/live_classes";
        let request_ds = {
            action: 'update_dropbox_file_upload_data',
            live_class_schedule_id: live_class_schedule_id,
            dropbox_file_id: dropbox_file_id,
            dropbox_file_path: dropbox_file_path
        }
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                if (over_ride_ui_with_file_progress) {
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
                                <h3 style="margin-top: 0; color: #4e3f3f;">Done! Closing window in 5 seconds.</h3>`;
                            $("#overall_file_upload_progress_area").html(html).show();
                            setTimeout(() => {
                                removeEventListenerOnBeforeUnload();
                                // Show live class feedback modal.
                                $('#live_class_feedback_modal').modal('show');
                            }, 5000);
                        });
                    }, 1850);
                }
            } else {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        });
    }

    // Check if UI needs to be over-riden with file progress
    if (over_ride_ui_with_file_progress) {
        // Remove iframe so that progress area can be aligned properly
        $("body iframe").remove();
        // Align progress area in middle and make it visible
        verticalCenterElement("overall_file_upload_progress_area");
        $("#overall_file_upload_progress_area").fadeIn();
        // We are providing the download button explicitly for the client 'thevyasa.com'
        if (window.location.hostname === 'thevyasa.com') {
            $("#overall_file_upload_progress_area").append(`<button id="download_button" style="margin: 10px">Download</button>`)
            $("#download_button").click(function () {
                downloadVideoLocally(original_video_blob, video_duration_seconds);
            });
        // We are providing the feature to auto download the live class recorded video for clients other than 'thevyasa.com' only after two failed uploading attempts.
        } else if (upload_failure_counter === 2) {
            downloadVideoLocally(original_video_blob, video_duration_seconds);
        }
    }
    
    // Initialize dropbox service. This code is taken from the official dropbox JS SDK documentation: https://github.com/dropbox/dropbox-sdk-js/blob/main/examples/javascript/upload/index.html
    let live_class_schedule_id = JSON.parse(atob(new URLSearchParams(window.location.search).get('digest')))['live_class_schedule_id'];
    // The naming convention used below has assumptions used in the back-end handlers present in wl_admin to derive information like duration from filename.
    // So make sure to change them as well in case any changes are made here.
    let video_blob_name = `${Date.now()} - ${video_duration_seconds}.webm`;
    let dropbox_file_path = `/${DROPBOX_VARS.upload_directory}/${live_class_schedule_id}/${video_blob_name}`;
    let dbx = new Dropbox.Dropbox({ accessToken: DROPBOX_VARS.access_token });

    // Initialize file upload
    const UPLOAD_FILE_SIZE_LIMIT = 20 * 1024 * 1024;
    if (original_video_blob.size < UPLOAD_FILE_SIZE_LIMIT) {
        // File is smaller than 20 Mb - use filesUpload API
        if (over_ride_ui_with_file_progress) {
            updateProgressBarWidth(50);
        }
        dbx.filesUpload({ path: dropbox_file_path, contents: original_video_blob })
            .then(function (response) {
                if (over_ride_ui_with_file_progress) {
                    updateProgressBarWidth(100);
                }
                updateEgServerOfDropboxUploadSuccess(dropbox_file_path, response.result.id, live_class_schedule_id);
            }).catch(function (error) {
                upload_failure_counter += 1;
                alert("Error uploading file due to bad internet connection, click on OK to try again when the internet is connected");
                uploadFileToDropBox(original_video_blob, video_duration_seconds, over_ride_ui_with_file_progress, upload_failure_counter);
            });
    } else {
        // File is bigger than 20 MB - use filesUploadSession API
        const max_blob = 4 * 1024 * 1024; // 4MB - Dropbox JavaScript API suggested max file / chunk size and also suggested by dropbox support team.
        let work_items = [], offset = 0;
        while (offset < original_video_blob.size) {
            let chunk_size = Math.min(max_blob, original_video_blob.size - offset);
            work_items.push(original_video_blob.slice(offset, offset + chunk_size));
            offset += chunk_size;
        }

        const task = work_items.reduce((acc, blob, idx, items) => {
            if (idx == 0) {
                // Starting multipart upload of file
                return acc.then(function () {
                    return dbx.filesUploadSessionStart({ close: false, contents: blob })
                        .then(response => response.result.session_id)
                });
            } else if (idx < items.length - 1) {
                // Append part to the upload session
                return acc.then(function (session_id) {
                    if (over_ride_ui_with_file_progress) {
                        let progress_width_percent = Math.round(idx * 100 / work_items.length);
                        updateProgressBarWidth(progress_width_percent);
                    }
                    let cursor = { session_id: session_id, offset: idx * max_blob };
                    return dbx.filesUploadSessionAppendV2({ cursor: cursor, close: false, contents: blob }).then(() => session_id);
                });
            } else {
                // Last chunk of data, close session
                return acc.then(function (session_id) {
                    if (over_ride_ui_with_file_progress) {
                        updateProgressBarWidth(100);
                    }
                    let cursor = { session_id: session_id, offset: original_video_blob.size - blob.size };
                    let commit = { path: dropbox_file_path, mode: 'add', autorename: true, mute: false };
                    return dbx.filesUploadSessionFinish({ cursor: cursor, commit: commit, contents: blob });
                });
            }
        }, Promise.resolve());

        task.then(function (response) {
            updateEgServerOfDropboxUploadSuccess(dropbox_file_path, response.result.id, live_class_schedule_id);
        }).catch(function (error) {
            upload_failure_counter += 1;
            alert("Error uploading file due to bad internet connection, click on OK to try again when the internet is connected");
            uploadFileToDropBox(original_video_blob, video_duration_seconds, over_ride_ui_with_file_progress, upload_failure_counter);
        });
    }
    return false;
}

function getIframeURLFromOriginal(url) {
    return url.replace("sub_action=host_live_class&", "sub_action=zoom_live_session_iframe&");
}

function downloadVideoLocally(blob,video_duration_seconds) {
    // This function is added to download the recording locally.
    let a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${Date.now()} - ${video_duration_seconds}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
} 

function removeEventListenerOnBeforeUnload() {
    if (window.onbeforeunload != null) {
        window.onbeforeunload = null;
    }
}

window.onbeforeunload = (event) => {
    /* 
    Added to prevent accidental closing of live class meeting tab from host.
    Note- In an attempt to restrict the use of this event for the purpose of scamming users, browsers have stopped displaying the string provided by the webpage. Instead, a generic string is used.
    This is the reason why we are not passing a custom message string in the return value here.
    Source- https://bugs.chromium.org/p/chromium/issues/detail?id=587940 
    */
    event.preventDefault();
    event.returnValue = null;
};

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