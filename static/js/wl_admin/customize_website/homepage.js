"use strict";
let EXAM_CARD_COUNT = 0
let HOMEPAGE_MASTHEAD_USERS_COUNT = null;
const PERCENT_DROPDOWN_VALUES = [0.01, 0.05, 0.10, 0.50, 1, 5, 10, 20, 40, 60, 80, 100];

window.onload = init();
function init() {
    removeCustomizedFooterSection();
    resetTitleDetails();
    updatePercentDropdownOptions();
    resetMastheadDetails(true);
    resetBannerDetails();
    resetSliderDetails();
    resetHeaderFooterBackgroundColor('header');
    resetHeaderFooterBackgroundColor('footer');
    $('#customize_homepage').parent().parent().parent().parent().parent().addClass('open');
    $('#customize_homepage').parent().parent().parent().addClass('open');
    $('#customize_homepage').addClass('active');
    $('[data-toggle="tooltip"]').tooltip({
        html : true
    });
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#our_services_tab, #v2_banner_container').remove();
    }

    function getLocalStorageByName(session_name) {
        // Function to retrieve data from local storage
        let local_storage_data = localStorage.getItem(session_name);
        if (local_storage_data) {
            return JSON.parse(local_storage_data);
        }
        return null;
    }
    // Check if news or current affairs are active or not
    if (getLocalStorageByName('client_features_status').ft_show_news_and_current_affairs) {
        $('#dn_ca_container').css('display', 'block');
    };
}

function removeCustomizedFooterSection() {
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#customized_footer_section').remove();
        $('#customize_header_footer').html('Customize Header');
    }
}

function resetTitleDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_title";
    let card_id = "title";

    $.getJSON(url, function (json_data) {
        // Update card
        $(`#homepage_title`).val(json_data.result.data.homepage_title)
        $(`#${card_id}`).fadeIn(500);
    });
}

function sendTitleDetails() {
    $('#meta_submit').prop('disabled', true);
    let formData = new FormData($('#form_3')[0]);
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=homepage_title";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        },
        complete: function (xhr, status, err) {
            $('#meta_submit').prop('disabled', false);
        }
    });
}

function resetMastheadDetails (called_on_page_load=false) {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=masthead";
    $.getJSON(url, function (resp) {
        let json_data = JSON.parse(resp['meta']);

        if (called_on_page_load) {
            resetMastheadDetailsV2(json_data);
        }
        // User metric changes
        $(`input[type="radio"][name=masthead_usm_so][value='${json_data.usm_so}']`).prop("checked", true);
        HOMEPAGE_MASTHEAD_USERS_COUNT = resp.eg_uc;
        if(json_data.usm_so == '0') {
            $('#masthead_usm_cceg').val(getClosestPercentFromCurrentCount(json_data.usm_cceg, resp.eg_uc));
            $('#masthead_usm_cceg').prop('required', true);
            updateUserCount(getClosestPercentFromCurrentCount(json_data.usm_cceg, resp.eg_uc));
        } else {
            $('#masthead_usm_cceg').prop("selectedIndex", -1);
        }
        if(json_data.show_actv_key == '1') { $('#masthead_show_actv_key').prop('checked', true) };
        $('#masthead').fadeIn(500);
    });
}

