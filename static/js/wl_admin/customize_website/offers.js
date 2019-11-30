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

var PACKAGE_INFO = null;
var MOBILE_MANUAL_UPLOAD = false;
var DESKTOP_MANUAL_UPLOAD = false;
window.onload = init();


function init() {
    // Prepare "card_1" & "card_2" interface
    prepareAndShowAddOfferCard();
    prepareAndShowExistingOfferCard();
    // We explicitly invoke below function as it will set the required attributes on given offer type fields and also set their visibility
    offerTypeChange();
}


function prepareAndShowAddOfferCard() {
    // Prepare pack_type dropdown
    var html = "";
    $.each(PACK_TYPE_DEFINITIONS, function(pack_type, pack_def) {
        html += `<option value="${pack_type}">${pack_def}</option>`
    });
    $('#package_category').html(html);
    $('#package_category').prop('selectedIndex', -1);
    // Make card visible
    $('#card_1').fadeIn();
}

function renderCanvas(pack_id) {

    var original_price, days, final_price, discount, gradient, width, height, imgData;
    var canvas = document.getElementById('offer_img_canvas'); 
    var ctx = canvas.getContext('2d');
    var imageText = {
        middle: ["Unlock Package", "& practice all", "Exams"],
    }
    var packName = $('#package_bundles option:selected').text();
    packName = packName.replace('-', ' ').replace('&', '').split(' ');
    packName = (packName.length < 3)?packName[1]:packName[1] + ' ' + packName[2];
    
    var index = PACKAGE_INFO.findIndex((e) => { return e[0] == pack_id; });
    if(index > -1){
        original_price = PACKAGE_INFO[index][3];
        days = PACKAGE_INFO[index][1];
        final_price = PACKAGE_INFO[index][2];
        discount = Math.round(((original_price-final_price)/original_price) * 100);
    }

    // Creating Desktop Image object
    const desktop_img = new Image(60, 60);
    desktop_img.onload = drawDesktopImage;
    desktop_img.src = '/static/images/static_images_banner.png';

    // Creating Mobile Image object
    const mobile_img = new Image(60, 60);
    mobile_img.onload = drawMobileImage;
    mobile_img.src = '/static/images/static_images_banner-mobile.png';

    // Function to draw desktop image on canvas
    function drawDesktopImage(){
        width = this.naturalWidth;
        height = this.naturalHeight;
        canvas.width = width;
        canvas.height = height;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(this, 0, 0);

        // Right Section
        ctx.font = "Bolder 30px Calibri";
        gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
        gradient.addColorStop("0", "magenta");
        gradient.addColorStop("1","blue");
        ctx.fillStyle = gradient;
        ctx.fillText(days + " DAYS ₹" + final_price, width - 570, (height/2)  + 16);
        
        // Middle Section 
        ctx.font = "Bolder 48px Calibri";
        gradient.addColorStop("0","yellow");
        gradient.addColorStop("0.25", "yellow");
        gradient.addColorStop("0.5","orange");
        gradient.addColorStop("0.9", "red");
        gradient.addColorStop("1.0", "red");
        ctx.fillStyle = gradient;
        ctx.fillText(imageText.middle[0], (width/2) - 300, height/2 - 43);
        ctx.fillStyle = 'white';
        ctx.fillText(imageText.middle[1], (width/2) - 300, (height/2) + 10);
        ctx.fillText(packName+" "+imageText.middle[2], (width/2) - 300, (height/2) + 65);
        
        // Left Section
        ctx.font = "Bold 60px Calibri";
        ctx.fillStyle = "white";
        ctx.fillText(discount, 290, height/2 - 60);
        imgData = canvas.toDataURL();

        $('#preview_desktop_image').html(`<img src="${imgData}" style="width: 100%;"><span class="small text-muted">Auto Generated Desktop Offer image; Don't like it? <a class="manual_upload" onclick="uploadImgManually('')">Click to upload manually</a></span>`);
        $('#desktop_img_data').val(imgData);
    }
    
    // Function to draw mobile image on canvas
    function drawMobileImage(){
        width = this.naturalWidth;
        height = this.naturalHeight;
        canvas.width = width;
        canvas.height = height;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(this, 0, 0);
      
        // Right Section
        ctx.font = "Bolder 12px Calibri";
        gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
        gradient.addColorStop("0", "magenta");
        gradient.addColorStop("1","blue");
        ctx.fillStyle = gradient;
        ctx.fillText(days + " DAYS ₹" + final_price, width/2 + 33, (height/2)  + 32);

        // Middle Section
        ctx.font = "Bolder 17px Calibri"; 
        gradient.addColorStop("0","yellow");
        gradient.addColorStop("0.25", "yellow");
        gradient.addColorStop("0.5","orange");
        gradient.addColorStop("0.9", "red");
        gradient.addColorStop("1.0", "red");
        ctx.fillStyle = gradient;
        ctx.fillText(imageText.middle[0], (width/2) , 40);
        ctx.fillStyle = 'white';
        ctx.fillText(imageText.middle[1], (width/2), 60);
        ctx.fillText(packName, (width/2), 80);
        ctx.fillText(imageText.middle[2], (width/2), 100);
        
        // Left Section
        ctx.font = "Bold 30px Calibri";
        ctx.fillStyle = "white";
        ctx.fillText(discount, 38, 63);
        imgData = canvas.toDataURL();
        $('#preview_mobile_image').html(`<img src="${imgData}" style="width: 100%;">   <span class="small text-muted">Auto Generated Mobile Offer image; Don't like it? <a class="manual_upload" onclick="uploadImgManually('mobile')">Click to upload manually</a></span>`);
        $('#mobile_img_data').val(imgData);
    }
}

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
function updateAddOffersCard() {
    // Update pack_type dropdown
    var html = "";
    $.each(PACK_TYPE_DEFINITIONS, function(pack_type, pack_def) {
        html += `<option value="${pack_type}">${pack_def}</option>`
    });
    $('#package_category').html(html);
    $('#package_category').prop('selectedIndex', -1);
    // Make card visible
    $('#card_1').fadeIn();
}


