import $ from 'jquery';
import package_json from '../package.json'
import i18n from "./i18n";

const EG_ENVIRON = 'LIVE';
export const BASE_URL = EG_ENVIRON === 'LIVE' ? window.location.origin : `${window.location.origin.replace('3000', '8001')}`;
export const HOSTED_URL = EG_ENVIRON === 'LIVE' ? `${package_json.homepage}/index.html` : '';
// Array containing clients domain who don't want homepage webview
export const DISABLE_HOMEPAGE_WEBVIEW = ["https://competetoday.in", "https://persistclasses.com", "https://upwalamaster.in.net", "https://akshayclasseskota.com", "https://galnganexam.com", "https://realwayinstitute.in", "https://empowermentacademy.live", "https://skillhubb.in", "https://a7securityhunters.in"];
// Array containing clients domain who don't want slider layout
export const DISABLE_SLIDER_LAYOUT = ["https://bnttrading.in", "https://thrivevibes.in", "https://learn.eduvision.website", "https://profitpilot.org.in"];

export let apn_data = {
    apn_device_token: null,
    apn_key_id: null,
    app_bundle_id: null
};
// This global variable is defined to track whether 'GlobalLoader' component is rendered or not.
export let GLOBAL_LOADER_READY = {
    'active': false
};
// Global variable defined to show 'course' keyword instead of 'exam' if creator mode is active
export let CREATOR_MODE = {
    'active': false
};
// Global variable defined to save app live status
export let LIVE_APP = {
    'status': true
};
export let IS_HOMEPAGE_LOADED = {
    'status': false
}

let available_languages = null;

export function updateLoaderCounterState(global_loader_state, shimmer_key = 0) {
    // Send message to update global loader counter
    // When we open the homepage for the first time after login and the course of interest is not set, the shimmer key becomes 5 to display the homepage shimmer loader, otherwise it will show two shimmer loader.
    const bd_comm_channel = getInternalBroadcastChannel();
    bd_comm_channel.postMessage({
        'if_action': global_loader_state ? "increment_global_loader_counter" : "decrement_global_loader_counter",
        'if_data': getCookie('eg_coi') !== null || IS_HOMEPAGE_LOADED.status ? shimmer_key : 5
    });
}

export function egAPICall(rel_url, callback, eg_this = null, opt_req_parameters = {}, error_callback = null, show_loader_api_call = true, login_error_handling=true, shimmer_key = 0) {
    function apiCallUserNotLoggedInHandling(user_already_logged_in_callback) {
        // Check if the user is logged in or not.
        let login_url = "/api/v2/userprofile?action=myaccount";
        egAPICall(login_url, null, null, {}, null, true, false, shimmer_key).always((_, __, xhr) => {
            let logged_in = !xhr.getResponseHeader("content-type").includes("text/html");
            if (logged_in === false) {
                // As the user is not logged in, send event to L2Page.js to start the login process.
                const bd_comm_channel = getInternalBroadcastChannel();
                bd_comm_channel.postMessage({
                    'if_action': 'l2_page_handle_user_logged_out',
                    'if_data': -1
                });
                // Attach an event listener on current channel, to listen to the message that the L2Page.js will send after user logs back in.
                // This handler will be used to do the original API call again and resolve the Promise ones the reponse comes back, so that original API flow can resume back.
                const message_event = bd_comm_channel.addEventListener === 'attachEvent' ? "onmessage" : "message";
                const handlePostLogin = (e) => {
                    if (e.data.if_action === 'l2_page_handle_user_logged_in_after_autologout') {
                        // We also remove the added eventlistener to prevent consecutive callbacks.
                        bd_comm_channel.removeEventListener(message_event, handlePostLogin);
                        // Do the API call again, so that control flow can be restored
                        egAPICall(rel_url, callback, eg_this, opt_req_parameters, error_callback, show_loader_api_call, false, shimmer_key);
                    }
                }
                bd_comm_channel.addEventListener(message_event, handlePostLogin);
            } else {
                // User is logged in and error came due to other resons and its handling should be done by the calling component itself.
                user_already_logged_in_callback();
            }
        });
    }

    let url = BASE_URL + rel_url

    // If app is updated, then we set the value as true otherwise depends on the Global loader
    const is_global_loader_active = GLOBAL_LOADER_READY.active;

    const options = {
        url: url,
        xhrFields: { withCredentials: true },
        beforeSend: () => {
            // Incrementing loader count just before sending the request
            if (show_loader_api_call && is_global_loader_active) {
                updateLoaderCounterState(true, shimmer_key);
            }
        },
        success: (resp) => {
            // Execute callback if response status is true else check whether user is logged in or not only if flag 'login_error_handling' is true.
            if (resp.status) {
                if (callback) {
                    callback(eg_this, resp);
                }
            } else {
                if (login_error_handling) {
                    apiCallUserNotLoggedInHandling(() => {
                        callback(eg_this, resp);
                    });
                }
            }
            if (show_loader_api_call && is_global_loader_active) {
                updateLoaderCounterState(false);
            }
        },
        error: (error_request) => {
            if (show_loader_api_call && is_global_loader_active) {
                updateLoaderCounterState(false);
            }
            if (error_callback) {
                error_callback();
            }
        },
        ...opt_req_parameters
    }

    if (callback !== null) {
        $.ajax(options);
    } else {
        // Directly return the ajax request if mentioned not to do the login error handling else return the promise.
        if (!login_error_handling) {
            return $.ajax(options);
        } else {
            return new Promise((p_resolve, p_reject) => {
                egAPICall(rel_url, (eg_this, resp) => {
                    p_resolve(resp);
                }, eg_this, opt_req_parameters, error_callback, show_loader_api_call, login_error_handling, shimmer_key);
            });
        }
    }
}

