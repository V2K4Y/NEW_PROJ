import { useCallback, useEffect, useState } from "react";
import { egAPICall, BASE_URL, setCookie, getCookie, fetchVideoData, randString, getIframeEventHandler, downloadData, isAppUpdatedToLatestVersion, getL2IdAndNameFromCOICookie, getParamValueOrPathNameFromMwebURL, removeAllQueryParameterFromURL, getL2CourseAndItemNameForDownload } from '../Constant';

const useVideoListCard = (props) => {
    const { video_course_api_response, data, getCookieJSONVideoKeyName, getLatestVideoPlayDataFromCookies, downloaded_videos_data, errorStateHandler, updateLoaderState, updateIframeVideoPlayerStates, refs, updateVideoCoursePlayResumeCookieData, showVideoPlayerErrorDialogMsg, openCartPage, updateDownloadedData } = props;
    const [video_download_completed, setVideoDownloadCompleted] = useState(false);
    const [show_progress_bar, setShowProgressBar] = useState(false);
    const [download_percent, setDownloadPercent] = useState(0);

    const cookie_for_iphone_version_4 = getCookie('eg_version_4');

    const handleVideoClick = useCallback(async (video_id, is_video_free, video_duration) => {
        // Getting cookie key to fetch the 'start_time' if available
        let current_video_cookie_key_name = getCookieJSONVideoKeyName(video_course_api_response.video_course_details[0], video_id);
        // Start time
        let current_video_cookie_key_value = getLatestVideoPlayDataFromCookies()[current_video_cookie_key_name];

        const openVideoPlayer = (video_url, video_id, video_duration) => {
            let start_time = 0;
            if (current_video_cookie_key_value !== undefined && video_duration - current_video_cookie_key_value[0] > 4 && video_duration !== current_video_cookie_key_value[0]) {
                start_time = current_video_cookie_key_value[0];
            }
            // Calling function to fetch relevant video data.
            fetchVideoData(video_url, () => {
                showVideoPlayerErrorDialogMsg(Math.ceil(video_duration / 3600) + 2);
                updateLoaderState(false);
            }, start_time, video_id, video_course_api_response.video_course_details[0])
            // Global function called from Swift to store start_time of video in cookie and hide the loader.
            window.videoPlayerClosed = (data) => {
                // This function receives either data as 0 or json string. So, if data is not 0 and is not of number type, then it implies the success case.
                if (data && isNaN(data)) {
                    let video_data = JSON.parse(data);
                    let play_resume_cookie_value = getCookie('eg_vc_play_resume');
                    if (play_resume_cookie_value !== null) {
                        play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
                    } else {
                        play_resume_cookie_value = {};
                    }
                    // Storing start time of the video.
                    play_resume_cookie_value[getCookieJSONVideoKeyName(video_data.course_id, video_data.video_id)] = video_data.start_time;
                    // Set the cookie for storing video player start time.
                    // Cookie value is set as json object - {<cousre_id>_<video_id>: start_time}.
                    setCookie('eg_vc_play_resume', btoa(JSON.stringify(play_resume_cookie_value)));
                    updateVideoCoursePlayResumeCookieData();
                } else {
                    errorStateHandler("An error occurred while playing the video.");
                }
                updateLoaderState(false);
            }
        }

        if (cookie_for_iphone_version_4 !== null && isAppUpdatedToLatestVersion(6.4) && Object.keys(downloaded_videos_data).includes(`${video_id}`)) {
            // If video is downloaded then play the downloaded video
            openVideoPlayer(downloaded_videos_data[video_id][1], video_id, video_duration);
            return;
        }

        const callVideoPlayerApi = async (successCallback, hideLoader) => {
            let opt_req_parameters = {
                data: {
                    'action': 'get_video_course_selected_video_play_url',
                    'course_id': video_course_api_response.video_course_details[0],
                    'video_id': video_id
                },
                method: 'POST'
            };
            // Pass 'start_time' only when it is relevant
            if (current_video_cookie_key_value !== undefined) {
                opt_req_parameters['data']['start_time'] = current_video_cookie_key_value[0];
            }
            // Get url of video player
            let url = '/api/v1/android/generic_handler';
            // Hiding global loader as of now as it's loader is not getting hide when api call completes instead relies on the swift callback function
            let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
            if (resp.status) successCallback(resp.result.data);
            else {
                // Show error message and hide loader.
                errorStateHandler(resp.msg);
                hideLoader();
            }
        }

        // Show video if it is free to play or user purchase the video course package
        if (is_video_free || video_course_api_response.video_course_details[7]) {
            /* 
            We are checking the version cookie for the time being new update has not been pushed 
            to all the apps, so that old app will not break when we release this version.
            */
            // Getting cookie key to fetch the 'start_time' if available
            if (cookie_for_iphone_version_4 !== null) {
                // To show the loader
                updateLoaderState(true);
                await callVideoPlayerApi(
                    (resp_data) => openVideoPlayer(resp_data, video_id, video_duration),
                    () => updateLoaderState(false)
                );
            } else {
                // Change the screen orientation to landscape when clicked on video
                let msg_wv = {
                    'wv_action': 'change_screen_orientation',
                    'wv_data': 'landscape'
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                // To show the video player loader and modal
                updateIframeVideoPlayerStates(true, true)
                await callVideoPlayerApi(
                    (resp_data) => {
                        updateIframeVideoPlayerStates(true, true, resp_data, () => {
                            // Set iframe event listener
                            const ev_sign = randString(); refs.ref_iframe_video_player.current.setAttribute('ev_sign', ev_sign);
                            getIframeEventHandler(refs.ref_modal_video_player, refs.ref_iframe_video_player, ev_sign, async (e) => {
                                if (e.data.if_action === 'close_video_player') {
                                    // Change the screen orientation back to portrait when video closed
                                    let msg_wv = {
                                        'wv_action': 'change_screen_orientation',
                                        'wv_data': 'portrait'
                                    }
                                    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
                                    if (e.data.if_data !== undefined) {
                                        // As we are receiving this event in two cases
                                        // Get the data from the cookie if present and append new data
                                        let play_resume_cookie_value = getCookie('eg_vc_play_resume');
                                        if (play_resume_cookie_value !== null) {
                                            play_resume_cookie_value = JSON.parse(atob(play_resume_cookie_value));
                                        } else {
                                            play_resume_cookie_value = {};
                                        }
                                        play_resume_cookie_value[current_video_cookie_key_name] = e.data.if_data;
                                        // Set the cookie for storing video player resume time
                                        // Cookie value is set as json object - {<cousre_id>_<video_id>: resume_time}
                                        setCookie('eg_vc_play_resume', btoa(JSON.stringify(play_resume_cookie_value)));
                                        updateVideoCoursePlayResumeCookieData();
                                    }
                                    // Reset all the states of iframe video player
                                    updateIframeVideoPlayerStates(false, false);
                                } else if (e.data.if_action === 'video_playing') {
                                    // In some cases video player gets loaded but took some milliseconds in start playing and in that interval, 'JS player' gets visible
                                    // So delay of 2 seconds will hide the 'JS Player' behind loader
                                    // Here we are only hiding the loader so arguments for all other parameters are passed as before
                                    setTimeout(() => {
                                        updateIframeVideoPlayerStates(false, true, resp_data)
                                    }, 2000)
                                } else if (e.data.if_action === 'webm_video_format') {
                                    let conversion_waiting_time = (Math.ceil(video_duration / 3600) + 2);
                                    // Open the 'webm' alert modal while video getting converted to 'mp4' format
                                    showVideoPlayerErrorDialogMsg(conversion_waiting_time);
                                }
                            });
                        });
                    },
                    () => updateIframeVideoPlayerStates(false, false)
                );
            }
        } else {
            // If video is not free then open the cart page
            openCartPage(BASE_URL + `/cart/exam_package/0?vdco_id=${video_course_api_response.video_course_details[0]}&l2_id=${getL2IdAndNameFromCOICookie()[0]}`);
        }

        // If parameter 'video_id' is present then it means user navigates here from URL and after playing video, we need to update the loader counter and update URL
        if (getParamValueOrPathNameFromMwebURL('video_id')) {
            removeAllQueryParameterFromURL();
        }
    }, [cookie_for_iphone_version_4, downloaded_videos_data, errorStateHandler, getCookieJSONVideoKeyName, getLatestVideoPlayDataFromCookies, openCartPage, refs, showVideoPlayerErrorDialogMsg, updateIframeVideoPlayerStates, updateLoaderState, updateVideoCoursePlayResumeCookieData, video_course_api_response.video_course_details]);

    const updateProgressBarState = (show_progress_bar) => {
        setShowProgressBar(show_progress_bar)
    }

    const downloadVideo = useCallback(async (course_id, course_name, download_item_id, download_item_name, video_duration, override_function_definition_to_resume_download = false) => {
        /*
           1. This function is invoked in two scenarios:
               (i) When the user taps the download icon.
               (ii) When the user returns to the screen and the download is still in progress.
           
           2. The 'override_function_definition_to_resume_download' parameter indicates the context in which the function is called.
               - If true, it means the function is being called to resume an ongoing download and we need to override the global window functions defined in Constant.js.
       */
        updateProgressBarState(true);
        let opt_req_parameters = {
            data: {
                'action': 'get_video_course_selected_video_play_url',
                'course_id': course_id,
                'video_id': download_item_id,
                'request_for_download': 'download_video'
            },
            method: 'POST'
        };
        // Get url of video player
        let url = '/api/v1/android/generic_handler';
        // Hiding global loader as of now as it's loader is not getting hide when api call completes instead relies on the swift callback function
        let resp = await egAPICall(url, null, null, opt_req_parameters, null, false);
        if (resp.status) {
            const download_video_api_response = JSON.parse(atob(new URLSearchParams(new URL(resp.result.data).search).get('digest')));
            let download_video_url = download_video_api_response.temp_link;
            // If multi_temp_links_ds is not available and video is of webm format then show the alert modal and return.
            if (download_video_api_response.multi_temp_links_ds === undefined && download_video_api_response.container_format === 'webm') {
                showVideoPlayerErrorDialogMsg(Math.ceil(video_duration / 3600) + 2);
                updateProgressBarState(false);
                return;
            }
            // If multi quality DS available, then will download the video in 2nd highest quality.
            // Here we are assigning the video url of that quality.
            if ('multi_temp_links_ds' in download_video_api_response) {
                // If multi-quality is available for videos then 2nd highest quality will be used
                if (download_video_api_response.multi_temp_links_ds.length > 1) {
                    download_video_url = download_video_api_response.multi_temp_links_ds[download_video_api_response.multi_temp_links_ds.length - 2][1];
                } else {
                    download_video_url = download_video_api_response.multi_temp_links_ds[0][1];
                }
            }
            // It will return the array containing [l2_name, course_name, download_item_name]
            // If app is updated, then it will return the encoded values to prevent any invalid string character error
            const download_data_name_list = getL2CourseAndItemNameForDownload(`${download_video_api_response.l2_name}`, `${course_name}`, `${download_item_name}`);
            // Message send to Swift to start the download and execute post download function.
            downloadData(download_video_api_response.l2_id, download_data_name_list[0], course_id, download_data_name_list[1], download_item_id, download_data_name_list[2], download_video_url, 'video_ds', updateProgressBarState, errorStateHandler, () => {
                setVideoDownloadCompleted((prev) => {
                    const new_state = true;
                    if (!prev && new_state) {
                        // This mimics the callback after update
                        updateDownloadedData();
                    }
                    return new_state;
                });
            }, (percent) => {
                setDownloadPercent(percent)
            }, null, null, override_function_definition_to_resume_download);
        } else {
            errorStateHandler(resp.msg);
            updateProgressBarState(false);
        }
    }, [errorStateHandler, showVideoPlayerErrorDialogMsg, updateDownloadedData])

    useEffect(() => {
        // To check whether we need to play the video or not. This case implies that user navigates here from URL.
        const video_id = getParamValueOrPathNameFromMwebURL('video_id');
        if (video_id !== null && `${data[0]}` === video_id) {
            handleVideoClick(data[0], data[4], data[2])
        }

        // Call the "downloadVideo" function if 'ongoing_download_data' is present and it contains the same course and video course id to update the download progress percent.
        if (window.ongoing_download_data && window.ongoing_download_data[2] === video_course_api_response.video_course_details[0] && window.ongoing_download_data[4] === data[0]) {
            downloadVideo(window.ongoing_download_data[2], window.ongoing_download_data[3], window.ongoing_download_data[4], window.ongoing_download_data[5], 0, true);
        }
    }, [data, downloadVideo, handleVideoClick, video_course_api_response.video_course_details])

    return {
        video_download_completed,
        show_progress_bar,
        download_percent,
        handleVideoClick,
        downloadVideo
    }
};

export default useVideoListCard;