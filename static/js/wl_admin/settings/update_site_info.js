"use strict";
window.onload = init()

function init() {
    resetCompanyDetails();
    resetUrlDetails();
}

function sendCompanyDetails() {
    var formData = new FormData($('#form_1')[0]);
    var url = "/api/v1/wl_admin/ajax_update_siteinfo";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        },
        error: function (xhr, status, err) {
            alert('Somethinhg went wrong.');
        }
    });
}

function resetCompanyDetails() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?company_details";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim() && $(`#${key}`)[0].type != 'file') {
                $(`#${key}`).val(value);
            }
        });
    });
}

function sendUrlDetails() {
    var meta_keys = ['url_about_us', 'url_contact_us', 'url_disclaimer', 'url_terms_and_conditions', 'url_privacy_policy', 'url_blog', 'url_advertise_with_us', 'url_sitemap', 'url_facebook', 'url_twitter', 'url_googleplus', 'url_linkedin'];
    var data = {};
    $.each(meta_keys, function(_, key) {
        data[key] =  $(`#${key}`).val();
    });
    var url = "/api/v1/wl_admin/ajax_update_siteinfo";
    $.ajax({
        type: 'POST',
        url: url,
        data: JSON.stringify(data),
        contentType: 'application/json',
        dataType: 'json',
        success: function () {
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        },
        error: function (xhr, status, err) {
            alert('Somethinhg went wrong.');
        }
    });
}

function resetUrlDetails() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?url_details";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim()) {
                $(`#${key}`).val(value);
            }
        })
    });
}