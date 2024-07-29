"use strict";

var PACKAGE_INFO = {};                      // Stores the package data with "package id" as key. It is initialized after organizing data from API response of function "getPacksUsingBundleId()"
var AUTO_GENERATED_IMG_DATA = {};           // Stores the auto-generate package image data URL that is extracted from canvas. When no manual image is added, we use data saved here
let currency_symbol = '₹';

$('body').on('website_feature_loaded', function() {
    getCurencySymbol();
});

window.onload = init();

function init() {
    getCurencySymbol();
    // Prepare "card_1" & "card_2" interface
    prepareAndShowAddOfferCard();
    prepareAndShowExistingOfferCard();
    // We explicitly invoke below function as it will set the required attributes on given offer type fields and also set their visibility
    offerTypeChange();
    getL3ExamNamesForBook();
    getL3ExamNamesForMi();
}

function getCurencySymbol() {
    let features_cookie = getCookie('website_features_status');
    if(features_cookie != null) {
        let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
        currency_symbol = 'currency_symbol' in features_cookie_data ? features_cookie_data['currency_symbol'] : '₹';
    }
}

function fileValidation (element, event) {
    const file = $(element)[0].files;
    // Check if any file is selected
    if (file.length > 0) {
        const file_size = file.item(0).size / 1024;
        const file_extension = file.item(0).name.split('.').pop();
        if(file_extension != "jpg" && file_extension != "png"){
            generateAlert(false, "Invalid File. Please select a JPG or PNG File!");
            $(element).val('');
            event.preventDefault();
            return false;
        }
    }
    return true;
}

function prepareAndShowAddOfferCard() {
    // Prepare pack_type dropdown
    let url = "/api/v1/wl_admin/ajax_offers?action=get_available_pack_types";
    $.getJSON(url, function(resp) {
        if (resp.status) {
            let html = "";
            $.each(resp.result.data, function(_, node) {
                html += `<option value="${node[0]}">${node[1]}</option>`
            });
            $('#package_category').html(html);
            $('#package_category').prop('selectedIndex', -1);
            // Make card visible
            $('#card_1').fadeIn();
        } else {
            generateAlert(false, resp.msg);
        }
    });
}


function prepareAndShowExistingOfferCard() {
    let url = "/api/v1/wl_admin/ajax_offers?action=get_existing_offers";
    $.getJSON(url, function(resp){
        let html = "";
        if(resp.result.data.length) {
            var max_col_spans = -1;
            $.each(resp.result.data, function(idx, offer) {
                var offer_info = JSON.parse(offer[3]);
                let url_image = "";
                //  Check : Offer for mobile only 
                if (offer_info.image_urls[0] === null) {
                    url_image =`
                        <a href="${offer_info.image_urls[1]}" target="_blank">Mobile</a>`;
                } else {
                    url_image =`
                        <a href="${offer_info.image_urls[0]}" target="_blank">Desktop</a>
                        <br />
                        <a href="${offer_info.image_urls[1]}" target="_blank">Mobile</a>`;
                }
                html += `
                    <tr>
                        <td>${idx+1}</td>
                        <td>${offer[2]}</td>
                        <td>
                            <a href='${getDestinationOfferUrl(offer_info, offer[1], offer[4], offer[5], offer[6])}' target="_blank">URL</a>
                        </td>
                        <td>
                            ${url_image}
                        </td>
                        <td>${offer[1] == 1?'Branding Offer':'Package Based Offer'}</td>
                        <td>
                            <button class="btn btn-sm btn-danger animated fadeIn mt-1" type="button" value="1" onclick="deleteOffer(${offer[0]})">Delete</button>
                        </td>
                        <input type="hidden" class="hidden_package_id" value="${offer[0]}">
                    </tr>`;
            });
            html = `
                <button class="btn btn-ghost-light active mb-4">
                    <i class="fa fa-lightbulb-o" style="color: #4dbd74;"></i>&nbsp;
                    Drag and Drop offers in the below table to reorder
                </button>
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Offer Name</th>
                            <th>Image On-Click Open URL</th>
                            <th>Offer Image</th>
                            <th>Offer Type</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>
                <button id="reorderSubmitBtn" type="button" class="btn btn-sm btn-success" onclick="updateReorderedOfferTable()" style="display:none">
                    <i class="fa fa-dot-circle-o"></i>
                    <span style="font-weight: bold;"> Save </span>
                </button>`;
        } else {
            html = `
            <div class="text-center">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No offers created</div>
            </div>`;
        }
        $("#my_offers").html(html);
        $('#card_2').fadeIn();
        // Allow reordering of rows in table by drag and drop mechanism
        $("#my_offers .table").tableDnD({
            onDragStop: function(table, row) {
                $("#reorderSubmitBtn").fadeIn(500);
            },
            onDragClass: "row_hover"
        });
    });
}