function prepareAndShowExistingOfferCard() {
    var url = "/api/v1/wl_admin/ajax_offers?action=get_existing_offers";
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            var max_col_spans = -1;
            $.each(resp.result.data, function(idx, offer) {
                var offer_info = JSON.parse(offer[3]);
                html += `
                    <tr>
                        <td>${idx+1}</td>
                        <td>${offer[2]}</td>
                        <td>
                            <a href='${getDestinationOfferUrl(offer_info, offer[1], offer[4])}' target="_blank">URL</a>
                        </td>
                        <td>
                            <a href="${offer_info.image_urls[0]}" target="_blank">Desktop</a>
                            <br />
                            <a href="${offer_info.image_urls[1]}" target="_blank">Mobile</a>
                        </td>
                        <td>${offer[1] == 1?'Branding Offer':'Package Based Offer'}</td>
                        <td>
                            <button class="btn btn-sm btn-danger animated fadeIn mt-1" type="button" value="1" onclick="deleteOffer(${offer[0]})">Delete</button>
                        </td>
                    </tr>`;
            });
            html = `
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
    $('.offer_type_2_image').fadeOut(400);
    $('.offer_type_manual_image').fadeOut();
    $('.offer_type_manual_image input').removeAttr('required');
    $('.offer_type_manual_image input').val('');
    $('.preview_image_container').html('');
    DESKTOP_MANUAL_UPLOAD = false;
    MOBILE_MANUAL_UPLOAD = false;
    var url = `/api/v1/wl_admin/ajax_offers?action=get_bundles_in_pack_type&pack_type=${pack_type}`;
    $.getJSON(url, function(resp) {
        var html_select = "";
        $.each(resp.result.data, function(idx, dt){
            html_select += `<option value="${dt[1]}"> ${dt[0]}</option>`;
        });
        $('#package_bundles').html(html_select);
        $('#package_bundles').prop('selectedIndex', -1);
        $('#package_bundles').parent().parent().fadeIn();
    });
}


function getPacksUsingBundleId(bundle_id) {
    var url = `/api/v1/wl_admin/ajax_offers?action=get_packs_in_bundle&bundle_id=${bundle_id}`;
    $.getJSON(url, function(resp) {
        var html_select = "";
        PACKAGE_INFO = resp.result.data;
        $.each(resp.result.data, function(bundle_id, pack) {
            html_select += `<option value="${pack[0]}">${pack[1]} days At &#8377 ${pack[2]}</option>`;
        });
        $('#packages').html(html_select);
        $('#packages').prop('selectedIndex', -1);
        $('#packages').parent().parent().fadeIn();
    });
}


