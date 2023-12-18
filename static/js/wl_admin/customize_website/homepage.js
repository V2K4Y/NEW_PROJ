"use strict";
let EXAM_CARD_COUNT = 0
const PERCENT_DROPDOWN_VALUES = [0.01, 0.05, 0.10, 0.50, 1, 5, 10, 20, 40, 60, 80, 100];
const TEMPLATE_INITIALIZATION_STATE = {
    '1': false,
    '2': false,
}

window.onload = init();

function init() {
    $('body').on('website_feature_loaded', () => {
        let website_features_status = JSON.parse(getCookie('website_features_status'));
        // If template customization feature is enabled, show the template toggle tab and initilize the template using "homepageTemplate2Utilities".
        // Otherwise we can directly initialize using "initializeTemplate1"
        if (website_features_status.ft_allow_multiple_homepage) {
            // Show toggle button and activate the correct tab
            $('#template_activation_button').data().active_template = website_features_status.ft_allow_multiple_homepage;
            $('#template_toggle_buttons').show();
            $(`input[name=homepage_template_id][value=${website_features_status.ft_allow_multiple_homepage}]`).click();
            // Initilize template based on the active tab
            homepageTemplate2Utilities(4);
        } else {
            initializeTemplate1();
        }
    });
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
    resetHeaderFooterBackgroundColor();
    $('#customize_homepage').parent().parent().parent().parent().parent().addClass('open');
    $('#customize_homepage').parent().parent().parent().addClass('open');
    $('#customize_homepage').addClass('active');
    $('[data-toggle="tooltip"]').tooltip({
        html : true
    });
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#v2_slider_container, #v2_banner_container').remove();
    }
    // Check if news or current affairs are active or not
    if (getLocalStorageByName('client_features_status').ft_show_news_and_current_affairs) {
        $('#dn_ca_container').css('display', 'block');
    };
    TEMPLATE_INITIALIZATION_STATE['1'] = true;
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
        $('#homepage_title_container .homepage_name')[0].innerHTML = json_data.result.data.homepage_title;
    });
}

function sendTitleDetails() {
    let form_data = new FormData();
    form_data.append('homepage_title', $('#homepage_title_container .homepage_name').text());
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_title";
    $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully updated the homepage title");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Failed to update the homepage title");
        }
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
        updateCustomUserUI(json_data.usm_so === '0');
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
        cache: false,
        success: function () {
            generateAlert(true, "Successfully updated the masterhead tagline details");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Failed to update the masterhead tagline details");
        }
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
    let form_data = new FormData($('#v2_banner_container form')[0]);
    // Add 'banner_title' key expected by server but not covered in this form due to new V2 UI changes.
    form_data.append('banner_title', document.getElementById('banner_title').innerHTML)
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=banner";
    return $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully updated the banner details");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Failed to update the banner details");
        }
    });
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
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully updated the slider details");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Failed to update the slider details");
        }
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
                    <button class="btn btn-sm btn-outline-danger delete_slide" id="delete_slide_${s_idx+1}" type="button" onclick="deleteSlide(this, ${s_idx});">Delete Slide</button>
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
    let form_data = new FormData();
    form_data.append('header_background_color', $('#header_container').css('background-color'));
    form_data.append('footer_background_color', $('#footer_container').css('background-color'));
    // Send data
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.ajax({
        type: 'POST',
        url: url,
        data: form_data,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Successfully updated the header-footer color");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Failed to update the header-footer color");
        }
    });
}