function sendMastheadDetails () {
    // Ensure validity
    if(!$('#form_0')[0].checkValidity()) {
        $("#form_0 input[type='submit']").click();
        return;
    }
    let formData = new FormData($('#form_0')[0]);
    // ############### Add missing keys #################################################
    /*
    Below keys are directly / indirectly related with "checkbox" and are not sent to the server when checkbox is in false state.
    But as the server expects them, it needs to be sent in False default state. Those keys are discussed below:
        1. "masthead_usm_cceg"
            When its choosen to "show original", required attribute is removed from it along with previous selection. Hence send in default state with value 0.
            This 0 carries the idea of number 0. Though it won't make any difference.
        2. "masthead_show_actv_key"
            When the switch is toggled to un-checked state, explicitly the default state of "0" is passed.
            This "0" carries the idea of Boolean.
    */
    if(!formData.has('masthead_usm_cceg')) {
        formData.append('masthead_usm_cceg', '0');
    }
    if(!formData.has('masthead_show_actv_key')) {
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
            generateAlert(true, "Successfully Updated! The changes will become active for all users after a few minutes.");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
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
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}

function resetSliderDetails() {
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=slider";
    let card_id = "slider";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        let html = "";
        $.each(json_data, function(s_idx, data) {
            html += getSlide(s_idx, data['title'], data['descr'], data['img'], s_idx);
        });
        // Update card
        $(`#${card_id}`).html(html);
        $(`#${card_id} input[type='file']`).attr('accept','.jpg, .png');
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}


function sendSliderDetails() {
    // Ensure that the last slide is valid before generating formData (as user could just be playing with the button)
    // If only 1 slide is there, don't remove. (can happen when user emptied all the fields)
    if (!isLastSlideValid()) {
        $('#slider .callout:last-child').remove();
    }
    let formData = new FormData($('#form_2')[0]);
    let url = "/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=slider";
    // Send the index of sliders that are present
    let indexes_present = new Set()
    $.each($('#form_2').serializeArray(), function(_, node) {
        indexes_present.add(parseInt(node['name'].split('_')[1]));
    });
    // Sort before sending to server
    indexes_present = JSON.stringify(Array.from(indexes_present).sort());
    formData.append("indexes_present", indexes_present);
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}

function getBlockElement(id, title, descr, img) {
    let html = `
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Title</label>
        <div class="col-md-10 title">
            <input class="form-control" type="text" name="${id}_title" id="${id}_title" value="${title}" required>
            <span class="help-block text-muted">Supports HTML tags</span>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Description</label>
        <div class="col-md-10 descr">
            <textarea class="form-control description_data" name="${id}_descr" id="${id}_descr" required>${descr}</textarea>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Image</label>
        <div class="col-md-10">
            <!-- To show old existing file, or locally selected file yet to be uploaded -->
            <img class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${ img }" />
            &nbsp;&nbsp;
            <button class="btn btn-sm btn-warning" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to change image</button>
            <!-- For new file -->
            <input type="file" name="${id}_img" id="${id}_img" style="display: none" onchange="showAddedImage(this);">
        </div>
        <!-- Old file -->
        <input class="form-control" type="text" name="${id}_img" id="${id}_img" value="${img}" style="display: none">
    </div>
    `;
    return html;
}

function getSlide(s_idx, title, descr, img, last_element) {
    let id = `slider_${last_element}`;
    let temp = getBlockElement(id, title, descr, img);
    return `
    <div class="callout callout-info b-t-1 b-r-1 b-b-1">
        <small class="text-muted">Slide ${s_idx+1}</small><br>
        ${temp}
        <div class="form-group text-center">
            <button class="btn btn-sm btn-outline-danger delete_slide" type="button" onclick="deleteSlide(this);">Delete Slide ${s_idx+1}</button>
        </div>
    </div>
    `;
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('img').fadeOut(200);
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
    document.getElementById('v2_ui_save_icon').style.display = 'flex';
    let file;
    if (file = input.files[0]) {
        let reader = new FileReader();
        reader.onload = function(e) {
            let img_handle = $(input).parent().find('img');
            img_handle.attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}

function deleteSlide(obj) {
    // Delete current
    $(obj).parent().parent().remove();
    // Update slide number for remaining
    $('#slider .callout').each(function(idx, node) {
        $(node).find('small').html(`Slide ${idx+1}`);
        $(node).find('.delete_slide').html(`Delete slide ${idx+1}`);
    });

}

function isLastSlideValid() {
    /*
    This is useful in 2 events:
        1. Before adding new slide, it helps to verify that the last slide was valid to prevent creating un-necessary slides
        2. Before submitting the form, any garbage slide should be deleted
    */
    if ($('.callout:last-child').length){
        let last_title = $('#slider .callout:last-child .title input').val().trim();
        let last_description = $('#slider .callout:last-child .descr textarea').val().trim();
        return last_title && last_description;
    } else {
        // Return true if the first slide
        return true
    }
}

function addSlide() {
    // Before adding, check if last slider was filled
    let card_id = "slider";
    let s_idx = $('#slider .callout').length;
    // In case if all the slides are deleted index of last element will be 0.
    let last_element = s_idx > 0 ? parseInt($('#slider').find('textarea')[s_idx - 1].id[7]) + 1 : 0;
    if (s_idx > 9) {
        generateAlert(false, "Max 10 slides allowed !");
    } else {
        if(isLastSlideValid()) {
            $(`#${card_id}`).append(getSlide(s_idx, "", "", "static/images/user_profile.png", last_element)); 
            window.scroll();
        } else {
            generateAlert(false, "Complete the last slide !");
        }
    }
    $(`#${card_id} input[type='file']`).attr('accept','.jpg, .png');
}

// ####################### UTILITY FUNCTIONS ###########################################

function enableEGCRadio() {
    // To enable the explicitly enable radio.
    $(`input[type="radio"][name=masthead_usm_so][value='0']`).prop("checked", true);
}

function usmSORadioChange(obj) {
    $('#custom_user_count').text("");
    if(obj.value == '0') {
        // Add attribute to % dropdown
        $("#masthead_usm_cceg").prop('required',true);
    } else if(obj.value == '1') {
        /*
        1. Remove the required attribute to % dropdown
        2. Remove any selection from the dropdown
        */
        $('#masthead_usm_cceg').prop("selectedIndex", -1);
        $('#masthead_usm_cceg').removeAttr('required');
    }
}

function updatePercentDropdownOptions() {
    let html = "";
    $.each(PERCENT_DROPDOWN_VALUES, function(_, node) {
        html += `<option value=${node}>${node}</option>`;
    });
    $('#masthead_usm_cceg').html(html);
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
    let formData = new FormData($(`#form_4`)[0]);
    // Send data
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Successfully Updated! The changes will become active for all users after a few minutes.");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        },
        complete: function (xhr, status, err) {
            $(`#submit_color, #reset_color`).prop('disabled', false);
        }
    });
}

function preview_color (target) {
    let current_color = $(`#${target}_background_color`).val();
    // If color code not found then set default white color
    if (current_color == '' || !current_color) current_color = "#ffffff";
    $(`#color_preview_${target}`).css('background-color', `${current_color}`);
}

function resetHeaderFooterBackgroundColor() {
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_homepage&sub_action=background_color`;
    $.getJSON(url, function (resp) {
        $(`#header_background_color`).val(resp.result.data['custom_header_color_code']);
        $(`#footer_background_color`).val(resp.result.data['custom_footer_color_code']);
        $(`#color_preview_header`).css('background-color', `${resp.result.data['custom_header_color_code']}`);
        $(`#color_preview_footer`).css('background-color', `${resp.result.data['custom_footer_color_code']}`);
    });
}

