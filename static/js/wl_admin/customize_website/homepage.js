"use strict";
let EXAM_CARD_COUNT = 0
const PERCENT_DROPDOWN_VALUES = [0.01, 0.05, 0.10, 0.50, 1, 5, 10, 20, 40, 60, 80, 100];
const TEMPLATE_INITIALIZATION_STATE = {
    '1': false,
    '2': false,
    '3': false
}
let BLOCK_DRAG_HAPPENED_BY_USER = false;
let LAST_AUTOSCROLL_TIMESTAMP = 0;
let IFRAME_HEIGHT_ADJUSTER_INTERVAL = null;
let BLOCK_EXPLORE_ALL_PRODUCT_DRAG = false;
let IS_FULL_SCREEN_ENABLED = false;

window.onload = init();

function activeTemplate() {
    return $('#template_activation_button').data().active_template;
}
function init() {
    function enableDisableMobileDesktopUI(website_features_status) {
        // As currently WL Admin homepage doesn't supports mobile view, so update UI accordingly.
        $('main').css('background-color', window.innerWidth < 992 ? 'rgba(151,215,247,255)' : '');
        $('#mobile_ui').css('display', window.innerWidth < 992 ? '' : 'none');
        $('#template_1 div').css('display', window.innerWidth < 992 ? 'none' : '');
        $('#homepage_title_container .bg-white').css('display', 'inline-block');
        // This check has been added due to issue, in the absence of the key,the ternary operator "window.innerWidth < 992 ? 'none' : ''" causes the display property of template2 to be set to 'block'.
        if (getActiveHomepageTemplateTab() !== '1') {
            $('#template_2').css('display', window.innerWidth < 992 ? 'none' : '');
        }
        $('#template_toggle_buttons div').css('display', window.innerWidth < 992 ? 'none' : '');
    }
    $('body').on('website_feature_loaded', () => {
        let website_features_status = JSON.parse(getCookie('website_features_status'));
        // Called it here to update UI when opened in mobile directly.
        enableDisableMobileDesktopUI(website_features_status);
        window.addEventListener('resize', () => {
            // Also update UI during screen resize.
            enableDisableMobileDesktopUI(website_features_status);
        });
        homepageTemplate2Utilities(4);
        let template_value = '1';
        let homepage_customization_allowed = false;
        $('#template_activation_button').data().active_template = template_value;
        if (localStorage.getItem("payment_success_message")) {
            generateAlert(true, localStorage.getItem("payment_success_message"));
            localStorage.removeItem('payment_success_message');
        }
        if ('ft_allow_homepage_customization' in website_features_status) {
            let homepage_customization_data = JSON.parse(website_features_status.ft_allow_homepage_customization);
            $('#template_activation_button').data().active_template = homepage_customization_data[0];
            if (localStorage.getItem("template_2_or_customization_enabled")) {
                template_value = localStorage.getItem("template_2_or_customization_enabled");
                localStorage.removeItem('template_2_or_customization_enabled');
            } else {
                template_value = homepage_customization_data[0];
            }
            if (homepage_customization_data[1].includes(template_value)) {
                $("#template_activation_button").addClass('mr-1').show();
                if (template_value != '1') {
                    $('#purchase_select_option').hide();                            // Hide new theme UI purchase button.
                    $('#purchase_customization_button').show();                     // Show new theme UI + Customization purchase button.
                }
            }
            if (homepage_customization_data.length === 3) {
                homepage_customization_allowed = homepage_customization_data[2];
                if (homepage_customization_allowed) {
                    $('#purchase_select_option').hide();
                }
            }
            if (homepage_customization_data.length !== 3 || (homepage_customization_data.length === 3 && template_value != '1' && !homepage_customization_data[2])) {
                $('#purchase_customization_button').show();
            }
        } else {
            $('#purchase_select_option').show();
        }
        $(`input[name=homepage_template_id][value=${template_value}]`).click();
        if (!homepage_customization_allowed) {
            previewTemplate2Html();
            $('#template_2_customizable_iframe').hide();
            $('#template_2_non_customizable_iframe').show();
        } else {
            initializeGJEditor();
        }
        // Call shortcode fucntionality on page laod
        const iframe = document.querySelector('#gjs .gjs-frame');
        if (iframe) {
            const observer = new MutationObserver(() => {
                try {
                    const helper = iframe.contentWindow?.EG_GR_HELPER;
                    if (helper && (typeof helper.updateAllRelevantShortCodes === 'function' || typeof helper.getVernacularTextContent === 'function')) {
                        observer.disconnect(); // Stop observing
                        helper.updateAllRelevantShortCodes();
                        // Initialize language json
                        helper.getVernacularTextContent();
                    }
                } catch (error) {
                    console.error('Error accessing EG_GR_HELPER:', error);
                }
            });
            observer.observe(iframe.contentDocument || iframe, { childList: true, subtree: true });
        }
    });
}

function showPurchaseButtons(btn_id) {
    let website_features_status = JSON.parse(getCookie('website_features_status'));
    if (btn_id === 'template_1_btn') {
        $('#purchase_select_option, #purchase_customization_button').hide();
        $('#template_activation_button').show();
        $('#template_btn_grp').removeAttr('style');
    } else {
        $('#purchase_select_option').show();
        if (website_features_status && !('ft_allow_homepage_customization' in website_features_status)) {
            $('#template_btn_grp').css('margin-right', '2%');
        }
        if (website_features_status && 'ft_allow_homepage_customization' in website_features_status && JSON.parse(website_features_status.ft_allow_homepage_customization)[1].includes("2") && JSON.parse(website_features_status.ft_allow_homepage_customization).length !== 3) {
            $('#template_btn_grp').css('margin-left', '14%');
            $('#purchase_customization_button').show();
        } else {
            $('#purchase_customization_button').hide();
        }
        if ((website_features_status && !('ft_allow_homepage_customization' in website_features_status)) || !website_features_status) {
            $('#template_activation_button').hide();
        }
    }
}

function demoVideoList() {
    gJeditor.Modal.open({
        title: `<div style="text-align: center; font-size: 18px; font-weight: 600;">Video Tutorials For Creating Custom UI</div>`,
        content: `
            <div class="container">
                <div class="table-responsive">
                    <table class="table table-dark">
                        <tbody>
                            <tr onclick="PlayDemoVideo('_k2sn5iJ6AY')" style="cursor: pointer;">
                                <th class="align-middle pr-0 pl-1 text-center">1.</th>
                                <td class="font-weight-bold align-middle pl-0">Basic new UI customisation</td>
                                <td ><a class="btn btn-primary float-right" style="color: #ffffff;">Watch</a></td>
                            </tr>
                            <tr onclick="PlayDemoVideo('VrRLud-6VfA')" style="cursor: pointer;">
                                <th class="align-middle pr-0 pl-1 text-center">2.</th>
                                <td class="font-weight-bold align-middle pl-0">Creating your own custom page footer</td>
                                <td ><a class="btn btn-primary float-right" style="color: #ffffff;">Watch</a></td>
                            </tr>
                            <tr onclick="PlayDemoVideo('-prEzN5GU-U')" style="cursor: pointer;">
                                <th class="align-middle pr-0 pl-1 text-center">3.</th>
                                <td class="font-weight-bold align-middle pl-0">Adding or updating image</td>
                                <td ><a class="btn btn-primary float-right" style="color: #ffffff;">Watch</a></td>
                            </tr>
                            <tr onclick="PlayDemoVideo('ZTK5spc0-ww')" style="cursor: pointer;">
                                <th class="align-middle pr-0 pl-1 text-center">4.</th>
                                <td class="font-weight-bold align-middle pl-0">Shortcodes for Dynamic Content</td>
                                <td ><a class="btn btn-primary float-right" style="color: #ffffff;">Watch</a></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>`
    });
}
function shortCodeList() {
    let website_features_status = JSON.parse(getCookie('website_features_status') || '{}');
    let rows = [
        { title: "Total Exam", shortcode: "total_exams" },
        { title: "Total Questions Attempted", shortcode: "total_questions_attempted" },
        { title: "Total Users", shortcode: "total_users" }
    ];

    // Dynamically add rows based on conditions
    if (website_features_status.ft_allow_test_series) {
        rows.push({ title: "Total Tests Count", shortcode: "total_tests_count" });
    }
    if (website_features_status.ft_allow_live_classes) {
        rows.push({ title: "Total Live Courses", shortcode: "total_live_classes_courses" });
    }
    if (website_features_status.ft_allow_video_course) {
        rows.push({ title: "Total Video Course", shortcode: "total_video_courses" });
    }
    if (website_features_status.ft_allow_e_library) {
        rows.push({ title: "Total E-Library", shortcode: "total_e_book_courses" });
    }

    // Generate table rows dynamically
    let table_rows = rows.map((row, index) => 
        `<tr>
            <th class="align-middle pr-0 pl-1 text-center">${index + 1}.</th>
            <td class="font-weight-bold align-middle pl-0">${row.title}</td>
            <td>${row.shortcode ? `<a class="btn btn-primary btn-sm float-right" style="color: #ffffff;" onclick="copyShortcode('${row.shortcode}')">Copy</a>` : ''}</td>
        </tr>`
    ).join("");

    // Use the generated rows in the modal
    gJeditor.Modal.open({
        title: `<div style="text-align: center; font-size: 18px; font-weight: 600;">Shortcodes</div>`,
        content: `
            <div class="container">
               <div class="row">
                <div class="col mb-2 text-center">
                    <div class="w-75 m-auto text-center" style="font-size: 13px;">
                        You can use shortcodes to add dynamic content easily. Just copy the shortcode and paste it into text components or custom code sections. Refresh the page to see the changes.
                        <span><button type="button" class="btn btn-link btn-sm p-0" onclick="PlayDemoShortCode('ZTK5spc0-ww')"><b>View Tutorial</b></button></span>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="table table-dark">
                        <tbody>
                            ${table_rows}
                        </tbody>
                    </table>
                </div>
            </div>`
    });
}