function resetHeaderFooterBackgroundColor() {
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.getJSON(url, function (resp) {
        updateHeaderUI(resp.result.data['custom_header_color_code'] === 'rgb(0, 0, 0)', true);
        // Set the footer background color.
        $(`#footer_container`).css('background-color', `${resp.result.data['custom_footer_color_code']}`);
        // Update other footer properties based on the background color.
        if (resp.result.data['custom_footer_color_code'] === 'rgb(0, 0, 0)') {
            $('#footer_container .footer_checkbox').attr('checked', 'true');
            $('#footer_container .footer_checkbox').parent().attr('data-original-title', "Click to change footer color to white");
        } else {
            $('#footer_container .footer_checkbox').parent().attr('data-original-title', "Click to change footer color to black");
        }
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

function homepageTemplate2Utilities(mode) {
    /*
    This functions is for all utilities of multiple homepage cusotmizations. Its different modes are documented below:
        1 - Reset template 2 changes.
        2 - Activate the current selected template on homepage.
        3 - Preview template 2 changes
        4 - Toggle template
    */
    if (mode === 1) {
        // Reset template 2 changes.
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=get_template_2`;
        $.get(url, function(resp) {
            if(resp.status) {
                gJeditor.setComponents(JSON.parse(resp.result.data));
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
                document.cookie = `website_features_status=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;`;
                $('#template_activation_button').data().active_template = $('#template_activation_button').data().active_template === '2' ? '1' : '2';
                $('#template_activation_button').html(`<i class="fa fa-check-circle"></i> Template ${$('#template_activation_button').data().active_template} Active On Homepage`).addClass('btn-success').removeClass('btn-warning').css('pointer-events', 'none');
                generateAlert(true, `Successfully Activated Template ${template}`);
            }
            else {
                generateAlert(false, "Something went wrong, try again later!");
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
    } else if (mode == 3) {
        // Preview template 2 changes
        let  newWindow = window.open('', '_blank');
        let html_data = gJeditor.getHtml();
        newWindow.document.open();
        newWindow.document.write(
            `<!DOCTYPE html>
            <html lang="en">
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>GrapeJs Experiemnt</title>
                    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/css/bootstrap.min.css" rel="stylesheet"
                    integrity="sha384-EVSTQN3/azprG1Anm3QDgpJLIm9Nao0Yz1ztcQTwFspd3yD65VohhpuuCOmLASjC" crossorigin="anonymous">
                    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" as="style" onload="this.onload=null;this.rel='stylesheet'">
                </head>
                <body>`
        );
        newWindow.document.write(html_data.replaceAll('contenteditable="true"', 'contenteditable="false"'));
        newWindow.document.write("</body></html>");
        newWindow.document.close();
    } else if (mode === 4) {
        // Toggle template
        const template = getActiveHomepageTemplateTab();
        if (template === '1') {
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
            // Initialize template 2 if not already initialized
            if (!TEMPLATE_INITIALIZATION_STATE['2']) {
                homepageTemplate2Utilities(1);
            }
            // Disable template 1 tooltips
            $(".masthed_backgrounnd_color_capture input").tooltip('hide');
            // Do rest of the changes
            $('#template_2').show();
            $('#template_1').hide();
        }
        let activated_template = $('#template_activation_button').data().active_template;
        if(template === activated_template) {
            $('#template_activation_button').html(`<i class="fa fa-check-circle"></i> Template ${template} Active On Homepage`).addClass('btn-success').removeClass('btn-warning').css('pointer-events', 'none');
        } else {
            $('#template_activation_button').html(`<i class="fa fa fa-floppy-o"></i> Activate Template ${template} On Homepage`).addClass('btn-warning').removeClass('btn-success').css('pointer-events', 'auto');
        }
    }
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
        // Hide the master head color picker tooltip.
        $(".masthed_backgrounnd_color_capture input").tooltip('hide');
    } else {
        opacity = 1;
        // Enable click on master head tagline container.
        $("#v2_masthead_container")[0].style.pointerEvents = "auto";
        // Update the checkbox tooltip message.
        $(checkbox_node).parent().attr('data-original-title', " Click to remove left element in homepage ");
        // Show the master head color picker tooltip.
        $(".masthed_backgrounnd_color_capture input").tooltip('show');
    }
    $("#v2_masthead_container").css({"opacity": opacity});
    /*
    Idea behind below "if" is below:
        1. When "enableDisableMastheadBannerDetailsV2" is called from reset flow to update UI, and checkbox is already enabled
           then checkbox tooltip is not relevant becase then 3 tootlip will start showin in UI at the same time making it look bad.
        2. The importance of showing checkbox tooltip by default is important when its disabled and control comes from reset flow.
        3. Also we are doing default "hide" & "show" everytime when conrol hasn't come from reset flow so that updated text reflects in tooltip
    */
    if (!(called_from_reset_flow && checkbox_node.checked)) {
        $(checkbox_node).parent().tooltip('hide').tooltip('show');
    }
}

function resetMastheadDetailsV2(json_data) {
    // Update masthead checkbox and its associated functionalities
    document.getElementById('v2_masthead_checkbox').checked = json_data.show_banner === '1';
    enableDisableMastheadBannerDetailsV2(document.getElementById('v2_masthead_checkbox'), true);
    // Tagline & Background changes
    document.getElementById('v2_masthead_tagline').innerText = json_data.tagline;
    $("#v2_masthead_container").find('input[name="masthead_background_shade1"]').val(`#${json_data.background[0]}`);
    $("#v2_masthead_container").find('input[name="masthead_background_shade2"]').val(`#${json_data.background[1]}`);
    previewMastheadColorV2();
    $(".masthed_backgrounnd_color_capture").css({'opacity': 1});
}

function getBannerElementV2(id, title, descr, img, is_slider_case=false) {
    let title_html = '';
    // In slider case, we need editable title inside card, so updating and appending the title html accordingly.
    if (is_slider_case) {
        title_html = `<div class="our_services_title" id="${id}_title" contenteditable>${title}</div>`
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

function updateHeaderUI(is_black_color, called_from_reset_flow = false) {
    // Update header UI and tooltip message.
    $('#header_container').css('background-color', is_black_color ? '#000000' : '#fff');
    $('#header_container .activation_key').css('filter', is_black_color ? 'invert(0.8)' : 'invert(0)');
    $('#header_container .header_checkbox').attr('checked', is_black_color ? true : false);
    $('#header_container .header_checkbox').parent().attr('data-original-title', is_black_color ? "Click to change header color to white" : "Click to change header color to black");
    // To "hide" & "show" everytime when control hasn't come from reset flow so that updated text reflects in tooltip.
    if (!called_from_reset_flow) {
        $('#header_container .header_checkbox').parent().tooltip('hide').tooltip('show');
    }
}

function toggleFooterColor(toggle_node) {
    if (!toggle_node.checked) {
        $('#footer_container').css('background-color', '#fff');
        // Update the tooltip message.
        $(toggle_node).parent().attr('data-original-title', "Click to change footer color to black");
    } else {
        $('#footer_container').css('background-color', '#000000');
        // Update the tooltip message.
        $(toggle_node).parent().attr('data-original-title', "Click to change footer color to white");
    }
    // To reflect the updated message of tooltip.
    $(toggle_node).parent().tooltip('hide').tooltip('show');
}

function updateCustomUserUI(is_checked) {
    // Enable/Disable check on checkbox.
    $("#users_tests_container input[name='user_count_checkbox']").attr('checked', is_checked ? true : false);
    // Hide/Show user count shimmer.
    $("#users_tests_container .user_count_shimmer").css('display', is_checked ? 'none' : '');
    // Hide/Show select dropdown.
    $("#users_tests_container select[name='custom_user_count_percent_dropdown']").css('display', is_checked ? '' : 'none');
    // Update tooltip message
    $("#users_tests_container input[name='user_count_checkbox']").parent().attr('data-original-title', is_checked ? "Click to enable original count on homepage" : "Click to enter % of custom user's count");
    // To reflect the updated message of tooltip.
    $("#users_tests_container input[name='user_count_checkbox']").parent().tooltip('hide').tooltip('show');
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
    // Show - Hide save button
    $('#v2_ui_save_icon').css({'display': show ? '' : 'none'});
    /*
    When save button is getting shown we need to disable the input which allows changing the template and
    also enable a helpful tooltip to express why its disabled. And we do the reverse when its not getting shown.
    */
    if (show) {
        $('input[name="homepage_template_id"]:not(:checked)').parent().attr('disabled', 'disabled').tooltip();
    } else {
        $('input[name="homepage_template_id"]:not(:checked)').parent().removeAttr('disabled').tooltip('disable');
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
        // Disabling "SAVE" button during API call.
        v2_ui_save_icon.disabled = true;
    
        $.when(sendMastheadDetails(), sendBannerDetails(), sendSliderDetails(), sendColorDetails(), sendTitleDetails()).done(() => {
            // Hiding "SAVE" button after changes are saved.
            showHideSaveButton(false);
            // Setting 'disabled' to false here ensures that when we edit again after saving, the button will be enabled.
            v2_ui_save_icon.disabled = false;
        });
    } else {
        // Disabling "SAVE" button during API call.
        v2_ui_save_icon.disabled = true;

        let data = JSON.stringify(gJeditor.getComponents());
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage_template_2&sub_action=submit_template_2`;
        $.post(url, data, function(resp) {
            if(resp.status) {
                showHideSaveButton(false);
                // Setting 'disabled' to false here ensures that when we edit again after saving, the button will be enabled.
                v2_ui_save_icon.disabled = false;
                generateAlert(true, `Submitted Successfully!`);
            }
            else {
                generateAlert(false, "Something went wrong, try again later!");
            }
        }).fail(function() {
            generateAlert(false, "Something went wrong");
        });
    }
}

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
document.getElementById('footer_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('homepage_title_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
document.getElementById('users_tests_container').addEventListener('input', function() {
    showHideSaveButton(true);
});
// Event listener for showing save button on updating components.
gJeditor.on('component:update', () => {
    showHideSaveButton(true);
});

// ############################################################################################