export function randString() {
    return Math.random().toString(36).slice(2, 8);
}

export function isPWAApp() {
    return (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches);
}

export function getInternalBroadcastChannel() {
    const bd_comm_channel = new BroadcastChannel('eg_shaman_iphone_internal_comm_channel');
    return bd_comm_channel;
}

export function getIframeEventHandler(ref_modal, ref_iframe, ev_sign, handler, handle_auto_logout = true) {
    let event_method = ref_iframe.current.addEventListener ? "addEventListener" : "attachEvent";
    let eventer = ref_iframe.current[event_method];
    let message_event = event_method === "attachEvent" ? "onmessage" : "message";
    return eventer(message_event, (e) => {
        // Listen to events only when its the top modal to prevent any side-effects
        if (!ref_modal.current.isTopModal()) {
            return;
        }
        // Reject if the event listener's signature doesn't match the current iframe. It's important because even though iframe is getting removed from DOM when the modal is closed
        // its event listener isn't. Hence multiple listeners become active after consecutive modal open/close, and we need to ignore the ones not associated with the current modal.
        if (ev_sign !== ref_iframe.current.getAttribute('ev_sign')) {
            return;
        }
        /*
            1. Receiving this event separately because value of 'handle_auto_logout' is false when login page opened from the general flow.
            2. This event will send another event to Login/signup page and then we get 'login_page_loaded'/'signup_page_loaded' event.
            3. This is done to centrally manage the auto logged out and general flow of login/signup page.
        */
        if (e.data.if_action === 'get_ios_app_build_version_and_google_config_client_id') {
            if (isAppUpdatedToLatestVersion(5.4) && !isIosMwebOpened()) {
                window.getGoogleClientId = (google_client_id) => {
                    // Send event to Angular JS to check app version and google client id and then update UI accordingly.
                    // As Apple Login released in version 4.4 and control here implies that app is updated to 5.4 so we set the 'is_app_updated' value to true here.
                    let msg_child = {
                        'if_action': 'ios_app_build_version_and_google_config_client_id',
                        'if_data': {
                            is_app_updated: !isAppUpdatedToLatestVersion(7.3),
                            eg_google_client_id: google_client_id.replace('.apps.googleusercontent.com', '')
                        }
                    }
                    ref_iframe.current.contentWindow.postMessage(msg_child, '*');
                }
        
                // Message sent to Swift to get google client id from info file.
                let msg_wv = {
                    'wv_action': 'get_google_client_id'
                }
                window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
            } else {
                // Send event to Angular JS to check app version and update UI accordingly.
                let msg_child = {
                    'if_action': 'ios_app_build_version_and_google_config_client_id',
                    'if_data': {
                        is_app_updated: isAppUpdatedToLatestVersion(4.4),
                        eg_google_client_id: null
                    }
                }
                ref_iframe.current.contentWindow.postMessage(msg_child, '*');
            }
        }
        if (handle_auto_logout) {
            if (['signup_page_loaded', 'login_page_loaded'].includes(e.data.if_action)) {
                // Send broadcatst message to L2Page component to handle the logout case of the user.
                const bd_comm_channel = getInternalBroadcastChannel();
                bd_comm_channel.postMessage({
                    'if_action': 'l2_page_handle_user_logged_out',
                    'if_data': e.data.if_data
                });
                // Attach an event listener on current channel, to listen to the message that the L2Page component will send after user logs back in.
                // This will be used to re-open the page on which the user got logged out.
                const handlePostLogin = (e) => {
                    // Reject if the listener's signature doesn't match the current iframe. This is added for the robustness because
                    // we are already executing the line "bd_comm_channel.removeEventListener" to eliminate the possibility of repeated calls.
                    if (ev_sign !== ref_iframe.current.getAttribute('ev_sign')) {
                        return;
                    }
                    if (e.data.if_action === 'l2_page_handle_user_logged_in_after_autologout') {
                        ref_iframe.current.src = `${BASE_URL}${e.data.if_data}`;
                        // We also remove the added eventlistener to prevent consecutive callbacks.
                        bd_comm_channel.removeEventListener(message_event, handlePostLogin);
                    }
                }
                bd_comm_channel.addEventListener(message_event, handlePostLogin);
                // We need to return back the control as we cannot expect a normal event to come out of it because now the page has changed to login/signup.
                return;
            }
        }
        handler(e);
    });
}