function PlayDemoShortCode(url_id) {
    let video_url = `https://www.youtube.com/embed/${url_id}?autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1`;
    // Open modal with the constructed video URL
    gJeditor.Modal.open({
        title: `<div style="font-size: 18px; font-weight: 600; margin-left: 12px;"><i class="fa fa-arrow-left mr-2" title="Go To Previous Modal" onclick="shortCodeList()" style="cursor: pointer;"></i>Shortcode Video Tutorial</div>`,
        content: `
            <div class="container text-center" style="min-height: 3em; background: url(/static/images/wl_admin/iphone-spinner.gif); background-position: center; background-repeat: no-repeat; min-width: 3em;">
                <iframe class="embedded-video-large" frameborder="0" allowfullscreen="" allow="accelerometer; autoplay;" title="Video title" src="${video_url}" id="widget2" style="height: 500px; width: 100%;"></iframe>
            </div>`
    });
}
function PlayDemoVideo(url_id) {
    let video_url = `https://www.youtube.com/embed/${url_id}?autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1`;
    // Open modal with the constructed video URL
    gJeditor.Modal.open({
        title: `<div style="font-size: 18px; font-weight: 600; margin-left: 12px;"><i class="fa fa-arrow-left mr-2" title="Go To Previous Modal" onclick="demoVideoList()" style="cursor: pointer;"></i>Video Tutorial</div>`,
        content: `
            <div class="container text-center" style="min-height: 3em; background: url(/static/images/wl_admin/iphone-spinner.gif); background-position: center; background-repeat: no-repeat; min-width: 3em;">
                <iframe class="embedded-video-large" frameborder="0" allowfullscreen="" allow="accelerometer; autoplay;" title="Video title" src="${video_url}" id="widget2" style="height: 500px; width: 100%;"></iframe>
            </div>`
    });
}
function restoreDefaultTemplate () {
    if (!confirm("Are you sure you want to restore the default template?\nThis action will erase any customizations you have made.")) {
        return;
    }
    let template = getActiveHomepageTemplateTab();
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=restore_default_template&template=${template}`;
    $.post(url, function(resp) {
        if (resp.status) {
            homepageTemplate2Utilities(1);
            generateAlert(true, "Changes saved!\u200E");
        } else {
            generateAlert(false, "Something went wrong");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function previewTemplate2Html () {
    let textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
    let template = getActiveHomepageTemplateTab();
    let iframe = document.getElementById('iframe_template2_preview');
    iframe.style.height = '100vh';
    function getLanguageCode() {
        let language_code = getCookie("lang");
        if (!language_code) {
            language_code = "1"
        }
        return language_code
    }
    $('#template_2_non_customizable_iframe').css('display', window.innerWidth < 992 ? 'none' : '')
    // template2 html 
    let html_preview_template2_preview_string = `<!DOCTYPE html>
        <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <link rel="icon" href="{{ r_data['logo_favicon'] }}" />
                <title>{{ r_data['homepage_title'] }}</title>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.18/css/intlTelInput.css" />
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/css/bootstrap.min.css" rel="stylesheet"
                    integrity="sha384-EVSTQN3/azprG1Anm3QDgpJLIm9Nao0Yz1ztcQTwFspd3yD65VohhpuuCOmLASjC" crossorigin="anonymous">
                <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap"
                    as="style" onload="this.onload=null;this.rel='stylesheet'">
                <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/js/bootstrap.bundle.min.js"
                    integrity="sha384-MrcW6ZMFYlzcLA8Nl+NtUVF0sA7MsXsP1UyJoMp4YLEuNSfAP+JcXn/tWtIaxVXM"
                    crossorigin="anonymous"></script>
                <script src="https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js"></script>
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=swap" rel="stylesheet">
                <script src="/static/node_modules/grapejs/grapejs.js"></script>
                <script src="/static/eg_dynamics_page/js/eg_template2_helper.js"></script>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
                <link rel="stylesheet" href="/static/eg_dynamics_page/css/eg_template2.css">
                <!-- intl-tel-input JS -->
                <script src="https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.18/js/intlTelInput.min.js"></script>
                <script src="https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.18/js/utils.min.js"></script>
            </head>
            <body>
                <div id="ajax_loading_base">
                    <img src="/static/images/gif/loading.gif" alt="loader_img" />
                </div>
                <div id="main" dir="${textDirectionCSS}"></div>
                <script src="/static/js/wl_admin/customize_website/homepage_template_2_helper.js"></script>
                <script>
                template2HelperJsInit(${null},${template});
                // Load and update all relevant short codes when the DOM content is fully loaded.
                document.addEventListener('DOMContentLoaded', () => {
                    // Observe the #main element and, when it becomes visible in the viewport, apply styles, fetch vernacular text, update shortcodes, and stop observing.
                    const target_element = document.querySelector('#main');
                    const observer = new IntersectionObserver((entries, observer) => {
                        if (entries[0].isIntersecting) {
                            EG_GR_HELPER.giveStyleToElement();
                            EG_GR_HELPER.getVernacularTextContent();
                            EG_GR_HELPER.updateAllRelevantShortCodes();
                            observer.disconnect();
                        }
                    });
                    observer.observe(target_element);
                });
                </script>
            </body>
        </html>`;
    // Set the srcdoc attribute of the iframe with the HTML content
    iframe.srcdoc = html_preview_template2_preview_string;
}

function initializeTemplate1() {
    function getLocalStorageByName(session_name) {
        // Function to retrieve data from local storage
        let local_storage_data = localStorage.getItem(session_name);
        if (local_storage_data) {
            return JSON.parse(local_storage_data);
        }
        return null;
    }

    removeCustomizedFooterSection();
    resetTitleDetails();
    updatePercentDropdownOptions();
    resetMastheadDetails(true);
    resetBannerDetails();
    resetSliderDetails();
    resetStatsBannerDetail();
    showHideHomepageStats();
    resetHomepageMeatDesc();
    resetHeaderFooterBackgroundColor();
    $('#customize_homepage').parent().parent().parent().parent().parent().addClass('open');
    $('#customize_homepage').parent().parent().parent().addClass('open');
    $('#customize_homepage').addClass('active');
    $('[data-toggle="tooltip"], #update_meta_data').tooltip({
        html : true
    });
    $('#update_meta_data').tooltip('show');
    setTimeout(() => {
        $('#update_meta_data').tooltip('hide');
    }, 5000);
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#v2_slider_container, #v2_banner_container').remove();
    }
    // Check if news or current affairs are active or not
    if (getLocalStorageByName('client_features_status').ft_show_news_and_current_affairs) {
        $('#dn_ca_container').css('display', 'block');
    };
    TEMPLATE_INITIALIZATION_STATE['1'] = true;
    $('#template_1').show();
}

function removeCustomizedFooterSection() {
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#footer_container').remove();
    }
}

function getActiveHomepageTemplateTab() {
    const active_template = $('input[name="homepage_template_id"]:checked').val();
    if (active_template) {
        return active_template;
    } else {
        // Control comes here when the feature is not enabled.
        return '1';
    }
}

function resetTitleDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_title";
    $.getJSON(url, function (json_data) {
        // Update homepage title.
        const active_template = $('input[name="homepage_template_id"]:checked').val();
        $('#homepage_title_container .homepage_name')[0].innerHTML = json_data.result.data.homepage_title;
        $('#homepage_theme_2_title_container .homepage_name')[0].innerHTML = json_data.result.data.homepage_title;
    });
}

function resetHomepageMeatDesc() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_desc_meta_data";
    $.getJSON(url, function (json_data) {
        // Update homepage title.
        $('#homepage_meta_data').val(json_data.result.data.homepage_meta_desc);
    });
}

function sendTitleDetails(theme=1) {
    let form_data = new FormData();
    form_data.append('homepage_title', theme == 1 ? $('#homepage_title_container .homepage_name').text() : $('#homepage_theme_2_title_container .homepage_name').text());
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_title";
    $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false
    });
}

function resetMastheadDetails(called_on_page_load=false) {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=masthead";
    $.getJSON(url, function (resp) {
        let json_data = JSON.parse(resp['meta']);

        if (called_on_page_load) {
            resetMastheadDetailsV2(json_data);
        }
        // Set the dropdown saved value.
        $("#users_tests_container select[name='custom_user_count_percent_dropdown']").val(getClosestPercentFromCurrentCount(json_data.usm_cceg, resp.eg_uc));
        updateCustomUserUI(json_data.usm_so === '0', true);
        enableDisableActivationKey(json_data.show_actv_key === '1', true);
    });
}

function sendMastheadDetails () {
    let formData = new FormData();
    // ############### Add missing keys #################################################
    /*
    Below keys are directly / indirectly related with "checkbox" and are not sent to the server when checkbox is in false state.
    But as the server expects them, it needs to be sent in False default state. Those keys are discussed below:
        1. "masthead_usm_cceg" and "masthead_usm_so"
            When its choosen to "show original", required attribute is hidden from UI. Hence "masthead_usm_cceg" send in default state with value 0 and "masthead_usm_so" is send with value 1.
            This 0 carries the idea of number 0. Though it won't make any difference.
        2. "masthead_show_actv_key"
            When the checkbox is in un-checked state, explicitly the default state of "0" is passed otherwise "1" is passed.
            This "0" carries the idea of Boolean.
    */
    if ($("#users_tests_container input[name='user_count_checkbox']")[0].checked) {
        formData.append('masthead_usm_cceg', $( "#users_tests_container select[name='custom_user_count_percent_dropdown']").val());
        formData.append('masthead_usm_so', '0');
    } else {
        formData.append('masthead_usm_cceg', '0');
        formData.append('masthead_usm_so', '1');
    }
    if($("#header_container input[name='activation_key_checkbox']")[0].checked) {
        formData.append('masthead_show_actv_key', '1');
    } else {
        formData.append('masthead_show_actv_key', '0');
    }
    // Add keys expected by server but not covered in this form due to new V2 Ui changes
    formData.append('masthead_show_banner', document.getElementById('v2_masthead_checkbox').checked ? '1' : '0');
    formData.append('masthead_background_shade1', $("#v2_masthead_container").find('input[name="masthead_background_shade1"]').val().slice(1));
    formData.append('masthead_background_shade2', $("#v2_masthead_container").find('input[name="masthead_background_shade2"]').val().slice(1));
    formData.append('masthead_tagline', document.getElementById("v2_masthead_tagline").innerText);
    // ##################################################################################
    // Send data
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=masthead";
    return $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false
    });
}

function resetBannerDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=banner";
    let card_id = "banner";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        let html = getBannerElementV2(card_id, json_data['title'], json_data['descr'], json_data['img']);
        // Update card
        $(`#v2_banner_container .v2_banner_title`).html(json_data['title']);
        $(`#v2_banner_container form`).html(html);
        $(`#${card_id} input[type='file']`).attr('accept','.jpg, .png');
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}

function sendBannerDetails() {
    let about_us_title = document.getElementById('banner_title');
    if (about_us_title) {
        // we need to add this condition because in case of 'WHITELABEL_PRIVILEDGE_CLIENT' about us section is hidden.
        let form_data = new FormData($('#v2_banner_container form')[0]);
        // Add 'banner_title' key expected by server but not covered in this form due to new V2 UI changes.
        form_data.append('banner_title', about_us_title.innerHTML)
        let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=banner";
        return $.ajax({
            type: 'POST',
            url: url,
            data: form_data,
            processData: false,
            contentType: false,
            cache: false
        });
    }
}

function resetSliderDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=slider";
    let card_id = "slider";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        let indicator_html = "", carousel_html = "";
        $.each(json_data, function(s_idx, data) {
            const slider_ds = getSlide(s_idx, data['title'], data['descr'], data['img'], s_idx);
            carousel_html += slider_ds[0];
            indicator_html += slider_ds[1];
        });
        // Update card
        $(`#v2_slider_container form`).html(carousel_html);
        $(`#our_services_carousal .carousel-indicators`).html(indicator_html);
        $(`#${card_id} input[type='file']`).attr('accept','.jpg, .png');
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}

function sendSliderDetails() {
    let form_data = new FormData($('#v2_slider_container form')[0]);
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=slider";
    // Send the index of sliders that are present
    let indexes_present = new Set();
    $.each($('#v2_slider_container form').serializeArray(), function(_, node) {
        indexes_present.add(parseInt(node['name'].split('_')[1]));
    });
    // Sort before sending to server
    indexes_present = Array.from(indexes_present).sort();
    form_data.append("indexes_present", JSON.stringify(indexes_present));
    // Add slider title key based on index expected by server but not covered in this form due to new V2 UI changes.
    for (let index of indexes_present) {
        form_data.append(`slider_${index}_title`, document.getElementById(`slider_${index}_title`).innerHTML);
    }
    return $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false
    });
}

function resetStatsBannerDetail() {
    let checkbox = $("#homepage_stats_checkbox")[0];
    let banner = $("#stats_grid");
    let user_cnt_checkbox = $("input[name='user_count_checkbox']");
    let custom_user_count_select = $("select.count_div");
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=stats";
    $.ajax({
        type: 'GET',
        url: url,
        success: function (response) {
            let hide_homepage_stats = response.result.data.ft_hide_homepage_stats;
            if (hide_homepage_stats == '1') {
                checkbox.checked = false;
                banner.css('opacity', '0.5');
                user_cnt_checkbox.prop('disabled', true); 
                custom_user_count_select.prop('disabled', true);
            } else {
                checkbox.checked = true;
                banner.css('opacity', '1');
                user_cnt_checkbox.prop('disabled', false);
                custom_user_count_select.prop('disabled', false);
            }
        },
        error: function (error) {
            console.error("Error fetching homepage stats visibility", error);
        }
    });
}

function sendStatsBannerDetail() {
    let form_data = new FormData();
    form_data.append('ft_hide_homepage_stats', document.getElementById('homepage_stats_checkbox').checked ? '0' : '1');
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=stats";
    return $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false,
    });
}

