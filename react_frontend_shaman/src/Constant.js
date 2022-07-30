import $ from 'jquery';
export const EG_ENVIRONMENT = "LIVE";

export function egAPICall(rel_url, callback, eg_this = null, opt_req_parameters = {}) {
    let url;
    if (EG_ENVIRONMENT === "STG") {
        url = "http://localhost:8001" + rel_url
    } else {
        url = rel_url;
    }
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

export const BASE_URL = (EG_ENVIRONMENT === "STG") ? "http://localhost:8001" : "";
export const IPHONE_HOME_URL = (EG_ENVIRONMENT === "STG") ? "http://localhost:3000" : "/exams_nw";