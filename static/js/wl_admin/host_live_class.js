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
let RECORDING_STOP_COUNTER = null;
let UPLOAD_FAILURE_COUNTER = null;
let CHUNKS = [];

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
        } else if (e.data.if_action == 'start_recording' && url_ds.recording_enabled) {
            // Before starting to record, we are doing extra checks that recording was not already going on.
            // Such a situation can arise, when the current live session gets renewed.
            if (EG_MEDIA_STREAMS.media_recorder == null) {
                if (DROPBOX_VARS.access_token === null) {
                    updateDropboxConfig(function () {
                        egRecordingStart(url_ds['recording_type']);
                    });
                } else {
                    // There won't be a situation when control will come to below line based on existing user-journey, yet it is written for robustness sake.
                    egRecordingStart(url_ds['recording_type']);
                }
            } else {
                if (RECORDING_STOP_COUNTER !== null) {
                    let updated_tracks;
                    if (window[0].eg_media_stream && url_ds['recording_type'] === 1) {
                        // Pass updated stream to MultiStreamRecorder because SDK media_stream is changed when recording is stopped and then started again.
                        if (window[0].eg_media_stream.getAudioTracks()[0]) {
                            // If sharing system audio, update system audio node.
                            SYSTEM_AUDIO_NODE = AUDIO_CONTEXT.createMediaStreamSource(window[0].eg_media_stream);
                        }
                        updated_tracks = [...window[0].eg_media_stream.getVideoTracks(), ...EG_MEDIA_STREAMS.audio_stream.getAudioTracks()];
                    } else if (window[0].eg_video_stream && url_ds['recording_type'] === 2) {
                        updated_tracks = [...window[0].eg_video_stream.getVideoTracks(), ...EG_MEDIA_STREAMS.audio_stream.getAudioTracks()];
                    } else {
                        return;
                    }
                    let updated_stream = new MediaStream(updated_tracks);
                    EG_MEDIA_STREAMS.media_stream = updated_stream;
                    EG_MEDIA_STREAMS.media_recorder.resetVideoStreams(updated_stream);
                }
                EG_MEDIA_STREAMS.media_recorder.resume();
                EG_MEDIA_STREAMS.current_timestamp = Date.now();
            }
        } else if (e.data.if_action == 'meeting_ended') {
            let live_class_schedule_id = url_ds['live_class_schedule_id'], role = url_ds['role'];
            if(role === "1") {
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
                            // When recording is not enabled then we directly close the window as meeting is ended
                            removeEventListenerOnBeforeUnload();
                            window.close();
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
                window.close();
            } else {
                alert("Invalid role provided");
            }
        } else if (e.data.if_action == 'meeting_error') {
            if (EG_MEDIA_STREAMS.media_recorder !== null) {
                // Resuming the recording before stopping explicitly to cover the case in which user has not resumed recording after stopping it.
                EG_MEDIA_STREAMS.media_recorder.resume();
                // Stop the recording
                EG_MEDIA_STREAMS.media_recorder.stop(function(e) {
                    const blob = new Blob(CHUNKS, { type: "video/webm" });
                    CHUNKS = [];
                    if (EG_MEDIA_STREAMS.current_timestamp) {
                        EG_MEDIA_STREAMS.recording_duration += parseInt((Date.now() - EG_MEDIA_STREAMS.current_timestamp)/1000);
                    }
                    let video_duration_seconds = EG_MEDIA_STREAMS.recording_duration;
                    downloadVideoLocally(blob, video_duration_seconds);
                });
                // Stop the media streams
                EG_MEDIA_STREAMS.media_stream.getTracks().forEach((track) => {
                    track.stop();
                }); 
            }
        } else if (e.data.if_action == 'stop_recording') {
            if (EG_MEDIA_STREAMS.media_stream !== null) {
                EG_MEDIA_STREAMS.media_recorder.pause();
                RECORDING_STOP_COUNTER += 1;
                if (EG_MEDIA_STREAMS.current_timestamp !== null) {
                    EG_MEDIA_STREAMS.recording_duration += parseInt((Date.now() - EG_MEDIA_STREAMS.current_timestamp)/1000);
                    EG_MEDIA_STREAMS.current_timestamp = null;
                }
            }
        } else if (e.data.if_action == 'pause_recording') {
            if (EG_MEDIA_STREAMS.media_stream !== null) {
                if(EG_MEDIA_STREAMS.media_recorder.state !== "paused") {
                    EG_MEDIA_STREAMS.media_recorder.pause();
                    if (EG_MEDIA_STREAMS.current_timestamp !== null) {
                        EG_MEDIA_STREAMS.recording_duration += parseInt((Date.now() - EG_MEDIA_STREAMS.current_timestamp)/1000);
                        EG_MEDIA_STREAMS.current_timestamp = null;
                    }
                }
            }
        } else if (e.data.if_action == 'mute_audio') {
            if (EG_MEDIA_STREAMS.media_stream !== null) {
                EG_MEDIA_STREAMS.media_stream.getAudioTracks().forEach(function(track) {
                    track.enabled = false;
                }); 
            }
        }  else if (e.data.if_action == 'unmute_audio') {
            if (EG_MEDIA_STREAMS.media_stream !== null) {
                EG_MEDIA_STREAMS.media_stream.getAudioTracks().forEach(function(track) {
                    track.enabled = true;
                });
            }
        }  else if (e.data.if_action == 'join_system_audio') {
            if (EG_MEDIA_STREAMS.media_stream !== null) {
                // When join system audio, disconnect to mic audio node connect to system audio node.
                MIC_AUDIO_NODE.disconnect();
                SYSTEM_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
                // Enabling audio tracks here because mute audio is always triggred before joining system audion which disables audio tracks.
                EG_MEDIA_STREAMS.media_stream.getAudioTracks().forEach(function(track) {
                    track.enabled = true;
                });
            }
        }  else if (e.data.if_action == 'leave_system_audio') {
            if (EG_MEDIA_STREAMS.media_stream !== null) {
                // When leave system audio, disconnect to system audio node connect to mic audio node.
                SYSTEM_AUDIO_NODE.disconnect();
                MIC_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
            }
        } else if (e.data.if_action == 'meeting_explicitly_ended_by_user') {
            removeEventListenerOnBeforeUnload();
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

async function egRecordingStart(recording_type) {
    async function getRecordingStream(recording_type){
        if (recording_type === 1){
            // Using audio context here, since we have to handle system audio and mic audio both.
            AUDIO_CONTEXT = new AudioContext();
            MIC_AUDIO_NODE = AUDIO_CONTEXT.createMediaStreamSource(window[0].eg_audio_stream);
            AUDIO_DESTINATION_NODE = AUDIO_CONTEXT.createMediaStreamDestination();
            if (window[0].eg_media_stream.getAudioTracks()[0]) {
                // If sharing system audio, connect system audio source node to audio destination node, else connect mic audio source node to audio destination node.
                SYSTEM_AUDIO_NODE = AUDIO_CONTEXT.createMediaStreamSource(window[0].eg_media_stream);
                SYSTEM_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
            } else {
                MIC_AUDIO_NODE.connect(AUDIO_DESTINATION_NODE);
            }
            EG_MEDIA_STREAMS.audio_stream = AUDIO_DESTINATION_NODE.stream;
            let tracks = [...window[0].eg_media_stream.getVideoTracks(), ...AUDIO_DESTINATION_NODE.stream.getAudioTracks()]
            return new MediaStream(tracks);
        } else {
            let tracks = [...window[0].eg_video_stream.getVideoTracks(), ...window[0].eg_audio_stream.getAudioTracks()]
            EG_MEDIA_STREAMS.audio_stream = window[0].eg_audio_stream;
            return new MediaStream(tracks);
        }
    }
    let track_settings = null;
    // Access the camera and microphone
    let media_stream = await getRecordingStream(recording_type);
    EG_MEDIA_STREAMS.media_stream = media_stream;
    // Created array of streams to be passed to MultiStreamRecorder.
    let streams_array = [media_stream];
    media_stream.getVideoTracks().forEach((track) => {
        track_settings = track.getSettings();
    });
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
        // Concatenating intervals based blob chunks.
        ondataavailable: function(data){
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
    EG_MEDIA_STREAMS.media_recorder.stop(function(e) {
        const blob = new Blob(CHUNKS, { type: "video/webm" });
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
    // Stop the media streams
    EG_MEDIA_STREAMS.media_stream.getTracks().forEach((track) => {
        track.stop();
    });
}

function uploadFileToDropBox(original_video_blob, video_duration_seconds, over_ride_ui_with_file_progress = false) {
    function updateProgressBarWidth(width_percentage) {
        if (width_percentage >= 1) {
            // The default width is set to 1% for progress bar. Hence we shoudn't be setting any width less than that.
            document.getElementById("progress_bar").style.width = width_percentage + "%";
        }
    }

    function verticalCenterElement(element_id) {
        let element_node = $("#" + element_id);
        let screen_height = window.innerHeight;
        let padding_needed = Math.round((screen_height - element_node.height()) / 2);
        element_node.css('padding-top', `${padding_needed - 100}px`);                // Slight adjustment to make it look more in center
        element_node.css('padding-bottom', `${padding_needed}px`);
        element_node.fadeIn();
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
                                window.close();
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
            $("#download_button").click(function() {
                downloadVideoLocally(original_video_blob, video_duration_seconds);
            });
        // We are providing the feature to auto download the live class recorded video for clients other than 'thevyasa.com' only after two failed uploading attempts.
        } else if (UPLOAD_FAILURE_COUNTER === 2) {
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
                UPLOAD_FAILURE_COUNTER += 1;
                alert("Error uploading file due to bad internet connection, click on OK to try again when the internet is connected");
                uploadFileToDropBox(original_video_blob, video_duration_seconds, over_ride_ui_with_file_progress);
            });
    } else {
        // File is bigger than 20 Mb - use filesUploadSession API
        const max_blob = 5 * 1000 * 1000; // 5Mb - Dropbox JavaScript API suggested max file / chunk size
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
            UPLOAD_FAILURE_COUNTER += 1;
            alert("Error uploading file due to bad internet connection, click on OK to try again when the internet is connected");
            uploadFileToDropBox(original_video_blob, video_duration_seconds, over_ride_ui_with_file_progress);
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