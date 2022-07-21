import $ from 'jquery';
export const eg_environment = "Live"

export function egAPICall(rel_url, callback, eg_this = null) {
    let url;
    if (eg_environment === "STG") {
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

export const base_url = (eg_environment === "STG") ? "http://localhost:8001" : ""