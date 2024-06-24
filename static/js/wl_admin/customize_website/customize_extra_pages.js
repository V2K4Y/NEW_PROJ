"use strict";

window.onload = init();


function init() {
        // Update existing data
    let url = "/wl_admin/customize_website/customize_extra_pages?action=get_meta_values";
    $.get(url, function (resp) {
        if (resp.status) {
            updateCardData(resp, 'card_contact_us', 'contact_us');
            updateCardData(resp, 'card_about_us', 'about_us');
            updateCardData(resp, 'card_privacy_policy', 'privacy_policy');
            updateCardData(resp, 'card_terms_and_conditions', 'terms_and_conditions');
            updateCardData(resp, 'card_disclaimer', 'disclaimer');
            updateCardData(resp, 'card_refund_policy', 'refund_policy');
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        generateAlert(false, "Server side error");
    })
    initializeTrumbowyg();
}


function submitForm(click_object, page_type) {
    let card_handle = $(click_object).parents('.card');
    let value_textarea = card_handle.find('textarea.trumbowyg-textarea').val().trim();
    let value_radio_button = card_handle.find('input[type="radio"]:checked').val();
    if (!value_radio_button) {
        alert(`Please select radio button value HTML/URL for ${page_type}!`)
        return;
    }
    if (!value_textarea) {
        alert(`No ${value_radio_button} data provided for ${page_type}!`);
        return;
    }

    if (value_radio_button === 'url') {
        value_textarea = value_textarea.replace(/<[^>]*>/g, '');
        if (!isURLValid(value_textarea)) {
            alert(`Invalid URL for ${page_type}!`);
            return;
        }
    }

    let url = "/wl_admin/customize_website/customize_extra_pages"
    let request_ds = {
        'page_type': page_type,
        'page_data': value_textarea,
        'radio_button_value': value_radio_button
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            generateAlert(true, "Updated successfully")
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    })
}


/********************* UTILITY FUNCTIONS *************************/

function initializeTrumbowyg() {
    let trumbowyg_custom_options = {
        'enable_fullscreen_option': true,
        'fontsize': true,
        'viewHTML': true
    };
    init_trumbowyg([`textarea`], trumbowyg_custom_options);
}

function updateCardData(api_response, card_id, page_type) {
    /*
        • card_id - This argument is the holds the ID value of the card and is used to reference the card to update its elements
        • page_type - This argument is used to access the data inside "api_response". It represents the name of key in object.
    */
    if (page_type in api_response.result.data) {
        let data_handle = api_response.result.data[page_type]
        /*
        We are checking the URL in 2 ways:
            1. Either it should be an absolute match
            2. If the first one fails, then we match the presence of URL as well as hostname. This is for cases when an old URL might exist in absolute form and full relative match will fail.
        */
        if (data_handle['current_url'] == data_handle['official_rurl'] || (data_handle['current_url'].includes(data_handle['official_rurl']) && getHostFromURL(data_handle['current_url']) == location.hostname)) {
            $.get(data_handle['official_rurl'], function (resp) {
                let html = $.parseHTML(resp);
                let custom_html_url = $(html).find('iframe').attr('src');
                $.get(custom_html_url, function (res) {
                    $(`#${card_id} textarea`).trumbowyg('html', res);
                });
                $(`#${card_id} input[type="radio"][value="html"]`).prop("checked",true);
            });
        } else {
            $(`#${card_id} textarea`).trumbowyg('html', data_handle['current_url']);
            $(`#${card_id} input[type="radio"][value="url"]`).prop("checked",true);
        }
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
    } else {
        $('.egAlertTop div').addClass('alert-danger');
    }
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function getHostFromURL(url) {
    try {
        return (new URL(url)).hostname
    }
    catch(err) {
        return "";
    }
}

function isURLValid(value) {
    return /^(?:(?:(?:https?|ftp):)?\/\/)(?:\S+(?::\S*)?@)?(?:(?!(?:10|127)(?:\.\d{1,3}){3})(?!(?:169\.254|192\.168)(?:\.\d{1,3}){2})(?!172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?:[1-9]\d?|1\d\d|2[01]\d|22[0-3])(?:\.(?:1?\d{1,2}|2[0-4]\d|25[0-5])){2}(?:\.(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-4]))|(?:(?:[a-z\u00a1-\uffff0-9]-*)*[a-z\u00a1-\uffff0-9]+)(?:\.(?:[a-z\u00a1-\uffff0-9]-*)*[a-z\u00a1-\uffff0-9]+)*(?:\.(?:[a-z\u00a1-\uffff]{2,})))(?::\d{2,5})?(?:[/?#]\S*)?$/i.test(value);
}