function getSlide(s_idx, title, descr, img, last_element) {
    let id = `slider_${last_element}`;
    let temp = getBannerElementV2(id, title, descr, img, true);
    let carousel_html = `
        <div class="carousel-item ${s_idx === 0 ? 'active': ''}">
            <div class="col-12 p-0">
                ${temp}
                <div class="form-group" style="margin-top: -15px;">
                    <button class="btn btn-sm delete_slide ml-2" style="background-color: #F53838; color: white;" id="delete_slide_${s_idx+1}" type="button" onclick="deleteSlide(this, ${s_idx});">Delete Slide</button>
                </div>
            </div>
        </div>`;
    let indicator_html = `<li data-target="#our_services_carousal" data-slide-to="${s_idx}" class="slider_indicator ${s_idx === 0 ? 'active': ''}"></li>`
    return [carousel_html, indicator_html];
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    // Check if 'img' tag's display style is block or not.
    if ($(btn_obj).parent().find('img').css('display') === 'block') {
        $(btn_obj).parent().find('img').fadeOut(200);
    } else {
        $(btn_obj).parent().find('div').fadeOut(200);
    }
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $(input_obj).parent().find('img').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input) {
    // Show "SAVE" button in UI.
    document.getElementById('v2_ui_save_icon').style.display = '';
    let file;
    if (file = input.files[0]) {
        let reader = new FileReader();
        reader.onload = function(e) {
            let img_handle = $(input).parent().find('img');
            // If 'img' display's style is not block, then set the display to blcok.
            if ($(input).parent().find('img').css('display') !== 'block') {
                $(input).parent().find('img').css('display', 'block');
            }
            img_handle.attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}

function deleteSlide(delete_slide_node) {
    // Show 'SAVE' button.
    document.getElementById('v2_ui_save_icon').style.display = '';
    // If only one item is present then will delete the carousel item and carousel indicators, otherwise shift to the previous one first and then delete the selected item.
    if ($('#our_services_carousal .carousel-indicators li').length > 1) {
        $(`#our_services_carousal`).carousel('prev');
        const handler = () => {
            $(delete_slide_node).parents('.carousel-item').remove();
            $('#our_services_carousal .carousel-indicators li:last-child').remove();
            // Update carousel indicators index.
            $('#our_services_carousal .carousel-indicators li').each(function(idx, node) {
                $(node).attr('data-slide-to', idx);
            });
            // Remove the event handler otherwise, it will run and delete once initialized.
            $("#our_services_carousal").off("slid.bs.carousel", handler);
        }
        $('#our_services_carousal').on('slid.bs.carousel', handler);
    } else {
        $('#our_services_carousal .carousel-item').remove();
        $('#our_services_carousal .carousel-indicators li').remove();
    }
}

function isLastSlideValid() {
    /*
    This is useful in 2 events:
        1. Before adding new slide, it helps to verify that the last slide was valid to prevent creating un-necessary slides
        2. Before submitting the form, any garbage slide should be deleted
    */
    if ($('.carousel-item:last-child').length){
        let last_title = $('#v2_slider_container .carousel-item:last-child .our_services_title').text().trim();
        let last_description = $('#v2_slider_container .carousel-item:last-child .descr textarea').val().trim();
        return last_title && last_description;
    } else {
        // Return true if the first slide
        return true
    }
}

function addSlide() {
    // Before adding, check if last slider was filled
    let s_idx = $('#v2_slider_container .carousel-item').length;
    // In case if all the slides are deleted index of last element will be 0.
    let last_element = s_idx > 0 ? parseInt($('#v2_slider_container').find('textarea')[s_idx - 1].id[7]) + 1 : 0;
    if (s_idx > 9) {
        generateAlert(false, "Max 10 slides allowed !");
    } else {
        if(isLastSlideValid()) {
            let slider_ds = getSlide(s_idx, "", "", "static/images/user_profile.png", last_element);
            $(`#v2_slider_container form`).append(slider_ds[0]); 
            $(`#our_services_carousal .carousel-indicators`).append(slider_ds[1]);
            $(`#our_services_carousal`).carousel(s_idx);
            // Initializing 'trumbowyg' library here also as it is defined in window scrolling function which will not be executed when we add slide.
            init_trumbowyg([`#slider_${s_idx}_descr`], {'viewHTML': true});
        } else {
            generateAlert(false, "Complete the last slide !");
        }
    }
    $(`#v2_slider_container form input[type='file']`).attr('accept','.jpg, .png');
}

// ####################### UTILITY FUNCTIONS ###########################################

function updatePercentDropdownOptions() {
    let html = "";
    $.each(PERCENT_DROPDOWN_VALUES, function(_, node) {
        html += `<option value=${node}>${node}&nbsp;%</option>`;
    });
    $("#users_tests_container select[name='custom_user_count_percent_dropdown']").html(html);
}

function getClosestPercentFromCurrentCount(current_count, total) {
    let curr_percent = (current_count/total)*100;
    // Get nearest % available from option list
    // This overcomes any approximation error, or when EG's constant value changes, and existing value of usm_cceg was calculated with previous one.
    let closest = PERCENT_DROPDOWN_VALUES.reduce(function(prev, curr) {
        return (Math.abs(curr - curr_percent) < Math.abs(prev - curr_percent) ? curr : prev);
    });
    return closest;
};

function sendColorDetails() {
    $(`#submit_color, #reset_color`).prop('disabled', true);
    let color_data = [
        $('input[name=header_color_palette]').val(),
        $('input[name=footer_color_palette]').val(),
        null,
        null
    ];
    if (color_data[0] === color_data[2] || color_data[1] === color_data[3]) {
        generateAlert(false, "The background color and text color cannot be same.");
        return;
    }
    // Send data
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.ajax({
        type: 'POST',
        url: url,
        data: JSON.stringify(color_data),
        processData: false,
        contentType: false,
        cache: false
    });
}

function resetHeaderFooterBackgroundColor() {
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.getJSON(url, function (resp) {
        let color_data = JSON.parse(resp.result.data);
        updateHeaderFooterUI('header', color_data[0] ? color_data[0] : '#ffffff', true);
        updateHeaderFooterUI('footer', color_data[1] ? color_data[1] : '#000000', true);
    });
}

function buttonBackClick() {
    $('#step_2').fadeOut(500, function() {
        $('#step_1').fadeIn(500);
    });
    $('#submitBtn').fadeOut(500);
    $('#buttonBack').fadeOut(500);
}

function generateAlert(status, msg, msg_delay_time = 2000) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(msg_delay_time).fadeOut();
}

// Copy the shortcodes
function copyShortcode(value) {
    const value_to_copy = `{${value}}`;
    navigator.clipboard.writeText(value_to_copy).then(() => {
        generateAlert(true, `Copied.`);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

function hideShowpurchaseButtons() {
    let template = getActiveHomepageTemplateTab();
    let homepage_customization_data = '';
    let website_features_status = JSON.parse(getCookie('website_features_status'));
    if (template !== '1') {
        if ('ft_allow_homepage_customization' in website_features_status) {
            homepage_customization_data = JSON.parse(website_features_status.ft_allow_homepage_customization);
            // Here using ?. to prevent error of undefined, it will first check presence of that index in array then check includes.
            let is_theme_enabled = homepage_customization_data[1]?.includes(template) || false;
            let is_customization = homepage_customization_data.length === 3 || false;
            if (is_theme_enabled && !is_customization) {
                $('#purchase_select_option').hide();
                $('#purchase_customization_button').show();
                $("#template_activation_button").addClass('mr-1').show();
                $('#v2_ui_save_icon').hide();
            } else if (!is_theme_enabled && !is_customization) {
                $('#purchase_customization_button').hide();
                $("#template_activation_button").addClass('mr-1').hide();
                $('#purschase_btn_grp').show();
                $('#purchase_select_option').show();
                $('#v2_ui_save_icon').hide();
            } else if (is_theme_enabled && is_customization) {
                $("#template_activation_button").addClass('mr-1').show();
                $('#purchase_customization_button').hide();
                $('#purchase_select_option').hide();
            } else if (!is_theme_enabled && is_customization) {
                $('#template_activation_button').hide();
                $('#purchase_select_option').show();
            }
        } else {
            $('#purchase_select_option').show();
            $("#template_activation_button").hide();
        }
    } else {
        $("#template_activation_button").show();
        $('#purchase_customization_button').hide();
        $('#purchase_select_option').hide();
    }
}

function homepageTemplate2Utilities(mode, optional_arguments={}) {
    /*
    This functions is for all utilities of multiple homepage cusotmizations. Its different modes are documented below:
        1 - Reset template 2 changes.
        2 - Activate the current selected template on homepage.
        4 - Toggle template
    */
    if (mode === 1) {
        // Reset template 2 changes.
        let template = getActiveHomepageTemplateTab();
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=get_template_json&template=${template}`;
        $.get(url, function(resp) {
            if(resp.status) {
                const data = JSON.parse(resp.result.data);
                gJeditor.setComponents(data.comps);
                gJeditor.setStyle(data.style);
                localStorage.setItem(`default_json_${template}`, JSON.stringify(data.comps));
            }
            else {
                generateAlert(false, resp.msg);
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
        TEMPLATE_INITIALIZATION_STATE['2'] = true;
    } else if (mode === 2) {
        // Activate the current selected template on homepage.
        let template = $('.btn-group-toggle .active input').val();
        let url = `/wl_admin/customize_website/customize_web_pages?action=activate_homepage_template&activated_template=${template}`;
        $.post(url, function(resp) {
            if(resp.status) {
                document.cookie = `website_features_status=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; domain=${window.location.hostname};`;
                $('#template_activation_button').data().active_template = getActiveHomepageTemplateTab();
                $('#template_activation_button').html(`<i class="fa fa-check-circle"></i> Theme ${$('#template_activation_button').data().active_template} Active On Homepage`).addClass('btn-success').removeClass('btn-warning').css('pointer-events', 'none');
                updateFeaturesVisibilityInMenuBasedOnStatus();
                generateAlert(true, `Successfully Activated Template ${template}`);
            }
            else {
                generateAlert(false, "Something went wrong, try again later!");
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
    } else if (mode === 4) {
        // Toggle template
        let template = getActiveHomepageTemplateTab();
        if (!$('#template_btn_grp').data('previous_active_button')) {
            // Retrieve the previous active button ID stored in data attributes
            $('#template_btn_grp').data('previous_active_button', template);
        }
        if ($('#v2_ui_save_icon').is(':visible')) {
            let user_confirmed = confirm("Unsaved changes detected. Leave without saving?");
            if (!user_confirmed) {
                template = $('#template_btn_grp').data('previous_active_button');
                 // Get the currently active button element based on the active homepage template tab
                const active_btn = $(`#template_${getActiveHomepageTemplateTab()}_btn`);     
                // Ensure the previous button is set as active
                $(`input[name="homepage_template_id"][value="${template}"]`).prop('checked', true).parent().addClass('active');
                let focus_out_events = new FocusEvent('focusout');
                active_btn.dispatchEvent(focus_out_events);
                return;
            } else {
                showHideSaveButton(false);
            }
        }
        $('#template_btn_grp').data('previous_active_button', template);
        let homepage_customization_data = null;
        let website_features_status = JSON.parse(getCookie('website_features_status'));
        if ('ft_allow_homepage_customization' in website_features_status) {
            homepage_customization_data = JSON.parse(website_features_status.ft_allow_homepage_customization);
        }
        hideShowpurchaseButtons();
        $("#purchase_select_option").html(`<svg style="height: 27px;" viewBox="0 0 64.00 64.00" xmlns="http://www.w3.org/2000/svg" stroke-width="3.4560000000000004" stroke="#ffffff" fill="none"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"><rect x="7.18" y="16.7" width="50.86" height="29.87"></rect><path d="M17.22,16.55a10,10,0,0,1-10,10.05"></path><path d="M17.51,46.57a10.05,10.05,0,0,0-10-10"></path><path d="M48.16,16.55A10.05,10.05,0,0,0,58.21,26.6"></path><path d="M48,46.57a10.05,10.05,0,0,1,10-10"></path><path d="M28.47,22.3H31c2.49,0,5.23.81,5.23,4.6,0,4.11-3.48,5.68-7.18,5.26a.21.21,0,0,0-.17.36L36.74,41" stroke-linecap="round"></path><line x1="39.24" y1="22.3" x2="30.45" y2="22.3" stroke-linecap="round"></line><line x1="28.59" y1="27.03" x2="39.3" y2="27.03" stroke-linecap="round"></line></g></svg> Buy 'Theme ${template}' To Activate`);
        $("#purchase_customization_button").html(`<svg style="height: 27px;" viewBox="0 0 64.00 64.00" xmlns="http://www.w3.org/2000/svg" stroke-width="3.4560000000000004" stroke="#ffffff" fill="none"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"><rect x="7.18" y="16.7" width="50.86" height="29.87"></rect><path d="M17.22,16.55a10,10,0,0,1-10,10.05"></path><path d="M17.51,46.57a10.05,10.05,0,0,0-10-10"></path><path d="M48.16,16.55A10.05,10.05,0,0,0,58.21,26.6"></path><path d="M48,46.57a10.05,10.05,0,0,1,10-10"></path><path d="M28.47,22.3H31c2.49,0,5.23.81,5.23,4.6,0,4.11-3.48,5.68-7.18,5.26a.21.21,0,0,0-.17.36L36.74,41" stroke-linecap="round"></path><line x1="39.24" y1="22.3" x2="30.45" y2="22.3" stroke-linecap="round"></line><line x1="28.59" y1="27.03" x2="39.3" y2="27.03" stroke-linecap="round"></line></g></svg> Buy Live Editor For Theme ${template}`);
        
        // Adjusts the minimum height of the container fluid to match the current template's height. This prevents additional space in other templates caused by setting the container fluid's minimum height to a value greater than the current template's height.
        if (template === '1') {
            document.querySelector("main div.container-fluid").style.minHeight = 'initial';
            document.querySelector("#gjs .gjs-editor").style.minHeight = 'initial';
            // Initialize template 1 if not already initialized
            if (!TEMPLATE_INITIALIZATION_STATE['1']) {
                initializeTemplate1();
            }
            // Re-enable template 1 tooltips
            resetMastheadDetails(true);
            // Do rest of the changes
            $('#template_1').show();
            $('#template_2').hide();
        } else {
            document.querySelector("main div.container-fluid").style.minHeight = 'initial';
            document.querySelector("#gjs .gjs-editor").style.minHeight = 'initial';
            if (homepage_customization_data && homepage_customization_data[1].includes(template)&& homepage_customization_data[2]) {
                $('#template_2_customizable_iframe').show();
                initializeGJEditor();
                $('#template_2_non_customizable_iframe').hide();
            } else {
                $('#template_2_customizable_iframe').hide();
                previewTemplate2Html();
                $('#template_2_non_customizable_iframe').show();
            }
            homepageTemplate2Utilities(1);
            // Disable template 1 tooltips
            $(".masthed_backgrounnd_color_capture input").tooltip('hide');
            // Do rest of the changes
            if (window.innerWidth > 992) {
                $('#template_2').show();
            }
            $('#template_1').hide();
        }
        if (homepage_customization_data && homepage_customization_data[1].includes(template)) {
            let activated_template = $('#template_activation_button').data().active_template;
            if(template === activated_template) {
                $('#template_activation_button').html(`<i class="fa fa-check-circle"></i> Theme ${template} Active On Homepage`).addClass('btn-success').removeClass('btn-warning').css('pointer-events', 'none');
            } else {
                $('#template_activation_button').html(`<i class="fa fa fa-floppy-o"></i> Activate Theme ${template} On Homepage`).addClass('btn-warning').removeClass('btn-success').css('pointer-events', 'auto');
            }
        }
    } else if (mode === 5) {
        // Getting the cards of courses.
        $.post(optional_arguments.url, optional_arguments.request_ds, function (resp) {
            if (resp.status) {
                // Hide the loader animation
                toggleLoadAnimation('off');
                let html_card_string = '';
                let course_data = resp.result.data.courses_data;
                for (let idx = 0; idx < course_data.length; idx++) {
                    html_card_string += `
                            <div class="col-3">
                            <div class="card card-select" style="height: 135px; cursor: pointer;" onclick="selectCard(this)" data-course_id=${course_data[idx][0]}>
                                <img src="${course_data[idx][9]}" style="height: 90px" />
                                <div class="card-section di-flex align-items-center">
                                    <div style="color: #282828; font-family: 'Poppins'; font-size: 16px; font-weight: 600; padding: 2px 5px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; text-overflow: ellipsis;" title="${course_data[idx][1]}">${course_data[idx][1]}</div>
                                </div>
                            </div>
                        </div>`
                }
                document.getElementById('course_card_idd').innerHTML = html_card_string;
            }
        });
    } else if (mode === 6) {
        // Update the courses data as per top 10 selected courses data.
        let courses_data_ids = [];
        $('.card-select-active').each((idx, node)=>{courses_data_ids.push($(node).data().course_id)});
        if (courses_data_ids.length <= 0) {
            $('#selection_message').css('color', 'red');
            setTimeout(() => {
                $('#selection_message').css('color', 'white')
            }, 2000);
            return;
        }
        gJeditor.Modal.close();
    } else if (mode === 7) {
        if (!confirm("Are you sure you want to remove all components from the editor template?")) {
            return;
        }
        // Hiding toolbar that is not hiding on clearing the complete content.
        // Clear all components
        gJeditor.DomComponents.clear();
        // Clear all CSS styles
        gJeditor.CssComposer.clear();
        // Hide toolbar items
        const toolbar_items = document.querySelector('.gjs-toolbar-items');
        if (toolbar_items) {
            toolbar_items.style.display = 'none';
        }
        showHideSaveButton(true);
        // Reset min height on empty canvas case
        document.querySelector("#gjs .gjs-editor").style.minHeight = 'auto';
    } 
}

function selectCard(node) {
    if ($('.card-select-active').length >= 10 && !$(node).hasClass('card-select-active')){
        generateAlert(false, "You can select only maximum of 10 courses.");
        return;
    }
    $(node).toggleClass('card-select-active');
    $('#update_list_btn_id').text(`Update Course List (${$('.card-select-active').length})`)
}

$(window).on('scroll',function() { 
    function isInViewPort(el) {
        let scroll = window.scrollY || window.pageYOffset;
        let boundsTop = el.getBoundingClientRect().top + scroll;
        let viewport = {
            top: scroll,
            bottom: scroll + window.innerHeight,
        };
        let bounds = {
            top: boundsTop,
            bottom: boundsTop + el.clientHeight,
        };
        return (bounds.bottom >= viewport.top && bounds.bottom <= viewport.bottom ) || ( bounds.top <= viewport.bottom && bounds.top >= viewport.top);
    }

    $('.description_data').each(function(_, val) {
        if (isInViewPort(val)) {
            // initialize textarea with trumbowyg if it is in viewport and not already initialized
            init_trumbowyg([`#${val.id}`], {'viewHTML': true});
        }
    });
});

function previewMastheadColorV2() {
    // Set the background color of master head tagline container.
    $("#v2_masthead_container > .col-12")
    .css('background', `linear-gradient(${$("#v2_masthead_container").find('input[name="masthead_background_shade1"]').val()}, ${$("#v2_masthead_container").find('input[name="masthead_background_shade2"]').val()})`)
    .css('background-clip', 'content-box');
}

function enableDisableMastheadBannerDetailsV2(checkbox_node, called_from_reset_flow=false) {
    /*
    Changes needed as per state of checkbox:
        1. Update masthead UI opacity and click functionality to give it a disabled/enabled feel.
        2. Add/Remove tooltip on container to show why click are not working it and how to enable.
    */
    let opacity;
    if (!checkbox_node.checked) {
        opacity = 0.65;
        // Disable click on master head tagline container.
        $("#v2_masthead_container")[0].style.pointerEvents = "none";
        // Update the checkbox tooltip message.
        $(checkbox_node).parent().attr('data-original-title', " Click to add left element in homepage ");
        // Hide color picker.
        $('#v2_masthead_container .masthed_backgrounnd_color_capture').hide();
    } else {
        opacity = 1;
        // Enable click on master head tagline container.
        $("#v2_masthead_container")[0].style.pointerEvents = "auto";
        // Update the checkbox tooltip message.
        $(checkbox_node).parent().attr('data-original-title', " Click to remove left element in homepage ");
        // Show color picker.
        $('#v2_masthead_container .masthed_backgrounnd_color_capture').show();
    }
    $("#v2_masthead_container").css({"opacity": opacity});
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip
    if (!called_from_reset_flow) {
        $(checkbox_node).parent().tooltip('hide').tooltip('show');
    }
}

function resetMastheadDetailsV2(json_data) {
    // Update masthead checkbox and its associated functionalities
    document.getElementById('v2_masthead_checkbox').checked = json_data.show_banner === '1';
    enableDisableMastheadBannerDetailsV2(document.getElementById('v2_masthead_checkbox'), true);
    // Tagline & Background changes
    document.getElementById('v2_masthead_tagline').innerText = json_data.tagline !== undefined ? json_data.tagline : `SAVE YOUR STUDY TIME UPTO 40%`;
    $("#v2_masthead_container").find('input[name="masthead_background_shade1"]').val(`#${json_data.background[0]}`);
    $("#v2_masthead_container").find('input[name="masthead_background_shade2"]').val(`#${json_data.background[1]}`);
    previewMastheadColorV2();
    $(".masthed_backgrounnd_color_capture").css({'opacity': 1});
}

function getBannerElementV2(id, title, descr, img, is_slider_case=false) {
    let title_html = '';
    // In slider case, we need editable title inside card, so updating and appending the title html accordingly.
    if (is_slider_case) {
        title_html = `<div class="our_services_title" onpaste="checkPasteOnlyText(event)" ondrop="return false;" id="${id}_title" contenteditable>${title}</div>`
    } else {
        title_html = `<div>
            <div class="v2_banner_title" id="${id}_title" contenteditable>${title}</div>
        </div>`;
    }
    let html = `
    ${!is_slider_case ? title_html : ''}
    <div class="card" style="padding: 9px;">
        <div class="form-group row mb-0">
            <div class="col-md-7 descr">
                ${is_slider_case ? title_html : ''}
                <textarea class="form-control description_data" name="${id}_descr" id="${id}_descr" required>${descr}</textarea>
            </div>
            <div class="col-md-5 text-center align-self-center" style="position: relative;">
                <div class="d-flex">
                    <!-- To show old existing file, or locally selected file yet to be uploaded -->
                    ${img === 'static/images/user_profile.png' ? '<div class="blank_img" style="width: 100%; background-color: #6c757d; height: 376px;"></div>' : ''}
                    <img class="img-responsive" style="max-width: 100%; max-height: 376px; margin: auto; display: ${img === 'static/images/user_profile.png' ? 'none' : 'block'}" src="${img}"/>
                    &nbsp;&nbsp;
                    <button class="btn btn-sm btn-warning v2_banner_change_image_btn" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to change image</button>
                    <!-- For new file -->
                    <input type="file" name="${id}_img" id="${id}_img" style="display: none; margin: auto; width: 200px;" onchange="showAddedImage(this);">
                </div>
            </div>
            <!-- Old file -->
            <input class="form-control" type="text" name="${id}_img" id="${id}_img" value="${img}" style="display: none">
        </div>
    </div>
    `;
    return html;
}
function checkPasteOnlyText(e) {
    e.preventDefault();
    const clipboard_data = e.clipboardData || window.clipboardData;
    const pasted_text = clipboard_data.getData('text/plain');
    const has_HTML = /<[a-z][\s\S]*>/i.test(pasted_text);
    if (has_HTML) {
        // Generate an alert if the pasted data is HTML content.
        generateAlert(false, "Please paste plain text instead of HTML.");
    } else {
        // If the pasted content is plain text, insert it without preserving any styles.
        let text = (e.originalEvent || e).clipboardData.getData('text/plain');
        document.execCommand('insertText', false, text);
    }
}

function updateHeaderFooterUI(element, color, called_from_reset_flow = false) {
    $(`#${element}_container`).css('background-color', color);
    $(`#${element}_container .activation_key`).css({'color': color, 'filter': 'invert(0.8)'});
    $(`input[name=${element}_color_palette]`).val(color);
    // Show 'SAVE' button.
    if (!called_from_reset_flow) {
        showHideSaveButton(true);
    }
}

function updateCustomUserUI(is_checked, called_from_reset_flow = false) {
    // Enable/Disable check on checkbox.
    $("#users_tests_container input[name='user_count_checkbox']").attr('checked', is_checked ? true : false);
    // Hide/Show user count shimmer.
    $("#users_tests_container .user_count_shimmer").css('display', is_checked ? 'none' : '');
    // Hide/Show select dropdown.
    $("#users_tests_container select[name='custom_user_count_percent_dropdown']").css('display', is_checked ? '' : 'none');
    // Update tooltip messages
    $("#users_tests_container input[name='user_count_checkbox']").attr('data-original-title', is_checked ? "Click to enable original count on homepage" : "Click to enter % of custom user's count");
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip.
    if (!called_from_reset_flow) {
        $("#users_tests_container input[name='user_count_checkbox']").tooltip('hide').tooltip('show');
    }
}

function showHideHomepageStats(called_from_reset_flow = false) {
    let is_checked = $('#homepage_stats_checkbox')[0].checked;
    // Enable/Disable check on checkbox.
    $("#users_tests_container input[name='homepage_stats_checkbox']").attr('checked', is_checked ? true : false);
    // Hide/Show homepage stats contain
    $("#stats_grid").css('opacity', is_checked ? '1' : '0.65');
    // opcity of the checkbox.
    $('#homepage_stats_checkbox').css('opacity', is_checked ? '1' : '0.65');
    // Disable/Enable the user count checkbox based on homepage stats checkbox
    $("input[name='user_count_checkbox']").prop('disabled', !is_checked);
    $("select.count_div").prop('disabled', !is_checked);
    // Update tooltip message
    $("#users_tests_container input[name='user_count_checkbox']").attr('data-original-title', is_checked ? "Click to enable original count on homepage" : "");
    $("#users_tests_container input[name='homepage_stats_checkbox']").parent().attr('data-original-title', is_checked ? "Click to hide the homepage stats" : "Click to show the homepage stats");
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip.
    if (!called_from_reset_flow) {
        $("#users_tests_container input[name='homepage_stats_checkbox']").parent().tooltip('show').tooltip('hide');
    }
}

function enableDisableActivationKey(is_checked, called_from_reset_flow = false) {
    // UI and tooltip text update.
    $("#header_container input[name='activation_key_checkbox']").prop('checked', is_checked ? true : false);
    $("#header_container .activation_key").css('opacity', is_checked ? '1' : '0.5');
    $("#header_container input[name='activation_key_checkbox']").attr('data-original-title', is_checked ? 'Click to hide "Activation Key"' : 'Click to show "Activation Key"');
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip.
    if (!called_from_reset_flow) {
        $("#header_container input[name='activation_key_checkbox']").tooltip('hide').tooltip('show');
    }
}

function showHideSaveButton(show) {
    if (!$('#purchase_select_option:visible').length && !$('#purchase_customization_button:visible').length) {
        // Show - Hide save button
        $('#v2_ui_save_icon').css({'display': show ? '' : 'none'});
    }
}

function saveHomePageDetails() {
    let v2_ui_save_icon = document.getElementById('v2_ui_save_icon');

    if (getActiveHomepageTemplateTab() === '1') {
        // Ensure that the last slide of 'Our Services' is valid before doing api calls.
        if (!isLastSlideValid()) {
            generateAlert(false, 'Last slide title or description is empty. Either remove it or fill completely to save the changes.', 5000);
            return;
        }
        if ($('#banner_img').val() !== '' && $('#banner_descr').val() === '') {
            generateAlert(false, 'About us description is empty. Fill it to save the changes.', 5000);
            return;
        }
        // Disabling "SAVE" button during API call.
        v2_ui_save_icon.disabled = true;
        Pace.track(function () {
            $.when(sendMastheadDetails(), sendBannerDetails(), sendSliderDetails(), sendColorDetails(), sendTitleDetails(), sendStatsBannerDetail())
            .done(() => {
                    // Hiding "SAVE" button after changes are saved.
                    showHideSaveButton(false);
                    // Setting 'disabled' to false here ensures that when we edit again after saving, the button will be enabled.
                    v2_ui_save_icon.disabled = false;
                    activeTemplate() === '1' ? generateAlert(true, "Changes saved!\u200E") : generateAlert(true, "Changes saved! These changes will not be reflected on homepage until 'Template 1' is not activated.\u200E", 5000);
            })
            .fail(() => {
                generateAlert(false, "Something went wrong");
            });
        });
    } else {
        // Disabling "SAVE" button during API call.
        v2_ui_save_icon.disabled = true;

        // const gJeditor = grapesjs.editors[0]; // Or your editor instance
        const iframe = gJeditor.Canvas.getFrameEl();
        let images_to_be_saved = [];
        if (iframe && iframe.contentDocument) {
            const images = iframe.contentDocument.querySelectorAll('img');
            images.forEach(img => {
                if (!images_to_be_saved.includes(img.src.split('/').pop())) {
                    images_to_be_saved.push(img.src.split('/').pop());
                }
            });
        } else {
            console.log('Canvas iframe not yet available.');
        }
        let data = {
            images: images_to_be_saved,
            comps_data: { comps: gJeditor.getComponents(),
                          style: gJeditor.getCss() }
        }

        Pace.track(function () {
            sendTitleDetails(2);
            let template = getActiveHomepageTemplateTab();
            let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=submit_template_json&template=${template}`;
            $.post(url, JSON.stringify(data), function(resp) {
                if(resp.status) {
                    showHideSaveButton(false);
                    // Setting 'disabled' to false here ensures that when we edit again after saving, the button will be enabled.
                    v2_ui_save_icon.disabled = false;
                    activeTemplate() === template ? generateAlert(true, "Changes saved!\u200E") : generateAlert(true, `Changes saved! These changes will not be reflected on homepage until 'Template ${template}' is not activated.\u200E`, 5000);
                }
                else {
                    generateAlert(false, "Something went wrong, try again later!");
                }
            }).fail(function() {
                generateAlert(false, "Something went wrong");
            });
        });
    }
}

function saveHomepageMetaData() {
    $('#homepage_meta_data_btn').prop('disabled', true);
    let form_data = {
        'homepage_meta_desc' : $('#homepage_meta_data').val()
    };
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_desc_meta_data";
    $.post(url, form_data).done(function(resp) {
        generateAlert(true, "Successfully Saved.");
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    }).always(() => {
        $('#homepage_meta_data_btn').prop('disabled', false);
        $('#meta_data_modal').modal('toggle');
    });
}


function paymentHandler(add_on, amount, template="") {
    let url = '/wl_admin/customize_website/customize_web_pages?action=payment_handler_for_template';
    $("#signupLoadingPayment").show();
    let formData = {
        'add_on': add_on,
        'amount': amount,
        'gateway_type': 'razor'                 // As documented in api.py as well, even for zero payment gateway should be razor
    }
    if (template) {
        formData['template'] = template
    }
    $.post(url, formData).done(function(resp) {
        if(resp.status) {
            $("#signupLoadingPayment").hide();
            var data = resp.result.data;
            var options = {
                'key': data.key,
                'amount': data.amount,
                'name': data.name,
                'description': data.description,
                'order_id': data.order_id,
                'prefill': {
                    'name': data.prefil.name,
                    'email': data.prefil.email,
                    'contact': data.prefil.phone
                },
                'handler': razorpay_response
            }
            var rzp1 = new Razorpay(options);
            rzp1.open();
        } else {
            alert("Error in razorpay pre-payment response");
        }
    }).fail(function() {
        alert("Error in razorpay pre-payment request");
    }).always(() => {
        $('#template_2_btn').addClass('active focus');
        $('#ajax_loading_base').hide();
    });
}

function razorpay_response(result) {
    $("#signupLoadingPayment").show();
    // Update backend with details received, to get it verified with razorpay server, and complete the transaction
    var url = '/wl_admin/customize_website/customize_web_pages?action=template_payment_success';
    var formData = {
        'order_id': result.razorpay_order_id,
        'payment_id': result.razorpay_payment_id,
        'signature': result.razorpay_signature
    }
    $.post(url, formData).done(function(resp) { 
        if(resp.status) {
            $("#signupLoadingPayment").hide();
            localStorage.setItem("template_2_or_customization_enabled", getActiveHomepageTemplateTab());
            $("#payment_success_modal").modal('toggle');
            // localStorage.setItem("payment_success_message", 'Purchased Successfully');
            document.cookie = `website_features_status=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; domain=${window.location.hostname};`;
            setTimeout(() => {
                window.location.reload();
            }, 2000);
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Error in razorpay post-payment request");
    }).always(() => {
        $('#template_2_btn').addClass('active focus');
        $("#signupLoadingPayment").hide();
    });
}

function initializeGJEditor() {
    function createLineUI(start_node, end_node, line_text, timeout=0, end_label='') {
        setTimeout(() => {
            const line = new LeaderLine(
                LeaderLine.pointAnchor(start_node, {x: '50%', y: '50%'}),
                end_node,
                {
                    startSocket: 'bottom',
                    startPlug: 'square',
                    endPlug: 'hand',
                    dash: {animation: true},
                    dropShadow: true,
                    gradient: true,
                    startLabel: LeaderLine.pathLabel(line_text, {
                        'fontWeight': 'bold',
                        'lineOffset': 40,
                        'textShadow': 'white 0px 0px 10px'
                    }),
                    endLabel: end_label
                }
            );
            // Hide the line when clicked anywhere else
            document.addEventListener("mousedown", () => {
                line.remove();
            });
            document.addEventListener("scroll", () => {
                line.remove();
            });
        }, timeout);
    }
    // iFrame and overall container needs to be resized so that scrolling doesn't happen.
    // If scrolling will happen, then line arrow UI gets broken and it wasn't getting fixed by using the re-rendering option.
    resetIframeHeightAdjusterInterval();
    iframeHeightAdjusterInterval();

    let settings_title = document.querySelector("span[title='Settings']");
    // We want show helper texts, when it gets created after user has converted text to link.
    document.querySelector('[title="Link"]').addEventListener('click', function() {
        setTimeout(() => {
            createLineUI(
                gJeditor.getSelected().view.$el[0],
                document.querySelector("span[title='Settings']"),
                'You can update the link URL from Settings',
                1000);
                // Trigger click event on settings
                settings_title.click();
        });
    });
    gJeditor.on('component:add', model => {
        // Component add event is also triggered when already saved element is rendered on canvas.
        // Therefore to distiguish, we only want show helper texts, when it gets created after user has dropped manually.
        if (BLOCK_DRAG_HAPPENED_BY_USER) {
            const model_name = model.getName();
            if (model_name === 'Container (Editable)') {
                $("span[title='Open Style Manager']").show();
                // As a quick hack, we have kept API based components to show after 2.5 seconds as API call can change the height of element.
                // However this logic needs to be changed to detect after API call is complete, and height has been updated.
                createLineUI(
                    model.getEl(),
                    document.querySelector("span[title='Open Style Manager']"),
                    'To customise UI, click on it and goto Style Manager',
                    2500,
                    'Style Manager');
            } else if (model_name === 'Link') {
                // Timeout has been set for 1000ms because the target icons are conditionally shown
                // and if we enable arrow before the target element is present, then arrow UI will look broken.
                createLineUI(
                    model.getEl(),
                    document.querySelector("span[title='Settings']"),
                    'You can update the link URL from Settings',
                    1000);
                    settings_title.click();
            } else if (model_name === 'Map') {  // Show arrow to settings if Map is selected
                createLineUI(
                    model.getEl(),
                    document.querySelector("span[title='Settings']"),
                    'You can update the Address from Settings',
                    1000);
                    settings_title.click();
            } else if (model_name === 'Video') {    // Show arrow to settings if Video is selected
                createLineUI(
                    model.getEl(),
                    document.querySelector("span[title='Settings']"),
                    'You can update the Video URL from Settings',
                    1000);
                    settings_title.click();
            } else {
                $("span[title='Open Style Manager']").show();
                // Instead of doing "model_name" check of "Text", we have done using innerHTML in order to distinguish our "Text" node form the basic component
                // We don't want to show text for our "Text" node because they are so high in quantity that UI looks very crowded.
                if (model.attributes.type === 'text') {
                    // Timeout has been set for 1000ms because the target icons are conditionally shown
                    // and if we enable arrow before the target element is present, then arrow UI will look broken.
                    createLineUI(
                        model.getEl(),
                        document.querySelector("span[title='Open Style Manager']"),
                        'To customise UI, click on it and goto Style Manager',
                        1000,
                        'Style Manager');
                }
            }
            
            if (model_name === 'Lead Form Card (Editable)') {
                gJeditor.Modal.open({
                    title: `<div style="font-size: 18px; font-weight: 600; margin-left: 12px; text-align: center;">Lead Form</div>`,
                    content: `<div style="overflow-y: auto; max-height: 500px;" id="eg_lead_form_modal_content">
                                <div class="all_form_fields">
                                    <div class="d-flex justify-content-between align-items-center">
                                        <p class="msg_info mb-0">Note: This form will be displayed only to logged-out users.</p>
                                        <div class="d-flex align-items-center" id="login_case_check_container">
                                            <label for="login_case" style="margin-right: 8px; margin-bottom: 0px;">Show Form on Login</label>
                                            <input type="checkbox" id="login_case" name="login_case" value="Lead Form on Login">
                                        </div>
                                    </div>
                                    <div class="row justify-content-center ml-0 mr-0" style="margin-top: 16px; border: 1px white solid;">
                                        <form class="col-12" id="lead_form">
                                            <div class="mb-2 mt-3">
                                                <div class="row justify-content-center">
                                                    <div class="col-11 pr-0">
                                                        <div>
                                                            <label class="form_label">Name<span class="eg_gjs_text_red">*</span></label>
                                                            <input placeholder="Enter name" name="name" required="" type="text" class="form-control" style="cursor: not-allowed;" disabled/>
                                                        </div>
                                                    </div>
                                                    <div class="col-1 trash_container"></div>
                                                </div>
                                            </div>
                                            <div class="mb-2 mt-3" id="email_field">
                                                <div class="row justify-content-center">
                                                    <div class="col-11 pr-0">
                                                        <div class="row col-4 mb-2 align-items-center justify-content-between enable_field">
                                                            <label class="form_label">Email<span class="eg_gjs_text_red">*</span></label>
                                                            <div class="d-flex">
                                                                <label class="switch-sm switch-label switch-pill switch-primary mb-0 ml-5 email_switch">
                                                                    <input class="switch-input" type="checkbox" name="email_field" onchange="showHideEmailField()">
                                                                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                                                                </label>
                                                                <div class="small ml-2 email_switch">Show/Hide</div>
                                                            </div>
                                                        </div>
                                                        <input placeholder="Enter email" name="email" type="email" class="form-control eg_email_input" required style="cursor: not-allowed; display: none;" disabled/>
                                                        <small class="eg_email_error" style="color: red; display: none;">Invalid email format</small>
                                                    </div>
                                                    <div class="col-1 trash_container"></div>
                                                </div>
                                            </div>
                                            <div class="mb-2 mt-3" id="phone_field">
                                                <div class="row justify-content-center">
                                                    <div class="col-11 pr-0">
                                                        <div class="row col-4 mb-2 align-items-center justify-content-between enable_field">
                                                            <label class="form_label">Phone<span class="eg_gjs_text_red">*</span></label>
                                                            <div class="d-flex"> 
                                                                <label class="switch-sm switch-label switch-pill switch-primary mb-0 ml-5 phone_switch">
                                                                    <input class="switch-input" type="checkbox" name="phone_field" onchange="showHidePhoneField()">
                                                                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                                                                </label>
                                                                <div class="small ml-2 phone_switch">Show/Hide</div>
                                                            </div>
                                                        </div>
                                                        <input id="eg_phone_no" placeholder="Enter phone number" name="phone" type="tel" required class="form-control" style="cursor: not-allowed; display: none; width: 100%;" disabled/>
                                                    </div>
                                                    <div class="col-1 trash_container"></div>
                                                </div>
                                            </div>
                                            <br />
                                        </form>
                                    </div>
                                </div>
                                <div class="mt-2">
                                    <div id="form_custom_fields">
                                    </div>
                                </div>
                                <div class="text-center">
                                    <button id="add_fields_btn" type="button" class="btn btn-warning my-2" onclick="addMoreFields(this)">Add more fields</button>
                                    <button id="update_form_btn_id" type="button" class="btn btn-success my-2" style="color: white;" onclick=addForm()>Submit</button>
                                </div>
                            </div>`
                });
                gJeditor.on('modal:close', props => {
                    const lead_form_modal_content = document.querySelector('.gjs-mdl-content #eg_lead_form_modal_content');
                    // Exit if it's not the Lead Form modal
                    if (!lead_form_modal_content) return;

                    let form_content = $('.all_form_fields').html();
                    $('#lead_form input').prop('disabled', false).css('cursor', 'text');
                    $('#lead_form select').prop('disabled', false).css('cursor', 'pointer');
                    $('#lead_form .trash_container').remove();
                    $('#lead_form').parent().css('border', 'none');
                    $('#lead_form button').parent().show();
                    $('.trash_icon').hide();
                    $('.email_switch').css('display','none');
                    $('.phone_switch').css('display','none');
                    $('.msg_info').css('display','none');
                    if(!($('input[name="email_field"]').first().is(":checked"))) {
                        $('#email_field').remove();
                    }
                    if(!($('input[name="phone_field"]').first().is(":checked"))) {
                        $('#phone_field').remove();
                    }
                    $('.enable_field').removeClass('mb-2');
                    // Handle hidden field value for login case
                    let login_case_checkbox = document.getElementById("login_case");
                    if (login_case_checkbox && login_case_checkbox.checked) {
                        // If checked, make sure hidden input exists inside the form
                        if ($('#lead_form input[name="login_case_hidden"]').length === 0) {
                            $('#lead_form').append('<input id="eg_hidden_input_field" type="hidden" name="login_case_hidden">');
                        }
                    }
                    // Remove login_case container after close
                    if ($('#login_case_check_container').length) {
                        $('#login_case_check_container').remove();
                    }
                    // Find and update the GrapesJS component
                    let form_component = gJeditor.getWrapper().find('#eg_gjs_form_content_container')[0];
                    if (form_component) {
                        // Update the component content
                        form_component.components(form_content);
                        // Save the changes in GrapesJS
                        gJeditor.store();
                    }
                    // Update the iframe content
                    let iframe = document.querySelector("#gjs iframe");
                    if (iframe) {
                        let iframe_document = iframe.contentDocument || iframe.contentWindow.document;
                        let form_container = iframe_document.getElementById('eg_gjs_form_content_container');
                        if (form_container) {
                        form_container.innerHTML = form_content;
                        form_container.innerHTML = form_content;
                            form_container.innerHTML = form_content;
                        }
                    }
                });
            }

            if (['Video Courses (Editable)', 'Live Courses (Editable)', 'E-Library (Editable)'].includes(model_name)) {
                let page_id = -1;
                // Live Course
                let lcco_request_ds = {
                    'action': 'get_existing_courses',
                    'page_id': page_id,
                    'get_active_only': true
                }
                let lcco_url = "/wl_admin/live_classes";
                // Video Course
                let vcco_request_ds = {
                    'action': 'get_existing_courses',
                    'page_id': page_id,
                    'get_active_only': true
                }
                let vcco_url = "/wl_admin/packages/video_course_packages";
                // E-Library
                let ebco_request_ds = {
                    'action': 'get_existing_courses',
                    'page_id': page_id,
                    'get_active_only': true
                }
                let ebco_url = "/wl_admin/packages/e_library_packages";
                ['Video Courses (Editable)'].includes(model_name) ? homepageTemplate2Utilities(5, {"url":vcco_url, "request_ds":vcco_request_ds}) : '';
                ['Live Courses (Editable)'].includes(model_name) ? homepageTemplate2Utilities(5, {"url":lcco_url, "request_ds":lcco_request_ds}) : '';
                ['E-Library (Editable)'].includes(model_name) ? homepageTemplate2Utilities(5, {"url":ebco_url, "request_ds":ebco_request_ds}) : '';
                // Open Modal
                gJeditor.on('modal:open', props => {
                    $('body').css('overflow', 'hidden');
                    let course_modal_heading = document.getElementById('course_modal_heading');
                    if (course_modal_heading) {
                        toggleLoadAnimation('on')
                    }
                });
                gJeditor.Modal.open({
                    title: `<div style="text-align: center; font-size: 18px; font-weight: 600;" id="course_modal_heading">Select Any 10 Course</div>`,
                    content: ` 
                        <div class="container text-center">
                            <div id="selection_message" clas="text-white">*To update your preferences select at least one course. If no courses are chosen, then latest updated courses are visible.</div>
                            <div id="course_card_idd" class="row text-center pt-2" style="overflow-y: auto; max-height: 500px; min-height: 480px;" data-model_name="${model_name}"></div>
                            <button id="update_list_btn_id" type="button" class="btn my-2" style="background-color: #F53838; color: white;" onclick="homepageTemplate2Utilities(6)">Update Course List</button>
                        </div>`
                });
                let course_key = {
                    'Video Courses (Editable)': 'video_course_id',
                    'Live Courses (Editable)': 'live_class_course_id',
                    'E-Library (Editable)': 'ebook_id'
                }
                gJeditor.on('modal:close', props => {
                    $('body').css('overflow', 'auto');
                    let courses_data_ids = []
                    $('.card-select-active').each((idx, node)=>{
                        courses_data_ids.push(parseInt($(node).data().course_id));
                    });
                    // After closing modal scripts of all elements are coming so adding condtion "$('#course_card_idd').data().model_name === model_name" to take only those script which is to be updated.
                    if (courses_data_ids.length > 0 && $('#course_card_idd').data().model_name === model_name) {
                        let script_tag_old = model.getEl().querySelector(".courses_script");
                        let script_tag_new = document.createElement("script");
                        courses_data_ids = JSON.stringify(courses_data_ids)
                        let form_data_string = `form_data.append('${course_key[model_name]}', JSON.stringify(${courses_data_ids}));`;
                        let indexToUpdate = script_tag_old.innerHTML.indexOf('new FormData()');
                        let charArray = script_tag_old.innerHTML.split('');
                        charArray.splice(indexToUpdate + 'new FormData();'.length, 0, '\n' + form_data_string);
                        const script_text = document.createTextNode(charArray.join(''));
                        model.attributes.components.models[3].attributes.content = charArray.join('');
                        script_tag_new.appendChild(script_text);
                        script_tag_old.parentNode.replaceChild(script_tag_new, script_tag_old);
                        $('.card-select-active').each((idx, node)=>{
                            // Removing active class to unselect all cards.
                            $(node).removeClass('card-select-active');
                        });
                    }
                });
            }
        }
    });
    // Remove a previously registered event listener for the 'block:drag:start' event
    gJeditor.off('block:drag:start');
    gJeditor.on('block:drag:start', (block) => {
        BLOCK_DRAG_HAPPENED_BY_USER = true;
        BLOCK_EXPLORE_ALL_PRODUCT_DRAG = true;
        // Check if homepage component is alreday exists
        isComponentAlreadyExistCanvas(block);
    });
    gJeditor.on('block:drag', () => {
        handleDragAutoScroll();
    });

    gJeditor.on('component:drag', () => {
        // Start auto scroll when drag canvas component from one place to another place.
        handleDragAutoScroll();
    });

    // Remove a previously registered event listener for the 'component:update' event.
    gJeditor.off('component:update');

    // Event listener for showing save button on updating components.
    gJeditor.on('component:update', (model) => {
        // This ensures that unnecessary updates are avoided when the video URL is embedded
        if(isKnownEmbeddableURL(model.changed.src)) return;
        showHideSaveButton(true);
        let get_selected_component = gJeditor.getSelected();
        if (get_selected_component) {
            $(`[title="Settings"]`).toggle(['link', 'map', 'video'].includes(get_selected_component.attributes.type))
            // Update image style to ensure horizontal centering by setting display property to 'block'
            if (get_selected_component.attributes.type === 'image') {
                // Ensure the component's style object exists
                const style = get_selected_component.getStyle() || {};
                // Update the display property to block
                style.display = 'block';
                // Apply the updated style back to the component
                get_selected_component.setStyle(style);
                let img_src = get_selected_component.attributes.src
                if (img_src.startsWith("data:image/") && img_src.includes("base64,")) {
                    // getting current time to make image name unique
                    const now = new Date();
                    const timestamp = now.getFullYear().toString() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0') + String(now.getSeconds()).padStart(2, '0');
                    const size_in_kB = getBase64ImageSizeKB(img_src);
                    if (size_in_kB / 1024 > 5) {
                        // compress if over 5MB
                        compressBase64Image(img_src).then(compressed_base_64 => {
                            const compressed_blob = base64ToBlob(compressed_base_64, 'image/jpeg');
                            const form_data = new FormData();
                            form_data.append("binary_image_file", compressed_blob, `homepage_image_${timestamp}.jpg`);
                            convertImageToUrlAndAddToAssets(form_data, timestamp);
                        });
                    } else {
                        // If under 5MB, upload directly
                        const form_data = new FormData();
                        form_data.append("binary_image_file", base64ToBlob(img_src), `homepage_image_${timestamp}.png`);
                        convertImageToUrlAndAddToAssets(form_data, timestamp);
                    }
                }
            }

            if (get_selected_component.attributes.type !== 'video' && get_selected_component.attributes.type !== 'map' && get_selected_component.attributes.type !== 'link') {
                // Open Style manager
                $(`span[title='Open Style Manager']`).click();
            }
            let style_manager_button = $(`.fa-paint-brush`);
            if (get_selected_component.attributes.classes.toJSON().includes('hide_style_manager')) {
                style_manager_button.hide();
            } else {
                style_manager_button.show();
            }
            if (get_selected_component.get('type') === 'custom-code') {
                // setTimeout is used because the custom prompt appears slowly, causing the message to not update immediately.
                setTimeout(()=> {
                    $('.gjs-mdl-title').html(`Insert your code <small>(Please use only inline or internal CSS for styling. Don't use Bootstrap classes or any JavaScript code.)</small>`);
                })
            }
        }
    });

    // Stop the visibilty of custom code prompt on double click. 
    gJeditor.DomComponents.addType('custom-code', {
        model: {
            defaults: {
                customCode: '',
            },
        },
        view: {
            events: {
                dblclick: function (e) {
                    e.preventDefault(); // Prevents the default action
                    e.stopPropagation(); // Stops the event from propagating further
                },
            },
        },
    });

    // Event for copy components
    gJeditor.on('component:clone', (model) => {
        setTimeout(() => {
            if (model.attributes.type === 'link') {
                $(`[title="Settings"]`).show();
                createLineUI(
                    gJeditor.getSelected().view.$el[0].nextSibling,
                    document.querySelector("span[title='Settings']"),
                    'You can update the link URL from Settings by selecting this component',
                    1000);
            }
        });
    })
    // Event listener for showing save button on dragging the components onto the canvas.
    gJeditor.on('block:drag:stop', () => {
        BLOCK_DRAG_HAPPENED_BY_USER = false;
        showHideSaveButton(true);
    });

    // Add double up arrow to reach the parent tag
    gJeditor.on('component:selected', component => {
        const toolbar_items = document.querySelector('.gjs-toolbar-items');
        if (toolbar_items) {
            toolbar_items.style.display = 'block';
        }
        if (component.get('tagName') !== 'body') {
            if (!component.get('toolbar')) {
              component.set('toolbar', []); // Ensure toolbar is initialized
            }
            const toolbar = component.get('toolbar');
            // Prevent duplicate buttons
            if (!toolbar.find(btn => btn.command === 'select-top-level-parent')) {
              toolbar.push({
                attributes: { 
                    class: 'gjs-toolbar-item fa fa-angle-double-up parent_selector',
                    style: "font-size:15px",
                    command: 'select-top-level-parent', // Command to trigger
                    'data-tooltip': 'select-top-level-parent'
                },
                command: 'select-top-level-parent', // Command to trigger
              });
              component.set('toolbar', toolbar); // Update toolbar
            }
        }
    });


    gJeditor.Commands.add('select-top-level-parent', {
        run(editor) {
            const selected = editor.getSelected();
        
            if (selected) {
              let current = selected;
        
              // Traverse upwards to find the wrapper (body)
              while (current.parent()) {
                if (current.parent().is('wrapper')) {
                  break;
                }
                current = current.parent();
              }
        
              // Now, current should be the first-level child of the wrapper
              const parent = current.parent();
              if (parent && parent.is('wrapper')) {
                editor.select(current);
                // Select the target node (the element you're observing)
                const targetNode = document.querySelector('.gjs-toolbar-items');

                // Set up the observer options
                const config = { 
                childList: true,   // Observe the addition/removal of child elements
                subtree: true      // Observe all descendants of the target node
                };

                // Callback function to run when mutations are observed
                const callback = (mutationsList, observer) => {
                    for (let mutation of mutationsList) {
                        if (mutation.type === 'childList') {
                        // Check if the added nodes contain the class 'gjs-toolbar-item__custom-code'
                        
                        mutation.addedNodes.forEach(node => {
                            if (node.nodeType === 1 && node.classList.contains('gjs-toolbar-item__custom-code')) {
                                if (document.querySelector('.parent_selector')) {
                                    document.querySelector('.parent_selector').remove();
                                    let component_width = parseInt(parent.getStyle().width || window.getComputedStyle(parent.getEl()).width, 10);
                                    let toolbar_left_postion_to_be = component_width - document.querySelector('.gjs-toolbar').clientWidth;
                                    document.querySelector('.gjs-toolbar').style.left = `${toolbar_left_postion_to_be}px`;
                                }
                            }
                        });
                        }
                    }
                };

                // Create a MutationObserver instance and pass the callback
                const observer = new MutationObserver(callback);

                // Start observing the target node for configured mutations
                observer.observe(targetNode, config)
              }
            }
          },
    }); 

    // Optional: Handle the situation where a new asset is added, close the modal
    gJeditor.on('asset:add', (asset) => {
        const selected = gJeditor.getSelected();
        // Ensure an image component is selected before setting the asset
        if (selected && selected.is('image')) {
            selected.set('src', asset.get('src'));
            gJeditor.Modal.close();
        }
    });

    gJeditor.on('asset:open', () => {
        // Get the asset manager instance
        const am = gJeditor.AssetManager;
        // Access the list of assets in the asset manager
        const asset_list = am.getAll();
        // Add a single-click event listener to each asset
        asset_list.forEach((asset) => {
            const el = asset.view.el;
            if (el) {
                el.onclick = () => {
                    const selected = gJeditor.getSelected();
                    // Set the image source to the selected component
                    if (selected && selected.is('image')) {
                        selected.set('src', asset.get('src'));
                        gJeditor.Modal.close();
                    }
                };
            }
        });
    });

    // Update fullscreen state when commands are run/stop
    gJeditor.on('run:fullscreen', () => {
        IS_FULL_SCREEN_ENABLED = true;
        // Adjust editor's min-height when fullscreen is triggered
        document.querySelector("#gjs .gjs-editor").style.minHeight = 'auto';
        // If an interval already exists, clear it
        resetIframeHeightAdjusterInterval();
    });

    gJeditor.on('stop:fullscreen', () => {
        IS_FULL_SCREEN_ENABLED = false;
        // Clear the existing interval to avoid duplication
        resetIframeHeightAdjusterInterval();
        // Start a new interval
        iframeHeightAdjusterInterval();
    });

    gJeditor.on("component:resize", function(model) {
        let get_selected_component = gJeditor.getSelected();
        if(get_selected_component.attributes.type === 'image' || get_selected_component.attributes.type === 'video' || get_selected_component.attributes.type === 'map') {
            // Convert actual width of an elements in percentage
            convertWidthInPercentage(get_selected_component);
        }
    });

    if (getCookie('lang') === '15') {
        const iframe = document.querySelector("#gjs iframe");
        if (iframe && iframe.contentDocument) {
            // Get <html> inside iframe
            const iframe_html = iframe.contentDocument.documentElement;
            // Set dir="rtl"
            iframe_html.setAttribute("dir", "rtl");
        }
        $('#template_2_customizable_iframe .gjs-cv-canvas-bg').css({'right': '0', 'left': 'unset'});
        $('.gjs-pn-commands, .gjs-pn-views, .gjs-pn-views-container').css({'right': 'unset', 'left': '0'});
        $('.gjs-pn-options').css({'left' : 'var(--gjs-left-width', 'right': 'unset'});
        $('.gjs-pn-buttons').css({'display':'flex', 'flex-direction':'row-reverse'});
    }

    // $('#template_2_non_customizable_iframe').hide();
    hideShowpurchaseButtons();
}

