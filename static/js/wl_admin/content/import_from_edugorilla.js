/*
    This is not a piece of code, but a piece of magic.
    Let it embrace your life, and you will feel the joy of love again.
                                            - 21 Nov 2018 (commit id: ca21ac871624305558cbd427c534e2619015215e)
*/

"use strict";
window.onload = init;
var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
var STORE_AGE = 4;       // In seconds
let CURRENCY_SYMBOL = '₹';

function init() {
    updateNextCard(-1, null);
    $('body').on('website_feature_loaded', function() {
        let features_cookie = getCookie('website_features_status');
        if(features_cookie != null) {
            let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
            if ('currency_symbol' in features_cookie_data) {
                CURRENCY_SYMBOL = features_cookie_data['currency_symbol'];
            }
        }
    });
}

function btnAction(obj) {
    /*
    If the btn is already active, no need to call below. This saves un-necessary API call.
    Only in 1 case this has to be differentitated, when the all are active with triggered switch. In such cases,
    we can enter the below block after checking the state of activate_all switch.
    Hence switch in same card level should always be deactivated in general by single button click.
    */
    var curr_level = parseInt($(obj).attr('id').split('_')[0][1]);
    var activate_switch = $(`#L${curr_level} div:eq(2) div input`);
    if (!$(obj).hasClass("active") || activate_switch.prop('checked')) {
        // Remove active from all
        $(`#L${curr_level}`).find('button').each(function (_, node) {
            $(node).removeClass("active");
        });
        // Activate current
        $(obj).addClass("active");
        // General deactivation of switch
        activate_switch.prop('checked', false);
        // Update the next card
        var id = $(obj).attr('id').split('_')[1];
        updateNextCard(curr_level, id);
    }
    // Show submit only after a button action or activate all (submit is hidden in general)
    $('#mySubmit').show();
}

function updateNextCard(caller_level, id) {
    if (id == null) {
        // This happens only for the first call
        var url = "/wl_admin/content/import_from_edugorilla?action=get_exam_names";
    } else {
        var url = `/wl_admin/content/import_from_edugorilla?action=get_exam_names&L${caller_level}_id=` + id;
    }
    var curr_level = caller_level + 1;
    $.getJSON(url, function (json_data) {
        // Update card buttons
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += getBtnElement(curr_level, node);
        });
        $(`#L${curr_level} div:eq(1)`).html(temp);
        // Show the overall card
        $(`#L${curr_level}`).parent().show();
        // Add activate button
        $(`#L${curr_level} div:eq(2)`).html(getSwitchElement());
        if (id != null) {
            // Activate all buttons as general propoerty except first call
            $(`#L${curr_level} div:eq(2) input`).click();
            // Chain clean next cards
            chainClean(curr_level);
        }
    });
}

function getBtnElement(level, node) {
    return `
        <button class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L${level}_${node[0]}" onclick="btnAction(this)">
            ${node[1]}
        </button>`;
}

function getSwitchElement() {
    return `
        <div class="row" style="margin-top: 6px;">
            <div class="col-6 col-sm-6 col-md-6 ${getCookie('lang') === '15' ? 'text-left' : 'text-right'}">
                <b>Activate all</b>
            </div>
            <div class="col-6 col-sm-6 col-md-6 ${getCookie('lang') === '15' ? 'text-right' : 'text-left'}">
                <label class="switch switch-label switch-pill switch-primary">
                    <input class="switch-input" type="checkbox" onclick="activateSwitchAction(this);">
                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                </label>
            </div>
        </div>
        `;
}

function activateSwitchAction(obj) {
    var buttons = $(obj).parent().parent().parent().parent().parent().find('div.card-body').find('button');
    if ($(obj).prop('checked')) {
        // Activate all for current
        $(buttons).each(function (_, node) {
            $(node).addClass("active");
        });
        // Clean all cards at next level & explictly tell chainClean() not to uncheck the switch
        var curr_level = parseInt($(buttons[0]).parent().parent().attr('id').split('_')[0][1]);
        chainClean(curr_level, true);
    } else {
        $(buttons).each(function (_, node) {
            $(node).removeClass("active");
        });
    }
    // Show submit only after a button action or activate all (submit is hidden in general)
    $('#mySubmit').show();
}

