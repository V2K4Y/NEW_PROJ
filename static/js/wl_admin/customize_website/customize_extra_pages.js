"use strict";

window.onload = init();

function init() {
    loadHTMLData();
}

function loadHTMLData() {
    let html_data = "";
    let url = `/wl_admin/customize_website/customize_extra_pages?action=get_html_data`;
    $.get(url, function(resp) {
        if(resp.status) {
            html_data = resp.result.data;
            if(html_data.length != 0) {
                $('#about_us').val(html_data[0]);
                $('#contact_us').val(html_data[1]);
            };
        }
    });
}

$(document).ready(function() {
    $('.update-form').on('submit', function(event) {
        event.preventDefault();
        let form_id = $(this).attr('id');
        let formData = new FormData($('#' + form_id)[0]);
        let url = '';

        if(formData.get('page_html') == "") {
            return generateAlert(false, "Link/Data cannot be blank")
        } else {
            if(validateUrl(formData.get('page_html'))) {
                url = 'wl_admin/customize_website/customize_extra_pages?action=update_url';
            } else {
                url = 'wl_admin/customize_website/customize_extra_pages?action=update_html';
            }
            $.ajax({
                type: 'POST',
                url: url,
                data: formData,
                processData: false,
                contentType: false,
                cache: false,
                success: function (resp) {
                    if(resp.status) {
                        generateAlert(true, "Succesfully Updated");
                    } else if(!resp.status) {
                        generateAlert(false, resp.msg);
                    }
                },
                error: function (xhr, status, err) {
                    generateAlert(false, "Something went wrong");
                }
            });
        }
    });
})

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

function validateUrl(value) {
    return /^(?:(?:(?:https?|ftp):)?\/\/)(?:\S+(?::\S*)?@)?(?:(?!(?:10|127)(?:\.\d{1,3}){3})(?!(?:169\.254|192\.168)(?:\.\d{1,3}){2})(?!172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?:[1-9]\d?|1\d\d|2[01]\d|22[0-3])(?:\.(?:1?\d{1,2}|2[0-4]\d|25[0-5])){2}(?:\.(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-4]))|(?:(?:[a-z\u00a1-\uffff0-9]-*)*[a-z\u00a1-\uffff0-9]+)(?:\.(?:[a-z\u00a1-\uffff0-9]-*)*[a-z\u00a1-\uffff0-9]+)*(?:\.(?:[a-z\u00a1-\uffff]{2,})))(?::\d{2,5})?(?:[/?#]\S*)?$/i.test(value);
  }