function convertImageToUrlAndAddToAssets(form_data, timestamp) {
    // This is converting images into URLs and adding them to the GrapesJS asset manager
    const template = getActiveHomepageTemplateTab();
    if (template !== '1') {
        const url = `/wl_admin/customize_website/customize_web_pages?action=image_upload&template=${template}`;
        fetch(url, {
            method: "POST",
            body: form_data
        })
        .then(resp => resp.json())
        .then(resp => {
            if (resp.status) {
                const image_url = resp.result.data;
                gJeditor.AssetManager.add(image_url);
            } else {
                console.error(`Image upload failed at ${timestamp}`);
            }
        })
        .catch(error => {
            console.error('Upload error:', error);
        });
    }
}

function compressBase64Image(base_64_string) {
    // base_64_string - The base64-encoded image string.
    return new Promise((resolve, reject) => {
        const img = new Image();
        // Resize only if the image width exceeds 1920px, since our banner dimensions are typically 1920×300.
        const max_width = 1920;
        // Compression quality (between 0 and 1). Lower means more compression.
        const quality = 0.9;
        // When the image is successfully loaded
        img.onload = function () {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            // Resize proportionally if the image is wider than max_width
            if (width > max_width) {
                height = height * (max_width / width);
                width = max_width;
            }
            // Set the canvas dimensions to the resized values
            canvas.width = width;
            canvas.height = height;
            // Draw the original image into the canvas with the new dimension
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            // Get the compressed base64 image in JPEG format with specified quality
            const compressed_base_64 = canvas.toDataURL('image/jpeg', quality);
            // Resolve the promise with the compressed base64 string
            resolve(compressed_base_64);
        };
        // Handle image load error
        img.onerror = function (err) {
            reject(err);
        };
        // Start loading the image
        img.src = base_64_string;
    });
}