function chainClean(curr_level, triggered_by_activate_action = false) {
    // Add complete mark in previous
    $(`#L${curr_level - 1} div:eq(0) span:eq(0)`).html('<i class="nav-icon cui-task"></i>&nbsp;&nbsp;');
    // Add star mark in current
    $(`#L${curr_level} div:eq(0) span:eq(0)`).html(`<i class="nav-icon cui-star"></i>&nbsp;&nbsp;`);
    // Clean all cards after curr_level
    for (var idx = curr_level + 1; idx <= 4; idx++) {
        $(`#L${idx} div:eq(1)`).html('');
        $(`#L${idx} div:eq(2)`).html('');
        $(`#L${idx} div:eq(0) span:eq(0)`).html('');
        $(`#L${idx}`).parent().hide();
    }
    /*
    Cases:
        1. In normal cases, chainCLean() would be called by single button click. Hence it should always check for unchecking the activate all switch
           Because if it was activated by activateSwitchAction(), then any click on a single button of same card should deactivate it.
           Hence it should do the following:
                > Activate the switch of next indicating that all are selected, if no-one disturbs it

        2. However chainCLean() can also be triggered by activateSwitchAction(), where the expected behavious should be:
                > Uncheck the default triggered active switch of next card (otherwise the submit test will fail)
                > Remove active from any button in next card (otherwise the submit test will fail)
    */
    if (triggered_by_activate_action) {
        $(`#L${curr_level + 1} div:eq(2) div input`).prop('checked', false);
        $(`#L${curr_level + 1} div:eq(1)`).find('button').each(function (_, node) {
            $(node).removeClass("active");
        });
    } else {
        $(`#L${curr_level + 1} div:eq(2) div input`).click();
    }
}

function verifySelectionsConfirmSubmit() {
    /*
    If (the submit was triggered after checking any of the "Activate all",):
        send the id of the previous activated card.
    Else:
        send the id of last activated card
    Note: These have to be done only after checks to prevent unknown corner cases, reason why "check_count" & "check_stat" is used
    */
    function getActiveButtonIndex(buttons) {
        var local_count = 0;
        var local_idx = null;
        var name = null;
        buttons.each(function (idx_btn, node) {
            if ($(node).hasClass('active')) {
                local_count += 1;
                local_idx = parseInt($(node).attr('id').split('_')[1]);
                name = $(node).text().trim();
            }
        });
        return [local_count, local_idx, name];
    }
    // Verifying Selections
    var data = { 'all_active_count': 0, 'check_stat': null, 'single_active_check_passed': true };
    var last_btn_name = null;
    for (var idx_card = 0; idx_card <= 4; idx_card++) {
        if ($(`#L${idx_card} div:eq(2) div input`).prop('checked')) {
            if (idx_card == 0) {
                data.check_stat = [-1, null];
            } else {
                // Get the id of the previous checked card
                var buttons = $(`#L${idx_card - 1} button`);
                var local_stat = getActiveButtonIndex(buttons);
                data.check_stat = [idx_card - 1, local_stat[1]];
                last_btn_name = local_stat[2];
            }
            data.all_active_count += 1;
        } else {
            var buttons = $(`#L${idx_card} button`);
            var local_stat = getActiveButtonIndex(buttons);
            if (local_stat[0] == 1) {
                data.check_stat = [idx_card, local_stat[1]];
                last_btn_name = local_stat[2];
            } else if (local_stat[1] > 1) {
                data.single_active_check_passed = false;
                break;
            }
        }
    }
    /*
    Based on above:
        1. if 'all_active_count' > 1            - wrong
        2. if 'single_active_check' == false    - wrong
    */
    if (data.all_active_count > 1 || !data.single_active_check_passed || !data.check_stat) {
        alert('Somethinhg went wrong.');
    } else {
        // Update the modal text
        if (data.check_stat[0] == -1) {
            $('#optional_yyzz').hide();
            $('#xxyy').html("all the exams from Database");
        } else {
            $('#optional_yyzz').show();
            $('#xxyy').html(last_btn_name);
        }
        // Dump the data locally
        $('#quantum_hypocrisy_in_parallel_universe').html(JSON.stringify(data));
        // Activate the modal
        $('#confirmationModal').modal("show");
    }
}