export const custom_modal_styles = {
    // This CSS will be used in 'Modal.Body' to prevent the unnecessary horizontal movement of screen due to the default padding present in 'Modal.Body' of react-bootstrap
    modal_body: {
        padding: '0px',
        overflowX: 'hidden',
        maxWidth: '100%'
    },
    modal_header: {
        borderEndStartRadius: 28,
        boxShadow: '0px 0px 10px rgba(0, 0, 0, 0.2)',
        fontWeight: 600,
        justifyContent: 'unset'
    }
}

export const banner_styles = {
    // CSS for banners
    display: 'block',
    margin: '0 auto 0.95em',
    height: '10.4em',
    maxWidth: '100%'
}

export const overflow_multiline_text_style = {
    // CSS to add ellipsis if text overlfow from  2nd line
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'normal'
}

export const error_dialog_button = {
    // CSS for error modal dialog button
    border: 'none',
    borderRadius: '5px',
    backgroundColor: 'rgb(192, 192, 192)',
    color: 'black'
}

export function setCookie(cookie_name, cookie_data, cookie_expire_year_count = 1, set_domain_explicitly = true) {
    // Function to set the cookie and also we are setting an expiry date of cookie to be 1 year by default, because without expiry, the cookie becomes a session cookie.
    let date = new Date();
    date.setTime(date.getTime() + (1000 * 60 * 60 * 24 * 365 * cookie_expire_year_count));
    let cookie = `${cookie_name}=${cookie_data}; path=/`;
    if (set_domain_explicitly) {
        cookie += `; domain=${window.location.hostname}`;
    }
    if (cookie_expire_year_count !== 0) {
        cookie += `; expires=${date.toGMTString()}`;
    }
    if (window.location.protocol === 'https:') {
        // Use 'secure' keyword only when server is 'HTTPS'
        document.cookie = `${cookie}; secure`;
    } else {
        document.cookie = cookie;
    }
}