function getBase64ImageSizeKB(base_64_string) {
    // Get Image size in KB
    let base_64_length = base_64_string.length - (base_64_string.indexOf(',') + 1);
    let padding = (base_64_string.charAt(base_64_string.length - 2) === '=') ? 2 : (base_64_string.charAt(base_64_string.length - 1) === '=') ? 1 : 0;
    let in_bytes = (base_64_length * 3 / 4) - padding;
    return in_bytes / 1024;
}

function showHideEmailField() {
    if(($('input[name="email_field"]').first().is(":checked"))) {
        $('input[name="email"]').show();
    } else {
        $('input[name="email"]').hide();
    }
}

function showHidePhoneField() {
    if($('input[name="phone_field"]').first().is(":checked")) {
        $('input[name="phone"]').show();
    } else {
        $('input[name="phone"]').hide();
    }
}

function addForm() {
    if ($('.field_name').length > 0) {
        if ($('.field_name').val().trim() !== '') {
            if($('.field_type_dropdown option:selected').val() == 'dropdown' && $('.dropdown_value_field select').val().length == 0){
                alert('Please select a value for the dropdown field');
                return;
            }
            if(!confirm("You have 1 unsaved field, proceed without saving.")) {
                console.log('Form added');
                return;
            };
        }
    }
    $('.email_switch').css('display','none');
    $('.phone_switch').css('display','none');
    $('.msg_info').css('display','none');
    if(!($('input[name="email_field"]').first().is(":checked"))) {
        $('#email_field').remove();
    }
    if(!($('input[name="phone_field"]').first().is(":checked"))) {
        $('#phone_field').remove();
    }
    $('#lead_form input').prop('disabled', false).css('cursor', 'text');
    $('#lead_form select').prop('disabled', false).css('cursor', 'pointer');
    $('#form_custom_fields').html('');
    gJeditor.Modal.close();
}