function submitAction() {
    // We disable the import button so that even if a user double-clicks on it by mistake, it wouldn't result in 2 API calls
    $("#importbtn").attr('disabled', true);
    $("#importbtn").css('cursor', 'not-allowed');

    // Hide the confirmation modal
    $('#confirmationModal').modal("hide");

    // Show the progress modal
    $('#progressModal').modal("show");
    var url = "/wl_admin/content/import_from_edugorilla";
    $.ajax({
        type: 'POST',
        url: url,
        data: $('#quantum_hypocrisy_in_parallel_universe').html(),
        contentType: 'application/json',
        dataType: 'json',
        success: function () {
            // Add offer slider
            addOfferForL0();
        },
        error: function (xhr, status, err) {
            if(xhr.status == 504) {
                // Check if server has responded with gateway timeout error. If it has then show custom alert.
                alert('Server is taking long to import all selected tests, All selected tests will be imported to your portal in some time.');
                formSuccessAction();
            }else {
                alert('Something went wrong.');
            }
        }
    });
}

function addOfferForL0() {
    $.get('/api/v1/wl_admin/ajax_offers?action=get_existing_offers', function(resp_1) {
        if (resp_1.status) {
            // Check if any offer is in database or not
            let current_offers_count = resp_1.result.data.length;
            if (current_offers_count == 0) {
                // Update progress modal
                $("#importStatusMsg h5").html('Creating offer images for homepage');

                // Create max 2 offers
                let selected_l0_ids = $("#L0 .card-body button.active").map((_, node) => parseInt(node.id.split('_')[1])).toArray();
                let randomized_2_l0s = selected_l0_ids.sort(() => Math.random() - Math.random()).slice(0, 2);
                $.get('/api/v1/wl_admin/ajax_offers?action=get_packs_using_exam_ids', {'exam_ids': JSON.stringify(randomized_2_l0s)}, function (resp_2) {
                    if (resp_2.status) {
                        let packages_array = resp_2.result.data.slice(0, 2);        // Result can have more than 2 packages. Hence just slicing for safe side.
                        let offer_creation_promises = []
                        $.each(packages_array, function(_, pack) {
                            offer_creation_promises.push(extractCanvasDataAndUpdateOffersDatabase(pack));
                        });
                        Promise.all(offer_creation_promises).then(values => {
                            formSuccessAction();
                        });
                    } else {
                        $("#importStatusMsg h5").html(resp_2.msg);
                    }
                });
            }
            else {
                formSuccessAction();
            }
        } else {
            $("#importStatusMsg h5").html(resp_1.msg);
        }
    }).fail(function() {
        $("#importStatusMsg h5").html('Server side error');
    });
}

