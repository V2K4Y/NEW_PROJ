"use strict";

let WLA_BASE_URL;

// Load page after receiving event trigger from "common.js".
// Code has been designed like this to optimally manage "BASE_URL" dependency coming from the "common.js" file.
$('body').on('erp_base_url_loaded', function (event, base_url) {
    WLA_BASE_URL = base_url;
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

    const is_wl_admin = document.location.pathname.substring(0, 10) === "/wl_admin/";
    let iframe = $("#erp_iframe");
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
            let height_gap_with_parent = iframe.parent().height() - iframe.height();
            let min_iframe_height_to_reach_bottom = document.documentElement.clientHeight - (height_gap_with_parent + iframe.offset().top);
            iframe.css("min-height", `${min_iframe_height_to_reach_bottom}px`);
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
        } else if (e.data.if_action === 'checks_before_page_load_query') {
            let message = {
                'if_action': 'checks_before_page_load_response',
                'if_data': {
                    'is_wl_admin': is_wl_admin,
                    'user_cookie': { 'eg_user': getCookie('eg_user') }
                }
            };
            iframe[0].contentWindow.postMessage(message, "*");
        } else if (e.data.if_action === 'change_global_url') {
            window.location.href = e.data.if_data;
        } else if (e.data.if_action === 'wp_user_not_exist') {
            alert("Please contact to Admin!");
            window.location.href = '/';
        }
    });

    // Expand the ERP option on sidebar as it will not get active automcatically based on URL due to its bugs
    $('#erp_li').addClass('open');

    // Update iframe URL
    if (is_wl_admin) {
        const url_all_params = new URLSearchParams(window.location.search);
        // Control here implies that user is in wl-admin
        let digest_data = JSON.parse(atob(url_all_params.get("digest")));
        if (digest_data.case === 1) {
            $('#erp_dashboard').addClass('active');
            iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-dashboard`);
        } else if (digest_data.case === 2) {
            $('#erp_students').addClass('active');
            iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-student`);
        } else if (digest_data.case === 3) {
            $('#erp_teachers').addClass('active');
            iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-teacher`);
        } else if ([4, 5, 9].includes(digest_data.case)) {
            $('#erp_academic_li').addClass('open');
            if (digest_data.case === 4) {
                $('#erp_academic_class').addClass('active');
                iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-class`);
            } else if (digest_data.case === 5) {
                $('#erp_academic_subject').addClass('active');
                iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-subject`);
            // } else if (digest_data.case === 9) {
            //     $('#erp_academic_exam').addClass('active');
            //     iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-exams`);
            }
        } else if ([6].includes(digest_data.case)) {
            $('#erp_attendence_li').addClass('open');
            if (digest_data.case === 6) {
                $('#erp_student_attendance').addClass('active');
                iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-attendance`);
            }
        } else if (digest_data.case === 7) {
            $('#erp_event').addClass('active');
            iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-events`);
        }
    } else {
        /* Control here implies that page is opened outside wl-admin for a normal student / teacher */

        // To keep the iframe sidebar fixed while the user scrolls outside, keep calculating the top position for sidebar and update in iframe.
        // The code felt really magical to me, at the time of writing. Though some experience needs to be improved, but nonetheless magical.
        window.addEventListener("scroll", () => {
            let navbar_rect = document.querySelector("#Tst_Fixed_navbar").getBoundingClientRect();
            let top, viewport_top = window.pageYOffset;
            if (navbar_rect.top < 0 || viewport_top === 0) {
                top = 0;
            } else {
                top = viewport_top + navbar_rect.top + navbar_rect.height;
            }
            let message = {
                'if_action': 'fix_header_bar_height_as_per_sidebar',
                'if_data': top,
                'if_sidebar_height': screen.height - navbar_rect.height
            };
            iframe[0].contentWindow.postMessage(message, "*");
        });

        // Add some margin to top so that UI experience is not bad
        iframe.css("margin-top", "1px");

        // Set the defaukt URL for the user
        iframe.attr("src", `${WLA_BASE_URL}/wp-admin/admin.php?page=sch-dashboard`);
    }
}