function getPackBundlesUsingPackType(pack_type) {
    var url = `/api/v1/wl_admin/ajax_offers?action=get_bundles_in_pack_type&pack_type=${pack_type}`;
    $.getJSON(url, function(resp) {
        var html_select = "";
        $.each(resp.result.data, function(idx, dt){
            html_select += `<option value="${dt[1]}"> ${dt[0]}</option>`;
        });
        $('#package_bundles').html(html_select);
        $('#package_bundles').prop('selectedIndex', -1);
        $('#package_bundles').parent().parent().fadeIn();
        $('#packages').val('');
        packageNameAvailable();
    });
}


function getPacksUsingBundleId(bundle_id) {
    var url = `/api/v1/wl_admin/ajax_offers?action=get_packs_in_bundle&bundle_id=${bundle_id}`;
    $.getJSON(url, function(resp) {
        var html_select = "";
        $.each(resp.result.data, function(bundle_id, pack) {
            html_select += `<option value="${pack[0]}">${pack[1]} days At ${currency_symbol} ${pack[2]}</option>`;
            PACKAGE_INFO[pack[0]] = pack;
        });
        $('#packages').html(html_select);
        $('#packages').prop('selectedIndex', -1);
        $('#packages').parent().parent().fadeIn();
        $('#packages').val('');
        packageNameAvailable();
    });
}


function packageSelectionOnchange() {
    $('#offer_coupon_code').parent().parent().fadeIn();
    $('.offer_type_2_image').fadeIn();
    packageNameAvailable();
}


$('#card_1 form').on('submit', function(e) {
    function dataURItoBlob(dataURI) {
        var byteString = atob(dataURI.split(',')[1]);
        var mimeString = dataURI.split(',')[0].split(':')[1].split(';')[0]
      
        var ab = new ArrayBuffer(byteString.length);
        var ia = new Uint8Array(ab);
        for (var i = 0; i < byteString.length; i++) {
            ia[i] = byteString.charCodeAt(i);
        }
        var blob = new Blob([ab], {type: mimeString});
        return blob;
    }
    e.preventDefault();

    if($('#offer_type').val() == '2'){
        let offerBasedSelected = offerBasedNotSelected();
        if (!offerBasedSelected){
            generateAlert(false, "Please Select Any from Offer Based type");
            return;
        }
        if(!$("#package_name").val()){
            generateAlert(false, "Please Select a Package Name");
            return;
        }
    }

    // Prepare formData from existng elements
    var formData = new FormData($(this)[0]);

    // If images are not uploaded, and auto-generated ones are used, we can retrieve the dataURI from "AUTO_GENERATED_IMG_DATA"
    if(!$('#android_only').prop("checked")) {
        if(!$('input[name="offer_image_desktop"]').val()) {
            formData.append('offer_image_desktop', dataURItoBlob(AUTO_GENERATED_IMG_DATA['offer_image_desktop']), 'banner.png');
        }
    }

    if(!$('input[name="offer_image_mobile"]').val()) {
        formData.append('offer_image_mobile', dataURItoBlob(AUTO_GENERATED_IMG_DATA['offer_image_mobile']), 'banner_mobile.png');
    }

    // Submit data to server
    $.ajax({
        type: 'POST',
        url: '/api/v1/wl_admin/ajax_offers?action=offer_add',
        data: formData,
        processData: false,
        contentType: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            if(xhr.status === 413){
                generateAlert(false, "Image size is larger than allowed");
            }
            else{
                generateAlert(false, "Something went wrong");
            }
        }
    }).done(function(response) {
        card_1_resetAction();
    });
});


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


