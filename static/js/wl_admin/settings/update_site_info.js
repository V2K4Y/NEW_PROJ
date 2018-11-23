"use strict";
window.onload = init()

function init() {
    resetCompanyDetails();
    resetUrlDetails();
}

function sendCompanyDetails() {
    var meta_keys = ['name_brand', 'name_registered', 'contact_no', 'contact_email', 'logo_header', 'logo_footer'];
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

function resetCompanyDetails() {
    var url = "/api/v1/wl_admin/ajax_update_siteinfo?company_details";
    $.getJSON(url, function (json_data) {
        $.each(json_data, function(key, value) {
            if(value.trim()) {
                $(`#${key}`).val(value);
            }
        });
    });
}

function sendUrlDetails() {
    var meta_keys = ['url_about_us', 'url_media', 'url_contact_us', 'url_we_are_hiring', 'url_disclaimer', 'url_terms_and_conditions', 'url_privacy_policy', 'url_sitemap'];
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