function addMoreFields(btn) {
    $(btn).hide();
    let html = `
                <div class="border container-fluid mb-2 custom_field">
                    <div class="form-group row mt-3" style="margin-bottom:0px !important;">
                        <label class="col-md-2 col-form-label" for="text-input">Field Name</label>
                        <div class="col-md-7">
                            <input type="text" class="form-control field_name" required>
                            <div class="small field_name_help_text mt-1">It will be reflected as placeholder in leads form.</div>
                        </div>
                        <div class="col-md-2 text-center field_col">
                            <div class="field_label">
                                <label class="switch-sm switch-label switch-pill switch-primary">
                                    <input class="switch-input" type="checkbox">
                                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                                </label>
                            </div>
                            <input type="text" id="field_required" hidden>
                            <div class="small">Required</div>
                        </div> 
                    </div>
                    <div class="form-group row mt-3" id="field_type">
                        <label class="col-md-2 col-form-label" for="text-input">Field Type</label>
                        <div class="col-md-7">
                            <select class="form-control field_type_dropdown" onchange="createDropdownValueField($(this).parent().parent().parent())">
                                <option value="text">Text</option>
                                <option value="dropdown">Dropdown</option>
                            </select>
                        </div>
                    </div>
                    <div" class="dropdown_values mt-2"></div>
                    <div class="text-center mb-2 mt-2" id="field_add_remove_buttons">
                        <button type="button" class="btn btn-sm btn-primary" onclick="addCustomField($(this).parent().parent())">Add Field</button>
                        <button type="button" class="btn btn-sm btn-danger" onclick="resetCustomField($(this).parent().parent())">Reset Field</button>
                    </div>
                </div>`;
    $('#form_custom_fields').html(html);
}

