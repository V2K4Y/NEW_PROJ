import { BASE_URL, egAPICall, isAndroidAppOpened } from "../Constant";
import { setCookie } from '../Constant';

export function handleEventsForMweb() {
    // If it’s an Android app, or if WebKit message handlers are present (indicating an iOS app), we return control at this point.
    if (window.webkit?.messageHandlers?.eg_bridge || isAndroidAppOpened()) return;
    // Save the original window.open function so that we can still use it within our custom implementation
    const original_window_open = window.open;
    // Overwrite the window.open function
    window.open = function (url, target) {
        // Call the original window.open function to perform its standard operation
        const new_window = original_window_open(url, target);
        // Check if the pop-up is blocked
        if (!new_window) {
            window.alert('Pop-ups are blocked. Kindly enable it from device settings to open a pop-up window');
        }
        // Return the new window object
        return new_window;
    };

    window.webkit = {
        messageHandlers: {
            eg_bridge: {
                postMessage: handleWVAction
            }
        }
    };

    // Setting cookie 'pextn' of value 2 in case of mWeb.
    setCookie('pextn', 2, 0);
}

function handleWVAction(msg) {
    // It handle the webkit actions for mobile Web
    if (!msg) return;

    const msg_wv = JSON.parse(msg);
    const { wv_action, wv_data } = msg_wv;

    switch (wv_action) {
        case "open_branding_offer_url":
            handleOpenBrandingOfferURL(wv_data);
            break;
        case "open_ebook_pdf":
            handleOpenEbookPDF(wv_data);
            break;
        case "get_app_logo_and_name":
            handleGetAppLogoAndName();
            break;
        case "change_screen_orientation":
            handleChangeScreenOrientation(wv_data);
            break;
        case "start_download_and_get_ns_user_default_key_data":
            handleDownloadFile(wv_data);
            break;
        case "join_zoom_meeting":
            handleJoinZoomMeeting(wv_data);
            break;
        default:
            console.log(`Unknown wv_action: ${wv_action}`);
    }
}

function handleOpenBrandingOfferURL(data) {
    // In case of contact, redirecting links in a new tab on Safari leads to a blank tab because the link launches the respective app and shows glitch in case of chrome browser on Android.
    if (data.startsWith("sms:") || data.startsWith("mailto:") || data.startsWith("tel://")) {
        window.open(data, '_self');
    } else {
        window.open(data, '_blank');
    }
}

function handleOpenEbookPDF(data) {
    const url = `${BASE_URL}/static/media/open_ebook_mweb.html?digest=${btoa(JSON.stringify(data))}`;
    window.open(url, '_blank');
    // To close the loader
    window.eBookViewClose?.(1);
}

function handleGetAppLogoAndName() {
    const url = '/api/v1/generic_handler?action=get_client_meta_and_feature_for_homepage';

    egAPICall(url, (eg_this, resp) => {
        if (!resp.status) return;
        // Extract required data from response
        const { logo_header, logo_favicon, name_brand } = resp.result.data;
        window.appLogoAndName(logo_header, name_brand);
        // Update the document title
        document.title = name_brand;
        // Get link element responsible for favicon
        const icon_link = document.querySelector('link[rel*="icon"]');
        // On chrome, image included in link of apple-touch-icon appear so updated it also with brand logo favicon
        const apple_icon_link = document.querySelector('link[rel*="apple-touch-icon"]');
        // Update favicon
        if (icon_link) icon_link.href = BASE_URL + logo_favicon;
        if (apple_icon_link) apple_icon_link.href = BASE_URL + logo_favicon;
    }, this, {}, null, true, false);
}

function handleChangeScreenOrientation(data) {
    /*
       1. requestFullscreen and exitFullscreen - Chrome
       2. webkitRequestFullscreen and webkitExitFullscreen - Safari
       3. msExitFullscreen and msExitFullscreen - IE11
    */
    if (data === "landscape") {
        const elem = document.documentElement;
        if (elem.requestFullscreen) elem.requestFullscreen();
        else if (elem.webkitRequestFullscreen) elem.webkitRequestFullscreen();
        else if (elem.msRequestFullscreen) elem.msRequestFullscreen();
    } else if (data === "portrait") {
        if (document.exitFullscreen && document.fullscreenElement) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        else if (document.msExitFullscreen) document.msExitFullscreen();
    }
}

function handleDownloadFile(data) {
    // Extract download item url from data
    const { item_url } = JSON.parse(data);
    // Create temporary anchor element
    const anchor = document.createElement('a');
    anchor.style.display = 'none';
    anchor.href = item_url;
    document.body.appendChild(anchor);
    // Trigger download
    anchor.click();
    // Remove temporary created anchor element from DOM
    window.URL.revokeObjectURL(item_url);
    document.body.removeChild(anchor);
     // As the download is offloaded to browser now we can call the special function dedicated to removng loader and executing success callback.
    window.mWebCallbackAfterDownloadStart?.();
}

function handleJoinZoomMeeting(data) {
    window.open(BASE_URL + data, '_blank');
}