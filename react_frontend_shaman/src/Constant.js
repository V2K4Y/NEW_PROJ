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