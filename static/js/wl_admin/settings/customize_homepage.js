"use strict";

window.onload = init();
function init() {
    resetBannerDetails();
    resetSliderDetails();
}

function getBlockElement(id, title, descr, img) {
    var html = `
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Title</label>
        <div class="col-md-10">
            <input class="form-control" type="text" name="${id}_title" id="${id}_title" value="${title}" required>
            <span class="help-block">Supports HTML</span>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Description</label>
        <div class="col-md-10">
            <textarea class="form-control" name="${id}_descr" id="${id}_descr" style="min-height: 8rem;" required>${descr}</textarea>
            <span class="help-block">Supports HTML</span>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Image</label>
        <div class="col-md-10">
            <img class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${location.origin}/${img}" />
            &nbsp;&nbsp;
            <button class="btn btn-sm btn-warning" type="button" onclick="imageChangeHandler(this);">Click to change image</button>
            <!-- For new file -->
            <input type="file" name="${id}_img" id="${id}_img" style="display: none">
        </div>
        <!-- Old file -->
        <input class="form-control" type="text" name="${id}_img" id="${id}_img" value="${img}" style="display: none">
    </div>
    `;
    return html;
}

function resetBannerDetails() {
    var url = "/api/v1/wl_admin/customize_website/homepage?banner";
    var card_id = "banner";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        var html = getBlockElement(card_id, json_data['title'], json_data['descr'], json_data['img']);
        // Update card
        $(`#${card_id}`).html(html);
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}

function resetSliderDetails() {
    var url = "/api/v1/wl_admin/customize_website/homepage?slider";
    var card_id = "slider";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        var html = "";
        var temp, id;
        $.each(json_data, function(s_idx, data) {
            id = `slider_${s_idx}`;
            temp = getBlockElement(id, data['title'], data['descr'], data['img']);
            html += `
            <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                <small class="text-muted">Slider ${s_idx+1}</small><br>
                ${temp}
            </div>
            `;
        });
        // Update card
        $(`#${card_id}`).html(html);
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}

function sendBannerDetails() {
    var formData = new FormData($('#form_1')[0]);
    var url = "/api/v1/wl_admin/customize_website/homepage?banner";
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

function sendSliderDetails() {
    var formData = new FormData($('#form_2')[0]);
    var url = "/api/v1/wl_admin/customize_website/homepage?slider";
    // Send the index of sliders that are present
    var indexes_present = new Set()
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

function imageChangeHandler(obj) {
    $(obj).fadeOut(200);
    $(obj).parent().find('img').fadeOut(200);
    $(obj).parent().find('input').fadeIn(1500);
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