import $ from 'jquery';
import package_json from '../package.json'

const EG_ENVIRON = 'LIVE';
export const BASE_URL = EG_ENVIRON === 'LIVE' ? window.location.origin : `${window.location.origin.replace('3000', '8001')}`;
export const HOSTED_URL = EG_ENVIRON === 'LIVE' ? `${package_json.homepage}/index.html` : '';

export function egAPICall(rel_url, callback, eg_this = null, opt_req_parameters = {}) {
    let url = BASE_URL + rel_url
    if (callback !== null) {
        $.ajax({
            url: url,
            xhrFields: { withCredentials: true },
            success: (resp) => {
                callback(eg_this, resp);
            },
            ...opt_req_parameters
        });
    } else {
        return $.ajax({
            url: url,
            xhrFields: { withCredentials: true },
            ...opt_req_parameters
        });
    }
}

export function randString() {
    return Math.random().toString(36).slice(2, 8);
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
    // This is a common css used at many places for the body of modal
    modal_body : {
        padding: '0px',
        overflowX: 'hidden',
        maxWidth: '100%'
    }
}