function addCustomField(parent_element) {
    if(parent_element.find('.field_name').val().trim() == '') {
        generateAlert(false, "Fields can not be empty");
        return;
    }
    if(parent_element.find('.field_type_dropdown option:selected').val() == 'dropdown' && $('.dropdown_value_field select').val().length == 0) {
        generateAlert(false, "Option fields can not be empty");
        return;
    }
    let input_label = parent_element.find('.field_name').val();
    let input_field_required = parent_element.find(`input.switch-input`)[0].checked;
    let label_with_field_required =  input_field_required ? `${input_label}*`: input_label
    let selected_field_type = parent_element.find('.field_type_dropdown option:selected').val();
    let form_br_tag = $('#lead_form br')[0];
    let custom_field_html = "";
    if (selected_field_type === 'dropdown') {
        let options_list = $('.dropdown_value_field select').val();
        // Sanitize the input label to create a valid 'name' attribute by replacing spaces with underscores
        const sanitized_name = input_label.toLowerCase().replace(/\s+/g, '_');      
        custom_field_html = `
                            <div class="mb-2 mt-3 customized_field">
                                <div class="row align-items-center justify-content-center">
                                    <div class="col-11 pr-0">
                                        <label class="form_label">${input_label.charAt(0).toUpperCase() + input_label.slice(1).toLowerCase()} <span class="eg_gjs_text_red">${input_field_required ? '*' : ''}</span></label>
                                        <select name="${sanitized_name}" class="form-control" style=" cursor: not-allowed; appearance: auto;" ${input_field_required ? 'required': ''} disabled>
                                            <option value="" selected disabled>Select ${input_label}</option>
                                        </select>
                                    </div>
                                    <div class="col-1 trash_container" style="padding-top: 18px">
                                        <button class="btn btn-sm btn-danger my-auto trash_icon" title="Delete Added Field" type="button" style="border-radius: 50%; width:70%;" onclick="removeAddedCustomField($(this).parent().parent())">
                                            <i class="fa fa-trash" aria-hidden="true"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>
                            `
        $(form_br_tag).before(custom_field_html);
        options_list.forEach(option => {
            $(`select[name="${sanitized_name}"]`).append(`<option value="${option}">${option}</option>`);
        });
        $('.dropdown_value_field select').html('');
    } else if(selected_field_type==='text') {
        custom_field_html = `
                            <div class="mb-2 mt-3 customized_field">
                                <div class="row align-items-center justify-content-center">
                                    <div class="col-11 pr-0">
                                        <div>
                                            <label class="form_label">${input_label.charAt(0).toUpperCase() + input_label.slice(1).toLowerCase()}<span class="eg_gjs_text_red">${input_field_required ? '*' : ''}</span></label>
                                            <input placeholder="Enter ${input_label}" name="${input_label.toLowerCase()}" type="text" class="form-control" style=" cursor: not-allowed;" ${input_field_required ? 'required': ''} disabled/>
                                        </div>
                                    </div>
                                     <div class="col-1 trash_container" style="padding-top: 18px">
                                        <button class="btn btn-sm btn-danger my-auto trash_icon" title="Delete Added Field" type="button" style="border-radius: 50%; width: 70%;" onclick="removeAddedCustomField($(this).parent().parent())">
                                            <i class="fa fa-trash" aria-hidden="true"></i>
                                        </button>
                                    </div>
                                </div>
                            </div>`
        $(form_br_tag).before(custom_field_html);
    }
    parent_element.find('.field_name').val('');
}

function resetCustomField(parent_element) {
    parent_element.find('.field_name').val("");
    parent_element.find(`input.switch-input`).prop('checked', false);
    $('.field_type_dropdown').val('');
    $('.dropdown_value_field select').html('');
    $(`.dropdown_values`).hide();
}

function removeAddedCustomField(parent_element) {
    $(parent_element).remove();
}

function createDropdownValueField(parent_element) {
    let field_type = parent_element.find('select').val().toLowerCase().split(' ').join('_');
    if (field_type === 'dropdown') {
        let html = `
                <div class="form-group row dropdown_value_field">
                    <label class="col-md-2 col-form-label" for="text-input">Enter Dropdown Options </label>
                    <div class="col-md-7" style="color: #2f353a;">
                        <select class="form-control" type="text" name="dropdown_option_field" required></select>
                    </div>
                </div>`;
        $(`.dropdown_values`).show();
        $('.dropdown_values').html(html);
        initializeSelect2($(`select[name="dropdown_option_field"]`));
    } else {
        $(`.dropdown_values`).hide();
    }
}

function initializeSelect2(element) {
    element.select2({               // Initialize Select2
        tags: true,
        tokenSeparators: [','],
        multiple: true,
    });
}


function convertWidthInPercentage(selected_element) {
    const element = selected_element.view && selected_element.view.el;
    if (element) {
        const parent = element.parentElement;
        if (parent) {
            // Get the actual width of the element and its parent
            const element_width = element.offsetWidth;
            const parent_width = parent.offsetWidth;
            // Calculate the percentage width
            const percentage_width = (element_width / parent_width) * 100;
             // Get the current styles before applying new ones
             const store_current_styles = selected_element.getStyle();
            // Apply styles to the selected component
            selected_element.setStyle({
                ...store_current_styles,
                "width": `${percentage_width}%`,
                "height": `${element.offsetHeight}px`,
                "max-width": "100%",
                "max-height": "100%",
            });
        }
    }
}

