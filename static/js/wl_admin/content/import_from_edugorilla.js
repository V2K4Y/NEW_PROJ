/*
    This is not a piece of code, but a piece of magic.
    Let it embrace your life, and you will feel the joy of love again.
                                            - 21 Nov 2018 (commit id: ca21ac871624305558cbd427c534e2619015215e)
*/

"use strict";
window.onload = updateNextCard(-1, null);
var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
var STORE_AGE = 4;       // In seconds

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
        console.log("level:", curr_level);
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
            <div class="col-6 col-sm-6 col-md-6 text-right">
                <b>Activate all</b>
            </div>
            <div class="col-6 col-sm-6 col-md-6 text-left">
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
    console.log('>> data', data);
    if (data.all_active_count > 1 || !data.single_active_check_passed || !data.check_stat) {
        alert('Somethinhg went wrong.');
    } else {
        // Update the modal text
        if (data.check_stat[0] == -1) {
            $('#optional_yyzz').hide();
            $('#xxyy').html("all the EduGorilla hosted exams");
        } else {
            $('#optional_yyzz').show();
            $('#xxyy').html(last_btn_name);
        }
        // Dump the data locally
        $('#quantum_hypocrisy_in_parallel_universe').html(JSON.stringify(data));
        // Activate the modal
        $('#dangerModal').modal("show");
    }
}

function submitAction() {
    // Hide the import confirmation modal
    $('#dangerModal').modal("hide");
    // Show the import status modal
    $('#progressModal').modal("show");
    $("#importbtn").attr('disabled', true);
    $("#importbtn").css('cursor', 'not-allowed');
    var url = "/wl_admin/content/import_from_edugorilla";
    $.ajax({
        type: 'POST',
        url: url,
        data: $('#quantum_hypocrisy_in_parallel_universe').html(),
        contentType: 'application/json',
        dataType: 'json',
        success: function () {
            // Dump in session to be shown at next page
            sessionStorageDumpData("Successfully imported");
            $("#importStatusMsg h5").html('Creating offer slider for homepage');
            // Add offer slider
            addOfferForL0();
        },
        error: function (xhr, status, err) {
            alert('Somethinhg went wrong.');
        }
    });
}

function sessionStorageDumpData(msg) {
    var sess_json = JSON.stringify({
            'MSG': msg,
            'DUMP_TIME': (new Date()).getTime(),
            'STORE_AGE': STORE_AGE
        });
    sessionStorage.setItem(SESSION_STORE_KEY_NAME, sess_json);
}

function addOfferForL0() {
    $.get('/api/v1/wl_admin/ajax_offers?action=get_existing_offers', function(response) {
        if (response.status) {
            // Check if any offer is in database or not
            if (response.result.data.length == 0) {
                var allL0Ids = [];
                // Get selected L0 ids
                $("#L0_card").find('button.active').each(function(_, node) {
                    allL0Ids.push(node.id.split('_')[1]);
                });
                var randomSelectedL0s = allL0Ids.sort(() => Math.random() - Math.random()).slice(0, 2);
                // Get package details regarding the selected L0 ids
                $.get('/api/v1/wl_admin/ajax_offers?action=get_packs_using_exam_ids', {'exam_ids': JSON.stringify(randomSelectedL0s)}, function (response) {
                    if (response.status) {
                        var data = response.result.data;
                        renderCanvas(data[0], 0).then(function(resp) {
                            addOffer(resp);
                            if (data.length > 1) {
                                renderCanvas(data[1], 1).then(function(resp) {
                                    addOffer(resp);
                                });
                            }
                        });
                    }
                });
            }
            else {
                $("#importStatusMsg h5").html('Successfully imported the exams');
                setTimeout(() => location.href = '/wl_admin', 2000);
            }
        }
        else {
            console.log(response.msg);
        }
    });
}

function renderCanvas(data, index) {
    return new Promise((resolve, _) => {
        // Aggergate the package related information
        let pack_id = data[0];
        let pack_name = data[1];
        let final_price = data[2];
        let original_price = data[3];
        let days = data[4];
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
                    ctx.fillText(days + " DAYS ₹" + final_price, width - 570, (height/2)  + 16);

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
                };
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
                    ctx.fillText(days + " DAYS ₹" + final_price, width/2 + 33, (height/2)  + 32);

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
                };
            });
        }
        var desktopImage = drawDesktopImage().then((x) => x);
        var mobileImage = drawMobileImage().then((x) => x);
        Promise.all([desktopImage, mobileImage]).then(function(values) {
            let offer_images = Object.assign({}, values[0], values[1]);
            let return_ds = {
                packages: pack_id,
                offer_name: `${pack_name} (${days} days)`,
                offer_type: 2
            };
            return_ds = Object.assign({}, return_ds, offer_images)
            resolve(return_ds);
        });
    });
}

// Add offer slider
function addOffer(data) {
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
    var formHtml = `
        <form id="offer">
            <input type="text" name="offer_name" value="${data.offer_name}">
            <input type="text" name="offer_type" value="${data.offer_type}">
            <input type="text" name="packages" value="${data.packages}">
        </form>`;
    $('#offers').html(formHtml);

    // Prepare formData from existng elements
    var formData = new FormData($('#offer')[0]);
    formData.append('offer_image_desktop', dataURItoBlob(data.offer_image_desktop), 'banner.png');
    formData.append('offer_image_mobile', dataURItoBlob(data.offer_image_mobile), 'banner_mobile.png');

    // Submit data to server
    $.ajax({
        type: 'POST',
        url: '/api/v1/wl_admin/ajax_offers?action=offer_add',
        data: formData,
        processData: false,
        contentType: false
    }).done(function(response) {
        $("#importStatusMsg h5").html('Successfully imported the exams');
        setTimeout(() => location.href = '/wl_admin', 2000);
    });
}