function buttonBackClick() {
    $('#step_2').fadeOut(500, function() {
        $('#step_1').fadeIn(500);
    });
    $('#submitBtn').fadeOut(500);
    $('#buttonBack').fadeOut(500);
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function updateUserCount(user_percent) {
    let custom_user_count = Math.round(HOMEPAGE_MASTHEAD_USERS_COUNT * user_percent / 100);
    $('#custom_user_count').text("(Display count value "+ custom_user_count + ")");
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
        $(".masthed_backgrounnd_color_capture").tooltip('hide');
    } else {
        opacity = 1;
        // Enable click on master head tagline container.
        $("#v2_masthead_container")[0].style.pointerEvents = "auto";
        // Update the checkbox tooltip message.
        $(checkbox_node).parent().attr('data-original-title', " Click to remove left element in homepage ");
        // Show the master head color picker tooltip.
        $(".masthed_backgrounnd_color_capture").tooltip('show');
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

function getBannerElementV2(id, title, descr, img) {
    let html = `
    <div>
        <div class="v2_banner_title" id="${id}_title" contenteditable>${title}</div>
    </div>
    <div class="card" style="padding: 9px;">
        <div class="form-group row mb-0">
            <div class="col-md-7 descr">
                <textarea class="form-control description_data" name="${id}_descr" id="${id}_descr" required>${descr}</textarea>
            </div>
            <div class="col-md-5 text-center align-self-center" style="position: relative;">
                <div class="d-flex">
                    <!-- To show old existing file, or locally selected file yet to be uploaded -->
                    <img class="img-responsive" style="width: 100%; max-height: 376px" src="${ img }" />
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

function saveHomePageDetails() {
    let v2_ui_save_icon = document.getElementById('v2_ui_save_icon');
    // Disabling "SAVE" button during API call.
    v2_ui_save_icon.disabled = true;

    $.when(sendMastheadDetails(), sendBannerDetails()).done(() => {
        // Hiding "SAVE" button after changes are saved.
        v2_ui_save_icon.style.display = 'none';
        // Setting 'disabled' to false here ensures that when we edit again after saving, the button will be enabled.
        v2_ui_save_icon.disabled = false;
    });
}

// Add event listeners with all editable items associated with new flow of customizing homepage UI so that "SAVE" button can be shown automatically
for (let v2_ui_node of document.getElementById('v2_masthead_container').getElementsByTagName("input")) {
    v2_ui_node.addEventListener('input', function() {
        document.getElementById('v2_ui_save_icon').style.display = '';
    });
}
document.getElementById('v2_masthead_tagline').addEventListener('input', function() {
    document.getElementById('v2_ui_save_icon').style.display = '';
});
document.getElementById('v2_banner_container').addEventListener('input', function() {
    document.getElementById('v2_ui_save_icon').style.display = '';
});