function base64ToBlob(base64Data, content_type = '') {
    // Strip off the data URL prefix if present
    const matches = base64Data.match(/^data:(.*?);base64,(.*)$/);
    let actual_data = base64Data;
    if (matches) {
      content_type = matches[1];
      actual_data = matches[2];
    }
  
    const byte_characters = atob(actual_data);
    const byte_arrays = [];
    const sliceSize = 512;
  
    for (let offset = 0; offset < byte_characters.length; offset += sliceSize) {
      const slice = byte_characters.slice(offset, offset + sliceSize);
      const byte_numbers = new Array(slice.length);
      for (let i = 0; i < slice.length; i++) {
        byte_numbers[i] = slice.charCodeAt(i);
      }
      byte_arrays.push(new Uint8Array(byte_numbers));
    }
  
    return new Blob(byte_arrays, { type: content_type });
}


function iframeHeightAdjusterInterval() {
    const editor_iframe_node = document.querySelector("#gjs iframe");
    IFRAME_HEIGHT_ADJUSTER_INTERVAL = setInterval(() => {
        const total_content_height = editor_iframe_node.contentWindow.document.body.offsetHeight;
        document.querySelector("#gjs .gjs-editor").style.minHeight = total_content_height + 'px';
        // Adding more 105px to make inner page non-scrollable
        document.querySelector("main div.container-fluid").style.minHeight = total_content_height + $('#homepage_theme_2_title_container').height() + $('#template_toggle_buttons').height() + 'px';
    }, 1000);
}

function resetIframeHeightAdjusterInterval() {
    if (IFRAME_HEIGHT_ADJUSTER_INTERVAL) {
        clearInterval(IFRAME_HEIGHT_ADJUSTER_INTERVAL);
        IFRAME_HEIGHT_ADJUSTER_INTERVAL = null;
    }
}

function handleDragAutoScroll() {
    // Threshold for triggering scroll down/up
    const lower_threshold = 3 * window.innerHeight / 4;
    const upper_threshold = window.innerHeight / 2;
    // Scroll down when dragging towards the bottom of the viewport
    if (event.screenY > lower_threshold) {
        if ((new Date()).getTime() - LAST_AUTOSCROLL_TIMESTAMP > 20) {
            window.scrollBy({ top: 35, behavior: 'instant' });
            LAST_AUTOSCROLL_TIMESTAMP = (new Date()).getTime()
        }
    }
    // Scroll up when dragging towards the top of the viewport
    else if (event.screenY < upper_threshold) {
        if ((new Date()).getTime() - LAST_AUTOSCROLL_TIMESTAMP > 20) {
            window.scrollBy({ top: -35, behavior: 'instant' });
            LAST_AUTOSCROLL_TIMESTAMP = (new Date()).getTime()
        }
    }
}

$('#purchase_customization_button').click(() => {
    let template = getActiveHomepageTemplateTab();
    //  Customization of Templates [theme price, editor price]
    let template_pricing = {
        '2' : [11799, 52999],
        '3' : [11799, 52999],
        '4' : [11799, 52999],
        '5' : [11799, 52999],
        '6' : [11799, 52999]
    }
    $('#title_text').text(`Live Editor For Theme ${template}`);
    $('#only_theme_title').text(`Theme ${template}`);
    $('#only_theme_pricing').text(`₹${template_pricing[template][0]}`);
    $('#add_on_price').text(`₹${template_pricing[template][1]}`);
    $("#theme_2_and_editor").attr('onclick', `paymentHandler(8, ${template_pricing[template][1]})`);
    $('.card-text:eq(1)').text('This pack includes Live Editor for easy drag-and-drop customization on Homepage.');
    $('.feature-title:eq(2)').text('Customize your homepage using drag-and-drop features for components and design.');
    $('.feature-title:eq(3), .feature-title:eq(4)').parent().remove();
    $('#theme_2_check_btn').css('pointer-events','none').html(`<i class="fa fa-check-circle"></i> Theme ${template} Purchased`).addClass('btn-success').removeClass('btn-primary');
});

$('#purchase_select_option').click(() => {
    // [theme price, editor price, theme + editor price]
    let template_pricing = {
        '2' : [11799, 52999, 58999],
        '3' : [11799, 52999, 58999],
        '4' : [11799, 52999, 58999],
        '5' : [11799, 52999, 59000],
        '6' : [11799, 52999, 59000],
    }
    let template = getActiveHomepageTemplateTab();
    $('#theme_2_check_btn').attr('onclick', `paymentHandler(7, ${template_pricing[template][0]}, ${template})`);
    let homepage_customization_data = null;
    let website_features_status = JSON.parse(getCookie('website_features_status'));
    if ('ft_allow_homepage_customization' in website_features_status) {
        homepage_customization_data = JSON.parse(website_features_status.ft_allow_homepage_customization);
    }
    if (homepage_customization_data && homepage_customization_data.length === 3) {
        $('#title_text').html("Live Editor");
        $('#add_on_price').text(`₹ ${template_pricing[template][1]}`)
        $('#editor .card-body').append(' <div><b>Note:</b> Live editor is only visible when theme is purchased</div>');
        $('#theme_2_and_editor').css({'pointer-events':'none'}).html(`<i class="fa fa-check-circle"></i> Editor Purchased`).addClass('btn-success').removeClass('btn-primary');
    } else {
        $('#add_on_price').text(`₹ ${template_pricing[template][2]}`)
        $('#theme_2_and_editor').attr('onclick', `paymentHandler(9, ${template_pricing[template][2]}, ${template})`);
        $('#title_text').text(`Theme ${template} + Live Editor`);
    }
    $('#theme_2_check_btn').css('pointer-events', 'unset').html(`Buy <svg class="ml-2" style="height: 19px; margin-top: -2px" viewBox="0 0 24.00 24.00" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="#ffffff" stroke-width="0.00024000000000000003"><g id="SVGRepo_bgCarrier" stroke-width="0"></g><g id="SVGRepo_tracerCarrier" stroke-linecap="round" stroke-linejoin="round"></g><g id="SVGRepo_iconCarrier"> <path fill-rule="evenodd" clip-rule="evenodd" d="M12.2929 4.29289C12.6834 3.90237 13.3166 3.90237 13.7071 4.29289L20.7071 11.2929C21.0976 11.6834 21.0976 12.3166 20.7071 12.7071L13.7071 19.7071C13.3166 20.0976 12.6834 20.0976 12.2929 19.7071C11.9024 19.3166 11.9024 18.6834 12.2929 18.2929L17.5858 13H4C3.44772 13 3 12.5523 3 12C3 11.4477 3.44772 11 4 11H17.5858L12.2929 5.70711C11.9024 5.31658 11.9024 4.68342 12.2929 4.29289Z" fill="#ffffff"></path> </g></svg>`).removeClass('btn-success').addClass('btn-primary');
    $('#theme_purchase_modal card-title').text(`Theme ${template}`);
    $('#only_theme_title').text(`Theme ${template}`);
});

//  Event listeners with all editable items associated with new flow of customizing homepage UI so that "SAVE" button can be shown automatically.

for (let v2_ui_node of document.getElementById('v2_masthead_container').getElementsByTagName("input")) {
    v2_ui_node.addEventListener('input', function() {
        showHideSaveButton(true);
    });
}
document.getElementById('v2_masthead_tagline').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('v2_banner_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('v2_slider_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('header_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('homepage_title_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('homepage_theme_2_title_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('users_tests_container').addEventListener('input', function() {
    showHideSaveButton(true);
});

// Custom code save button click loader functionality
const gJeditor_modal = gJeditor.Modal;
gJeditor_modal.onceOpen(() => {
    // This function is trigger when modal is opened.
    const custom_code_save_button = document.querySelector('.gjs-btn-import__custom-code');
    if (custom_code_save_button) {
        custom_code_save_button.addEventListener('mousedown', (e) => {
            toggleLoadAnimation('on');
        });
    }
});
gJeditor_modal.onceClose(() => {
    // This function is trigger when modal is closed.
    toggleLoadAnimation('off');
});
function toggleLoadAnimation(state) {
    /*  Add remove loading animation on the given "container_node" */
    let main_container =$('.main');
    if (state === 'off') {
        let loader_elements = [main_container.find('.custom_code_loader')];
        loader_elements.forEach(element => {
            element.remove();
        });
    } else if (state === 'on') {
        let html = `<div class="custom_code_loader"></div>`;
        main_container.append(html);
    }
}
function isKnownEmbeddableURL(url) {
    // Function for check embeded url
    const embedPatterns = [
        /^(https?:\/\/)?(www\.)?youtube\.com\/watch\?v=/, // YouTube
        /^(https?:\/\/)?(www\.)?youtube\.com\/embed\//,  // YouTube Embed
        /^(https?:\/\/)?(www\.)?vimeo\.com\/video\//,  // Standard Vimeo
        /^(https?:\/\/)?(player\.)?vimeo\.com\/video\//, // Vimeo Embed URL
        /^(https?:\/\/)?(www\.)?dailymotion\.com\/video\//, // Dailymotion
    ];
    return embedPatterns.some((pattern) => pattern.test(url));
}
function isComponentAlreadyExistCanvas(block) {
    const iframe = document.querySelector('.gjs-frame');
    if (iframe) {
        const iframe_document = iframe.contentDocument || iframe.contentWindow.document;
        const wrapper_element = iframe_document.querySelector('[data-gjs-type="wrapper"]');
        // Define a mapping of block ids to their respective selectors
        const components = {
            'banner_component': '.eg_gjs_parent_item',
            'product_header_card': '.eg_gjs_card_container_row',
            'masthead_tagline': '.eg_gjs_masthead_tagline_heading',
            'live_courses_component': '#lcco_container',
            'video_courses_component': '#vcco_container',
            'e_books_component': '#ebco_container',
            'testseries_component': '.testseries_body',
            'daily_updates_component': '#eg_gjs_current_affair_id',
            'trending_exams_component': '.trending_exam_body',
            'explore_all_products': '.explore_all_product_tab_body',
            'about_us_component': '.eg_gjs_about_us_body',
            'lead_form_card': '#eg_gjs_form_content_container'
        };
        // Check if the component already exists
        if (block && components[block.attributes.id]) {
            const selector = components[block.attributes.id];
            const existing_component = wrapper_element.querySelector(selector);
            if (existing_component) {
                alert(`This component already exists on the canvas. To replace it, please delete the existing component first.`);
                return;
            }
        }
    }
}
// Event listener for cleaning the content for pasting.
$(gJeditor.Canvas.getBody()).on("paste", '[contenteditable="true"]', function(e) {
    e.preventDefault();
    e.stopPropagation();
    let text = e.originalEvent.clipboardData.getData('text');
    e.target.ownerDocument.execCommand("insertText", false, text);
});

let ORIGINAL_EDITOR_WIDTH_TO_ASSIST_STICKY_SCROLL = null;
window.addEventListener('scroll', () => {
    const views_container = document.querySelector('.gjs-pn-views-container');
    // Canvas sidebar sticky functionality.
    const gjs_editor = document.getElementById('gjs');
    let gjs_pn_views = document.querySelector('.gjs-pn-views');
    // Add click event listener
    if (!gjs_editor || !views_container || !gjs_pn_views)
        return;

    if (ORIGINAL_EDITOR_WIDTH_TO_ASSIST_STICKY_SCROLL === null) {
        ORIGINAL_EDITOR_WIDTH_TO_ASSIST_STICKY_SCROLL = gjs_pn_views.offsetWidth;
    }

    const header_height = document.querySelector('header').offsetHeight;
    if (gjs_editor.getBoundingClientRect().top <= header_height) {
        // Apply sticky styles to views container
        views_container.style.position = 'fixed';
        views_container.style.top = `${header_height}px`;
        views_container.style.width = `${ORIGINAL_EDITOR_WIDTH_TO_ASSIST_STICKY_SCROLL}px`;
        views_container.style.maxHeight = `${gjs_editor.offsetHeight - document.querySelector('.app-footer').offsetHeight - header_height}px`;
        views_container.style.overflowY = 'auto';
        views_container.style.marginInlineEnd = '15px';

        // Apply sticky styles to pn views
        gjs_pn_views.style.position = 'fixed';
        gjs_pn_views.style.width = `${ORIGINAL_EDITOR_WIDTH_TO_ASSIST_STICKY_SCROLL}px`;
        gjs_pn_views.style.marginInlineEnd = '15px';
        gjs_pn_views.style.top = `${header_height}px`;
    } else {
        // Reset styles when no longer sticky
        views_container.style.position = '';
        views_container.style.top = '0px';
        views_container.style.width = '';
        views_container.style.maxHeight = '';
        views_container.style.marginInlineEnd = '0px';

        // Reset sticky styles to pn views
        gjs_pn_views.style.position = '';
        gjs_pn_views.style.width = ``;
        gjs_pn_views.style.marginInlineEnd = '';
        gjs_pn_views.style.top = ``; 
    }
});

// Add an event listener for the message event
window.addEventListener('message', (event) => {
    // Hide the save button if the event type is 'HideSaveButton' and no drag action occurred on the explore all products component.
    if (event.data.type === 'HideSaveButton' && !BLOCK_EXPLORE_ALL_PRODUCT_DRAG) {
        // Automatically open the "Blocks" panel on page load, as the "Explore All Products" section is selected due to tab clicked, and the "Style Manager" would otherwise be displayed.
        $(`span[title='Open Blocks']`).click();
        showHideSaveButton(false);
    }
});

// ############################################################################################