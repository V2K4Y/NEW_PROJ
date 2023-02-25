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

export function getIframeEventHandler(ref_modal, ref_iframe, ev_sign, handler) {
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
        handler(e);
    })
}