function card_1_resetAction() {
    location.reload();
}


function renderCanvas() {
    let packName = $("#package_name").val();
    if(!packName) {
        $('#android_only_offer').attr('hidden', true); 
        $('.preview_image_container').fadeOut();
        $('#offer_image_upload').fadeOut();
        return;
    }
    let packName_ar = packName.split(' And ');  // packName_ar contain all kind of package names 

    // Update offer name and Pakage Name so that its easier to know offer details
    // I realize that it can overwrite the initially typed name, but for for now this serves the purpose of signifying that meaning.
    // Offer name was hypothetical concept to just help user to know about the small detail and our name serves a good purpose for that.
    // User can over-write our name if needed, and at the same time the work is automatically getting done for the user.
    $('#offer_name').val(packName);
    $('.preview_image_container').fadeIn();
    $('#android_only_offer').removeAttr('hidden');               // show mobile only offer for offer_type = 2

    let pack_id_ts = $('#packages option:selected').val();
    let pack_id_book = $('#book_packages option:selected').val();
    let pack_id_mi = $('#mi_packages option:selected').val();
    let imageText = {
        middle: "Unlock",
    };

    // Aggergate the package related information
    let days = 'Only ';
    let final_price = 0;
    let original_price = 0;
    if (pack_id_ts && $('#offer_based_on_ts').prop('checked') === true) { 
        final_price += PACKAGE_INFO[pack_id_ts][2];
        original_price += PACKAGE_INFO[pack_id_ts][3];
        days = PACKAGE_INFO[pack_id_ts][1];
        days = days + " Days ";
    }
    
    if (pack_id_book && $('#offer_based_on_book').prop('checked') === true) {
        final_price += PACKAGE_INFO[pack_id_book][2];
        original_price += PACKAGE_INFO[pack_id_book][3];
        
    }
    
    if (pack_id_mi && $('#offer_based_on_mi').prop('checked') === true) {
        final_price += PACKAGE_INFO[pack_id_mi][2];
        original_price += final_price*2;
    }
    let discount = Math.round(((original_price-final_price)/original_price) * 100);

    // Prepare canvas
    let canvas = $('#offer_img_canvas')[0];
    let ctx = canvas.getContext('2d');

    function getManualUploadMessageHTML(imgData, input_object_name) {
        // Generate an HTML message that will be shown below the auto-generated image. It will also have a message to ask user to manually upload image.
        var manual_upload_message = `
            <img src="${imgData}" style="max-width: 100%;">
            <div>
                <span class="small text-muted">Auto Generated image.</span>
                <span class="small" onclick="resetUploadedImage('${input_object_name}')" style="color: red; cursor: pointer;">Click to upload manually</span>
            </div>`;
        return manual_upload_message;
    }

    function drawDesktopImage() {
        // Function to draw desktop image on canvas
        // Subtract 17 from the natural image height to get the required banner resolution: 1920x300.
        let width = this.naturalWidth;
        let height = this.naturalHeight -17;
        canvas.width = width;
        canvas.height = height;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(this, 0, 0);

        // Right Section
        ctx.font = "Bolder 30px Calibri";
        let gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
        gradient.addColorStop("0", "magenta");
        gradient.addColorStop("1","blue");
        ctx.fillStyle = gradient;
        ctx.fillText(days + currency_symbol + final_price, width - 570, (height/2)  + 16);

        // Middle Section 
        ctx.font = "Bolder 48px Calibri";
        gradient.addColorStop("0","yellow");
        gradient.addColorStop("0.25", "yellow");
        gradient.addColorStop("0.5","orange");
        gradient.addColorStop("0.9", "red");
        gradient.addColorStop("1.0", "red");
        ctx.fillStyle = gradient;
        let packageFieldWidth = 375;
        let unlockTextWidth = ctx.measureText(imageText.middle).width;
        ctx.fillText(imageText.middle, (width/2) - 300 + ((packageFieldWidth - unlockTextWidth) / 2), height/2 - 20);
        // Calculate the offset width of the package name for desktop image
        // let packNameStartingPoint = packageFieldWidth > packTextWidth ? (width/2 - 308) + packOffsetWidth : (width/2) - 308;
        ctx.fillStyle = 'white';
        for (let name = 0; name < packName_ar.length; name++) {
            let packnameWithCustomString = `${packName_ar[name]}`;
            let packTextWidth = ctx.measureText(packnameWithCustomString).width;
            let packOffsetWidth = (packageFieldWidth - packTextWidth) / 2;
            let packNameStartingPoint = (width/2 - 308) + packOffsetWidth;
            ctx.fillText(`${packName_ar[name]}`, packNameStartingPoint, (height/2) + 38 + (name * 45));
        }

        // Left Section
        ctx.font = "Italic 58px Arial";
        ctx.fillStyle = "white";
        ctx.rotate(6.17847);
        ctx.fillText(discount, 270, height/2 - 22);
        
        let imgData = canvas.toDataURL('image/jpeg', 0.9);
        let preview_container = getInputPreviewContainerByName(this.input_object_name);
        let preview_html = getManualUploadMessageHTML(imgData, this.input_object_name);
        preview_container.html(preview_html);
        preview_container.fadeIn();
        AUTO_GENERATED_IMG_DATA[this.input_object_name] = imgData;
    }

    function drawMobileImage() {
        // Function to draw mobile image on canvas
        let width = this.naturalWidth;
        let height = this.naturalHeight;
        canvas.width = width;
        canvas.height = height;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(this, 0, 0);
        
        // Right Section
        ctx.font = "Bolder 12px Calibri";
        let gradient = ctx.createLinearGradient(0, 0, canvas.width, 12);
        gradient.addColorStop("0", "magenta");
        gradient.addColorStop("1","blue");
        ctx.fillStyle = gradient;
        ctx.fillText(days + currency_symbol + final_price, width/2 + 33, (height/2)  + 32);

        // Middle Section
        ctx.font = "Bolder 17px Calibri"; 
        gradient.addColorStop("0","yellow");
        gradient.addColorStop("0.25", "yellow");
        gradient.addColorStop("0.5","orange");
        gradient.addColorStop("0.9", "red");
        gradient.addColorStop("1.0", "red");
        ctx.fillStyle = gradient;
        let packageFieldWidth = (width/2 - 60);
        let unlockTextWidth = ctx.measureText(imageText.middle).width;
        ctx.fillText(imageText.middle, (width/2 + (packageFieldWidth-unlockTextWidth)/2) , 39);
        // Calculate the offset width of the package name for mobile image
        ctx.fillStyle = 'white';
        for (let name = 0; name < packName_ar.length; name++){
            let packnameWithCustomString = `${packName_ar[name]}`;
            let packTextWidth = ctx.measureText(packnameWithCustomString).width;
            let packOffsetWidth = (packageFieldWidth - packTextWidth) / 2;
            ctx.fillText(`${packName_ar[name]}`, (width/2 + packOffsetWidth), 63 + (name * 18));
        }

        // Left Section
        ctx.font = "Italic 28px Arial";
        ctx.fillStyle = "white";
        ctx.rotate(6.17847);
        ctx.fillText(discount, 28, 68);

        let imgData = canvas.toDataURL('image/jpeg', 0.9);
        let preview_container = getInputPreviewContainerByName(this.input_object_name);
        let preview_html = getManualUploadMessageHTML(imgData, this.input_object_name);
        preview_container.html(preview_html);
        preview_container.fadeIn();
        AUTO_GENERATED_IMG_DATA[this.input_object_name] = imgData;
    }

    // Don't update canvas if the user already selected manual upload
    if (!$('input[name="offer_image_desktop"]').val()) {
        // Creating Desktop Image object
        let desktop_img = new Image(60, 60);
        desktop_img.src = '/static/images/wl_admin_package_images/static_images_banner.png';
        desktop_img.input_object_name = 'offer_image_desktop';
        desktop_img.onload = drawDesktopImage;
    }

    if (!$('input[name="offer_image_mobile"]').val()) {
        // Creating Mobile Image object
        let mobile_img = new Image(60, 60);
        mobile_img.src = '/static/images/wl_admin_package_images/static_images_banner-mobile.png';
        mobile_img.input_object_name = 'offer_image_mobile';
        mobile_img.onload = drawMobileImage;
    }

    // Fade in the "offer_image_upload" section. It could be hidden because when user selects offer type 2,
    // then we hide it in the initial stage, to keep the options as less as possible and also because we are auto generating it.
    $('#offer_image_upload').fadeIn();
}


