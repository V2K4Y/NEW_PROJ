"use strict";

var PACK_TYPE_DEFINITIONS = {
    'PT_1': 'At Level 0: Unlock 1 Tier-1 Packages',
    'PT_2': 'At Level 0: Unlock 1 Tier-2 Packages',
    'PT_3': 'At Level 0: Unlock all Tier-2 Packages',
    'PT_4': 'At Level 2: Unlock 1 Package',
    'PT_5': 'At Level 3: Unlock 1 Package'
}
var BUNDLE_ID_INFO = null;

window.onload = init();
function init() {
    // For Add Offers Card
    updateAddOffersCard();
    // For Existing Offers card
    var url = "/static/json/package_bundle_info.json"
    $.getJSON(url, function(resp) {
        BUNDLE_ID_INFO = resp;
        updateExistingOffersCard();
    })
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
    // #################### CURRENT FUNCTION SPECIFIC UTILITY ######################################
    function arrangeOfferImages(offer_img_info) {
        var offer_img_info_html = "";
        $.each(offer_img_info, function(pack_id, img_path) {
            offer_img_info_html += `
                <td class="align-middle">
                    <img class="img-fluid" src="${location.origin}/${img_path}" style="max-height: 12em; max-width: 12em;">
                </td>`
        })
        return offer_img_info_html;
    }
    function getBundleIDInfo(bid) {
        var offer_bundle_html = "";
        $.each(BUNDLE_ID_INFO[bid], function(_, location) {
            offer_bundle_html += `<li>${location.join(' > ')}</li>`;
        });
        /*
        Reasons for the various styles listed below:
            margin-bottom: 0; padding-inline-start: 1em;
                Removes extra spacing that makes the "ul" look ugly
            display: inline-block;
                This allows to left align the elements of "li" while keeping "ul" enter aligned
        */
        offer_bundle_html = `<ul style="margin-bottom: 0; padding-inline-start: 1em; display: inline-block; text-align: left;">${offer_bundle_html}</ul>`;
        return offer_bundle_html;
    }
    // ###############################################################################################

    var url = "/api/v1/wl_admin/ajax_offers?action=get_existing_offers";
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            var max_col_spans = -1;
            $.each(resp.result.data, function(idx, offer){
                var offer_img_info = JSON.parse(offer[2]);
                html += `
                    <tr>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle">${offer[1]}</td>
                        <td class="align-middle">${PACK_TYPE_DEFINITIONS[offer[5]]}</td>
                        <td class="align-middle">${getBundleIDInfo(offer[4])}</td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" value="1" onclick="editOffer(this.value)">Edit</button>
                            <button class="btn btn-sm btn-danger animated fadeIn mt-1" type="button" value="1" onclick="deleteOffer(${offer[0]})">Delete</button>
                        </td>
                        ${arrangeOfferImages(offer_img_info)}
                    </tr>`;
                // Calculate the max col-spans needed
                var curr_image_count = Object.keys(offer_img_info).length
                if(curr_image_count > max_col_spans) { max_col_spans = curr_image_count; }
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Offer Name</th>
                            <th class="align-middle">Offer Pack Category</th>
                            <th class="align-middle">Target Exams</th>
                            <th class="align-middle">Actions</th>
                            <th class="align-middle" colspan="${max_col_spans}">Images</th>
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
                    <input type="checkbox" name="package_ids" value="${pack[0]}" onclick="updateImageBox(this)" style="vertical-align: middle;">
                    <span style="vertical-align: middle;">${pack[1]} days At &#8377 ${pack[2]}</span>
                </label>`;
        });
        $('#fill_offers').html(html);
        $('#fill_offers').parent().show();
    });
    // Empty the HTML in case a previous selections exist
    $('#offer_images').html('');
}

function deleteOffer(offer_id) {
    if(!confirm("This will delete the offer ! Are you sure ?")) {
        return;
    }
    var url = `/api/v1/wl_admin/ajax_offers?action=offer_delete&offer_id=${offer_id}`;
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

function formSubmitCheck() {
    // Ensure that at-least 1 package is choosen
     // Keep submit button visible only if 1 item is selected.
     if($('#offer_images .offer_box_item').length) {
        return true;
    } else {
        alert("Choose at-least 1 package !");
        return false;
    }
}

// ############### UTILITY FUNCTIONS ###################################################################

function showAddedImage(input) {
    var pack_id = $(input).attr("name").split('_')[2];
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            $(`#sample_image_container_${pack_id} img`).attr( 'src', e.target.result);
            $(input).fadeOut(200);
            $(`#sample_image_container_${pack_id}`).fadeIn(200);
        }
        reader.readAsDataURL(file);
    }
}

function updateImageBox(input_obj) {
    var html_img = "";
    var pack_id = input_obj.value;
    var pack_descr = $(input_obj).parent().find('span').html();
    if( $(`input[name='package_ids'][value='${pack_id}']`).prop('checked') ) {
        // Add on selection
        html_img = `
                <div class="offer_box_item" id="image_section_${pack_id}">
                    <div class="form-group row justify-content-center">
                        <div class="col-md-5 align-self-center">
                            Background Image for <span class="btn-light" style="padding: 0.3rem 0.4rem; border-radius: 0.25rem;">${pack_descr}</span></label>
                        </div>
                        <div class="col-md-3">
                            <input type="file" name="offer_image_${pack_id}" onchange="showAddedImage(this);" required>
                            <!-- Sample display of image -->
                            <div id="sample_image_container_${pack_id}" style="display: none;">
                                <img src="" style="width: 100%; padding: 0.2em">
                            </div>
                        </div>
                    </div>
                </div>`;
        $('#offer_images').append(html_img);
    } else {
        // Fadeout & Delete if selection removed
        $(`#image_section_${pack_id}`).fadeOut(function() {
            $(`#image_section_${pack_id}`).remove();
        });
    }
}

// ########################################################################################################