export function getCookie(key) {
    // Function to get the cookie value
    let key_value = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
    return key_value ? key_value[2].replace(/"/g, '') : null;
}

export function removeCookie(cookies_to_remove) {
    // Function to remove the cookie.
    // Below function is defined to get all the possible domains.
    function getPossibleDomains() {
        // window.location.hostname is used to get the ip only and not the port number
        let hostname_splits = window.location.hostname.split("."), domains = [];
        for (let idx = 0; idx < hostname_splits.length - 1; ++idx) {
            // We are choosing cookie versions with and without dot as well, because we don't know the site's config
            domains.push(hostname_splits.slice(idx, hostname_splits.length).join('.'));
            domains.push('.' + domains[domains.length - 1]);
        }
        if (domains.length === 0) {
            // This usually happens for staging cases
            return [""];
        } else {
            return domains;
        }
    }

    const cookie_paths = [package_json.homepage, "/"];          // Cookie path is kept considering both staging and live configuration
    for (let domain of getPossibleDomains()) {
        for (let cookie_name of cookies_to_remove) {
            for (let path of cookie_paths) {
                document.cookie = `${cookie_name}= ; path=${path}; domain=${domain}; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
            }
        };
    }
}

export function getL2IdAndNameFromCOICookie() {
    // It will return the array containing l2_id and l2_name
    // [l2_id, l2_name]
    return JSON.parse(atob(getCookie('eg_coi')));
}

export function importAllImages(require_context) {
    // Function to import images
    let images = {};
    require_context.keys().forEach((item) => { images[item.replace('./', '')] = require_context(item); });
    return images;
}

export function fetchVideoData(video_player_url, error_callback, start_time = 0, video_id = null, course_id = null) {
    // Function to fetch video data and send message to Swift.
    // Extracting query parameter data from video url.
    let video_url = video_player_url;
    if ((video_player_url.includes('https://') || video_player_url.includes('http://')) && !isAndroidAppOpened()) {
        const api_response_data = JSON.parse(atob(new URLSearchParams(new URL(video_player_url).search).get('digest')));
        // If multi_temp_links_ds is not available and video is of webm format then run the callback function which shows the alert modal and return.
        if (isIosAppOpened() && api_response_data.multi_temp_links_ds === undefined && api_response_data.container_format === 'webm') {
            error_callback();
            return;
        }
        video_url = api_response_data.temp_link;
        // If multi quality DS available, then will play the video in 2nd highest quality and also that means video has been converted into mp4.
        // Here we are assigning the video url of that quality.
        if ('multi_temp_links_ds' in api_response_data) {
            // If multi-quality is available for videos then 2nd highest quality will be used
            if (api_response_data.multi_temp_links_ds.length > 1) {
                video_url = api_response_data.multi_temp_links_ds[api_response_data.multi_temp_links_ds.length - 2][1];
            } else {
                video_url = api_response_data.multi_temp_links_ds[0][1];
            }
        }
    }
    
    // Sending msg to Swift to play video.
    let msg_wv = {
        'wv_action': 'open_video_player',
        'wv_data': JSON.stringify({
            "video_url": video_url,
            "start_time": start_time,
            "video_id": video_id,
            "course_id": course_id
        })
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
}

function isAppleDevice() {
    return /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);
}

export function formatDate(date_string, is_default_format = true) {
    /* 
        It will return the date into 2 formats:
            1. DD MON, YYYY (default format)
            2. DD/MM/YYYY
    */
    if (isAppleDevice()) {
        date_string = date_string.replace(' ', 'T');
    }
    // Ensure the timezone offset is in ISO 8601 format by inserting a colon (e.g., "+0530" becomes "+05:30", or "+05" becomes "+05:00" for proper Date parsing in all browsers)
    date_string = date_string.replace(/([+-]\d{2})(\d{2})?$/, (match, h, m) => {
        if (m) return `${h}:${m}`;
        else return `${h}:00`;
    });
    // Fix the format: replace space with 'T' and fix timezone otherwise date will not support in old iOS versions
    const date = new Date(date_string);

    let formatted_date; 
    if (is_default_format) {
        formatted_date = date
                    .toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })
                    .split(',')
                    .map((data, index) => (index === 0 ? data.split(' ').reverse().join(' ') : data))
                    .join(',');
    } else {
        const day = date.getDate().toString().padStart(2, '0');
        const monthIndex = date.getMonth();
        const year = date.getFullYear();
        const month = (monthIndex + 1).toString().padStart(2, '0');
        formatted_date = `${day}/${month}/${year}`;
    }
    return formatted_date;
}

export function getL2CourseAndItemNameForDownload(l2_name, course_name, download_item_name) {
    // It will return the array containing [l2_name, course_name, download_item_name]
    // If app is updated, then it will return the encoded values to prevent any invalid string character error
    // L2 name will never be encoded but course and download item name can be encoded(in case of resume download). So we are checking the same and encoding the data
    let encoding_already_present = false;
    const encodeAsPerConvention = (str) => `ENC:${btoa(encodeURIComponent(str))}`;
    const items = [l2_name, course_name, download_item_name];
    if (items[1].startsWith("ENC:") && items[2].startsWith("ENC:")) {
        encoding_already_present = true;
    }
    if (isAppUpdatedToLatestVersion(6.9)) {
        items[0] = encodeAsPerConvention(items[0]);
        if (!encoding_already_present) {
            items[1] = encodeAsPerConvention(items[1]);
            items[2] = encodeAsPerConvention(items[2]);
        }
    }
    return items;
}

export function downloadData(l2_id, l2_name, course_id, course_name, download_item_id, download_item_name, download_item_url, ns_user_default_key_name, updateProgressBarState, errorCallback, downloadCompletedCallback, updateDownloadPercent, updateLoaderStateCallback = null, updateLoaderTextCallback = null, override_function_definition_to_resume_download = false) {
    if (isIosMwebOpened()) {
        // Special function dedicated to mWeb flow but is totally generic.
        window.mWebCallbackAfterDownloadStart = () => {
            updateLoaderTextCallback("Starting download in your browser");
            setTimeout(() => {
                if (updateLoaderTextCallback !== null) updateLoaderTextCallback(null);
                if (updateLoaderStateCallback !== null) updateLoaderStateCallback(false);
                // As the download is started, we call the complete callback. Idea behind, is that as the download is offloaded to browser itself we cannot track progress.
                // Hence to keep changes minimal any logic which was supposed to be executed at the end of download (e.g. removing download icon, etc.) can be executed at the start time itself.
                downloadCompletedCallback();
            }, 1500);
        }
    }

    if (window.ongoing_download_data && !override_function_definition_to_resume_download) {
        // Currently, we allow only one download at a time. If `ongoing_download_data` is present and it is not called to override the already defined global functions, then it means user tried to download multiple files at once.
        errorCallback("Please wait until the current download finishes.");
        updateProgressBarState(false);
        return;
    }

    window.downloadSuccess = (ns_user_default, core_data, document_file_path) => {
        // Function to be called post successful download.
        function updateNSDefaultData(ns_user_default, core_data, document_file_path, ns_user_default_key_name){
            // Preparing downloaded course DS to send it to Swift to store it in UserDefault.
            /* 
                DS structure-
                {
                    <l2_id>: {
                        date: <Integer>,
                        name: <String>,
                        data: {
                            <course_id>: {
                                date: <Integer>,
                                name: <String>,
                                data: {
                                    <ebook_id>: [ebook_name, file_path]
                                }
                            }
                        }
                    }
                }
            */
            if (!(core_data[0] in ns_user_default)) {
                ns_user_default[core_data[0]] = {
                    "name": core_data[1],
                    "date": +(new Date()),
                    "data": {}
                };
            }
            if (!(core_data[2] in ns_user_default[core_data[0]]["data"])) {
                ns_user_default[core_data[0]]["data"][core_data[2]] = {
                    "name": core_data[3],
                    "date": +(new Date()),
                    "data": {}
                }
            }
            ns_user_default[core_data[0]]["data"][core_data[2]]["data"][core_data[4]] = [core_data[5], document_file_path];
            let msg_wv = {
                'wv_action': 'update_ns_user_default_key_data',
                'wv_data': `${JSON.stringify({
                    'ns_user_default_data': btoa(JSON.stringify(ns_user_default)),
                    'ns_user_default_key': ns_user_default_key_name
                })}`
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        }
        // Prepare Data and update user default.
        updateNSDefaultData(JSON.parse(atob(ns_user_default)), JSON.parse(atob(core_data)), document_file_path, ns_user_default_key_name);
        downloadCompletedCallback();
        updateProgressBarState(false);
        // After the download is completed, we set `ongoing_download_data` to null so that future downloads can proceed.
        window.ongoing_download_data = null;
    };

    window.downloadProgress = (progress_percent) => {
        // To show download progress.
        if (progress_percent >= 100) {
            updateDownloadPercent(100);
        } else {
            // Only update the download progress in UI if diference if greater than 2400 ms. This ensures that progress percent will be shown smoothly rather than updating it again and again, which makes the UI look bad due to continuous transition.
            if (window.last_download_update_call && (new Date()).getTime() - window.last_download_update_call < 2400) {
                return;
            }
            updateDownloadPercent(progress_percent);
            window.last_download_update_call = (new Date()).getTime();
        }
    }

    window.downloadError = (error_code) => {
         /*
            Meaning of different "error_code":
                1.1: JS error when calling 'downloadSuccess' function i.e. download success function call.
                1.2: JS error when calling 'downloadProgress' function i.e. download progress function call.
                2: Error in downloading video/ebook or in moving dwonloaded video/ebook to the location.
                3: Invalid video/ebook.
                4: Bad network connection.
                5: No space left on device
        */
        errorCallback(`The file download failed (Error: ${error_code}). Please try again after a while.`);
        updateProgressBarState(false);
        // Is there is any error during download, we set `ongoing_download_data` to null so that future downloads can proceed.
        window.ongoing_download_data = null;
    }

    // Return the control from here if it is called to override the window's function.
    if (override_function_definition_to_resume_download) return;

    /*
     1. Send message to Swift to download ebook/video.
     2. File name format- <course_id>-<download_item_id>-<random_number>.pdf
     3. The download_item_id format for ebook is like 'id:<id>' but as colon(:) is not supported for file name, it gets converted into 'id/<id>' when getting saved.
        But when Swift will find the file to open, it will find with original name i.e. id:<id>. That's why we are replacing the colon(:) from download_item_id.
    */
    const core_data = [
        l2_id,
        l2_name,
        course_id,
        course_name,
        download_item_id,
        download_item_name
    ];
    let msg_wv = {
        'wv_action': 'start_download_and_get_ns_user_default_key_data',
        'wv_data': `${JSON.stringify({
            'core_data': btoa(JSON.stringify(core_data)),
            'item_url': download_item_url,
            'ns_user_default_key': ns_user_default_key_name,
            'file_name': `${ns_user_default_key_name === 'elib_ds'
                            ? `${core_data[2]}-${core_data[4].replace(':','')}-${Math.floor(10000 + Math.random() * 90000)}.pdf`
                            : `${core_data[2]}-${core_data[4]}-${Math.floor(10000 + Math.random() * 90000)}.mp4`
                        }`,
            'download_success_function': 'downloadSuccess',
            'download_progress_function': 'downloadProgress',
            'download_error_function': 'downloadError'
        })}`
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));

    // Set the core data in 'ongoing_download_data' to keep track of current download.
    window.ongoing_download_data = core_data;
}

export function getDownloadedData(ns_user_default_key_name, course_id, callback) {
    window.getDownloadedDataFromUserDefault = (data) => {
        let ns_user_default_data = Object.values(JSON.parse(atob(data)));
        let downloaded_data_ids = [];
        // To check whether we have downloaded data or not.
        if (ns_user_default_data.length !== 0) {
            for (let data of ns_user_default_data) {
                // Retrieving data of selected active course only.
                if (data['data'][course_id] !== undefined) {
                    downloaded_data_ids = data['data'][course_id]['data'];
                    callback(downloaded_data_ids);
                    break;
                }
            }
            // As in case of downloaded data, we only render the component once we retrieve the downloaded data ids. So setting state of 'downloaded_ebooks_ids' to '[]' and hiding loader is necessary so that component will get rendered if we don't have downloaded data for that selected active course.
            if (!Object.keys(downloaded_data_ids).length) {
                callback(downloaded_data_ids);
            }
        } else {
            // As in case of downloaded data, we only render the component once we retrieve the downloaded data ids. So setting state of 'downloaded_ebooks_ids' to '[]' and hiding loader is necessary so that component will get rendered if we don't have downloaded data for that selected active course.
            callback(downloaded_data_ids);
        }
    }
    // Send message to Swift to get downloaded content
    let msg_wv = {
        'wv_action': 'get_ns_user_default_key_data',
        'wv_data': JSON.stringify({
            'ns_user_default_key': ns_user_default_key_name,
            'global_function_name': 'getDownloadedDataFromUserDefault'
        })
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
}

export function isAppUpdatedToLatestVersion(version) {
    /*
        1. Function returns boolean value based on the app build version.
        2. If build version contains two decimal i.e. in format like '5.6.2' then it will convert it into 5.62.
        3. We are wrapping the app_version in string literals to handle the case when app version obtained from Swift is of type 'number' i.e. old build.
        4. It will return true if opened in mWeb.
    */
    if (isIosMwebOpened()) return true;
    const app_version = window.eg_new_app_build_version_check;
    if (app_version !== null && app_version !== undefined) {
        const version_strings = `${app_version}`.split('.');
        if (version_strings.length > 2) {
            return parseFloat(`${version_strings[0]}.${version_strings[1]}${version_strings[2]}`) >= version;
        } else {
            return parseFloat(app_version) >= version;
        }
    }
    return false;
}

export function getAPNDeviceTokenAndKeyID() {
    // Callback function called from Swift.
    window.getAPNDeviceTokenAndKeyIDSwiftCallback = (apn_device_token, apn_key_id, bundle_id) => {
        // API call to save device token and APN key id.
        let opt_req_parameters = {
            data: {
                'fcm_token': apn_device_token,
                'fcm_project_id': apn_key_id
            },
            method: 'POST'
        };
        if (bundle_id) {
            // Bundle id will be available and required only in case of iOS
            opt_req_parameters['data']['ios_bundle_id'] = bundle_id;
        }
        let url = '/api/v1/generic_handler?action=save_user_fcm_token';
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                // Set the token and APN key id.
                apn_data.apn_device_token = apn_device_token;
                apn_data.apn_key_id = apn_key_id;
                apn_data.app_bundle_id = bundle_id;
            } else {
                console.log(resp.msg)
            }
        }, this, opt_req_parameters);
    }
    // Send message to Swift to get APN device token.
    let msg_wv = {
        'wv_action': 'get_apn_device_token_and_key_id'
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
}

export function joinZoomMeeting(zoom_meeting_id, zoom_meeting_password, live_class_schedule_id, username, error_callback, pwa_callback=null ) {
    // API call for zoom sdk credentials
    let opt_req_parameters = {
        data: {
            'action': 'get_renewed_zoom_meeting_credentials',
            'live_class_schedule_id': live_class_schedule_id
        },
        method: 'POST'
    };
    let url = '/api/v2/android/generic_handler';
    egAPICall(url, (eg_this, resp) => {
        if (resp.status) {
            const resp_data = resp.result.data
            if (isPWAApp() && pwa_callback) {
                pwa_callback(resp_data);
                return;
            }
            const meeting_data = {
                "username": username,
                "meeting_id": zoom_meeting_id !== null ? zoom_meeting_id : resp_data.meeting_id,
                "meeting_password": zoom_meeting_password !== null ? zoom_meeting_password : resp_data.meeting_password,
                "jwt_token": resp_data.jwt_token
            }
            if (isAndroidAppOpened()) {
                meeting_data["live_class_schedule_id"] = live_class_schedule_id;
                meeting_data["zoom_android_sdk_key"] = resp_data.zoom_android_sdk_key;
                meeting_data["zoom_android_sdk_secret"] = resp_data.zoom_android_sdk_secret;
            }
            // Sending event to Swift with zoom credentials
            // Response varies based on whether the request comes from an app or a browser. If the request originates from a browser, the response will include only the live class URL. Otherwise, the response data will be in dictionary format.
            let msg_wv = {
                'wv_action': 'join_zoom_meeting',
                'wv_data': !isIosMwebOpened()
                        ? JSON.stringify(meeting_data)
                        : resp_data
            }
            window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
        } else {
            // Show error message
            error_callback(resp.msg);
        }
    }, this, opt_req_parameters);

    // Global function called from Swift when user successfully joined the meeting.
    window.userJoinedTheMeeting = () => {
        // To update the attendee count in DB which will be shown in Attendee Details of WL Admin.
        let opt_req_parameters = {
            data: {
                'action': 'get_meeting_autorenew_time_and_zoom_host_id',
                'live_class_schedule_id': live_class_schedule_id
            },
            method: 'POST'
        };
        let url = '/api/v1/android/generic_handler';
        // No need to show the loader in this case as this api call is just to update the attendee coount in DB
        egAPICall(url, (eg_this, resp) => {
            if (resp.status) {
                // API call successful.
            } else {
                console.log(resp.msg)
            }
        }, this, opt_req_parameters, null, false);
        // Updates the URL
        removeAllQueryParameterFromURL();
    }
}

export function getCourseOrExamKeyword(is_lower_case = false, is_plural = false, with_article = false) {
    // This function return the keyword based on creator mode status and parameters value it received
    let keyword = CREATOR_MODE.active ? 'Course' : 'Exam';
    if (is_plural) {
        keyword = `${keyword}s`;
    }
    if (is_lower_case) {
        keyword = keyword.toLowerCase();
    }
    if (with_article && !is_plural) {
        const article = /^[aeiou]/i.test(keyword) ? 'an' : 'a';
        keyword = `${article} ${keyword}`;
    }
    return keyword;
}

export function convertTimeIntoHrsMinsOrSecs(time, is_time_in_secs = false) {
    if (is_time_in_secs) {
        if (time < 60) {
            const seconds = Math.floor(time);
            return `${seconds} ${seconds === 1 ? i18n.t('courses.time.sec') : i18n.t('courses.time.secs')}`;
        }
        time = time / 60;
    }  
    const hours = Math.floor(time / 60);
    const minutes = Math.floor(time % 60);
    let result = '';
    if (hours > 0) {
        result += `${hours} ${hours === 1 ? i18n.t('courses.time.hr') : i18n.t('courses.time.hrs')} `;
    }
    if (minutes > 0) {
        result += `${minutes} ${minutes === 1 ? i18n.t('courses.time.min') : i18n.t('courses.time.mins')}`;
    }
    return result;
}

export function formatTimeWithLocalizedAMPM(date) {
    if (isAppleDevice()) {
        date = date.replace(' ', 'T');
    }
    if (typeof date === 'string') {
        // Step 2: Ensure +00 becomes +00:00
        date = date.replace(/\+(\d{2})(?!:)/, '+$1:00');
    }
    // Replace AM/PM with localized versions from i18n
    const formattedTime = new Date(date).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true });

    return formattedTime
        .replace("AM", i18n.t("courses.time.am"))
        .replace("PM", i18n.t("courses.time.pm"));
};

export function isSafariBrowser() {
    /*
        1. Function to check if browser is safari or not
        2. If response of navigator includes 'safari' and 'version' string both, then only the browser is safari
        3. Navigator response of different browser:
            (i) Chrome - 'mozilla/5.0 (windows nt 10.0; win64; x64) applewebkit/537.36 (khtml, like gecko) chrome/125.0.0.0 safari/537.36'
            (ii) Edge - 'mozilla/5.0 (x11; linux x86_64) applewebkit/537.36 (khtml, like gecko) chrome/125.0.0.0 safari/537.36 edg/125.0.0.0'
            (iii) Safari - 'mozilla/5.0 (iphone; cpu iphone os 17_5_1 like mac os x) applewebkit/605.1.15 (khtml, like gecko) version/17.5 mobile/15e148 safari/604.1'
    */
    let nav = navigator.userAgent.toLowerCase();
    return nav.includes('safari') && nav.includes('version');
}

export function isIosMwebOpened() {
    // To check whether opened in app or mWeb
    return getCookie('pextn') === '2';
}

export function getParamValueOrPathNameFromMwebURL(param_name = null) {
    /*
        1. This function is defined to get the value of query parameter from mweb_url or to get the path of mweb_url
        2. If param_name is null, then it implies that this function is called to get the path of 'mweb_url'
        3. Else, this function is called to get the value of parameter present in 'mweb_url'
    */
    if (param_name) {
        const mweb_url_params = new URLSearchParams(window.location.search);
        return mweb_url_params.get(param_name);
    } else {
        return window.location.pathname;
    }
}

export function removeAllQueryParameterFromURL() {
    /*
        1. This function updates the URL by removing the search parameter in case of mWeb.
        2. For the iOS app, it modifies the URL to reset it to the original iOS app route i.e. `/l2_page`. This reset is crucial because, after processing the URL, we need to revert it to the original state to avoid issues in subsequent actions. For instance, if a user logs out and then logs back in, the presence of the modified URL could cause the app to incorrectly redirect based on the previous user's data. By restoring the original URL, we prevent such issues from affecting the app's flow.
    */
    if (isIosMwebOpened()) {
        if (window.location.search !== '') {
            window.history.replaceState({}, '', window.location.pathname);
        }
    } else {
        window.history.replaceState({}, '', `${HOSTED_URL}/l2_page`);
    }
}

export function addCommaInPrice(currency_symbol, price) {
    if (currency_symbol === '₹') {
        return currency_symbol + (price).toLocaleString('en-IN');
    } else {
        return currency_symbol + (price).toLocaleString('en-US');
    }
}

export function isIosAppOrPwaOpened() {
    // To check whether iOS app or PWA is opened.
    return !isIosMwebOpened() || isPWAApp();
}

export function isIosAppOpened() {
    // To check if iOS app is opened.
    return getCookie('pextn') === '1' && !isPWAApp();
}

export function isIosOrAndroidOpened() {
    return getCookie('pextn') === '1' || getCookie('pextn') === '3';
}

export function isAndroidAppOpened() {
    // Check if the current device is running Android and has the Android interface available
    return getCookie('pextn') === '3';
}

export async function doASCheckOfIPAndUpdateInLocalStorage(callback = null) {
    // Get the ip of user and fetch details to handle response based on whether it is install by Apple team or any other user
    if (isIosAppOpened()) {
        let is_app_opened_by_apple_user = false;
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            if (response.ok) {
                const data = await response.json();
                const url = `/api/v1/generic_handler?action=ios_security_check&ip=${data.ip}&ios_version_code=${window.eg_new_app_build_version_check}`;
                try {
                    let resp = await egAPICall(url, null, null, {}, null, true, false);
                    if (resp.status) {
                        is_app_opened_by_apple_user = resp.result.data;
                    } else {
                        console.log(resp.msg);
                    }
                } catch (error) {
                    console.log('Error in egAPICall:', error);
                }
            } else {
                console.log('Failed to fetch IP address:', response.statusText);
            }
        } catch (error) {
            console.log('Error in fetching IP data:', error);
        }
        localStorage.setItem('is_app_opened_by_apple_user', is_app_opened_by_apple_user);
        if (callback) callback(is_app_opened_by_apple_user);
    }
}

export function isAppOpenedByAppleUserHardCheck(callback) {
    // This function is called to execute callback only, it will not return anything. It will make sureatht if key is not available in local storage then it will call the API to chekc 'AS'.
    if (isIosAppOpened()) {
        if (localStorage.getItem('is_app_opened_by_apple_user') === null) {
            doASCheckOfIPAndUpdateInLocalStorage(callback);
        } else {
            callback(isAppOpenedByAppleUserLooseCheck())
        }
    } else {
        callback(false);
    }
}

export function isAppOpenedByAppleUserLooseCheck() {
    // Whenever this function called, it is assumed that they are calling it at their own risk, and 'is_app_opened_by_apple_user' is set
    // If iOS app then check the value of key in local storage. As fetched value from local storage is of type string ,that's why comparing it with string value
    if (isIosAppOpened()) {
        return localStorage.getItem('is_app_opened_by_apple_user') === "true";
    }
    // Return false directly if not iOS app.
    return false;
}

export function isAppleUserLoggedInAsGuest() {
    return localStorage.getItem('is_guest_login_for_apple') !== null;
}

export function setAvailableLangauges(data) {
    available_languages = data;
}

export function getAvailableLangauges() {
    return available_languages;
}

export function handleShareApp(app_name, app_url) {
    // Event send to react to open app store for review
    let custom_message;
    if (app_name === "EduGorilla") {
        custom_message = i18n.t('courses.sidebar.share_app_msg_privilege_client', { app_name });
    } else {
        custom_message = i18n.t('courses.sidebar.share_app_msg_whitelabel_client', { app_name });
    }
    let msg_wv = {
        'wv_action': 'share_app',
        'wv_data': JSON.stringify({
            "app_url": app_url,
            "custom_message": custom_message
        })
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
}

export function handleSidebarUrls(url) {
    // Event send to react to open url
    let msg_wv = {
        'wv_action': 'open_branding_offer_url',
        'wv_data': url
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
}

export function deleteAPNDeviceToken(callback = null) {
    // Function to delete APN Device token from DB.
    let opt_req_parameters = {
        data: {
            'fcm_token': apn_data.apn_device_token,
            'fcm_project_id': apn_data.apn_key_id,
            'ios_bundle_id': apn_data.app_bundle_id
        },
        method: 'POST'
    };
    let url = '/api/v1/generic_handler?action=delete_user_fcm_token';
    egAPICall(url, (eg_this, resp) => {
        if (resp.status) {
            // Token deleted successfully.
        } else {
            console.log(resp.msg)
        }
        if (callback) { callback(); }
    }, this, opt_req_parameters, callback);
}

export function logoutUser(callback = null) {
    const logoutCallbacks = async () => {
        // Functions that needs to be executed when user logged out.
        // We haven't written the code to reset the state of 'show_loader_api_call' to false because anyway it will get over shadowed by the login page loader. If we explicitly reset it's state then for some milliseconds L2 page gets visible and then login page loader comes.
        // No need to check whether user is login or not in this case as this is a logout case and user will obviously land to login page.
        await egAPICall(`/logout`, null, null, {}, null, true, false, 6);
        removeCookie(['eg_user', 'eg_coi']);
        if (callback) callback();
        // It will get define again after login so set the function to null after logout to avoid any side effect after login 
        window.redirectToPassedURLOrOpenL2AsPerCOICookie = null;
        // Reset the status of homepage loaded
        IS_HOMEPAGE_LOADED.status = false;
    }

    // Delete the device_token if not null.
    if (apn_data.apn_device_token !== null && apn_data.apn_key_id !== null) {
        deleteAPNDeviceToken(() => {
            logoutCallbacks();
        });
    } else {
        logoutCallbacks();
    }
}

export function sendMessageToOpenOfflineView() {
    let msg_wv = {
        'wv_action': 'open_offline_view'
    }
    window.webkit.messageHandlers.eg_bridge.postMessage(JSON.stringify(msg_wv));
}

export function isAndroidAppLiveBuild() {
    const android_package_ds = getCookie('android_package_ds');
    if (isAndroidAppOpened() && android_package_ds !== null) {
        const android_package_ds_data = android_package_ds.split(',');
        return android_package_ds_data[2].includes("true");
    }
    return false;
}