function packageSelectionOnchange(pack_id) {
    $('#offer_coupon_code').parent().parent().fadeIn();
    $('.offer_type_2_image').fadeIn();
    renderCanvas(pack_id);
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


function card_1_resetAction() {
    location.reload();
}


// ######################################### UTILITY FUNCTIONS #########################################################


function getDestinationOfferUrl(offer_data, offer_type, package_id) {
    var url = null;
    if(offer_type == 1) {
        url = offer_data.target_url;
    }
    else if (offer_type == 2) {
        url = `/cart/exam_package/${package_id}`;
        if(offer_data.coupon_code) {
            url += `?q=${btoa(offer_data.coupon_code)}`;
        }
    }
    return url;
}

function offerTypeChange() {
    var offer_type = $('#offer_type').val();
    if (offer_type == '1') {
        // Because there are multiple "offer_type_2", transition is not smooth (even when 1 of the "offer_type_2" becomes invisible instead of all, callback is called)
        // Hence we fadeOut in general, but exlusively keep a check on "offer_type_2_head"
        $('.offer_type_2_image').fadeOut();
        $('.offer_type_2').fadeOut();
        $('.offer_type_2_head').fadeOut(400, function() {
            $('.offer_type_1').fadeIn();
        });
        // Remove "required" attributed from "offer_type_2" fields as it will create issues on form submission
        $('.offer_type_2 select').removeAttr('required');
        $('.offer_type_2_image input').removeAttr('required');
        // Add required attribute to "offer_type_1" fields
        $('.offer_type_1 input').prop('required', true);
        // Added required attribute from "offer_type_manual_image" fields
        $('.offer_type_manual_image').fadeIn(400);
        $('.offer_type_manual_image input').prop('required', true);
        $('.offer_type_manual_image input').css('display', '');
        $('.offer_type_manual_image input').val('');
        $('.offer_type_manual_image span').css('display', '');
        $('.preview_image_container').html('');
        DESKTOP_MANUAL_UPLOAD = true;
        MOBILE_MANUAL_UPLOAD = true;
    } else if (offer_type == '2') {
        $('.offer_type_manual_image').fadeOut(400);
        $('.offer_type_1').fadeOut(400, function() {
            $('.offer_type_2_head').fadeIn();
        });
        // Remove "required" attributed from "offer_type_1" fields as it will create issues on form submission
        $('.offer_type_1 input').removeAttr('required');
        // Add required attribute to "offer_type_2" fields
        $('.offer_type_2 select').prop('required', true);
        // Remove required attribute from "offer_type_manual_image" fields as images will be auto-generated
        $('.offer_type_manual_image input').removeAttr('required');
        $('.offer_type_manual_image input').css('display', 'none');
        $('.offer_type_manual_image span').css('display', 'none');
        $('.offer_type_manual_image input').val('');
        DESKTOP_MANUAL_UPLOAD = false;
        MOBILE_MANUAL_UPLOAD = false;
    }
}


function showImagePreview(input_object) {
    // This function update the "preview_container" to show the uploaded image
    var html_id = input_object.id;
    function getPreviewImageHTML(img_src) {
        var html = `
            <div class="row">
                <div class="col-md-12">
                    <img class="img-responsive" src="${img_src}" style="width: 100%;" />
                    <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('${html_id}')">Change Image</button>
                </div>
            </div>`;
        return html;
    }

    var file = null;
    if (file = input_object.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            var html = getPreviewImageHTML(e.target.result);
            var preview_container = $(`#${html_id}`).parent().find('.preview_image_container');
            preview_container.html(html);                   // Update preview container HTML
            $(`#${html_id}`).fadeOut(400, function() {      // Fade out upolad input container
                preview_container.fadeIn();                 // Fade in preview container
            });
        };
        reader.readAsDataURL(file);
    }
}


function resetUploadedImage(html_id) {
    var preview_container = $(`#${html_id}`).parent().find('.preview_image_container');
    preview_container.fadeOut(400, function() {             // Fade out preview container
        preview_container.html('');
        $(`#${html_id}`).val('');                           // Delete the original file in input container
        $(`#${html_id}`).fadeIn();                          // Fade in input container
    });
}


$('#card_1 form').on('submit', function(e){
    e.preventDefault();
    var formData = new FormData($(this)[0]);

    if(!DESKTOP_MANUAL_UPLOAD)
        formData.append('offer_image_desktop', dataURItoBlob($('#desktop_img_data').val()), 'banner.png');
        
    if(!MOBILE_MANUAL_UPLOAD)
        formData.append('offer_image_mobile', dataURItoBlob($('#mobile_img_data').val()), 'banner_mobile.png');
        
    $.ajax({
        type: 'POST',
        url: '/api/v1/wl_admin/ajax_offers?action=offer_add',
        data: formData,
        processData: false,
        contentType: false
    }).done(function(response){
        card_1_resetAction();
    });
});

function uploadImgManually(device){
    $('.offer_type_manual_image').fadeIn(200);
    if(device == 'mobile'){
        MOBILE_MANUAL_UPLOAD = true;
        $('#offer_image_mobile').prop('required', true);
        $('#offer_image_mobile').css('display', '');
        $('#offer_image_mobile').next().next('span').css('display', '');
        $('#preview_mobile_image').html('');
    }
    else{
        DESKTOP_MANUAL_UPLOAD = true;
        $('#offer_image_desktop').prop('required', true);
        $('#offer_image_desktop').css('display', '');
        $('#offer_image_desktop').next().next('span').css('display', '');
        $('#preview_desktop_image').html('');
    }

    if(MOBILE_MANUAL_UPLOAD && DESKTOP_MANUAL_UPLOAD)
        $('.offer_type_2_image').fadeOut(400);
}
// ########################################################################################################