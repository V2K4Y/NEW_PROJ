"use strict";

var PACK_TYPE_DEFINITIONS = {
    'PT_1': 'At Level 0: Unlock 1 Tier-1 Packages',
    'PT_2': 'At Level 0: Unlock 1 Tier-2 Packages',
    'PT_3': 'At Level 0: Unlock all Tier-2 Packages',
    'PT_4': 'At Level 2: Unlock 1 Package',
    'PT_5': 'At Level 3: Unlock 1 Package'
}

window.onload = init();
function init() {
    updateAddOffersCard();
    updateExistingOffersCard();
}

function updateAddOffersCard() {
    // Update pack_type dropdown
    var html = "";
    $.each(PACK_TYPE_DEFINITIONS, function(pack_type, pack_def) {
        html += `<option value="${pack_type}">${pack_def}</option>`
    });
    $('#offer_pack_type').html(html);
    $('#offer_pack_type').prop('selectedIndex', -1);
    $('#card_1').fadeIn();
}

function updateExistingOffersCard() {
    var url = "/api/v1/wl_admin/ajax_offers?action=get_existing_offers";
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            var t = '';
            $.each(resp.result.data, function(idx, dt){
                t = JSON.parse(dt[1]);
                html += `
                    <tr>
                        <td>${idx+1}</td>
                        <td id="${dt[0]}_pack_type">${t['pack_type']}</td>
                        <td>${t['pack_name']}</td>
                        <td id="${dt[0]}_action">
                            <button class="btn btn-sm btn-danger animated fadeIn" type="button" value="${dt[0]}" onclick="deleteOffer(this.value)">Delete</button>
                        </td>
                        `;
                $.each(t['packages'], function(id, pack_data){
                    html += `
                        <td id="${pack_data[0]}_img"><img id="exis_img" class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${location.origin}/${pack_data[1]}" /></td>
                            `;
                });
                    html +=`
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Package Type</th>
                            <th scope="col">Package Name</th>
                            <th scope="col">Action</th>
                            <th scope="col" colspan="3">Images</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = '<center><h4 class="text-center text-danger">No Offers created</h4><center>';
        }
        $("#my_offers").html(html);
        $('#card_2').fadeIn();
    });
}

function getPackBundlesUsingPackType(pack_type) {
    $('#fill_offers').parent().hide();
    var url = `/api/v1/wl_admin/ajax_offers?action=get_bundles_in_pack_type&pack_type=${pack_type}`;
    var html_select = "";
    $.getJSON(url, function(resp) {
        $.each(resp.result.data, function(idx, dt){
            html_select += `<option value="${dt[1]}"> ${dt[0]}</option>`;
        });
        $('#offer_bundles').html(html_select);
        $('#offer_bundles').prop('selectedIndex', -1);
        $('#offer_bundles').parent().parent().fadeIn();
    });
    // Empty the HTML in case a previous selections exist
    $('#offer_images').html('');
}

function getPacksUsingBundleId(bundle_id) {
    var pack_type = $('#offer_pack_type').val();
    var url = `/api/v1/wl_admin/ajax_offers?action=get_packs_in_bundle&pack_type=${pack_type}&bundle_id=${bundle_id}`;
    var html = "";
    $.getJSON(url, function(resp) {
        $.each(resp.result.data, function(bundle_id, pack) {
            html += `
                    <label class="btn btn-light">
                        <input type="checkbox" name="offers_checkbox" id="${pack[0]}_offers" value="${pack[0]}" onclick="updateImageBox(this)" style="vertical-align: middle;">
                        <span style="vertical-align: middle;">${pack[1]} days At &#8377 ${pack[2]}</span>
                    </label>`;
        });
        $('#fill_offers').html(html);
        $('#fill_offers').parent().show();
    });
    // Empty the HTML in case a previous selections exist
    $('#offer_images').html('');
}

function deleteOffer(obj) {
    var url = `/api/v1/wl_admin/ajax_offers?offer_id=${obj}`;
    $.ajax({
        type: 'POST',
        url: url,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Offer Deleted");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
    window.location = window.location.href;
}

// ############### UTILITY FUNCTIONS ##########################


function showAddedImage(input) {
    var id = $(input).attr("id");
    id = id.split("_");
    id = id[0];
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            $(`#${id}_sample_image`).attr( 'src', e.target.result);
            $(input).fadeOut(200);
            $('.sample_image_container').fadeIn(200);
        }
        reader.readAsDataURL(file);
    }
}

function updateImageBox(input_obj) {
    var html_img = "";
    var pack_id = input_obj.value;
    var pack_descr = $(input_obj).parent().find('span').html();
    if( $(`#${pack_id}_offers`).prop('checked') ) {
        html_img = `
                <div class="offer_box_item" id="${pack_id}_offer_box">
                    <div class="form-group row justify-content-center">
                        <div class="col-md-5 align-self-center">
                            Background Image for <span class="btn-light" style="padding: 0.3rem 0.4rem; border-radius: 0.25rem;">${pack_descr}</span></label>
                        </div>
                        <div class="col-md-3">
                            <!-- Old file -->
                            <input class="form-control" type="text" name="offer_img_1" id="offer_img_1" style="display: none">
                            <!-- For new file -->
                            <input type="file" name="offer_img" id="${pack_id}_offer_img" onchange="showAddedImage(this);" required>
                            <!-- Sample display of image -->
                            <div class="sample_image_container" style="display: none;">
                                <img id="${pack_id}_sample_image" src="" style="width: 100%; padding: 0.2em">
                            </div>
                        </div>
                    </div>
                </div>`;
        $('#offer_images').append(html_img);
    } else {
        $(`.sample_image_container`).hide();
        $(`#${pack_id}_offer_box`).hide();
        $(`#${pack_id}_offer_box`).remove();
        $(`#${pack_id}_sample_image`).parent().parent().remove();
    }

    // Keep the submit button visible only if 1 item is added.
    if($('#offer_images .offer_box_item').length) {
        $('#card_1 .card-footer').fadeIn();
    } else {
        $('#card_1 .card-footer').fadeOut();
    }
}