function extractCanvasDataAndUpdateOffersDatabase(package_data) {
    // Aggergate the package related information
    let pack_id = package_data[0];
    let pack_name = package_data[1];
    let final_price = package_data[2];
    let original_price = package_data[3];
    let days = package_data[4];
    let imageText = {middle: "Unlock"};
    let discount = Math.round(((original_price-final_price)/original_price) * 100);

    // Prepare canvas
    let canvas = $('#createOfferImages')[0];
    let ctx = canvas.getContext('2d');

    function drawDesktopImage() {
        return new Promise((resolve, _) => {
            // Creating Desktop Image object
            var desktop_img = new Image(60, 60);
            desktop_img.src = '/static/images/wl_admin_package_images/static_images_banner.png';
            desktop_img.input_object_name = 'offer_image_desktop';
            desktop_img.onload = () => {
                let tempImgData = {};
                // Function to draw desktop image on canvas
                let width = desktop_img.naturalWidth;
                let height = desktop_img.naturalHeight;
                canvas.width = width;
                canvas.height = height;
                ctx.clearRect(0,0,canvas.width,canvas.height);
                ctx.drawImage(desktop_img, 0, 0);

                // Right Section
                ctx.font = "Bolder 30px Calibri";
                let gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
                gradient.addColorStop("0", "magenta");
                gradient.addColorStop("1","blue");
                ctx.fillStyle = gradient;
                ctx.fillText(days + " DAYS "+ CURRENCY_SYMBOL + final_price, width - 570, (height/2)  + 16);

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
                let packnameWithCustomString = `${pack_name}`;
                let packTextWidth = ctx.measureText(packnameWithCustomString).width;
                let packOffsetWidth = (packageFieldWidth - packTextWidth) / 2;
                let packNameStartingPoint = (width/2 - 308) + packOffsetWidth;
                ctx.fillStyle = 'white';
                ctx.fillText(packnameWithCustomString, packNameStartingPoint, (height/2) + 38);

                // Left Section
                ctx.font = "Italic 58px Arial";
                ctx.fillStyle = "white";
                ctx.rotate(6.17847);
                ctx.fillText(discount, 270, height/2 - 22);
                
                let imgData = canvas.toDataURL();
                tempImgData[desktop_img.input_object_name] = imgData;
                resolve(tempImgData);
            }
        });
    }

    function drawMobileImage() {
        return new Promise((resolve, _) => {
            // Creating Mobile Image object
            var mobile_img = new Image(60, 60);
            mobile_img.src = '/static/images/wl_admin_package_images/static_images_banner-mobile.png';
            mobile_img.input_object_name = 'offer_image_mobile';
            mobile_img.onload = () => {
                let tempImgData = {};
                // Function to draw mobile image on canvas
                let width = mobile_img.naturalWidth;
                let height = mobile_img.naturalHeight;
                canvas.width = width;
                canvas.height = height;
                ctx.clearRect(0,0,canvas.width,canvas.height);
                ctx.drawImage(mobile_img, 0, 0);
                
                // Right Section
                ctx.font = "Bolder 12px Calibri";
                let gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
                gradient.addColorStop("0", "magenta");
                gradient.addColorStop("1","blue");
                ctx.fillStyle = gradient;
                ctx.fillText(days + " DAYS "+ CURRENCY_SYMBOL + final_price, width/2 + 33, (height/2)  + 32);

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
                ctx.fillText(imageText.middle, (width/2 + (packageFieldWidth-unlockTextWidth)/2) , 59);
                // Calculate the offset width of the package name for mobile image
                let packnameWithCustomString = `${pack_name}`;
                let packTextWidth = ctx.measureText(packnameWithCustomString).width;
                let packOffsetWidth = (packageFieldWidth - packTextWidth) / 2;
                ctx.fillStyle = 'white';
                ctx.fillText(packnameWithCustomString, (width/2 + packOffsetWidth), 83);

                // Left Section
                ctx.font = "Italic 28px Arial";
                ctx.fillStyle = "white";
                ctx.rotate(6.17847);
                ctx.fillText(discount, 28, 68);

                let imgData = canvas.toDataURL();
                tempImgData[mobile_img.input_object_name] = imgData;
                resolve(tempImgData);
            }
        });
    }

    // Resolve the canvas promises and update database
    return new Promise((resolve, _) => {
        Promise.all([drawDesktopImage(), drawMobileImage()]).then(async function(values) {
            let offer_images_ds = Object.assign({}, values[0], values[1]);
            let final_offer_ds = {
                packages: pack_id,
                offer_name: `${pack_name} (${days} days)`,
                offer_type: 2
            };
            final_offer_ds = Object.assign({}, final_offer_ds, offer_images_ds)
            await updateOfferDatabase(final_offer_ds);
            resolve();
        });
    });
}

function updateOfferDatabase(data) {
    // Add offer slider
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

    // Prepare formData from existng elements
    var formData = new FormData($('#offer')[0]);
    formData.append('offer_name', data.offer_name);
    formData.append('offer_type', data.offer_type);
    formData.append('packages', data.packages);
    formData.append('offer_image_desktop', dataURItoBlob(data.offer_image_desktop), 'banner.png');
    formData.append('offer_image_mobile', dataURItoBlob(data.offer_image_mobile), 'banner_mobile.png');
    // Submit data to server and return the promise so that it can be awaited
    return $.ajax({
        type: 'POST',
        url: '/api/v1/wl_admin/ajax_offers?action=offer_add',
        data: formData,
        processData: false,
        contentType: false
    });
}


function formSuccessAction() {
    // Dump in session message that will be shown at next page
    sessionStorageDumpData("Successfully imported exams");

    // Update progress status and redirect user
    $("#importStatusMsg h5").html('Successfully imported the exams');
    $("#progressModal").delay(1000).fadeOut();
    $(".egAlertTop strong").html("imported successfully");
    $(".egAlertTop").fadeIn(2000).delay(4000).fadeOut();
    setTimeout(() => location.reload(), 2000);
}

function sessionStorageDumpData(msg) {
    var sess_json = JSON.stringify({
            'MSG': msg,
            'DUMP_TIME': (new Date()).getTime(),
            'STORE_AGE': STORE_AGE
        });
    sessionStorage.setItem(SESSION_STORE_KEY_NAME, sess_json);
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});