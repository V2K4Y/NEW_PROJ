"use strict";

var PACK_TYPE_DEFINITIONS = {
    'PT_1': 'At Level 0: Unlock 1 Tier-1 Packages',
    'PT_2': 'At Level 0: Unlock 1 Tier-2 Packages',
    'PT_3': 'At Level 0: Unlock all Tier-2 Packages',
    'PT_4': 'At Level 2: Unlock 1 Package',
    'PT_5': 'At Level 3: Unlock 1 Package',
    'PT_7': 'At Level 3: All the Prelims exam in Banking & Insurance',
    'PT_8': 'At Level 0: Unlock Bank-Insurance-SSC-Railway (Type 2)',
    'PT_9': 'At Level 0: Unlock Bank-Insurance-SSC-Railway (Type 2)',
    'PT_10': 'At Level 3: Unlock SBI Mains'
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
    // Removed due to current design requirements
    /*function arrangeOfferImages(offer_img_info) {
        var offer_img_info_html = "";
        $.each(offer_img_info, function(pack_id, img_path) {
            offer_img_info_html += `
                <td class="align-middle">
                    <img class="img-fluid" src="${img_path}" style="max-height: 12em; max-width: 12em;">
                </td>`
        })
        return offer_img_info_html;
    }*/
    function getBundleIDInfo(bid) {
        var offer_bundle_html = "";
        $.each(BUNDLE_ID_INFO[bid], function(_, location) {
            offer_bundle_html += `<li>${location.join(' > ')}</li>`;
        });
        /*
        Reasons for the various styles listed below:
            margin-bottom: 0;
                Removes extra spacing that makes the "ul" look ugly
            display: inline-block;
                This allows to left align the elements of "li" while keeping "ul" enter aligned
        */
        offer_bundle_html = `<ul style="margin-bottom: 0; display: inline-block; text-align: left;">${offer_bundle_html}</ul>`;
        return offer_bundle_html;
    }
    // ###############################################################################################
    var url = "/api/v1/wl_admin/ajax_offers?action=get_existing_offers";
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            var max_col_spans = -1;
            $.each(resp.result.data, function(idx, offer){
                // Removed this due to current design requirements
                // var offer_img_info = JSON.parse(offer[2]);
                // last column for images
                // ${arrangeOfferImages(offer_img_info)}
                // <th class="align-middle" colspan="${max_col_spans}">Images</th>
                html += `
                    <tr>
                        <td style="display: none;">
                            <!-- Below hidden field will become useful while editing -->
                            <span>${JSON.stringify(offer)}</span>
                        </td>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle">${offer[1]}</td>
                        <td class="align-middle">${PACK_TYPE_DEFINITIONS[offer[5]]}</td>
                        <td class="align-middle">${getBundleIDInfo(offer[4])}</td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" value="1" onclick="editOffer(this)">Edit</button>
                            <button class="btn btn-sm btn-danger animated fadeIn mt-1" type="button" value="1" onclick="deleteOffer(${offer[0]})">Delete</button>
                        </td>
                    </tr>`;
                // Removed due to current design requirements
                // Calculate the max col-spans needed
                // var curr_image_count = Object.keys(offer_img_info).length
                // if(curr_image_count > max_col_spans) { max_col_spans = curr_image_count; }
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
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = `
            <div class="text-center">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No offers created</div>
            </div>`;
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
    //  Removed due to current design requirements
    //$('#offer_images').html('');
}

function getPacksUsingBundleId(bundle_id, edit_case_callback=null) {
    var pack_type = $('#offer_pack_type').val();
    var url = `/api/v1/wl_admin/ajax_offers?action=get_packs_in_bundle&pack_type=${pack_type}&bundle_id=${bundle_id}`;
    var html = "";
    $.getJSON(url, function(resp) {
        $.each(resp.result.data, function(bundle_id, pack) {
            html += `
                <label class="btn btn-light">
                    <input type="checkbox" name="package_ids" value="${pack[0]}" style="vertical-align: middle;">
                    <span style="vertical-align: middle;">${pack[1]} days At &#8377 ${pack[2]}</span>
                </label>`;
            // removed onclick event from every input element formed above due to current design requirements
            // onclick="updateImageBox(this)"
        });
        $('#fill_offers').html(html);
        $('#fill_offers').parent().show();
        if(edit_case_callback) {
            edit_case_callback();
        }
    });
    // Empty the HTML as previous selections may exist
    //  Removed due to current design requirements
    //$('#offer_images').html('');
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

function editOffer(obj) {
    // Procure the offer data secretly dumped
    var data_handle = $(obj).parent().parent().find('td:eq(0) span');
    var offer_data = JSON.parse(data_handle.html());
    // Update the hidden offer id in form
    $(`#card_1 form input[name='edit_offer_id']`).val(offer_data[0]);
    $(`#card_1 .card-footer button[type='submit'] span`).html('Update');                                    // Udate submit button text
    $(`#card_1 .card-footer button[type='submit']`).addClass('btn-warning').removeClass('btn-primary');     // Update button color
    // Update remaining form fields
    $('#offer_name').val(offer_data[1]);
    $('#offer_pack_type').val(offer_data[5]).prop('disabled', true);                         // Update and disable
    $('#offer_bundles').parent().parent().fadeIn();
    $('#offer_bundles').html(`<option>${offer_data[6]}</option>`).prop('disabled', true);    // Update and disable
    // Below callback will be executed after the DOM has been updated with checkboxes
    var edit_case_callback = function() {
        $.each(JSON.parse(offer_data[2]), function(pack_id, img_path) {
            $(`input[name='package_ids'][value=${pack_id}]`).click();           // Click on the checkboxes
            //  Removed due to current design requirements
            /*$(`input[name='offer_image_${pack_id}'`).hide();                    // Hide previous input fields
            //$(`input[name='offer_image_${pack_id}'`).prop("disabled", true);    // Disable the file field as it will prevent submisison. It will get enabled if new file needs to be uploaded.
            //$(`input[name='old_image_${pack_id}'`).val(`${img_path}`);          // Update old image path. It will get re-used at server side if is image not changed
            //$(`#sample_image_container_${pack_id} img`).prop('src', img_path);  // Update image src
            //$(`#sample_image_container_${pack_id}`).show();                     // Show the uploaded image area*/
        });
    }
    getPacksUsingBundleId(offer_data[4], edit_case_callback);                   // Send the above call-back to be called after the DOM has been updated with packages
    $("html, body").animate({ scrollTop: 0 }, 1000);                            // Scroll area into view
}

// Removed due to current design requirements
/*
function changeExistingImage(pack_id) {
    $(`#sample_image_container_${pack_id} img`).prop('src', '');        // Clean the "src" for "img"
    $(`#sample_image_container_${pack_id}`).hide();                     // Hide the sample image container
    $(`input[name='offer_image_${pack_id}'`).val('');                   // Clear the existing value due to previous upload
    $(`input[name='old_image_${pack_id}'`).val('');                     // Clear old image that might have a stored value, if offer was getting edited
    $(`input[name='offer_image_${pack_id}'`).prop("disabled", false);   // Enable in-case it got disabled when editing offer was being done, and it got disabled by "edit_case_callback"
    $(`input[name='offer_image_${pack_id}'`).fadeIn();                  // Show the file upload 
}*/

function formSubmitCheck() {
    // Ensure that at-least 1 package is choosen
     // Keep submit button visible only if 1 item is selected.
     // Removed check from images and applied it to only input checkboxes
     //if($('#offer_images .offer_box_item').length) {
    if($(`input[name='package_ids']:checked`).length) {
        return true;
    } else {
        alert("Choose at-least 1 package !");
        return false;
    }
}

function resetAction() {
    $('#offer_pack_type').html('');     // If not emptied, the select automatically highlights the first option
    location.reload();
}

// ############### UTILITY FUNCTIONS ###################################################################

// Removed due to current design requirements
/*
function showAddedImage(input) {
    // On image upload shows a live display of it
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
    // Add a image upload section when a package is selected from checkbox
    var html_img = "";
    var pack_id = input_obj.value;
    var pack_descr = $(input_obj).parent().find('span').html();
    if($(`input[name='package_ids'][value='${pack_id}']`).prop('checked')) {
        // Add on selection
        html_img = `
                <div class="offer_box_item" id="image_section_${pack_id}">
                    <div class="form-group row justify-content-center">
                        <div class="col-md-4 align-self-center">
                            Background Image for <span class="btn-light" style="padding: 0.3rem 0.4rem; border-radius: 0.25rem;">${pack_descr}</span></label>
                        </div>
                        <div class="col-md-2 text-center">
                            <input type="file" name="offer_image_${pack_id}" onchange="showAddedImage(this);" required>
                            <!-- Sample display of image -->
                            <div class="image_hover_container" id="sample_image_container_${pack_id}" style="display: none;">
                                <img class="img-fluid" src="" style="max-height: 12em; max-width: 12em; padding: 0.2em">
                                <div>
                                    <button class="btn btn-sm btn-warning" type="button" onclick="changeExistingImage(${pack_id})">Change</button>
                                </div>
                            </div>
                        </div>
                        <!-- Old file. Its value gets updated, when offer gets edited. -->
                        <input type="text" name="old_image_${pack_id}" value="" style="display: none">
                    </div>
                </div>`;
        $('#offer_images').append(html_img);
    } else {
        // Fadeout & Delete if selection removed
        $(`#image_section_${pack_id}`).fadeOut(function() {
            $(`#image_section_${pack_id}`).remove();
        });
    }
}*/

// ########################################################################################################