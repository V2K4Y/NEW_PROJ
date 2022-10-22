"use strict";

let BASE_URL;
const url_all_params = new URLSearchParams(window.location.search);

// Load page after receiving event trigger from "common.js".
// Code has been designed like this to optimally manage "BASE_URL" dependency coming from the "common.js" file.
$('#erp_li').on('erp_base_url_loaded', function (event, base_url) {
    BASE_URL = base_url;
    init();
});


function init() {
    // We needed to define "getCookie" again rather than using the one defined in "common.js" because that function
    // is not writtenn robustly and breaks for cases when the cookie value has "=" in between.
    function getCookie(key) {
        let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
        return keyValue ? keyValue[2].replace(/"/g, '') : null;
    }

    // Make height of iframe equal to that of "main" container
    let iframe = $("body iframe");
    iframe.height($("main").height());

    // Add event listener for iframe-parent communication
    let event_method = iframe[0].addEventListener ? "addEventListener" : "attachEvent";
    let eventer = iframe[0][event_method];
    let message_event = event_method === "attachEvent" ? "onmessage" : "message";
    eventer(message_event, (e) => {
        if (e.data.if_action === 'page_loaded') {
            // Set EduGorilla user session cookie inside iframe for any server-to-server API call to happen properly on ERP server
            let message = {
                'if_action': 'set_eg_user_cookie',
                'if_data': `if_eg_user=${getCookie('eg_user')}`
            };
            iframe[0].contentWindow.postMessage(message, "*");
            iframe.show();
        } else if (e.data.if_action === 'laravel_user_not_logged_in') {
            // This event is relevant when a user is not logged in, ans 
            let url = "/wl_admin/erp";
            let data = {
                'action': 'login_laravel_user'
            }
            $.post(url, data, function (resp) {
                if (resp.status) {
                    let message = {
                        'if_action': 'set_laravel_login_cookies',
                        'if_data': JSON.stringify(resp.result.data)
                    };
                    iframe[0].contentWindow.postMessage(message, "*");
                } else {
                    alert(resp.msg);
                }
            }).fail(function () {
                console.log("Server side error");
            });
        } else if (e.data.if_action === 'laravel_user_logged_in_after_cookie_set') {
            console.log("user explicit login message recived from iframe")
            // Reload the same iframe URL so that navigation starts from where it got left-off.
            iframe.attr("src", iframe.attr("src"));
        }
    });

    // Expand the ERP option on sidebar as it will not get active automcatically based on URL due to its bugs
    $('#erp_li').addClass('open');

    // Update iframe URL as per digest
    let digest_data = JSON.parse(atob(url_all_params.get("digest")));
    if (digest_data.case === 1) {
        $('#erp_students').addClass('active');
        iframe.attr("src", `${BASE_URL}/student`);
    } else if (digest_data.case === 2) {
        $('#erp_attendence_li').addClass('open');
        $('#erp_student_attendance').addClass('active');
        iframe.attr("src", `${BASE_URL}/student-attendance`);
    } else if ([3, 4, 5].includes(digest_data.case)) {
        $('#erp_academic_li').addClass('open');
        if (digest_data.case === 3) {
            $('#erp_academic_class').addClass('active');
            iframe.attr("src", `${BASE_URL}/academic/class`);
        } else if (digest_data.case === 4) {
            $('#erp_academic_section').addClass('active');
            iframe.attr("src", `${BASE_URL}/academic/section`);
        } else if (digest_data.case === 5) {
            $('#erp_academic_subject').addClass('active');
            iframe.attr("src", `${BASE_URL}/academic/subject`);
        }
    } else if (digest_data.case === 6) {
        $('#erp_teachers').addClass('active');
        iframe.attr("src", `${BASE_URL}/teacher`);
    } else if ([7, 8].includes(digest_data.case)) {
        $('#erp_administrator_li').addClass('open');
        if (digest_data.case === 7) {
            $('#erp_administrator_school_settings').addClass('active');
            iframe.attr("src", `${BASE_URL}/settings/institute`);
        } else if (digest_data.case === 8) {
            $('#erp_administrator_academic_year').addClass('active');
            iframe.attr("src", `${BASE_URL}/administrator/academic_year`);
        }
    }
}