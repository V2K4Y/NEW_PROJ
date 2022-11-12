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

    // Make height of initial loader same as container
    $('.wpsp-preLoading').height($("main").height()).fadeIn();

    let iframe = $("body iframe");
    // Add event listener for iframe-parent communication
    let event_method = iframe[0].addEventListener ? "addEventListener" : "attachEvent";
    let eventer = iframe[0][event_method];
    let message_event = event_method === "attachEvent" ? "onmessage" : "message";
    eventer(message_event, (e) => {
        if (e.data.if_action === 'page_loaded') {
            $('.wpsp-preLoading').hide();
            iframe.fadeIn();
        } else if (e.data.if_action === 'if_url_changed') {
            iframe.hide();
            $('.wpsp-preLoading').fadeIn();
        } else if (e.data.if_action === 'height_changed') {
            iframe.height(e.data.if_data);
        } else if (e.data.if_action === 'wp_user_not_logged_in') {
            let message = {
                'if_action': 'transport_eg_user_cookie',
                'if_data': JSON.stringify({ 'eg_user': getCookie('eg_user') })
            };
            iframe[0].contentWindow.postMessage(message, "*");
        } else if (e.data.if_action === 'wp_user_logged_in_after_cookie_set') {
            // Reload the same iframe URL so that navigation starts from where it got left-off.
            iframe.attr("src", iframe.attr("src"));
        } else if (e.data.if_action === 'scroll_window_for_popup_adjust') {
            window.scrollTo({ top: e.data.if_data, behavior: 'smooth' });
        }
    });

    // Expand the ERP option on sidebar as it will not get active automcatically based on URL due to its bugs
    $('#erp_li').addClass('open');

    // Update iframe URL as per digest
    let digest_data = JSON.parse(atob(url_all_params.get("digest")));
    if (digest_data.case === 1) {
        $('#erp_dashboard').addClass('active');
        iframe.attr("src", `${BASE_URL}/wp-admin/admin.php?page=sch-dashboard`);
    } else if (digest_data.case === 2) {
        $('#erp_students').addClass('active');
        iframe.attr("src", `${BASE_URL}/wp-admin/admin.php?page=sch-student`);
    } else if (digest_data.case === 3) {
        $('#erp_teachers').addClass('active');
        iframe.attr("src", `${BASE_URL}/wp-admin/admin.php?page=sch-teacher`);
    } else if ([4, 5].includes(digest_data.case)) {
        $('#erp_academic_li').addClass('open');
        if (digest_data.case === 4) {
            $('#erp_academic_class').addClass('active');
            iframe.attr("src", `${BASE_URL}/wp-admin/admin.php?page=sch-class`);
        } else if (digest_data.case === 5) {
            $('#erp_academic_subject').addClass('active');
            iframe.attr("src", `${BASE_URL}/wp-admin/admin.php?page=sch-subject`);
        }
    } else if ([6].includes(digest_data.case)) {
        $('#erp_attendence_li').addClass('open');
        if (digest_data.case === 6) {
            $('#erp_student_attendance').addClass('active');
            iframe.attr("src", `${BASE_URL}/wp-admin/admin.php?page=sch-attendance`);
        }
    }
}