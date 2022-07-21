import $ from 'jquery';
export const EG_ENVIRONMENT = "Live"

export function egAPICall(rel_url, callback, eg_this = null) {
    let url;
    if (EG_ENVIRONMENT === "STG") {
        url = "http://localhost:8001" + rel_url
    } else {
        url = rel_url;
    }
    $.ajax({
        url: url,
        xhrFields: { withCredentials: true },
        success: (resp) => {
            callback(eg_this, resp);
        }
    });
}

export const BASE_URL = (EG_ENVIRONMENT === "STG") ? "http://localhost:8001" : ""