function updateReorderedOfferTable() {
    var hidden_offer_ids_order = []
    $(".hidden_package_id").each(function(index, node) {
        hidden_offer_ids_order.push([index, parseInt(node.value)]);
    });

    // Check if the offer ids array is not empty
    if (hidden_offer_ids_order.length == 0) {
        return;
    }

    var url = '/api/v1/wl_admin/ajax_offers?action=offer_reorder';
    var DS = {hidden_offer_ids: hidden_offer_ids_order};
    $.post(url, JSON.stringify(DS), function(response) {
        if (response.status) {
            prepareAndShowExistingOfferCard();
            $("#reorderSubmitBtn").fadeOut(500);
            generateAlert(true, "Successfully updated the offers order");
        }
        else {
            generateAlert(false, response.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}


// ######################################### UTILITY FUNCTIONS #########################################################


function getDestinationOfferUrl(offer_data, offer_type, ts_pack_id, book_pack_id, pi_pack_id) {
    let url = '';
    let url_object = [];
    if(offer_type == 1) {
        url = offer_data.target_url;
    }
    else if (offer_type == 2) {
            if(offer_data.coupon_code) {
                url = "?q=" + btoa(offer_data.coupon_code) ;
            }
            // for 'priviledge_client' url structure is different 
            if ($('#priviledge_client').text() == 'True'){
                if(ts_pack_id){
                    url_object.push(`ts_pack_id=${ts_pack_id}`);
                }
                if(book_pack_id){
                    url_object.push(`book_pack_id=${book_pack_id}`);
                }
                if(pi_pack_id){
                    url_object.push(`pi_pack_id=${pi_pack_id}`);
                }
                if(!url) {
                    url = '?';
                }
                else {
                    url += "&"
                }
                url = "/cart/exam_package/0" + url + url_object.join('&');
            } 
            else {
                url = "/cart/exam_package/" + ts_pack_id + url; 
            }
    }
    return url;
}


function offerTypeChange() {
    var offer_type = $('#offer_type').val();
    $('.offer_type_2_head').attr('hidden', true); 
    $('#offer_type_2_book').attr('hidden', true); 
    $('#offer_type_2_mi').attr('hidden', true); 
    // only priviledge clients can add offers on book and MI 
    if ($('#priviledge_client').text() != 'True'){
        $('.offer_based').attr("hidden", true);
        $('#box_ts').removeClass('boxed')
    }
    if (offer_type == '1') {
        /* UPDATE VISIBILITY */
        // Because there are multiple "offer_type_2", transition is not smooth (even when 1 of the "offer_type_2" becomes invisible instead of all, callback is called)
        // Hence we fadeOut in general, but exlusively keep a check on "offer_type_2_head"
        $('.offer_based').fadeOut();
        $('.offer_type_2').fadeOut();
        $('#box_ts').fadeOut();
        $('#box_book').fadeOut();
        $('#box_mi').fadeOut();
        $('.offer_type_2_mi').fadeOut();
        $('.offer_type_2_book').fadeOut();
        $('.offer_type_2_head').fadeOut(400, function() {
            $('.offer_type_1').fadeIn();
            $('#offer_image_upload').fadeIn();                  // We also fadeIn the "offer_image_upload" as it was hidden for "offer_type" == 2
            $('.preview_image_container').fadeIn();
            $('.input_image_container').fadeIn();
        });
        /* UPDATE "required" ATTRIBUTE */
        $('.offer_type_2 select').removeAttr('required');       // Remove "required" attributed from "offer_type_2" fields as it will create issues on form submission
        $('#offer_image_upload input').prop('required', true);  // Add required attribute to image fields. They might have been removed when offer type 2 is selected as we support auto-image generation
        $('#android_only_offer').removeAttr('hidden');           // show mobile only offer for the offer_type = 1 
    } else if (offer_type == '2') {
        /* UPDATE VISIBILITY */
        $('.offer_based').fadeIn();
        $('#android_only_offer').attr('hidden', true);           // Hide mobile only offer for the offer_type = 2 
        $('#offer_image_upload').fadeOut();                     // We fade out the image container as its not important to trouble the audience for image at this point
        $('.preview_image_container').fadeOut();
        $('.input_image_container').fadeOut();
        $('.offer_type_1').fadeOut(400, function() {
            if ($('#offer_based_on_ts').prop('checked')) {
                $('.offer_type_2_head').removeAttr('hidden'); 
                $('.offer_type_2 select').prop('required', true);       // Add required attribute to "offer_type_2" fields
                $('#box_ts').fadeIn();
                $('.offer_type_2_head').fadeIn();
            }
            if ($('#offer_based_on_book').prop('checked')) {
                $('#offer_type_2_book').removeAttr('hidden');
                $('.offer_type_2_book select').prop('required', true);
                $('#box_book').fadeIn();   
                $('#offer_type_2_book').fadeIn();
            }
            if ($('#offer_based_on_mi').prop('checked')) {
                $('#offer_type_2_mi').removeAttr('hidden');
                $('.offer_type_2_mi select').prop('required', true); 
                $('#box_mi').fadeIn();  
                $('#offer_type_2_mi').fadeIn();
            }
        });
        /* UPDATE "required" ATTRIBUTE */
        $('#offer_image_upload input').removeAttr('required');  // Remove required attribute to image fields. They might have been set when offer type 1 was selected as it needs manual image upload. "required" attribute will be set again when user chooses to set for manual image.
    }
    /* CLEAN "input" and "preview" states */
    $('.preview_image_container').html('');
    $('#offer_image_upload input').val('');
}


function showImagePreview(input_object, event) {
    let file_validation = fileValidation(input_object, event);
    // This function update the "preview_container" to show the uploaded image
    if (file_validation) {
        function getPreviewImageHTML(img_src) {
            var html = `
                <div class="row">
                    <div class="col-md-12">
                        <img class="img-responsive" src="${img_src}" style="width: 100%;" />
                        <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('${input_object.name}')">Change Image</button>
                    </div>
                </div>`;
            return html;
        }
    
        var file = null;
        if (file = input_object.files[0]) {
            var reader = new FileReader();
            reader.onload = function(e) {
                var html = getPreviewImageHTML(e.target.result);
                var preview_container = getInputPreviewContainerByName(input_object.name);
                preview_container.html(html);                           // Update preview container HTML
                $(input_object).parent().fadeOut(400, function() {      // Fade out upolad input container
                    preview_container.fadeIn();                         // Fade in preview container
                });
            };
            reader.readAsDataURL(file);
        }
    }
}


function resetUploadedImage(input_object_name) {
    var input_object = $(`input[name="${input_object_name}"]`);
    input_object.prop('required', true);                            // We add "required" because if offer type 2 was used, then "required" attribute is removed because we are generating image automatically
    var preview_container = getInputPreviewContainerByName(input_object_name);
    preview_container.fadeOut(400, function() {                     // Fade out preview container
        preview_container.html('');                                 // Empty preview container HTML
        input_object.val('');                                       // Delete the original file in input container
        input_object.parent().fadeIn();                             // Fade in input container
    });
    if (MANUAL_DESKTOP_UPLOAD_FOR_PACKAGE_BASED_OFFER && MANUAL_MOBILE_UPLOAD_FOR_PACKAGE_BASED_OFFER) {
        $("#package_name").parent().parent().fadeOut(200);
    }
}


function getInputPreviewContainerByName(input_object_name) {
    // Function to return the preview container of the input object. This preview container is placed inside the parent of parent where the
    // "input_object_name" resides. In case this convention changes, only this function needs to be modified.
    return $(`input[name="${input_object_name}"]`).parent().parent().find('.preview_image_container');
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

//  Offer Restricted only for the mobile
function offerRestrictionCange() {
    let android_only = $('#android_only').prop("checked");
    if (android_only === true) {
        $('#desktop_image').fadeOut();
        $('#offer_image_desktop').removeAttr('required');  // Remove required attribute to desktop image fields.
    }
    else {
        $('#desktop_image').fadeIn();
    }
}

function offerBasedOn() {
    let offer_based_on_book = $('#offer_based_on_book').prop('checked');
    let offer_based_on_ts = $('#offer_based_on_ts').prop('checked');
    let offer_based_on_mi = $('#offer_based_on_mi').prop('checked');

    if (offer_based_on_book) {
        $('#offer_type_2_book').removeAttr('hidden');   
        $('#offer_type_2_book_package').removeAttr('hidden');  
        $('#box_book').fadeIn();
    } else {
        $('.offer_type_2_book').attr('hidden', true);  
        $('#box_book').fadeOut();
        $('.offer_type_2_book select').removeAttr('required'); 
        $('#offer_type_2_book_package').attr('hidden', true);  
        $('#book_packages').val('');
    }
    
    if (offer_based_on_ts) {
        $('.offer_type_2_head').removeAttr('hidden');   
        $('#box_ts').fadeIn();
        $('.offer_type_2').removeAttr('hidden'); 
    } else {
        $('.offer_type_2_head').attr('hidden', true);  
        $('#box_ts').fadeOut();
        $('.offer_type_2 select').removeAttr('required'); 
        $('.offer_type_2').attr('hidden', true);  
        $('#packages').val('');
    }
    
    if (offer_based_on_mi) {
        $('#offer_type_2_mi').removeAttr('hidden');
        $('#box_mi').fadeIn();
        $('#offer_type_2_mi_package').removeAttr('hidden'); 
    } else {
        $('.offer_type_2_mi').attr('hidden', true);  
        $('#box_mi').fadeOut();
        $('.offer_type_2_mi select').removeAttr('required');   
        $('#offer_type_2_mi_package').attr('hidden', true); 
        $('#mi_packages').val('');
    }
    offerTypeChange();
    packageNameAvailable();
}

function getL3ExamNamesForBook()
// function to get l3 exam names to collect the book packages details 
{
    // Prepare Book_l3 dropdown
    let url = "/api/v1/wl_admin/ajax_offers?action=get_available_l3_book_packages";
    $.getJSON(url, function(resp) {
        if (resp.status) {
            let html = "";
            $.each(resp.result.data, function(_, node) {
                html += `<option value="${node[0]}">${node[1]}</option>`
            });
            $('#l3_book_packages').html(html);
            $('#l3_book_packages').prop('selectedIndex', -1);
        } else {
            generateAlert(false, resp.msg);
        }
    });
}

function getL3ExamNamesForMi()
// function to get l3 exam names to collect the mi packages details 
{
    // Prepare Mi_l3 dropdown
    let url = "/api/v1/wl_admin/ajax_offers?action=get_available_l3_mi_packages";
    $.getJSON(url, function(resp) {
        if (resp.status) {
            let html = "";
            $.each(resp.result.data, function(_, node) {
                html += `<option value="${node[0]}">${node[1]}</option>`
            });
            $('#l3_mi_packages').html(html);
            $('#l3_mi_packages').prop('selectedIndex', -1);
        } else {
            generateAlert(false, resp.msg);
        }
    });
}

function getBookPackages(l3_id)
// function to get all book packages details at a particular l3
{
    var url = `/api/v1/wl_admin/ajax_offers?action=get_available_book_packages&l3_id=${l3_id}`;
        $.getJSON(url, function(resp) {
        var html_select = "";
        $.each(resp.result.data, function(_, pack) {
            html_select += `<option value="${pack[0]}">${pack[1]} At &#8377 ${pack[2]}</option>`;
            PACKAGE_INFO[pack[0]] = pack;
        });
        $('#book_packages').html(html_select);
        $('#book_packages').prop('selectedIndex', -1);
        $('#book_packages').parent().parent().fadeIn();
        $('#book_packages').val('');
        packageNameAvailable();
    });
}

function getMiPackages(l3_id)
// function to get all mi packages details at a particular l3
{
    var url = `/api/v1/wl_admin/ajax_offers?action=get_available_mi_packages&l3_id=${l3_id}`;
        $.getJSON(url, function(resp) {
        var html_select = "";
        $.each(resp.result.data, function(_, pack) {
            html_select += `<option value="${pack[0]}">${pack[1]} PI Sessions At &#8377 ${pack[2]}</option>`;
            PACKAGE_INFO[pack[0]] = pack;
        });
        $('#mi_packages').html(html_select);
        $('#mi_packages').prop('selectedIndex', -1);
        $('#mi_packages').parent().parent().fadeIn();
        $('#mi_packages').val('');
        packageNameAvailable();
    });
}

function getSelectedBookPackages(){
    $('#offer_coupon_code').parent().parent().fadeIn();
    $('.offer_type_2_image').fadeIn();
    packageNameAvailable();
}

function getSelectedMiPackages(){
    $('#offer_coupon_code').parent().parent().fadeIn();
    $('.offer_type_2_image').fadeIn();
    packageNameAvailable();
}

function offerBasedNotSelected() {
    if(($('#offer_based_on_ts').prop('checked') === false) && ($('#offer_based_on_mi').prop('checked') === false) && ($('#offer_based_on_book').prop('checked') === false)){
        return false;
    }
    else {
        return true;
    }
}

function packageNameAvailable() {
    // function to check if Package_name is available or not
    $('#android_only_offer').attr('hidden', true); 
    $('.preview_image_container').fadeOut();
    $('#offer_image_upload').fadeOut();
    $("#package_name").parent().parent().fadeOut();
    let offerBasedSelected = offerBasedNotSelected();
    if (!offerBasedSelected) {
        $("#package_name").val('');
        renderCanvas();
        generateAlert(false, "Please Select Any from Offer Based type");
        return;
    }
    let packName_ar = [];  // packName_ar contain all kind of package names 
    if($('#offer_based_on_ts').prop('checked')){
        if(!$('#packages').val()){
            $("#package_name").val('');
            renderCanvas();
            return;
        }
        packName_ar.push($('#package_bundles option:selected').text() + " Package");
    }
    if($('#offer_based_on_book').prop('checked')){
        if(!$('#book_packages').val()){
            $("#package_name").val('');
            renderCanvas();
            return;
        }
        packName_ar.push($('#l3_book_packages option:selected').text() + " Package");
    }
    if($('#offer_based_on_mi').prop('checked')){
        if(!$('#mi_packages').val()){
            $("#package_name").val('');
            renderCanvas();
            return;
        }
        packName_ar.push($('#l3_mi_packages option:selected').text() + " Package");
    }
    let packName = packName_ar.join(' And ');
    $("#package_name").parent().parent().fadeIn();
    $("#package_name").val(packName);
    renderCanvas();
}

function playTeaserVideo(which_video=null) {
    if (which_video == 'homepage_branding') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('How to create Homepage Branding offer Ads');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/T5kdNmsKT1M?start=40&amp;autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1');
    } else if (which_video == 'homepage_package_based') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('How to Create Homepage Package Based Offer Ads');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/h1SSqQP7Be4?start=42&amp;autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1');
    }
    $('#teaser_modal').modal('show');
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});
// ########################################################################################################
