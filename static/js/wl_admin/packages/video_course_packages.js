"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC * 60;
const CONST_HOUR = CONST_MIN * 60;
const CONST_DAY = CONST_HOUR * 24;
const SCREEN_WIDTH = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);

let TEMP_DROPBOX_UPLOAD_CONFIG = null;
let NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE = false;
let VDCO_BASE_PRICE = 0;
let INTERNATIONAL_CURRENCY = false;
let ATTACHED_VIDEO_DS = {};
let FOLDERS = [];
let CURRENCY_SYMBOL = '₹';
let VIDEO_COURSE_DAFALUT_HIGHLIGHTS = null;
let CHECK_MULTI_RES_VIDEO_FEATURE_ENABLED = false;
let MULTI_VIDEO_SELECT = {
    'existing_course' : [],
    'new_course': {}
}

$('body').on('website_feature_loaded', function() {
    init();
});

function init() {
    showCreateNewCourseCard();
    resetExistingCoursesFilters(1);

    // For desktop view, we need the modal to be larger than achievable from "modal-lg". Hence we are setting it manually below.
    const screen_width = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
    if (screen_width > 768) {
        $("#modal_add_video_from_gallery .modal-dialog").css("max-width", "60%");
        $("#modal_new_video_upload .modal-dialog").css("max-width", "60%");
        // We explicitly need to make the modal width 80% for WebView
        $("#modal_existing_video_in_selected_course .modal-lg").css("max-width", "80%");
    }
    CURRENCY_SYMBOL = getCurrencySymbol();
    INTERNATIONAL_CURRENCY = CURRENCY_SYMBOL === '₹'? false : true;
    $('.currency_box').text(CURRENCY_SYMBOL);

     // Initialize the carousel
     $('.carousel').carousel();
     // Start auto-scrolling
     setInterval(function() {
         $('.carousel').carousel('next');
     }, 4000);  // Set the interval for auto-scrolling in milliseconds
}

function showCreateNewCourseCard() {
    $(".create_video_course_step_1_items").show();
    $(".create_video_course_step_2_items").hide();
    $("#card_create_new_video_course").fadeIn();
    updateNextTaxonomyDropdownLevels("new_course_target", -1, null);
    let url = "/wl_admin/packages/video_course_packages";
    let request_ds = {
        action: 'check_video_course_enabled_features'
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            if ('ft_allow_multi_res_video' in resp.result.data) {
                CHECK_MULTI_RES_VIDEO_FEATURE_ENABLED = true;
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function fileValidation(element) {
    let file = element.files;
    // Check if any file is selected
    if (file.length > 0) {
        let file_extension = file.item(0).name.split('.').pop();
        let accepted_extensions = ['jpg', 'jpeg', 'png'];
        if(!accepted_extensions.includes(file_extension)) {
            alert("Invalid File. Please select a JPG or PNG File!");
            $(element).val('');
            return false;
        }
    }
    return true;
}

function updateExistingCoursesCard(page_id) {
    let selcted_l0_id = $(`#existing_courses_L0 option:selected`).val();
    let selcted_l1_id = $(`#existing_courses_L1 option:selected`).val();
    let selcted_l2_id = $(`#existing_courses_L2 option:selected`).val();
    let exam_filter_level = selcted_l2_id ? 2 : (selcted_l1_id ? 1 : (selcted_l0_id ? 0 : null));
    let exam_filter_level_id = selcted_l2_id ? selcted_l2_id : (selcted_l1_id ? selcted_l1_id : selcted_l0_id);
    let course_name = $("#card_existing_courses input[name='course_name']").val().trim();
    let request_ds = {
        'action': 'get_existing_courses',
        'page_id': page_id,
    }

    // Adding optional filters in DS
    if (exam_filter_level !== null) {
        request_ds['exam_filter_level'] = exam_filter_level;
        request_ds['exam_filter_level_id'] = exam_filter_level_id;
    }
    if (course_name) {
        request_ds['course_name'] = course_name;
    }

    let url = "/wl_admin/packages/video_course_packages";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let html_pagiation = "", html_existing_courses = "";
            let json_data = resp.result.data;
            // On API call, trying to load video course default highlights in Global variable VIDEO_COURSE_DAFALUT_HIGHLIGHTS to update create new video course form.
            if (json_data['default_highlights']) {
                VIDEO_COURSE_DAFALUT_HIGHLIGHTS = json_data['default_highlights'];
                enableCustomHighlights();
            }
            VDCO_BASE_PRICE = json_data.vdco_base_price
            let min_base_price = INTERNATIONAL_CURRENCY ? 1 : VDCO_BASE_PRICE;            
            $("input[name='current_price']").attr("min", min_base_price);
            $("input[name='original_price']").attr("min", min_base_price);
            if (json_data['count'] > 0) {
                html_existing_courses = getExistingCoursesHTML(json_data['courses_data'], json_data['max_row_per_page'], page_id);
                html_pagiation = getPaginationHTML(json_data['count'], json_data['max_row_per_page'], page_id, "updateExistingCoursesCard");
            } else {
                html_existing_courses = `
                    <div class="text-center">
                        <div class="text-muted">
                            Course Not Found.
                        </div>
                        <div>
                            <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                        </div>
                    </div>`;
            }
            let html = `<div class="mt-4">${html_existing_courses}</div>`;
            if (html_pagiation) {
                html += `<div class="mt-1">${html_pagiation}</div>`
            }
            $("#table_existing_classes").html(html);        // Add HTML to DOM
            $('[data-toggle="tooltip"]').tooltip();         // Enable the tooltip present in the HTML
            $("#card_existing_courses").fadeIn();           // Fade in the card
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
    window.scrollTo(0, 700);
}

function nextStepAddVideos() {
    [FOLDERS, ATTACHED_VIDEO_DS] = [[], {}];  // Since a new course is being created so there are no videos in the current course
    // Check form validity
    let form_node = $("#form_create_video_course_step_1");
    let orig_price = parseFloat(form_node.find("input[name='original_price']").val());
    let curr_price = parseFloat(form_node.find("input[name='current_price']").val());
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    if(orig_price < curr_price) {
        generateAlert(false, "Original price cannot be less than current price");
        return;
    }
    // Proceed to step 2
    $("html, body").animate({ scrollTop: 0 }, "slow");      // Scroll to top as the page remains little lower in step 1 and user expects it to goto top.
    $(".create_video_course_step_1_items").fadeOut(400, function () {
        if ($(`#checkbox_filter`)[0].checked === false) {
            if ($("#create_video_course_step_2 .callout").length === 0) {
                appendVideoUploadHTML();
            }
            $(".create_video_course_step_2_items").fadeIn();
        } else {
            if ($(`#create_video_course_step_1_5 .row .eg_video_parent_folder`).length === 0) {
                addNewVideosFolder();
            }
        }
    });
}

function addNewVideosFolder() {
    // Before proceeding check if previous edit box was completed
    if ($(`#create_video_course_step_1_5 .row .eg_video_parent_folder input:not(:disabled)`).length !== 0) {
        generateAlert(false, "Please complete the previous folder before adding a new one");
        return;
    }
    let folder_index = $(`#create_video_course_step_1_5 .row .eg_video_parent_folder`).length;
    let html = `
        <div class="my-2 col-md-3 col-6 text-center folder_object eg_video_parent_folder">
            <div onclick="addVideosInFolder(${folder_index}, this)">
                <i class="fa fa-folder-open" style="font-size: 6vw;"></i>
            </div>
            <div>
                <input class="text-center w-75 ellipsis-text" value="Folder ${folder_index+1}" required>
            </div>
        </div>`;
    if (folder_index === 0) {
        html = `
            <div class="row">${html}</div>
            <div class="row justify-content-center">
                <div class="row justify-content-center" id="folders"></div>
                <button class="btn btn-sm btn-success mt-3 mr-2" title="Add A New Folder" type="button" style="border-radius: 50%; button:hover{cursor: pointer;}" onclick="addNewVideosFolder()">
                    <i class="fa fa-plus" aria-hidden="true"></i>
                </button>
                <button class="btn btn-sm btn-danger mt-3 mr-2" title="Delete Latest Folder" type="button" style="border-radius: 50%;" onclick="removeVideosFolder()">
                    <i class="fa fa-trash" aria-hidden="true"></i>
                </button>
            </div>`;
        $(`#create_video_course_step_1_5`).html(html);
    } else {
        $(`#create_video_course_step_1_5 .row`).first().append(html);
    }
}

function removeVideosFolder() {
    if (parseInt($(`#create_video_course_step_1_5 .row .eg_video_parent_folder`).length) === 1) {
        generateAlert(false, "There Must be At Least One Folder in the Video Course");
        return false;
    }
    if (ATTACHED_VIDEO_DS[parseInt($(`#create_video_course_step_1_5 .row .eg_video_parent_folder`).length) - 1]) {
        delete ATTACHED_VIDEO_DS[parseInt($(`#create_video_course_step_1_5 .row .eg_video_parent_folder`).length) - 1];
    }
    if (MULTI_VIDEO_SELECT['new_course'][parseInt($(`#create_video_course_step_1_5 .row .eg_video_parent_folder`).length) - 1]) {
        delete MULTI_VIDEO_SELECT['new_course'][parseInt($(`#create_video_course_step_1_5 .row .eg_video_parent_folder`).length) - 1];
    }
    $(`#create_video_course_step_1_5 .row .eg_video_parent_folder:last`).remove();
}

function addVideosInFolder(folder_index, folder_icon) {
    if ($(folder_icon).parent().find(`input`).val().trim() === '') {
        generateAlert(false, "Folder Name Can't be Empty");
        return;
    }
    if (ATTACHED_VIDEO_DS[folder_index]) {
        let [html, slide_index] = ['', 0];
        for (let video_ds of ATTACHED_VIDEO_DS[folder_index]) {
            html += `
                <div class="callout callout-info b-t-1 b-r-1 b-b-1 new_course_video_callout" id="new_course_video_callout_slide_${slide_index}">
                    <form>
                        <div class="row form-group justify-content-center mt-3">
                            <label class="col-md-3 col-form-label">Video Title :</label>
                            <div class="col-md-6">
                                <input class="form-control" type="text" name="video_title" minlength="6" id="new_video_title" value="${video_ds[3]}" required disabled>
                            </div>
                        </div>
                        <input type="submit" style="display: none;">
                        <div class="row form-group justify-content-center finalized_video_selection">
                            <label class="col-md-3 col-form-label">Preview :</label>
                            <div class="col-md-6">
                                <div class="img_loading_background" style="max-width: 20%";>
                                    <img src="${video_ds[2]}" style="max-width: 100%; cursor: pointer;" onclick="playRecordedVideo(this, ${video_ds[0]}, '${encodeDataToString(video_ds[4])}')" thumbnail_video_id="${video_ds[0]}"/>
                                </div>
                                <div class="small text-muted">Click on image to play video</div>
                            </div>
                        </div>
                        <div class="row form-group justify-content-center">
                            <label class="col-md-3 col-form-label">Free to watch:</label>
                            <div class="col-md-6">
                                <input type="checkbox" name="is_free" disabled>
                                <div class="small text-muted">If the video is not marked free, then user needs to buy the course to watch it.</div>
                            </div>
                        </div>
                    </form>
                </div>`;
            slide_index += 1;
        }
        $("#create_video_course_step_2").html(html);
        $("#create_video_course_step_1_5").fadeOut(400, () => {
            $(".create_video_course_step_2_items").fadeIn();
        });
    } else {
        $("#create_video_course_step_1_5").fadeOut(400, () => {
            $("#create_video_course_step_2").html("");
            // If no slides were there in step 2 then add a slide, otherwise it looks empty
            if ($("#create_video_course_step_2 .callout").length === 0) {
                appendVideoUploadHTML(false, folder_index, folder_icon);
            }
            $(".create_video_course_step_2_items").fadeIn();
            $(`button[onclick="sendNewVideoCourseDetailsToServer(this)"]`).fadeOut();
        });
    }
    $(`#create_video_course_step_1_5 .row .eg_video_parent_folder input:not(:disabled)`).attr("disabled", true);
    $('#card_create_new_video_course').data('folder_index', folder_index)
    if (MULTI_VIDEO_SELECT['new_course'][folder_index]) {
        $('#modal_add_video_from_gallery').data('new_course_temp_array', MULTI_VIDEO_SELECT['new_course'][folder_index])
    } else {
        $('#modal_add_video_from_gallery').removeData('new_course_temp_array');
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function previousStepEditCourseDetails() {
    if ($(`#checkbox_filter`)[0].checked === false) {
        $("html, body").animate({ scrollTop: 0 }, "fast");      // Scroll to top as the page remains little lower in step 2 and user expects it to goto top.
        $(".create_video_course_step_2_items").fadeOut(400, function () {
            $(".create_video_course_step_1_items").fadeIn();
        });
    } else {
        if (!($(`input[name="video_title"]`).val().trim()==='')) {
            let exit = false;
            let new_video_parent_container_id = getNewVideoParentContainerId();
            let form_node = $(`#${new_video_parent_container_id} .callout:last`).find('form');
            let [folder_index, curr_folder_name, attached_video_data] = [parseInt($("#curr_folder_idx").html()), $("#curr_folder_name").html(), []];
            if (form_node.length && !form_node[0].checkValidity()){
                form_node.find(':submit').click();
                return;
            }
            $.each($(".new_course_video_callout"), function (index, video_callout_node) {
                let video_id = parseInt($(video_callout_node).find("img").attr("thumbnail_video_id"));
                if($(video_callout_node).find(".finalized_video_selection").length === 0 && index > 0) {
                    let video_title = $(video_callout_node).find("input[name='video_title']").val().trim();
                    if(!(video_title === '')) {
                        generateAlert(false, `Please add video to ${video_title}`)
                        exit = true;
                        return;
                    }
                }
                // To prevent the stroing of empty data in the array
                if (video_id) {
                    let is_active = $(video_callout_node).find("input[name='is_free']").is(":checked");
                    attached_video_data.push([video_id, is_active,  $(video_callout_node).find("img").attr('src'), $(video_callout_node).find(`input[name="video_title"]`).val(), curr_folder_name]);
                }
            });
            if(exit) return;
            if (attached_video_data.length===0) {
                delete ATTACHED_VIDEO_DS[folder_index];
            } else {
                ATTACHED_VIDEO_DS[folder_index] = attached_video_data;
            }
        }
        $("#create_video_course_step_2").fadeOut(400, () => {
            $("#create_video_course_step_1_5").fadeIn();
        });
        $(`button[onclick="previousStepEditCourseDetails()"]`).fadeOut();
        $(`button[onclick="sendNewVideoCourseDetailsToServer(this)"]`).fadeIn();
        $("html, body").animate({ scrollTop: 0 }, "slow");      // Scroll to top as the page remains little lower in step 1 and user expects it to goto top.
    }
}

function validateSelectedImages(file1 , image_name1 = "", file2 = null, image_name2 = "") {
    return new Promise((resolve, reject) => {
        // Check a file 1 is provided. 
        if (!file1) {
            // Reject the promise with an error message if any file is not provided
            reject("Please select an image");
            return;
        }
        let reader1 = new FileReader();         // Create a new FileReader object for file 1

        // Set up event listener for file 1 when reading is complete
        reader1.onload = function () {
            // Check for file 2 if provided
            if (file2) {
                let reader2 = new FileReader();                // Create a new FileReader object for file 2

                // Set up event listener for file 2 when reading is complete
                reader2.onload = function () {
                    resolve(true);          // If reading of both files is successful, resolve the promise
                };
                // Set up event listener for errors during file 2 reading
                reader2.onerror = function (err) {
                    // Log error to console for better understanding
                    console.error(`Error reading ${image_name2} ${err.target.error}`);
                    // Reject the promise with an error message
                    reject(`The ${image_name2 !== "" ? image_name2 + " " : ""}image has been modified or the path has changed. Please reselect it.`);
                };
                reader2.readAsDataURL(file2);
            } else {
                resolve(true);          // If reading of file1 is successful, resolve the promise
            }

        };
        // Set up event listener for errors during file 1 reading
        reader1.onerror = function (err) {
            // Log error to console for better understanding
            console.error(`Error reading ${image_name1} ${err.target.error}`);
            // Reject the promise with an error message
            reject(`The ${image_name1 !== "" ? image_name1 + " " : ""}image has been modified or the path has changed. Please reselect it.`);
        };
        reader1.readAsDataURL(file1);
    });
}

function sendNewVideoCourseDetailsToServer(btn_node) {
    // Make sure that there is at-lesst 1 video added to the course.
    let slides_count = $("#create_video_course_step_2 .finalized_video_selection").length;
    if ($(`#checkbox_filter`)[0].checked === true && Object.keys(ATTACHED_VIDEO_DS).length === 0 || $(`#checkbox_filter`)[0].checked === false && slides_count === 0) {
        generateAlert(false, "Please add at-least 1 video to create the course.")
        return;
    }
    let new_video_parent_container_id = getNewVideoParentContainerId();
    let form_node = $(`#${new_video_parent_container_id} .callout:last`).find("form");
    if (form_node.length) {
        if (!form_node[0].checkValidity()) {
            form_node.find(':submit').click();
            return;
        } else {
            let exit = false
            let video_title = form_node.find("input[name='video_title']").val();
            $(".new_course_video_callout").each(function() {
                if($(this).find(".finalized_video_selection").length === 0) {
                    generateAlert(false, `Please add video to ${video_title}`)
                    exit = true
                    return;
                }
            });
            if(exit) return;
        }
    }
    toggleLoadAnimation(btn_node, "on");
    // Prepare form data
    let attached_video_data = [];
    if ($(`#checkbox_filter`)[0].checked === true) {
        $.each(ATTACHED_VIDEO_DS, (folder_index, folder_details) => {
            $.each(folder_details, (video_index, video_details) => {
                if (video_details[0] && video_details[4]) {
                    attached_video_data.push([video_details[0], video_details[1], video_details[4], folder_index]);
                }
            });
        });
    } else {
        $.each($("#card_create_new_video_course .new_course_video_callout"), function (_, video_callout_node) {
            let video_id = parseInt($(video_callout_node).find("img").attr("thumbnail_video_id"));
            let is_active = $(video_callout_node).find("input[name='is_free']").is(":checked");
            attached_video_data.push([video_id, is_active]);
        });
    }
    let form_node_step_1 = $("#form_create_video_course_step_1");
    let request_ds = {
        'action': 'create_video_course',
        'l2_id': parseInt($("#new_course_target_L2").val()),
        'course_name': form_node_step_1.find("input[name='course_name']").val().trim(),
        'original_price': parseFloat(form_node_step_1.find("input[name='original_price']").val()),
        'current_price': parseFloat(form_node_step_1.find("input[name='current_price']").val()),
        'course_image_mobile': form_node_step_1.find("input[name='course_image_mobile']")[0].files[0],
        'course_image_desktop': form_node_step_1.find("input[name='course_image_desktop']")[0].files[0],
        'attached_video_data': JSON.stringify(attached_video_data),
    }

    if (form_node_step_1.find("input[name='validity_duration']").val()) {
        request_ds['validity_duration'] = parseInt(form_node_step_1.find("input[name='validity_duration']").val());
    }
    if ($($('input[name="enable_custom_highlights"]')).prop('checked')) {
        let course_highlights_list = [];
        $.each($('.course_highlight'), function (_, element) {
            course_highlights_list.push($(this).find('input').val().trim());
        });
        request_ds['description'] = JSON.stringify({
            'about' : form_node_step_1.find("textarea[name='about_course']").val(),
            'custom_highlights' : course_highlights_list
        });
    } else {
        request_ds['description'] = JSON.stringify({
            'about' : form_node_step_1.find("textarea[name='about_course']").val()
        });
    }
    let form_data = new FormData();
    $.each(request_ds, function (key, value) {
        form_data.append(key, value);
    });
    // Check if the mobile or desktop image has been modified or not found.
    validateSelectedImages(form_node_step_1.find("input[name='course_image_desktop']")[0].files[0], "desktop banner", form_node_step_1.find("input[name='course_image_mobile']")[0].files[0], "mobile banner").then((res) => {
        // Upload to server
        let url = "/wl_admin/packages/video_course_packages"
        $.ajax({
            url: url,
            type: "POST",
            data: form_data,
            contentType: false,
            processData: false,
            success: function (resp) {
                if (resp.status) {
                    // Empty the contents of step 1
                    form_node_step_1.find("input[name='course_name']").val("");
                    form_node_step_1.find("input[name='original_price']").val("");
                    form_node_step_1.find("input[name='current_price']").val("");
                    form_node_step_1.find("textarea[name='about_course']").val("");
                    $(`#validity_duration`).prop("required", false).val("");
                    $('#validity_duration').parent().parent().hide();
                    $("#enable_validity").prop("checked", false);
                    resetUploadedImage("course_image_mobile");
                    resetUploadedImage("course_image_desktop");
                    updateNextTaxonomyDropdownLevels("new_course_target", -1, null);
                    // Empty the contents of step 2
                    $("#create_video_course_step_1_5").html("");
                    ATTACHED_VIDEO_DS = {};
                    $(`#checkbox_filter`).prop('checked', false);   // Default back to video courses without folders
                    $("#create_video_course_step_2").html("");
                    // Hide step 2 and show step 1
                    $(".create_video_course_step_2_items").fadeOut(400, function () {
                        $(".create_video_course_step_1_items").fadeIn();
                    });
                    // Update the existing video courses card
                    resetExistingCoursesFilters();
                    // Alert user of the update
                    alert('New video course created successfully.');
                }
                else {
                    alert(resp.msg);
                }
                toggleLoadAnimation(btn_node, "off");
            },
            error: function () {
                alert("Server side error");
                toggleLoadAnimation(btn_node, "off");
            }
        });
    }).catch((error) => {
        toggleLoadAnimation(btn_node, "off");
        // Show an alert if desktop or mobile image not found.
        alert(error);
    });
    if(!NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        if($('.checkbox_filter').prop('checked') === false) {
            MULTI_VIDEO_SELECT['new_course'][0] = [];
            $('#modal_add_video_from_gallery').removeData('new_course_temp_array');
        } else {
            MULTI_VIDEO_SELECT['new_course'] = {};
        }
    }
}

function uploadNewVideo(slide_index, trigger_file_select) {
    let form_node = $(`#new_course_video_callout_slide_${slide_index} form`);
    // Make sure if new video is getting uploaded, then entering title is mandatory
    form_node.find('input[name="video_title"]').attr("required", true).attr("minlength", 6);
    // Check form validity
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    let file_node = form_node.find('input[name="new_video_file"]');
    if (trigger_file_select) {
        // Before triggering file select, make sure that we have obtaoned the dropbox file upload configuration
        if (TEMP_DROPBOX_UPLOAD_CONFIG === null) {
            updateTempDropBoxConfigVariable(function () {
                file_node.click();
            });
        } else {
            file_node.click();
        }
    } else {
        // Check for video bitrate before upload and inform client with alert which doesn't have multi-quality feature.
        checkUploadingVideoBitRate(file_node, CHECK_MULTI_RES_VIDEO_FEATURE_ENABLED).then((message) => {
            // Handle the resolved promise
            if (message == 1 || confirm(message)) {
                // Get handle to video file
                let video_file_object = file_node[0].files[0];
                // If a file is being uploaded then deny going back to previous step
                if (video_file_object.name.length) $('button.create_video_course_step_2_items.go_back_button').fadeOut();
                let file_extention = (video_file_object.name).split('.').pop().toLowerCase();
                if (file_extention !== 'mp4' && file_extention !== 'webm'){
                    alert("Selected wrong file! Only '.mp4' and '.webm' files are allowed.");
                    $(file_node).val('');
                    return false;
                }
                // Read video file, generate its thumbnail and then upload video+thumbnail to dropbox
                getThumbnailFromVideoAndDoCallback(video_file_object, function (thumbnail_file_object, video_duration) {
                    let video_title = form_node.find('input[name="video_title"]').val().trim();
                    // This is added to get the duration of live class downloaded video from file name where video duration comes infinity for webm files. 
                    if (file_extention === 'webm' && video_duration === Infinity) {
                        try {
                            let file_name_properties = (video_file_object.name).match(/- ([0-9.]+)\.([a-zA-Z0-9]+)/);
                            video_duration = parseFloat(file_name_properties[1]);
                        } catch (error) {
                            alert("This file is not supported.");
                        } 
                    }
                    uploadFileToDropBox(video_file_object, video_duration, video_title, thumbnail_file_object, function (video_id, video_thumbnail_preview_url) {
                        finalizeVideoSelectionInCallout(slide_index, video_id, video_title, video_duration, video_thumbnail_preview_url);
                    });
                });
            } else {
                file_node.val('');
            }
        })
        .catch((error) => {
            // Handle the rejected promise
            if (error instanceof Error) {
                console.error('Error:', error.message);
            } else {
                console.log('Bitrate is within acceptable limits.');
            }
        });
    }
}

function useVideoFromGallery(course_id, folder_index) {
    $("#modal_add_video_from_gallery").modal("show").find('.modal-body').data({'course_id' : course_id, 'folder_index' : folder_index});
}

function useVideoFromLiveClass(slide_index) {
    let form_node = $(`#new_course_video_callout_slide_${slide_index} form`);
    // Make if new video is getting uploaded, then entering title is mandatory
    form_node.find('input[name="video_title"]').attr("required", true).attr("minlength", 6);
    // Check form validity
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    $("#modal_add_video_from_live_class_recordings").modal("show");
}

function resetSearchGalleryVideoFilters(called_by_button_click=false, course_id) {
    updateNextTaxonomyDropdownLevels("search_video", -1, null);
    $("#modal_add_video_from_gallery input[name='video_name']").val("");
    applySearchVideoFromGalleryFilters(1, called_by_button_click, course_id);
}

function resetExistingCoursesFilters() {
    updateNextTaxonomyDropdownLevels("existing_courses", -1, null);
    $("#card_existing_courses input[name='course_name']").val("");
    updateExistingCoursesCard(1);
}

//################################### UTILITY FUNCTIONS ###############################################

function getThumbnailFromVideoAndDoCallback(video_file_object_or_url, callback) {
    function getVideoThumbnail(video_element) {
        // When creating thumbnail, make sure that its size doesn't increase more than 400 pixel in size
        let max_image_width = 400;
        let temp_canvas_element = document.createElement('canvas');
        let adjusted_width = Math.min(video_element.videoWidth, max_image_width);
        let adjusted_height = Math.round(video_element.videoHeight * adjusted_width / video_element.videoWidth);
        temp_canvas_element.width = adjusted_width;
        temp_canvas_element.height = adjusted_height;
        let ctx = temp_canvas_element.getContext("2d");
        temp_canvas_element.style.display = 'inline';
        ctx.drawImage(video_element, 0, 0, adjusted_width, adjusted_height);
        return temp_canvas_element.toDataURL("image/jpeg");
    }

    function loadedVideoDataCallback(video_element) {
        let base64_img = getVideoThumbnail(video_element);
        // We are checking if the thumbnail obtained was correct by seeing the length of the base64 image obtained.
        // Additionally we also check if current time has elapsed by more than 3 seconds, because in some cases the image size can be less than our assumed threshold due to poor video quality and we might end up in infinite loop.
        // Finally we also check for "first_frame_read" because by the time we stop the video, the event "ontimeupdate" would have called "loadedVideoDataCallback" twice.
        let empty_image_threshold = 25000;
        let success = base64_img.length > empty_image_threshold;
        if ((success || video_element.currentTime > 3) && !first_frame_read) {
            first_frame_read = true;
            video_element.pause();
            window.URL.revokeObjectURL(video_element.src);
            // Convert base64 to File to support uploading on dropbox
            fetch(base64_img).then(res => res.blob()).then(function (thumbnail_blob_object) {
                let thumbnail_file_object = new File([thumbnail_blob_object], `${Date.now()}.jpg`, { lastModified: new Date().getTime(), type: thumbnail_blob_object.type });
                callback(thumbnail_file_object, video_element.duration);
            });
        }
    }

    let first_frame_read = false;
    let temp_video_element = document.createElement('video');
    temp_video_element.crossOrigin = "anonymous";
    temp_video_element.ontimeupdate = () => { loadedVideoDataCallback(temp_video_element) };
    temp_video_element.onerror = function (error) {
        console.log(error);
        if (video_file_object_or_url instanceof File && (video_file_object_or_url.name.split(".").pop().toLocaleLowerCase().includes("mp4") || video_file_object_or_url.name.split(".").pop().toLocaleLowerCase().includes("webm"))) {
            alert("Invalid file.");
        } else {
            alert("Something went wrong.");
        }
    };
    if (video_file_object_or_url instanceof File) {
        temp_video_element.src = URL.createObjectURL(video_file_object_or_url);
    } else {
        temp_video_element.src = video_file_object_or_url;
    }
    temp_video_element.muted = true;
    temp_video_element.playsInline = true;
    temp_video_element.play();
}

function applySearchVideoFromGalleryFilters(page_id, called_by_button_click=false, course_id = null) {
    function getExamTaggedVideoDataHTML(dataset, max_entries_per_page, current_selected_page) {
        let html = "";
        let temp_course_videos_array = [];
        if (dataset.length > 0) {
            let course_videos_array = [];
            if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
                course_videos_array = MULTI_VIDEO_SELECT['existing_course'];
                temp_course_videos_array = $('#modal_add_video_from_gallery').data('existing_course_temp_array');
            } else {
                if ($('.checkbox_filter').prop('checked') === false) {
                    course_videos_array = MULTI_VIDEO_SELECT['new_course'][0]
                } else {
                    if (Object.keys(MULTI_VIDEO_SELECT['new_course']).length) {
                        Object.values(MULTI_VIDEO_SELECT['new_course']).forEach(value => {
                            course_videos_array.push(...value)
                        });
                    } else {
                        temp_course_videos_array = $('#modal_add_video_from_gallery').data('new_course_temp_array');
                    }
                }
                if (course_videos_array && $('#modal_add_video_from_gallery').data('new_course_temp_array')) {
                    temp_course_videos_array = $('#modal_add_video_from_gallery').data('new_course_temp_array');
                    temp_course_videos_array = temp_course_videos_array.filter((element) => !course_videos_array.includes(element));
                } else if ($('#modal_add_video_from_gallery').data('new_course_temp_array')) {
                    temp_course_videos_array = $('#modal_add_video_from_gallery').data('new_course_temp_array');
                }
            }
            $.each(dataset, function (idx, row) {
                `
                "row" DS is an array having below indexes:
                    0: id
                    1: video_name
                    2: video_thumbnail_url
                    3: duration
                    4: date_created
                `
                let html_play_button = `&nbsp;&nbsp;<i class="fa fa-lg fa-play-circle" style="cursor: pointer; font-weight: bold; color: #2196f3" data-toggle="tooltip" data-original-title="Play recorded video" onclick="playRecordedVideo(this, ${row[0]}, '${encodeDataToString(row[1])}')"></i>`;
                let html_img = row[2] ? `<img src="${row[2]}" style="max-width: 9em; cursor: pointer;" onclick="playRecordedVideo(this, ${row[0]}, '${encodeDataToString(row[1])}')"/>` : "";
                html += `
                    <tr>
                        <td>${idx + 1 + (current_selected_page - 1) * max_entries_per_page}</td>
                        <td>${row[1]}${html_play_button}</td>
                        <td>${new Date(row[3] * 1000).toISOString().substr(11, 8)}</td>
                        <td>${showFormattedDate(row[4], true)}</td> 
                        <td>
                            <div class="img_loading_background">
                                ${html_img}
                            </div>
                        </td>
                        <td>
                            <input type="checkbox" id="select_video_to_upload" name="select_video_to_upload" class="select_video_to_upload" onclick="showHideFooter(this)" ${temp_course_videos_array && temp_course_videos_array.includes(encodeDataToString(row)) ? 'checked' : ''} ${course_videos_array && course_videos_array.includes(encodeDataToString(row)) ? 'checked disabled' : '' } data-upload_video_data="${encodeDataToString(row)}">
                        </td>
                    </tr>`
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Name</th>
                            <th>Duration</th>
                            <th>Date Created</th>
                            <th>Click Image to Play Video</th>
                            <th>Select Videos<br><span  style="font-size:10px;" id="selected_video_count">(0 Videos Selected)</span></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
        }
        temp_course_videos_array = [];
        return html;
    }

    let selcted_l0_id = $(`#search_video_L0 option:selected`).val();
    let selcted_l1_id = $(`#search_video_L1 option:selected`).val();
    let selcted_l2_id = $(`#search_video_L2 option:selected`).val();
    let [exam_filter_level, exam_filter_level_id] = [null, null];
    if (!called_by_button_click) {
        exam_filter_level = selcted_l2_id ? 2 : (selcted_l1_id ? 1 : (selcted_l0_id ? 0 : null));
        exam_filter_level_id = selcted_l2_id ? selcted_l2_id : (selcted_l1_id ? selcted_l1_id : selcted_l0_id);
    }
    let video_name = $("#modal_add_video_from_gallery input[name='video_name']").val().trim();
    let request_ds = {
        'action': 'get_uploaded_videos',
        'page_id': page_id
    }
    course_id = $("#modal_add_video_from_gallery .modal-body").data('course_id');
    if (course_id) {request_ds['course_id'] = course_id;}

    // Adding optional filters in DS
    if (exam_filter_level !== null) {
        request_ds['exam_filter_level'] = exam_filter_level;
        request_ds['exam_filter_level_id'] = exam_filter_level_id;
    }
    if (video_name) {
        request_ds['video_name'] = video_name;
    }

    let url = "/wl_admin/packages/video_course_packages";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let html_pagiation = "", html_existing_videos = "";
            let json_data = resp.result.data;
            if (json_data['count'] > 0) {
                html_existing_videos = getExamTaggedVideoDataHTML(json_data['videos_data'], json_data['max_row_per_page'], page_id);
                html_pagiation = getPaginationHTML(json_data['count'], json_data['max_row_per_page'], page_id, "applySearchVideoFromGalleryFilters");
            } else {
                html_existing_videos = `
                    <div class="text-center">
                        <div class="text-muted">
                            No videos available
                        </div>
                        <div>
                            <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                        </div>
                    </div>`;
            }
            let html = `<div class="mt-4">${html_existing_videos}</div>`;
            if (html_pagiation) {
                html += `<div class="mt-1">${html_pagiation}</div>`
            }
            $("#table_tagged_l2_videos").html(html);
            if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE && $('#modal_add_video_from_gallery').data('existing_course_temp_array')) { 
                $('#selected_video_count').text(`(${$('#modal_add_video_from_gallery').data('existing_course_temp_array').length} Videos Selected)`);
                $('#modal_footer_add_video_from_gallery').css('display', $('#modal_add_video_from_gallery').data('existing_course_temp_array').length  ? 'block' : 'none');
            } else if (!NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE && $('#modal_add_video_from_gallery').data('new_course_temp_array')) {
                $('#selected_video_count').text(`(${$('#modal_add_video_from_gallery').data('new_course_temp_array').length} Videos Selected)`);
                $('#modal_footer_add_video_from_gallery').css('display', $('#modal_add_video_from_gallery').data('new_course_temp_array').length  ? 'block' : 'none');
            } else {
                $('#selected_video_count').text(`(0 Videos Selected)`);
                $('#modal_footer_add_video_from_gallery').css('display', 'none');
            }
            $('[data-toggle="tooltip"]').tooltip();         // Enable the tooltip present in the HTML
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function showHideFooter(node) {
    let temp_course_array = [];
    let new_course_temp_array = [];
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        temp_course_array = $('#modal_add_video_from_gallery').data('existing_course_temp_array') || [];
    } else {
        new_course_temp_array = $('#modal_add_video_from_gallery').data('new_course_temp_array') || [];
    }
    if ($(node).prop('checked')) {
        if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
            if (temp_course_array.length >= 100) {
                alert("A maximum of 100 videos can be selected at a time.");
                return;
            }
            temp_course_array.push($(node).data('upload_video_data'));
            $('#modal_add_video_from_gallery').data('existing_course_temp_array', temp_course_array)
            $('#selected_video_count').text(`(${temp_course_array.length} Video Selected)`);
            $('#modal_footer_add_video_from_gallery').css('display', temp_course_array.length  ? 'block' : 'none');
        } else {
            if (new_course_temp_array.length >= 100) {
                alert("A maximum of 100 videos can be selected at a time.");
                return;
            }
            new_course_temp_array.push($(node).data('upload_video_data'));
            $('#modal_add_video_from_gallery').data('new_course_temp_array', new_course_temp_array)
            $('#selected_video_count').text(`(${new_course_temp_array.length} Video Selected)`);
            $('#modal_footer_add_video_from_gallery').css('display', new_course_temp_array.length  ? 'block' : 'none');
        }
    } else {
        if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) { 
            temp_course_array.splice(temp_course_array.indexOf($(node).data('upload_video_data')), 1);
            $('#selected_video_count').text(`(${temp_course_array.length} Videos Selected)`);
            $('#modal_footer_add_video_from_gallery').css('display', temp_course_array.length  ? 'block' : 'none');
        } else {
            new_course_temp_array.splice(new_course_temp_array.indexOf($(node).data('upload_video_data')), 1);
            $('#selected_video_count').text(`(${new_course_temp_array.length} Videos Selected)`);
            $('#modal_footer_add_video_from_gallery').css('display', new_course_temp_array.length  ? 'block' : 'none');
        }
    }
}

function updateLiveClassRecodedDataInModal(page_id) {
    function getLiveClassVideoDataHTML(dataset, max_entries_per_page, current_selected_page) {
        let html = "";
        if (dataset.length > 0) {
            $.each(dataset, function (idx, row) {
                `
                "row" DS is an array having below indexes:
                    0: id
                    1: lecture_name
                    2: meeting_scheduled_date
                    3: duration
                    4: video_thumbnail_preview_url
                `
                let html_recording_button = `&nbsp;&nbsp;<i class="fa fa-lg fa-play-circle" style="cursor: pointer; font-weight: bold; color: #2196f3" data-toggle="tooltip" data-original-title="Play recorded video" onclick="playRecordedVideo(this, ${row[0]}, '${encodeDataToString(row[1])}', true, false)"></i>`;
                html += `
                    <tr>
                        <td>${idx + 1 + (current_selected_page - 1) * max_entries_per_page}</td>
                        <td>${row[1]}${html_recording_button}</td>
                        <td>${showFormattedDate(row[2], true)}</td>
                        <td>${new Date(row[3] * 1000).toISOString().substr(11, 8)}</td>
                        <td>
                            <button class="btn btn-sm btn-primary" type="button" onclick="videoSelectionFromLiveClassRecordedVideoModal('${encodeDataToString(row)}')">
                                <i class="fa fa-dot-circle-o"></i> <span>Select</span>
                            </button>
                        </td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Lecture Name</th>
                            <th>Live Class Scheduled Date</th>
                            <th>Video Duration</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
        }
        return html;
    }

    let request_ds = {
        'action': 'get_live_class_recorded_videos',
        'page_id': page_id,
    }
    let url = "/wl_admin/packages/video_course_packages";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let html_pagiation = "", html_live_class_videos = "";
            let json_data = resp.result.data;
            if (json_data['count'] > 0) {
                html_live_class_videos = getLiveClassVideoDataHTML(json_data['videos_data'], json_data['max_row_per_page'], page_id);
                html_pagiation = getPaginationHTML(json_data['count'], json_data['max_row_per_page'], page_id, "updateLiveClassRecodedDataInModal");
            } else {
                html_live_class_videos = `
                    <div class="text-center">
                        <div class="text-muted">
                            No live class recordings available
                        </div>
                        <div>
                            <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                        </div>
                    </div>`;
            }
            let html = `<div class="mt-4">${html_live_class_videos}</div>`;
            if (html_pagiation) {
                html += `<div class="mt-1">${html_pagiation}</div>`
            }
            html = `
                <div class="row">
                    <div class="col-12">${html}</div>
                </div>`;
            $("#modal_add_video_from_live_class_recordings .modal-body").html(html);
            $('[data-toggle="tooltip"]').tooltip();         // Enable the tooltip present in the HTML
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function addVideoToExistingCourseAndAppendUploadHTML(html_btn_node, course_id, total_videos_in_course, encoded_course_name, folder_id=null, multi_save=false) {
    // Disable the button
    $(html_btn_node).attr("disabled", true);

    // Submit data to server
    let request_ds = {
        'action': 'add_video_to_existing_course',
        'course_id': course_id,
        // In the below design of picking up "video_id", its assumed that at any point in time only 1 un-saved video is there.
        // Because more than 1 is allowed, then only 1 will get picked up based on below logic.
    }
    let url = "/wl_admin/packages/video_course_packages";
    if (multi_save) {
        let multi_video_data = [];
        $('#add_video_in_existing_course_videos_modal').children().each(function () {
            let video_data = {}
            let current_form_node = $(`#modal_existing_video_in_selected_course #${this.id} form`);
            video_data['video_id'] = parseInt(current_form_node.find("img").attr("thumbnail_video_id"));
            video_data['is_free'] = current_form_node.find('[name="is_free"]').prop('checked');
            multi_video_data.push(video_data);
        });
        request_ds['multi_save'] = true;
        request_ds['multi_data'] = JSON.stringify(multi_video_data);
    }
    else {
        request_ds['video_id'] = parseInt($(".new_course_video_callout img").attr("thumbnail_video_id"));
        request_ds['is_free'] = $(".new_course_video_callout input[name='is_free']").is(":checked") ? 1 : 0;
    }
    if (folder_id !== null) {
        request_ds['folder_id'] = folder_id
    }
    if (ATTACHED_VIDEO_DS['folder_name']) {
        request_ds['folder_name'] = ATTACHED_VIDEO_DS['folder_name'];
        ATTACHED_VIDEO_DS = {};
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            // Empty the container that stores new video
            $("#add_video_in_existing_course_videos_modal").html("");
            // Enable the button
            $(html_btn_node).attr("disabled", false);
            // Update the existing video list
            if (resp.result.data !== 1) {
                showVideosInSelectedCourse($("#modal_existing_video_in_selected_course")[0], course_id, total_videos_in_course + 1, encoded_course_name, resp.result.data['parent_id']);
            } else {
                showVideosInSelectedCourse($("#modal_existing_video_in_selected_course")[0], course_id, total_videos_in_course + 1, encoded_course_name);
            }
            // When pagination will not be available below line will become NaN
            let current_pagination_page_number = parseInt($("#table_existing_classes .pagination li.active").text().trim());
            if (isNaN(current_pagination_page_number)) {
                current_pagination_page_number = 1;
            }
            updateExistingCoursesCard(current_pagination_page_number);
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        $('#modal_add_video_from_gallery').removeData('existing_course_temp_array');
        MULTI_VIDEO_SELECT['existing_course'] = []
    });
}

function removeUnwantedDivForm(slide_index, NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
    function deleteVideoAlreadyExists(current_video_id, index) {
        let new_multi_video_select_data = [];
        $.each(MULTI_VIDEO_SELECT['new_course'][index], function (idx, data) {            
            let existed_video_id = (decodeStringToObject(data))[0];            
            if (current_video_id != existed_video_id) {
                new_multi_video_select_data.push(data);
            }
        });        
        MULTI_VIDEO_SELECT['new_course'][index] = new_multi_video_select_data;
    }
    if (!NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        let video_id = $(`#new_course_video_callout_slide_${slide_index} form`).find("img").attr("thumbnail_video_id");
        if (video_id) {
            if ($('.checkbox_filter').prop('checked') == false) {
                deleteVideoAlreadyExists(video_id, 0);      // Passing 0 because of non-folder key index consider as 0.
                $('#modal_add_video_from_gallery').data('new_course_temp_array', MULTI_VIDEO_SELECT['new_course'][0]);
            } else {
                let folder_index = $('#card_create_new_video_course').data('folder_index');
                deleteVideoAlreadyExists(video_id, folder_index);
                $('#modal_add_video_from_gallery').data('new_course_temp_array', MULTI_VIDEO_SELECT['new_course'][folder_index]);
            }
        }
    }
    $(`#${NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE ? 'add_video_in_existing_course_videos_modal' : 'card_create_new_video_course'} #new_course_video_callout_slide_${slide_index}`).remove();
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE && $('#add_video_in_existing_course_videos_modal').children().length == 0) {
        $("#btn_add_video_in_existing_course_videos_modal_save_and_add_new").hide();
        $("#btn_add_video_in_existing_course_videos_modal_add_new").show();
    }
}

function appendVideoUploadHTML(existing_course_getting_edited, folder_index=null, folder_icon=null) {
    $("#btn_reorder_videos").hide();
    if (existing_course_getting_edited) {
        NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE = true;
    } else {
        NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE = false;
    }

    let new_video_parent_container_id = getNewVideoParentContainerId();
    let slide_index = 0;
    let last_callout_node_data = $(`#${new_video_parent_container_id} .callout:last`).data('last_node_data');
    if (typeof last_callout_node_data !== 'undefined') {
        slide_index = last_callout_node_data + 1;
    }
    // Check normnal form validity
    let form_node = $(`#${new_video_parent_container_id} .callout:last`).find("form");
    let video_title = form_node.find("input[name='video_title']").val();
    if (form_node.length && !form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    // Check if video was attahced to the previosly added slide before adding a new slide
    if (form_node.length && !form_node.find(".finalized_video_selection").length) {
        generateAlert(false, `Please select a file for "${video_title}" from the video source.`);
        return;
    }

    let btn_use_video_from_live_class_html = '';

    let features_cookie_value = getCookie('website_features_status');
    if (features_cookie_value != null) {
        let website_features_status = JSON.parse(features_cookie_value);
        if (website_features_status['ft_allow_live_classes'] && website_features_status['ft_allow_live_class_recording']) {
            btn_use_video_from_live_class_html =  `
                <button class="btn btn-sm btn-primary mb-1 use_video_from_live_class" type="button" onclick="useVideoFromLiveClass(${slide_index})">
                    <i class="fa fa-street-view"></i>&nbsp;<span>Live Class Rec. Video</span>
                </button>`;
        }
    }

    let html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1 new_course_video_callout" data-last_node_data="${slide_index}" id="new_course_video_callout_slide_${slide_index}">
        <button type="button" class="close close_form p-2" onclick="removeUnwantedDivForm(${slide_index}, ${NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE})" style="font-size: 14px">&#10005;</button>
            <form>
                <div class="row form-group justify-content-center mt-3">
                    <label class="col-md-3 col-form-label">Video Title <sup class="red">*</sup></label>
                    <div class="col-md-6">
                        <input class="form-control" type="text" name="video_title" minlength="6" id="new_video_title" required>
                    </div>
                </div>
                <div class="row form-group justify-content-center row_video_source">
                    <label class="col-md-3 col-form-label">Video Source <sup class="red">*</sup></label>
                    <div class="col-md-6">
                        <button id='my_video_btn' class="btn btn-sm btn-primary mb-1" type="button" onclick="useVideoFromGallery(${NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE ? $("#modal_existing_video_in_selected_course .modal-body").data('course_id') : null}, ${!NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE ? $("#modal_existing_video_in_selected_course .modal-body").data('folder_index') : null})">
                            <i class="fa fa-folder-open"></i>&nbsp;<span>My Videos</span>
                        </button>
                        <button class="btn btn-sm btn-primary mb-1" type="button" onclick="uploadNewVideo(${slide_index}, true)">
                            <i class="fa fa-cloud-upload"></i>&nbsp;<span>Upload New</span>
                        </button>
                        ${btn_use_video_from_live_class_html}
                        <input type="file" accept="video/mp4, video/webm" name="new_video_file" onchange="uploadNewVideo(${slide_index}, false)" style="display: none;">
                    </div>
                </div>
                <input type="submit" style="display: none;">
            </form>
        </div>`;
    if (slide_index == 0) {
        if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE === false) {
            // We don't want to add the button in this case, because its already added in the HTML when new video is getting added into the existing course modal.
            html += `
                <div class="row mt-2">
                    <div class="col-md-12 text-center">
                        <div id="curr_folder_idx" style="display: none;">${folder_index}</div>
                        <div id="curr_folder_name" style="display: none;">${$(folder_icon).next().find(`input`).val()}</div>
                        <button class="btn btn-sm btn-warning" type="button" onclick="appendVideoUploadHTML()">
                            <i class="fa fa-plus-circle"></i>&nbsp;Add New Video
                        </button>
                    </div>
                </div>`;
        }
        $(`#${new_video_parent_container_id}`).html(html).ready(() => {
            if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE === true) {
                // When new slide is added in existing course video modal and overall height becomes more than modal, then scrolling down is needed in most of the cases to improve UI experience.
                // This concern is not there when new slide is added in newly wly created course video list. Hence we make decision based on that.
                $("#modal_existing_video_in_selected_course .modal-body").animate({
                    scrollTop: $("#modal_existing_video_in_selected_course .modal-body").prop("scrollHeight")
                }, "slow");
            }
        });
    } else {
        $(html).insertAfter(`#${new_video_parent_container_id} .callout:last`);
    }
}

function finalizeVideoSelectionInCallout(slide_index, video_id, video_title, video_duration, video_thumbnail_preview_url, multi_save=false) {
    let video_data_array = [];
    let new_video_parent_container_id = getNewVideoParentContainerId();
    let last_callout_node_data = $(`#${new_video_parent_container_id} .callout:last`).data('last_node_data') ? parseInt($(`#${new_video_parent_container_id} .callout:last`).data('last_node_data')) : 0;
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE && multi_save == true) {
        MULTI_VIDEO_SELECT['existing_course'] =  [...$('#modal_add_video_from_gallery').data('existing_course_temp_array')];
        video_data_array = MULTI_VIDEO_SELECT['existing_course'];
    } else if (multi_save) {
        let new_course_temp_array = $('#modal_add_video_from_gallery').data('new_course_temp_array');
        video_data_array = new_course_temp_array
        if ($('.checkbox_filter').prop('checked')=== false) {
            MULTI_VIDEO_SELECT['new_course'] = {0 : [...new_course_temp_array]}
            video_data_array =  MULTI_VIDEO_SELECT['new_course'][0];
        } else {
            let folder_index = $('#card_create_new_video_course').data('folder_index');
            if (folder_index && MULTI_VIDEO_SELECT['new_course']) {
                MULTI_VIDEO_SELECT['new_course'][folder_index] = [...new_course_temp_array]
            } else {
                MULTI_VIDEO_SELECT['new_course'][0] = [...new_course_temp_array]
            }
        }
    }
    
    function generateHtml(index, video_id, video_title, video_duration, video_thumbnail_preview_url, multi_save) {
        let html = ''
        let form_node = $(`#${NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE ? 'add_video_in_existing_course_videos_modal' : 'card_create_new_video_course'} #new_course_video_callout_slide_${index} form`);
        form_node.find('input[name="video_title"]').attr("disabled", true).val(video_title);
        form_node.find('input[name="video_title"]').attr("disabled", true);
        form_node.find('.row_video_source').remove();
        form_node.find('button').attr("disabled", true);
        html += `
            <div class="row form-group justify-content-center finalized_video_selection">
                <label class="col-md-3 col-form-label">Preview</label>
                <div class="col-md-6">
                    <div class="img_loading_background" style="max-width: 20%";>
                        <img src="${getDropboxDownloadURL(video_thumbnail_preview_url)}" style="max-width: 100%; cursor: pointer;" onclick="playRecordedVideo(this, ${video_id}, '${encodeDataToString(video_title)}')" thumbnail_video_id="${video_id}"/>
                    </div>
                    <div class="small text-muted">Click on image to play video</div>
                </div>
            </div>
            <div class="row form-group justify-content-center">
                <label class="col-md-3 col-form-label">Duration</label>
                <div class="col-md-6">
                    <div class="form-control disabled">${new Date(video_duration * 1000).toISOString().substr(11, 8)}</div>
                </div>
            </div>
            <div class="row form-group justify-content-center">
                <label class="col-md-3 col-form-label">Free to watch <sup class="optional">optional</sup></label>
                <div class="col-md-6">
                    <input type="checkbox" name="is_free">
                    <div class="small text-muted">If the video is not marked free, then user needs to buy the course to watch it.</div>
                </div>
            </div>`;
            form_node.append(html);
        if (multi_save) {
            appendVideoUploadHTML(NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE)
        }
    }

    if (multi_save) {
        let alreday_added_videos = [];
        $.each($(`#${NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE ? 'add_video_in_existing_course_videos_modal' : 'card_create_new_video_course'} div[id*='new_course_video_callout_slide_']`), function (idx, node) {
            if ($(node).find("img").attr("thumbnail_video_id")) {
                alreday_added_videos.push(parseInt($(node).find("img").attr("thumbnail_video_id")));
            }
        });

        let index = 0
        video_data_array.forEach(function (row, idx) {
            row = decodeStringToObject(row);
            if (!alreday_added_videos.includes(row[0])) {
                let final_index = index + last_callout_node_data;
                $(`#new_course_video_callout_slide_${index} form`).data('video_data', row);
                generateHtml(final_index, row[0], row[1], row[3], row[2], multi_save)
                index += 1
            }
        })
    } else {
        generateHtml(slide_index, video_id, video_title, video_duration, video_thumbnail_preview_url, multi_save)
    }
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        // When 1 entry gets finalized for cases when video is getting added to existing videos, then "Save & Add New Video" button should be
        // made visible and "Add Video" should get hidden.
        $("#btn_add_video_in_existing_course_videos_modal_add_new").hide();
        $("#btn_add_video_in_existing_course_videos_modal_save_and_add_new").show();
    }
    // This code is placed here beacuse we are updating the value of NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE to prevent the mixing up of doms of existing and new course.
    $("#modal_add_video_from_gallery").modal("hide");
}

function showImagePreview(input_object, type=null) {
    if (fileValidation(input_object, type)) {
        if(input_object.files[0].size >= 1024 * 1024) {
            alert("Image size must be less than 1 MB.");
            input_object.value = "";
            return;
        }

        function setPreview() {
            // This function update the "preview_container" to show the uploaded image
            function getPreviewImageHTML(img_src) {
                let html = `
                    <div class="row">
                        <div class="col-md-12">
                            <img class="img-responsive" src="${img_src}" style="max-width: 100%;"/>
                            <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('${input_object.name}')">Change Image</button>
                        </div>
                    </div>`;
                return html;
            }
    
            let file = null;
            if (file = input_object.files[0]) {
                let reader = new FileReader();
                reader.onload = function (e) {
                    let html = getPreviewImageHTML(e.target.result);
                    let preview_container = getInputPreviewContainerByName(input_object.name);
                    preview_container.html(html);                           // Update preview container HTML
                    $(input_object).parent().fadeOut(400, function () {      // Fade out upolad input container
                        preview_container.fadeIn();                         // Fade in preview container
                    });
                };
                reader.readAsDataURL(file);
            }
        }
        checkImageResolution(input_object, type, null, setPreview);
    }
}

function resetUploadedImage(input_object_name) {
    let input_object = $(`input[name="${input_object_name}"]`);
    input_object.prop('required', true);                            // We add "required" because if offer type 2 was used, then "required" attribute is removed because we are generating image automatically
    let preview_container = getInputPreviewContainerByName(input_object_name);
    preview_container.fadeOut(400, function () {                     // Fade out preview container
        preview_container.html('');                                 // Empty preview container HTML
        input_object.val('');                                       // Delete the original file in input container
        input_object.parent().fadeIn();                             // Fade in input container
    });
}

function getInputPreviewContainerByName(input_object_name) {
    // Function to return the preview container of the input object. This preview container is placed inside the parent of parent where the
    // "input_object_name" resides. In case this convention changes, only this function needs to be modified.
    return $(`input[name="${input_object_name}"]`).parent().parent().find('.preview_image_container');
}

function toggleLoadAnimation(html_click_node, state) {
    // Below we have choosen to show animation in the entire "card" where the button is placed, or the entire "modal".
    // As there can be multiple "cards" in a "modal" we have given preference to to "card".
    let cn = $(html_click_node).parents(".card");
    if (cn.length == 0) {
        cn = $(html_click_node).parents(".modal");
    }
    /*  Add remove loading animation on the given "container_node" */
    if (state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function () {
                element.remove();
            });
        });
    } else if (state == 'on') {
        // Add loader (the classes used in the nodes below are explicitly defined in "analytics.css"). Later they would be moved to their separate file.
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}

function getExistingCoursesHTML(dataset, max_entries_per_page, current_selected_page) {
    let html = "";
    if (dataset.length > 0) {
        $.each(dataset, function (idx, row) {
            `
            "row" DS is an array having below indexes:
                0: id
                1: course_name
                2: orig_price
                3: curr_price
                4: active
                5: total_videos
                6: exam_name
                7: exam_url
                8: date_created
                9: course_banner_url
                10: course_logo_desktop
                11: validity
                12: description
            `
            let mobile_img_style = '';
            let desktop_img_style = '';
            let carousel_class = "carousel slide";
            let carousel_item = "carousel-item";
            let arrow_scroll_style = "";

            if (row[10] === null) {
                desktop_img_style = "display: none;";
                carousel_class = "";
                carousel_item = "";
                arrow_scroll_style = "display: none;";
            }
            let video_course_share_url = '';
            // share link will show only for active courses and which have at least one video in Scheduled video course Model.
            if (row[4] && row[5] !== 0) {
                // Using the link copied from this button, we can directly open the live class course in the Android app.
                video_course_share_url = `
                    <button class="btn btn-sm btn-success" type="button" onclick="copyCourseOrVideoShareUrl(${row[0]}, null, '${row[7]}')" data-toggle="tooltip" data-placement="top" data-original-title="Copy video course share URL">
                        <i class="fa fa-share-alt"></i>
                    </button>`;
            }
            html += `
                <tr id="tr_existing_course_id_${row[0]}">
                    <td>${idx + 1 + (current_selected_page - 1) * max_entries_per_page}</td>
                    <td>
                        <input class="form-control" type="text" name="course_name" value="${scapeSequence(row[1])}" title="${scapeSequence(row[1])}" required disabled>
                    </td>
                    <td>
                        <input class="form-control" type="number" name="orig_price" min="${VDCO_BASE_PRICE}" value="${row[2]}" step="0.01" required disabled>
                    </td>
                    <td>
                        <input class="form-control" type="number" name="curr_price" min="${VDCO_BASE_PRICE}" value="${row[3]}" step="0.01" required disabled>
                    </td>
                    <td>
                        <input class="form-control" type="number" name="validity" value="${row[11]}" min="1" step="1"  disabled>
                    </td>
                    <td><input type="checkbox" name="active" value="1" ${row[4] ? "checked" : ""} disabled></td>
                    <td style="max-width:120px;">
                        <div id="carouselExampleIndicators${row[0]}" class="${carousel_class} logo_img py-1" data-ride="carousel"> 
                            <ol class="carousel-indicators" style="${arrow_scroll_style}">
                                <li data-target="#carouselExampleIndicators${row[0]}" data-slide-to="0" class="active"></li>
                                <li data-target="#carouselExampleIndicators${row[0]}" data-slide-to="1"></li>
                            </ol>
                            <div class="carousel-inner">
                                <div class="${carousel_item} desktop_carousel_div active" style="${desktop_img_style}">
                                    <div class="desktop_logo_name mb-1" ><strong>Desktop</strong></div>
                                    <a href="${row[10]}" class="course_desktop_hyperlink" target="_blank">
                                        <img src="${row[10]}" class="course_banner_desktop_img" height="50" width="80" style="object-fit: contain;">
                                    </a>
                                </div>
                                <div class="${carousel_item}" mobile_carousel_div style="${mobile_img_style}">
                                    <div class="mobile_logo_name mb-1"><strong>Mobile</strong></div>
                                    <a href="${row[9]}" class="course_mobile_hyperlink" target="_blank">
                                        <img src="${row[9]}" class="course_banner_img" height="50" width="80" style="object-fit: contain;">
                                    </a>
                                </div>
                            </div>
                        </div>
                        <div class="upload_btn_wrapper" style="display: none;">
                            <div class="mb-1" ><strong>Desktop</strong></div>
                            <button class="btn_upload_files btn"><i class="fa fa-upload fa-lg" aria-hidden="true"></i></button>
                            <input type="file" style="width: 100%;" onchange="loadUploadedImageFile(event, ${row[0]}, 'new_selected_desktop_img_', this, 'desktop')" accept="image/png, image/jpg, image/jpeg" data-toggle="tooltip" data-placement="bottom" title="Recommended resolution: 1000 * 500">
                        </div>
                        <img class="pt-2" name="new_selected_desktop_img_${row[0]}" style="max-height: 120px; max-width: 100%; display:none;" />
                        <hr style="margin: 0.45rem 0 0 0; display: none;">
                        <div class="upload_btn_wrapper" style="display: none;">
                            <div class="mb-1"><strong>Mobile</strong></div>
                            <button class="btn_upload_files btn"><i class="fa fa-upload fa-lg" aria-hidden="true"></i></button>
                            <input type="file" style="width: 100%;" onchange="loadUploadedImageFile(event, ${row[0]}, 'new_selected_img_', this, 'mobile')" accept="image/png, image/jpg, image/jpeg" data-toggle="tooltip" data-placement="bottom" title="Recommended resolution: 600 * 300">
                        </div>
                        <img class="pt-2" name="new_selected_img_${row[0]}" style="max-height: 120px; max-width: 100%; display:none;" />
                    </td>
                    <td><a id="course_exam_name" href="${row[7]}" target="_blank">${row[6]}</a></td>
                    <td>
                        <div>${showFormattedDate(row[8], true)}</div>
                        <div class="small text-muted">${getTimeDifference(row[8])}</div>
                    </td>
                    <td>
                        <!-- We have given mb-1 to each button because when screen is small and alignemnet becomes vertical, then their boundaries overlap -->
                        <button class="btn btn-sm btn-primary mb-1" type="button" onclick="showVideosInSelectedCourse(this, ${row[0]}, ${row[5]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="See videos added to the course" style="width:100px">
                            <i class="fa fa-film"></i> <span>Videos (${row[5]})</span>
                        </button>
                        <br>
                        <button class="btn btn-sm btn-warning edit_course_details" type="button" onclick="editSelectedCourseDetails(${row[0]}, '${encodeDataToString(row[1])}', ${row[2]}, ${row[3]},  ${row[4]}, '${row[9]}', '${row[10]}', '${encodeDataToString(JSON.parse(row[12]))}', ${row[11]})" data-toggle="tooltip" data-placement="top" data-original-title="Edit course details">
                            <i class="fa fa-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-success save_course_details" type="button" onclick="saveEditedCourseDetails(this, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Save edited course details" style="display: none;">
                            <i class="fa fa-save"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" type="button" onclick="deleteSelectedCourseOrVideoOrFolder(this, ${row[0]}, null, null, ${row[5]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete course">
                            <i class="fa fa-trash"></i>
                        </button>
                        ${video_course_share_url}
                    </td>
                </tr>`;
        });
        html = `
            <form style="width: 100%; overflow-x: scroll;">
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Name</th>
                            <th>Original Price (${CURRENCY_SYMBOL})</th>
                            <th>Current Price (${CURRENCY_SYMBOL})</th>
                            <th>Validity (In days)</th>
                            <th>Active</th>
                            <th>Course Banner</th>
                            <th>Target Exam</th>
                            <th>Date Created</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
                <input type="submit" style="display: none;">
            </form>`;
    }
    return html;
}

function copyCourseOrVideoShareUrl(course_id, video_id, exam_url=null) {
    let message_type, data;
    if (video_id !== null) {
        data = {"act_code": 21, "act_data": [course_id, video_id], "exam_url": $(`#tr_existing_course_id_${course_id} a#course_exam_name`).attr('href')};         // act_code 21 and course_id and video_id both required to redirect to video of video course. The exam_url used to redirect to L2 page video course video on web.
        message_type = "Video";
    } else {
        data = {"act_code": 22, "act_data": course_id, "exam_url": exam_url};                     // act_code 22 and course_id is required to redirect to video course and exam_url used to redirect to L2 page video course on web.
        message_type = "Video Course";
    }
    let share_url = window.origin + `/static/media/appx_dl.html?digest=${btoa(JSON.stringify(data))}`;
    generateAlert(true, `${message_type} share URL copied to clipboard.`);
    navigator.clipboard.writeText(share_url);
}

function editSelectedFolderName(edit_folder_name_icon) {
    // Enable the folder name input box
    $(edit_folder_name_icon).parent().siblings('.edit-folder-name-input').find('input').attr("disabled", false);
    // Hide edit folder name icon
    $(edit_folder_name_icon).hide();
    // Show save folder name icon
    $(edit_folder_name_icon).siblings(`.save_folder_name`).show();
}


function editSelectedCourseDetails(course_id, course_name, original_price, current_price, is_active, desktop_image_url, mobile_image_url, description, validity) {
    course_name = decodeStringToObject(course_name);
    description = decodeStringToObject(description) || {custom_highlights: [], about: ''};
    if (!('custom_highlights' in description)) {
        description.custom_highlights = [];
    }
    if (!('about' in description)) {
        description.about = '';
    }
    let highlights = []
    if (description['custom_highlights'].length > 0) {
        $.each(description.custom_highlights, function(_, highlight) {
            highlights.push(highlight);
        });
    }
    let video_class_course_details_html = `
    <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Course Name <sup class="red">*</sup></label>
            <div class="col-md-6">
                <input class="form-control" type="text" name="course_name" minlength="4" value="${scapeSequence(course_name)}" title="${scapeSequence(course_name)}" required>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Active <sup class="red">*</sup></label>
            <div class="col-md-6">
                <input type="checkbox" name="active" value="1" ${is_active ? "checked" : ""}>    
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Original Price <sup class="red">*</sup></label>
            <div class="col-md-6 form-inline">
                <div class="currency_box">${CURRENCY_SYMBOL}</div>
                <input class="form-control d-inline" style="width:calc(100% - 30px);" type="number" min="${VDCO_BASE_PRICE}" step="0.01" max="999999" name="orig_price" value="${original_price}" required>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Current Price <sup class="red">*</sup></label>
            <div class="col-md-6 form-inline">
                <div class="currency_box">${CURRENCY_SYMBOL}</div>
                <input class="form-control d-inline" style="width:calc(100% - 30px);" type="number" min="${VDCO_BASE_PRICE}" step="0.01" name="curr_price" value="${current_price}" required>
            </div>
        </div>
        <div class="form-group row justify-content-center" id="update_image_upload">
            <label class="col-md-3 col-form-label">Upload Course Banner Image <sup class="red">*</sup><br>
                <span class="small text-muted">Image size must be less than 1 MB.</span>
            </label>
            <div class="col-md-6">
                <div class="form-group">
                <!-- The upload icon will become visible once the image is uploaded, allowing for the option to replace it by re-uploading. -->
                    <div class="mb-1" ><strong>Desktop</strong></div>
                    <div class="preview_image_container desktop_banner_image">
                        <div class="row">
                            <div class="col-md-12">
                                <img class="img-responsive" src="${desktop_image_url}" style="max-width: 100%;"/>
                                <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('edit_course_image_desktop')">Change Image</button>
                            </div>
                        </div>
                    </div>
                    <div class="input_image_container desktop_banner_image" style="display: none;">
                        <input class="custom-form-file" type="file" name="edit_course_image_desktop" accept=".png, .jpg" onchange="showImagePreview(this, 'desktop')">
                        <span class="small text-muted">Desktop screen image (Recommended size: 1000 x 500)</span>
                    </div>
                </div>
                <div class="form-group">
                    <!-- In case you relocate the position of "preview_image_container" please update the logic of function "getInputPreviewContainerByName()" defined in JS -->
                    <div class="mb-1"><strong>Mobile</strong></div>
                    <div class="preview_image_container" style="max-width: 50%;">
                        <div class="row">
                            <div class="col-md-12">
                                <img class="img-responsive" src="${mobile_image_url}" style="max-width: 100%;"/>
                                <button class="btn btn-sm btn-warning" type="button" onclick="resetUploadedImage('edit_course_image_mobile')">Change Image</button>
                            </div>
                        </div>
                    </div>
                    <div class="input_image_container" style="display: none;">
                        <input class="custom-form-file" type="file" name="edit_course_image_mobile" accept=".png, .jpg" onchange="showImagePreview(this, 'mobile')">
                        <span class="small text-muted">Mobile screen image (Recommended size: 600 x 300)</span>
                    </div>
                </div>
            </div>
        </div>
        <div class="form-group row justify-content-center">
            <label class="col-md-3 col-form-label" for="edit_validity_duration">Validity <sup class="red">*</sup></label>
            <div class="col-md-6">
                <input class="form-control" type="number" id="edit_validity_duration" name="edit_validity_duration" value="${validity}" step="1" min="1" max="3653">
                <div class="text-muted small" style="text-align:left">Add video course validity in days</div>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">About Course <sup class="red">*</sup></label>
            <div class="col-md-6">
                <textarea class="form-control" rows="2" name="about_course" required="">${description['about']}</textarea>
            </div>
        </div>
       <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Custom Highlights <sup class="optional">optional</sup> <p class="small text-muted mt-2 mb-0">The highlights will resemble the image <a href="/static/images/wl_admin/preview_video_course_highlights.png" target="_blank">as shown here</a></p> </label>
            <div class="col-md-6">
                <label class="switch-sm switch-label switch-pill switch-primary">
                    <input class="switch-input" type="checkbox" name="edit_enable_custom_highlights" value="0" onchange="editEnableCustomHighlights('${encodeDataToString(highlights)}')">
                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                </label>
                <div class="small text-muted mb-2">The default highlights will be displayed in the video course, even if the toggle is off.</div>
                <div id="custom_highlights"></div>
                <p class="text-danger" id="edit_empty_highlight_alert" style="display: none;">Please fill content in Custom Highlights.</p>
                <p class="text-danger" id="edit_atleast_one_highlight_alert" style="display: none;">Minimum of one highlight is required.</p>
                <button class="btn btn-sm btn-success" id="edit_add_custom_highlights" title="Add A New Highlights" type="button" style="border-radius: 50%; display: none; button:hover{cursor: pointer;}" onclick="addCustomHighlights(true)">
                    <i class="fa fa-plus" aria-hidden="true"></i>
                </button>
            </div>
       </div>
        
        <div class="text-center">
            <button class="btn btn-success" onclick="saveEditedCourseDetails(this, ${course_id})">Save</button>
        </div>
        <input type="submit" hidden>`;
    
    $('#edit_video_class_course_modal form').html(video_class_course_details_html);
    $('#edit_video_class_course_modal').modal('show');
    // Hide desktop image icon if image url is not available
    if (desktop_image_url === 'null') {
        $('#update_image_upload div.preview_image_container.desktop_banner_image').hide();
        $('#update_image_upload div.input_image_container.desktop_banner_image').show();
    }
    if (highlights.length > 0){
        $('input[name="edit_enable_custom_highlights"]').prop('checked', true);
    }
    editEnableCustomHighlights(encodeDataToString(highlights));
}

function deleteSelectedCourseOrVideoOrFolder(btn_node, course_id, video_id, folder_id, total_videos_in_course) {
    /*
    This function does course/video deletion in 2 steps:
    > STEP 1: Do an API call to checks if the current course's videos are being used in other courses.
              This allows making the correct decision in the next step.
    > STEP 2: If the course had videos that were being used in other courses, then we ask the user if he wants those videos to
              be deleted or not. If the course videos weren't used in any place, we directly delete the videos associated with the course.

    Whether a "video" or a "course" has to be deleted is decide by the argument "video_id". When "video_id" is "null" then its considered to be a case of course deletion.
    And when its not "null" its considered to be a case of deleting only a video inside the course.
    */
    function btnAfterSubmitAction() {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        // Hide the tooltip after click as it doesnt gets hidden automatically until clicking on it again
        $(btn_node).tooltip("hide");
    }

    $(btn_node).attr("disabled", true);
    // Do API call for step 1 to check if the video is being used in any other course.
    let request_ds = {
        "action": "delete_video_course",
        "sub_action": "step_1_check_usage_in_other_course",
        "course_id": course_id,
    }
    // For cases when "video_id" is passed then "total_videos_in_course" in course is not passed intentinally and we choose to calculate it at runtime.
    // This is so because the HTML of delete button inside the video modal list does not get updated after 1 delete operation. Hence the static count can go out of sync in such cases.
    if (folder_id !== null) {
        // "folder_id" is an optional argument and should only be passed when its not "null"
        request_ds["folder_id"] = folder_id;
        total_videos_in_course = $(btn_node).parents("tbody").find("tr").length;
    }
    if (video_id !== null) {
        // "video_id" is an optional argument and should only be passed when its not "null"
        request_ds["video_id"] = video_id;
        total_videos_in_course = $(btn_node).parents("tbody").find("tr").length;
    }
    let url = "/wl_admin/packages/video_course_packages";
    // Adding loader while deleting videos or courses for video courses. Used css() with flex in place of show() because we are using same css for both mobile and desktop.
    $('#add_loader').css('display', 'flex');
    $.post(url, request_ds, function (resp) {
        $('#add_loader').hide('fade', () => {
            if (resp.status) {
                let course_usage_list = resp.result.data;
                let confirm_msg, skip_deleting_video_if_used_in_other_course = true;
                if (course_usage_list.length > 0) {
                    confirm_msg = `${video_id !== null ? "Selected video from this course is" : (folder_id !== null ? "Some videos from this folder are" : "Some videos from this course are")} being used in other courses listed below:\n${course_usage_list.map((name, idx) => `${idx + 1}. ${name}`).join("\n")}\n\nDo you want to delete the copies of ${video_id !== null ? "this" : (folder_id !== null ? "this folder's" : "this course's")} video being used in above listed courses as well ?`;
                    skip_deleting_video_if_used_in_other_course = !confirm(confirm_msg);
                }
                // Prepare "request_ds" for step 2 course deletion
                if (skip_deleting_video_if_used_in_other_course) {
                    request_ds["skip_deleting_video_if_used_in_other_course"] = 1;
                }
                // Take final confirmation
                let final_confirmation_msg;
                if (course_usage_list.length > 0) {
                    if (skip_deleting_video_if_used_in_other_course) {
                        final_confirmation_msg = `You have chosen to delete the ${video_id !== null ? "video" : (folder_id !== null ? "folder" : "course")} but exclude deleting ${video_id !== null ? "its copies" : "the copy of its videos"} which are being used in other courses. Confirm ?`;
                    } else {
                        final_confirmation_msg = `You have chosen to delete the ${video_id !== null ? "video including its copies" : (folder_id !== null ? "folder and also delete its videos that are" : "course and also delete its videos that are")} being used in other courses. Confirm ?`;
                    }
                } else {
                    final_confirmation_msg = `You have chosen to delete the ${video_id !== null ? "selected video" : (total_videos_in_course > 0 ? "course including all its videos" : (folder_id !== null ? "folder" : "course"))}. Confirm ?`;
                }
                if (confirm(final_confirmation_msg)) {
                    request_ds["sub_action"] = "step_2_delete_course"
                    // Adding loader while deleting videos or courses for video courses. Used css() with flex in place of show() because we are using same css for both mobile and desktop.
                    $('#add_loader').css('display', 'flex');
                    $.post(url, request_ds, function (resp) {
                        $('#add_loader').hide('fade', () => {
                            if (resp.status) {
                                // If its a case of video deletion then delete its entry from the video modal. For course deletions its not needed.
                                if (video_id !== null) {
                                    // Hide the tooltip in general as it keeps showing even after removing element from HTML
                                    $(btn_node).tooltip("hide");
                                    // When only 1 video was remaining, we can hide the modal instead of focussing on deleting the entry
                                    if (total_videos_in_course === 1) {
                                        $("#modal_existing_video_in_selected_course").modal("hide");
                                    } else {
                                        if (total_videos_in_course === 2) {
                                            $('#btn_reorder_videos').remove();
                                        }
                                        $(btn_node).parents("tr").remove();
                                    }
                                }
                                // If its a case of folder deletion then delete its entry from the video modal. For course deletions its not needed.
                                if (folder_id !== null) {
                                    $.each(FOLDERS['folder_details'], (folder_index, folder_details) => {
                                        $.each(folder_details['video_details'], (video_index, video_details) => {
                                            if (video_details[0] === video_id) {
                                                folder_details['video_details'].splice(video_index, 1);
                                                return false;
                                            }
                                        });
                                    });
                                    // Hide the tooltip in general as it keeps showing even after removing element from HTML
                                    $(btn_node).tooltip("hide");
                                    // When only 1 video was remaining, we can hide the modal instead of focussing on deleting the entry
                                    if ($(".eg_video_parent_folder").length === 1) {
                                        $("#modal_existing_video_in_selected_course").modal("hide");
                                    } else {
                                        $(btn_node).parents("div.eg_video_parent_folder").remove();
                                    }
                                }
                                // When pagination will not be available below line will become NaN
                                let current_pagination_page_number = parseInt($("#table_existing_classes .pagination li.active").text().trim());
                                if (isNaN(current_pagination_page_number)) {
                                    current_pagination_page_number = 1;
                                }
                                updateExistingCoursesCard(current_pagination_page_number);
                                // Show friendly neighbourhood alert.
                                alert(`${video_id !== null ? "Video" : (folder_id !== null ? "Folder" : "Course")} deleted.`);
                            } else {
                                alert(resp.msg);
                            }
                        });
                    }).fail(function () {
                        $('#add_loader').hide('fade', () => {
                            alert("Server side error");
                        });
                    }).always(function () {
                        btnAfterSubmitAction();
                    });
                } else {
                    alert("Delete operation cancelled.");
                    btnAfterSubmitAction();
                }
            } else {
                alert(resp.msg);
                btnAfterSubmitAction();
            }
        });
    }).fail(function () {
        $('#add_loader').hide('fade', () => {
            alert("Server side error");
            btnAfterSubmitAction();
        });
    });
}

function saveEditedFolderName(folder_id, save_folder_name_icon) {
    if ($(save_folder_name_icon).parent().siblings(`.edit-folder-name-input`).find('input').val().trim() === '') {
        // Return if the folder name is empty
        return alert("Folder Name Can't be Empty");
    }
    // Disable folder name input box
    $(save_folder_name_icon).parent().siblings(`.edit-folder-name-input`).find('input').attr("disabled", true);
    
    let url = "/wl_admin/packages/video_course_packages";
    let post_ds = {
        "action": "update_folder_details",
        "folder_id": folder_id,
        "folder_name": $(save_folder_name_icon).parent().siblings(`.edit-folder-name-input`).find('input').val()
    };
    $.post(url, post_ds, function (resp) {
        if (resp.status) {
            alert('Folder Name Updated');
            // Hide save icon
            $(save_folder_name_icon).hide();
            // Show edit icon
            $(save_folder_name_icon).siblings(`.edit_folder_name`).show();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function saveEditedCourseDetails(btn_node, course_id) {
    event.preventDefault();
    let tr_handle = $(`#tr_existing_course_id_${course_id}`);
    let form_node = $('#edit_video_class_course_modal form');
    let course_name = form_node.find("input[name='course_name']").val().trim();
    let orig_price = parseFloat(form_node.find("input[name='orig_price']").val());
    let curr_price = parseFloat(form_node.find("input[name='curr_price']").val());
    let is_active = form_node.find("input[name='active']").is(":checked");
    let about_course = form_node.find("textarea[name='about_course']").val().trim();
    let validity = form_node.find("input[name='edit_validity_duration']").val();
    if (!course_name) form_node.find("input[name='course_name']").val("");
    if (!about_course) form_node.find("textarea[name='about_course']").val("");
    let course_highlights_list = [];
    $.each($('.edit_course_highlight'), function (_, element) {
        course_highlights_list.push($(this).find('input').val().trim());
    });
    form_node.find("input[name='orig_price']").attr("min", VDCO_BASE_PRICE);
    form_node.find("input[name='curr_price']").attr("max", orig_price);
    if (!$('#edit_video_class_course_modal form')[0].checkValidity()) {
        $('#edit_video_class_course_modal form')[0].reportValidity();
        return;
    }
    if (course_highlights_list.includes("")){
        generateAlert(false, "Course highlights cannot be empty");
        return;
    }
    // Disable button to prevent repeated inputs
    $(btn_node).attr("disabled", true);
    let request_ds = {
        "action": "save_edited_video_course_details",
        "course_id": course_id,
        "course_name": course_name,
        "orig_price": orig_price,
        "curr_price": curr_price,
        "is_active": is_active ? 1 : 0,
        "validity": validity
    }
    request_ds['description'] = {
        'about' : form_node.find("textarea[name='about_course']").val().trim()
    }
    if ($('input[name="edit_enable_custom_highlights"]').prop('checked')) {
        request_ds['description']['custom_highlights'] = course_highlights_list;
    }
    request_ds['description'] = JSON.stringify(request_ds['description']);
    let course_banner_image = form_node.find("input[type=file]")[1].files[0];
    let course_banner_desktop_image = form_node.find("input[type=file]")[0].files[0];
    let previous_course_banner_img_path = tr_handle.find(".course_banner_img").prop('src');
    let previous_course_desktop_banner_img_path = tr_handle.find(".course_banner_desktop_img").prop('src');
    if (course_banner_image) {
        request_ds['course_banner_image'] = course_banner_image;
        request_ds['previous_course_banner_img_path'] = previous_course_banner_img_path;
    }
    if (course_banner_desktop_image) {
        request_ds['course_banner_desktop_image'] = course_banner_desktop_image;
        request_ds['previous_course_desktop_banner_img_path'] = previous_course_desktop_banner_img_path;
    }

    let form_data = new FormData();
    $.each(request_ds, function (key, value) {
        form_data.append(key, value);
    });
    let url = "/wl_admin/packages/video_course_packages";
    $.ajax({
        url: url,
        type: "POST",
        data: form_data,
        contentType: false,
        processData: false,
        success: function (resp) {
            if (resp.status) {
                // When pagination will not be available below line will become NaN
                let current_pagination_page_number = parseInt($("#table_existing_classes .pagination li.active").text().trim());
                if (isNaN(current_pagination_page_number)) {
                    current_pagination_page_number = 1;
                }
                updateExistingCoursesCard(current_pagination_page_number);
                alert("Successfully updated!");
                $('#edit_video_class_course_modal').modal('hide');
            } else {
                alert(resp.msg);
            }
        },
        error: function () {
            alert("Server side error");
        }
    }).always(function () {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        // Hide the tooltip after click as it doesnt gets hidden automatically until clicking on it again
        $(btn_node).tooltip("hide");
    });
}

function showVideosInFolder(folder_id) {
    $.each(FOLDERS['folder_details'], (folder_index, folder_details) => {
        if (folder_details['folder_id'] === folder_id) {
            $("#modal_existing_video_in_selected_course .modal-body").html(getVideosListHTML(folder_details['video_details']));
            $('[data-toggle="tooltip"]').tooltip();                         // Enable the tooltip present in the HTML
            initializeTopicTagSelect2('.tags_input');
            return;
        }
    });
    function getVideosListHTML(dataset) {
        let html = "";
        if (dataset.length > 0) {
            let tag_name_th = '';
            let tag_name_td = '';
            if (WHITELABEL_PRIVILEDGE_CLIENT) {
                tag_name_th = '<th style="width: 15%;">Tag Names</th>';
            }
            $.each(dataset, function (idx, row) {
                `
                "row" DS is an array having below indexes:
                    0: id
                    1: video_name
                    2: video_thumbnail_url
                    3: duration
                    4: date_created
                    5: is_free
                    6: study_material
                    7: active
                `
                if (WHITELABEL_PRIVILEDGE_CLIENT) {
                    let selected_tag_options = "";
                    if (!row[9][0].includes(null)) {
                        $(row[9]).each(function(index, element) {
                            selected_tag_options += `<option value='${element[0]}' selected>${element[1]}</option>`;
                        });
                    }
                    tag_name_td = `
                        <td>
                            <select class="form-control tags_input" id="que_tags_${row[0]}" disabled="true" multiple="true" required>
                            ${selected_tag_options}
                            </select>
                        </td>`;
                }
                let show_study_material_file_html = "";
                let dropbox_file_id = null;
                let html_img = row[2] ? `<img src="${getDropboxDownloadURL(row[2])}" name="video_thumbnail_${row[0]}" style="max-width: 9em; cursor: pointer;" onclick="playRecordedVideo(this, ${row[0]}, '${encodeDataToString(row[1])}', false, true)" thumbnail_video_id="${row[0]}"/>` : "";
                if (row[6]) {
                    dropbox_file_id = JSON.parse(row[6])[0][0];    // This need to be changed when multiple files are allowed to add
                    show_study_material_file_html = `
                        <span id="study_material_delete_${row[0]}"></span>
                        <div id="show_study_material_${row[0]}">
                            <i class="fa fa-file-pdf-o" style="font-size:2.5em; color:red; cursor:pointer;" onclick="getAttachedStudyMaterial(this, ${row[0]}, '${dropbox_file_id}')"></i>
                        </div>`;
                } else {
                    show_study_material_file_html = `
                        <span id="study_material_delete_${row[0]}"></span>
                        <div id="show_study_material_${row[0]}"></div>`;
                }
                let video_share_url ='';
                if (row[7]) {
                    // Using the link copied from this button, we will redirect you to the selected video in the Android app. Also this button should be visible only if video visibility is on.
                    video_share_url = `
                        <button class="btn btn-sm btn-success share_video_url_button" type="button" onclick="copyCourseOrVideoShareUrl(${FOLDERS.course_id}, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Copy video share URL">
                            <i class="fa fa-share-alt"></i>
                        </button>`;
                }
                html += `
                    <tr class="existing_video_row_in_video_modal">
                        <td>${idx + 1}</td>
                        <td>
                            <input class="form-control" type="text" name="video_title" value="${scapeSequence(row[1])}" title="${scapeSequence(row[1])}" required disabled>
                            <input name="course_video_hidden_id" type="text" value="${row[0]}" hidden>
                        </td>
                        <td>${new Date(row[3] * 1000).toISOString().substr(11, 8)}</td>
                        <td><input type="checkbox" value="1" ${row[5] ? "checked" : ""} onclick="changeVideoStatusToPaidOrFree(this, ${FOLDERS.course_id}, ${row[0]})"></td>
                        <td>${showFormattedDate(row[4], true)}</td>
                        <td>
                            <div class="img_loading_background">
                                ${html_img}
                            </div>
                            <input type="file" onchange="loadUploadedImageFile(event, ${row[0]}, 'new_thumbnail_img', this)" accept="image/*" style="display:none;">
                            <img class="pt-3" name="new_thumbnail_img_${row[0]}" style="max-height: 120px; max-width: 120px; display:none;" />
                        </td>
                        <td>
                            <div class="mb-3" id="add_input_fields_${row[0]}" style="display:none;"></div>
                            <div class="d-flex justify-content-center" id="study_material_btn_div_${row[0]}" style="display:${row[6] ? 'none !important': 'block'}">
                                <button class="btn btn-sm btn-success btn_add_file" name="btn_add_input_field_${row[0]}" onclick="addInputFeild(this, ${row[0]})" style="border-radius:50%"><i class="fa fa-plus"></i></button>
                                <button class="btn btn-sm btn-success mr-3" name="btn_submit_study_material_${row[0]}" onclick="submitStudyMaterial(this, ${row[0]})" title="Click to save the added file." style="border-radius:50%; display:none;" disabled><i class="fa fa-check"></i></button>
                                <button class="btn btn-sm btn-danger" name="btn_remove_input_field_${row[0]}" onclick="removeInputFeild(this, ${row[0]})" style="border-radius:50%; display:none;"><i class="fa fa-minus"></i></button>
                            </div>
                            ${show_study_material_file_html}
                        </td>
                        ${tag_name_td}
                        <td><input type="checkbox" value="1" ${row[7] ? "checked" : ""} name="video_visibility_status" onclick="changeVideoVisibilityStatus(this, ${FOLDERS.course_id}, ${row[0]})"></td>
                        <td>
                            <!-- We have given mb-1 to each button because when screen is small and alignemnet becomes vertical, then their boundaries overlap -->
                            <button class="btn btn-sm btn-primary mb-1" name="video_analytics" type="button" onclick="showVideoAnalytics(this, ${row[0]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="Video Analytics">
                                <i class="fa fa-bar-chart"></i>
                            </button>
                            <button class="btn btn-sm btn-warning mb-1" name="edit_video_details_${row[0]}" type="button" onclick="editSelectedVideoDetails(this, ${row[0]}, ${dropbox_file_id ? '\'' + dropbox_file_id + '\'' : null})" data-toggle="tooltip" data-placement="top" data-original-title="Edit video details">
                                <i class="fa fa-pencil"></i>
                            </button>
                            <button class="btn btn-sm btn-success mb-1" name="save_video_details_${row[0]}" type="button" onclick="saveSelectedVideoNewDetails(this, ${row[0]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="Save video details" style="display:none;">
                                <i class="fa fa-save"></i>
                            </button>
                            <button class="btn btn-sm btn-danger mb-1" type="button" onclick="deleteSelectedCourseOrVideoOrFolder(this, ${FOLDERS.course_id}, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete video">
                                <i class="fa fa-trash"></i>
                            </button>
                            ${video_share_url}
                        </td>
                    </tr>`
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th style="width: 25%;">Name</th>
                            <th>Duration</th>
                            <th>Free</th>
                            <th>Date Created</th>
                            <th>Click Image to Play Video</th>
                            <th>Study Material</th>
                            ${tag_name_th}
                            <th style="width: 5%;">Visibility Status</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
        } else {
            html = `
                <div class="text-center mb-4">
                    <div class="text-muted">
                        No videos added
                    </div>
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                </div>`;
        }

        let reordering_btn = `
            <button type="button" class="btn btn-sm btn-primary ml-2" id="btn_reorder_videos" onclick="allowVideoReordering()">
                <i class="fa fa-refresh"></i>&nbsp; Reorder Videos
            </button>
            <button class="btn btn-sm btn-success" id="btn_save_videos_order" type="button" onclick="saveReorderedVideos(this, ${FOLDERS.course_id})" style="display: none;">
                <i class="fa fa-save"></i>&nbsp; Save Videos Order
            </button>`;

        html += `
            <div id="add_video_in_existing_course_videos_modal">
            </div>
            <div class="text-center">
                <button class="btn btn-sm btn-primary mr-2 go_back_button_in_folder" type="button" onclick="showVideosInSelectedCourse(this, ${FOLDERS['course_id']}, 1, '${FOLDERS['encoded_course_name']}')" style="">
                    <i class="fa fa-arrow-left"></i>&nbsp;&nbsp;<span>Back</span>
                </button>
                <button class="btn btn-sm btn-warning" id="btn_add_video_in_existing_course_videos_modal_add_new" type="button" onclick="appendVideoUploadHTML(true)">
                    <i class="fa fa-plus-circle"></i>&nbsp; Add Video
                </button>
                <button class="btn btn-sm btn-success" id="btn_add_video_in_existing_course_videos_modal_save_and_add_new" type="button" onclick="addVideoToExistingCourseAndAppendUploadHTML(this, ${FOLDERS.course_id}, ${FOLDERS.folder_details.length}, '${FOLDERS.encoded_course_name}', ${folder_id}, ${true} )" style="display: none;">
                    <i class="fa fa-plus-circle"></i>&nbsp; Save & Add New Video
                </button>
                ${dataset.length > 1 ? reordering_btn : ''}
                
            </div>`;
        return html;
    }
}
function formatTagsInput(response) {
    if (response.loading) {
        return response.text;
    }
    if(response.text != undefined) {
        let tag_container = $(
            `<option value='${response.id}'>${response.text}</option>`
        );
      return tag_container;
    }
}

function formatTagsInputSelection(response) {
  return response.text;
}

function initializeTopicTagSelect2(html_node_id, data = []) {
    let options = {
        ajax: {
            url: "/admin/global_tagging?action=search_question_tag",
            type: "POST",
            delay: 400,    //This is used to stop ajax calling on every key press.
            data: function (params) {
                return {
                    keyword: params.term // Search Term
                };
            },
            processResults: function (response, params) {
                return {
                    results: response.result.data
                };
            },
        },
        data: data,
        placeholder: "",
        minimumInputLength: 3,
        templateResult: formatTagsInput,
        templateSelection: formatTagsInputSelection
    }
    $(html_node_id).select2(options);
}

function showVideosInSelectedCourse(html_btn_node, course_id, total_videos_in_course, encoded_course_name, folder_id=null) {
    $(html_btn_node).tooltip("hide");
    function showFoldersInSelectedCourse(video_course_details, folder_id_to_name_mapping) {
        `
        "row" DS is an array having below indexes:
            0: id
            1: video_name
            2: video_thumbnail_url
            3: duration
            4: date_created
            5: is_free
            6: study_material
            7: active
            8: Folder ID (If folders exist) 
        `
        let html = ``;
        let folders = {
            'course_id': course_id,
            'encoded_course_name': encoded_course_name,
            'folder_details':[]
        };
        $.each(folder_id_to_name_mapping, (_, folder_detail)=> {
            folders['folder_details'].push({
                'folder_id': parseInt(folder_detail[0]),
                'folder_name': folder_detail[1],
                'video_details': []
            });
        });

        $.each(video_course_details, (video_dataset_index, video_dataset_details) => {
            $.each(folders['folder_details'], (folder_index, folder_details) => {
                if (video_dataset_details[8] === folder_details['folder_id']) {
                    folder_details['video_details'].push(video_dataset_details);
                }
            });
        });
        
        $.each(folders['folder_details'], (folder_index, folder_details) => {
            html += `
                <div class="my-2 col-md-3 col-6 text-center folder_object eg_video_parent_folder justify-content-center"  data-value="${folder_details['folder_id']}">
                    <div class="border border-secondary pt-1" style="width: 90%; border-radius: 0.3rem">
                        <div class="folder_icon" onclick="showVideosInFolder(${folder_details['folder_id']})">
                            <i class="fa fa-folder-open" style="font-size: 6vw;"></i>
                        </div>
                        <div class="row justify-content-center edit-folder-name-input">
                            <input class="text-center w-75 ellipsis-text" value="${scapeSequence(folder_details['folder_name'])}" required disabled>
                        </div>
                        <div class="row justify-content-center py-2">
                            <button class="btn mx-1 btn-sm btn-warning edit_folder_name" type="button" onclick="editSelectedFolderName(this)" data-toggle="tooltip" data-placement="top" data-original-title="Edit Folder Name">
                                <i class="fa fa-pencil"></i>
                            </button>
                            <button class="btn mx-1 btn-sm btn-success save_folder_name" type="button" onclick="saveEditedFolderName(${folder_details['folder_id']}, this)" data-toggle="tooltip" data-placement="top" data-original-title="Save Edited Folder Name" style="display: none;">
                                <i class="fa fa-save"></i>
                            </button>
                            <button class="btn btn-sm btn-danger delete_folder" type="button" onclick="deleteSelectedCourseOrVideoOrFolder(this, ${course_id}, null, ${folder_details['folder_id']})" data-toggle="tooltip" data-placement="top" data-original-title="Delete folder">
                            <i class="fa fa-trash"></i>                        
                        </button>
                    </div>
                    </div>
                </div>`;
        });
        FOLDERS = folders;
        return `<div class="row" id="parent_folder">${html}</div>
            <div class="row justify-content-center">
                <div class="row justify-content-center" id="folders"></div>
                <button class="btn btn-sm btn-warning mt-3 mr-2" id="add_new_folder_in_existed_video_course" title="Add A New Folder" type="button" style="button:hover{cursor: pointer;}" onclick="addNewFolderInVideoCourse()">
                    <i class="fa fa-plus-circle"></i> Add New Folder</i>
                </button>
                <button type="button" class="btn btn-sm btn-primary mt-3 mr-2" id="btn_reorder_folders" onclick="allowFolderReordering()">
                    <i class="fa fa-refresh"></i>&nbsp; Reorder Folders
                </button>
                <button class="btn btn-sm btn-success mt-3 mr-2" id="btn_save_folders_order" type="button" onclick="saveReorderedFolders(this, ${course_id})" style="display: none;">
                    <i class="fa fa-save"></i>&nbsp; Save Folders Order
                </button>
            </div>`;
    }
    
    function getVideosListHTML(dataset) {
        let html = "";
        if (dataset.length > 0) {
            let tag_name_th = '';
            let tag_name_td = '';
            if (WHITELABEL_PRIVILEDGE_CLIENT) {
                tag_name_th = '<th style="width: 15%;">Tag Names</th>';
            }
            $.each(dataset, function (idx, row) {
                `
                "row" DS is an array having below indexes:
                    0: id
                    1: video_name
                    2: video_thumbnail_url
                    3: duration
                    4: date_created
                    5: is_free
                    6: study_material
                    7: active
                `
                if (WHITELABEL_PRIVILEDGE_CLIENT) {
                    let selected_tag_options = "";
                    if (!row[9][0].includes(null)) {
                        $(row[9]).each(function(index, element) {
                            selected_tag_options += `<option value='${element[0]}' selected>${element[1]}</option>`;
                        });
                    }
                    tag_name_td = `
                        <td>
                            <select class="form-control tags_input" id="que_tags_${row[0]}" disabled="true" multiple="true" required>
                            ${selected_tag_options}
                            </select>
                        </td>`;
                }
                let show_study_material_file_html = "";
                let dropbox_file_id = null;
                let html_img = row[2] ? `
                                       <div class="video-thumbnail-container" onclick="playRecordedVideo(this.querySelector('img.thumbnail'), ${row[0]}, '${encodeDataToString(row[1])}', false, true)">
                                            <img class="thumbnail" src="${getDropboxDownloadURL(row[2])}" name="video_thumbnail_${row[0]}" style="max-width: 9em; cursor: pointer;" thumbnail_video_id="${row[0]}" onload="this.nextElementSibling.style.display = 'flex';" />
                                            <i class="fas fa-play play-icon" style="display: none;"></i>
                                        </div>` : '';

                if (row[6]) {
                    dropbox_file_id = JSON.parse(row[6])[0][0];    // This need to be changed when multiple files are allowed to add
                    show_study_material_file_html = `
                        <span id="study_material_delete_${row[0]}"></span>
                        <div id="show_study_material_${row[0]}">
                            <i class="fa fa-file-pdf-o" style="font-size:2.5em; color:red; cursor:pointer;" onclick="getAttachedStudyMaterial(this, ${row[0]}, '${dropbox_file_id}')"></i>
                        </div>`;
                } else {
                    show_study_material_file_html = `
                        <span id="study_material_delete_${row[0]}"></span>
                        <div id="show_study_material_${row[0]}"></div>`;
                }
                let video_share_url ='';
                if (row[7]) {
                    // Using the link copied from this button, we will redirect you to the selected video in the Android app. Also this button should be visible only if video visibility is on.
                    video_share_url = `
                        <button class="btn btn-sm btn-success share_video_url_button" type="button" onclick="copyCourseOrVideoShareUrl(${course_id}, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Copy video share URL">
                            <i class="fa fa-share-alt"></i>
                        </button>`;
                }
                html += `
                    <tr class="existing_video_row_in_video_modal">
                        <td>${idx + 1}</td>
                        <td>
                            <input class="form-control" type="text" name="video_title" value="${scapeSequence(row[1])}" title="${scapeSequence(row[1])}" required disabled>
                            <input name="course_video_hidden_id" type="text" value="${row[0]}" hidden>
                        </td>
                        <td>${new Date(row[3] * 1000).toISOString().substr(11, 8)}</td>
                        <td><input type="checkbox" value="1" ${row[5] ? "checked" : ""} onclick="changeVideoStatusToPaidOrFree(this, ${course_id}, ${row[0]})"></td>
                        <td>${showFormattedDate(row[4], true)}</td>
                        <td>
                            <div class="img_loading_background">
                                ${html_img}
                            </div>    
                            <input type="file" onchange="loadUploadedImageFile(event, ${row[0]}, 'new_thumbnail_img', this)" accept="image/*" style="display:none;">
                            <img class="pt-3" name="new_thumbnail_img_${row[0]}" style="max-height: 120px; max-width: 120px; display:none;" />
                        </td>
                        <td>
                            <div class="mb-3" id="add_input_fields_${row[0]}" style="display:none;"></div>
                            <div class="d-flex justify-content-center" id="study_material_btn_div_${row[0]}" style="display:${row[6] ? 'none !important': 'block'}">
                                <button class="btn btn-sm btn-success btn_add_file" name="btn_add_input_field_${row[0]}" onclick="addInputFeild(this, ${row[0]})" style="border-radius:50%"><i class="fa fa-plus"></i></button>
                                <button class="btn btn-sm btn-success mr-3" name="btn_submit_study_material_${row[0]}" onclick="submitStudyMaterial(this, ${row[0]})" title="Click to save the added file." style="border-radius:50%; display:none;" disabled><i class="fa fa-check"></i></button>
                                <button class="btn btn-sm btn-danger" name="btn_remove_input_field_${row[0]}" onclick="removeInputFeild(this, ${row[0]})" style="border-radius:50%; display:none;"><i class="fa fa-minus"></i></button>
                            </div>
                            ${show_study_material_file_html}
                        </td>
                        ${tag_name_td}
                        <td><input type="checkbox" value="1" ${row[7] ? "checked" : ""} name="video_visibility_status" onclick="changeVideoVisibilityStatus(this, ${course_id}, ${row[0]})"></td>
                        <td>
                            <!-- We have given mb-1 to each button because when screen is small and alignemnet becomes vertical, then their boundaries overlap -->
                            <button class="btn btn-sm btn-primary mb-1" name="video_analytics" type="button" onclick="showVideoAnalytics(this, ${row[0]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="Video Analytics">
                                <i class="fa fa-bar-chart"></i>
                            </button>
                            <button class="btn btn-sm btn-warning mb-1" name="edit_video_details_${row[0]}" type="button" onclick="editSelectedVideoDetails(this, ${row[0]}, ${dropbox_file_id ? '\'' + dropbox_file_id + '\'' : null})" data-toggle="tooltip" data-placement="top" data-original-title="Edit video details">
                                <i class="fa fa-pencil"></i>
                            </button>
                            <button class="btn btn-sm btn-success mb-1" name="save_video_details_${row[0]}" type="button" onclick="saveSelectedVideoNewDetails(this, ${row[0]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="Save video details" style="display:none;">
                                <i class="fa fa-save"></i>
                            </button>
                            <button class="btn btn-sm btn-danger mb-1" type="button" onclick="deleteSelectedCourseOrVideoOrFolder(this, ${course_id}, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete video">
                                <i class="fa fa-trash"></i>
                            </button>
                            ${video_share_url}
                        </td>
                    </tr>`
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th style="width: 25%;">Name</th>
                            <th>Duration</th>
                            <th>Free</th>
                            <th>Date Created</th>
                            <th>Click Image to Play Video</th>
                            <th>Study Material</th>
                            ${tag_name_th}
                            <th style="width: 5%;">Visibility Status</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
        } else {
            html = `
                <div class="text-center mb-4">
                    <div class="text-muted">
                        No videos added
                    </div>
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                </div>`;
        }

        let reordering_btn = `
            <button type="button" class="btn btn-sm btn-primary ml-2" id="btn_reorder_videos" onclick="allowVideoReordering()">
                <i class="fa fa-refresh"></i>&nbsp; Reorder Videos
            </button>
            <button class="btn btn-sm btn-success" id="btn_save_videos_order" type="button" onclick="saveReorderedVideos(this, ${course_id})" style="display: none;">
                <i class="fa fa-save"></i>&nbsp; Save Videos Order
            </button>`;

        html += `
            <div id="add_video_in_existing_course_videos_modal">
            </div>
            <div class="text-center">
                <button class="btn btn-sm btn-warning" id="btn_add_video_in_existing_course_videos_modal_add_new" type="button" onclick="appendVideoUploadHTML(true)">
                    <i class="fa fa-plus-circle"></i>&nbsp; Add Video
                </button>
                <button class="btn btn-sm btn-success" id="btn_add_video_in_existing_course_videos_modal_save_and_add_new" type="button" onclick="addVideoToExistingCourseAndAppendUploadHTML(this, ${course_id}, ${total_videos_in_course}, '${encoded_course_name}', ${null}, ${true})" style="display: none;">
                    <i class="fa fa-plus-circle"></i>&nbsp; Save & Add New Video
                </button>
                ${dataset.length > 1 ? reordering_btn : ''}
            </div>`;
        return html;
    }

    if (total_videos_in_course === 0) {
        // When there are no videos in a course, we can directly open without making any API call.
        $("#modal_existing_video_in_selected_course .modal-title").html(decodeStringToObject(encoded_course_name));
        $("#modal_existing_video_in_selected_course .modal-body").html(getVideosListHTML([]));
        initializeTopicTagSelect2('.tags_input');
        $("#modal_existing_video_in_selected_course").modal("show");    // Show the modal
        $("#modal_existing_video_in_selected_course .modal-body").data({'course_id': course_id});
        return;
    }

    toggleLoadAnimation(html_btn_node, "on");

    let url = "/wl_admin/packages/video_course_packages";
    $('#add_loader').css('display', 'flex');
    let request_ds = {
        'action': 'get_video_details_in_course',
        'course_id': course_id
    }
    $.post(url, request_ds, function (resp) {
        $('#add_loader').hide('fade', () => {
            if (resp.status) {
                $("#modal_existing_video_in_selected_course .modal-title").html(decodeStringToObject(encoded_course_name));
                if (resp.result.data.folder_details) {
                    $("#modal_existing_video_in_selected_course .modal-body").html(showFoldersInSelectedCourse(resp.result.data.video_course_details, resp.result.data.folder_details));
                    if (folder_id !== null) {
                        showVideosInFolder(folder_id)
                    }
                } else {
                    $("#modal_existing_video_in_selected_course .modal-body").html(getVideosListHTML(resp.result.data.video_course_details));
                    initializeTopicTagSelect2('.tags_input');
                }
                $('[data-toggle="tooltip"]').tooltip();                         // Enable the tooltip present in the HTML
                $("#modal_existing_video_in_selected_course").modal("show").find('.modal-body').animate({scrollTop: 0}).data({'course_id': course_id});    // Show the modal and scroll to the top of the modal's body
            } else {
                alert(resp.msg);
            }
        });
    }).fail(function () {
        $('#add_loader').hide('fade', () => {
            alert("Server side error");
        });
    }).always(function () {
        toggleLoadAnimation(html_btn_node, "off");
        MULTI_VIDEO_SELECT['existing_course'] = [];
        $('#modal_add_video_from_gallery').removeData('temp_course_arry');
    });
}

function addNewFolderInVideoCourse() {  // Add folder on the front end
    let folder_index = $(`#modal_existing_video_in_selected_course .modal-body .row .eg_video_parent_folder`).length;
    let html = `
        <div class="my-2 col-md-3 col-6 text-center folder_object eg_video_parent_folder">
            <div onclick="showVideosInFolder(${folder_index})">
                <i class="fa fa-folder-open" style="font-size: 6vw;"></i>
            </div>
            <div class="row justify-content-center">
                <input class="text-center w-75 ellipsis-text" value="Folder ${folder_index+1}" required disabled>
                <button class="btn mx-1 btn-sm btn-warning edit_folder_name" type="button" onclick="editSelectedFolderName(this)" data-toggle="tooltip" data-placement="top" data-original-title="Edit Folder Name">
                    <i class="fa fa-pencil"></i>
                </button>
            </div>
        </div>`;
    $(html).insertAfter(`.eg_video_parent_folder:last-child`);
    addFolderNameInVideoCourse();
}

function addFolderNameInVideoCourse() {    // Opens a modal to add folder name of the folder
    let  html = `
        <form id="new_folder_form">
            <div class="b-t-1 b-r-1 b-b-1 b-l-1 p-3">
                <div class="row form-group justify-content-center mt-3">
                    <label class="col-md-4 col-form-label pr-0">Enter Folder Name 
                        <sup class="red">*</sup>
                        </label>
                    <div class="col-md-5">
                        <input class="form-control" type="text" name="folder_name" minlength="6" id="new_folder_name" required>
                    </div>
                </div>
                <div class="row form-group justify-content-center mt-3">
                    <button class="btn btn-sm btn-primary mr-2" type="button" onclick="showVideosInSelectedCourse(this, ${FOLDERS['course_id']}, 1, '${FOLDERS['encoded_course_name']}')">
                        <i class="fa fa-arrow-left"></i>&nbsp;&nbsp;<span>Back</span>
                    </button>
                    <button class="btn btn-sm btn-primary" onClick='showModalToUploadVideoInFolder(${FOLDERS['course_id']}, "${FOLDERS['encoded_course_name']}")'>
                       Next&nbsp;&nbsp;<i class="fa fa-arrow-right"></i>
                    </button>
                </div>
            </div>
            <input type="submit" hidden>
        </form>`;
    $("#modal_existing_video_in_selected_course .modal-title").html('New Folder');
    $("#modal_existing_video_in_selected_course .modal-body").html(html);
    $("#modal_existing_video_in_selected_course").modal("show");
}

function showModalToUploadVideoInFolder(course_id, encoded_course_name) {
    if (!$('#new_folder_form')[0].checkValidity()) {
        $('#new_folder_form').find('input[type="submit"]').click();
        return;
    }
    ATTACHED_VIDEO_DS['folder_name'] = $('#new_folder_form').find("input[name='folder_name']").val().trim();

    let html = `
        <div id="add_video_in_existing_course_videos_modal"></div>
        <div class="text-center">
            <button class="btn btn-sm btn-warning" id="btn_add_video_in_existing_course_videos_modal_add_new" type="button" onclick="appendVideoUploadHTML(true)">
                <i class="fa fa-plus-circle"></i>&nbsp; Add Video
            </button>
            <button class="btn btn-sm btn-success" id="btn_add_video_in_existing_course_videos_modal_save_and_add_new" type="button" onclick="addVideoToExistingCourseAndAppendUploadHTML(this, ${course_id}, 0, '${encoded_course_name}', ${null}, ${true})" style="display: none;">
                <i class="fa fa-plus-circle"></i>&nbsp; Save & Add New Video
            </button>
            <button class="btn btn-sm btn-success" id="btn_save_videos_order" type="button" onclick="saveReorderedVideos(this, ${course_id})" style="display: none;">
                <i class="fa fa-save"></i>&nbsp; Save Videos Order
            </button>
        </div>`;

    $("#modal_existing_video_in_selected_course .modal-title").html(decodeStringToObject(encoded_course_name));
    $("#modal_existing_video_in_selected_course .modal-body").html(html);
    $("#modal_existing_video_in_selected_course").modal("show");
    appendVideoUploadHTML(true);
    
}

function allowVideoReordering(){
    $("#modal_existing_video_in_selected_course table td").children().prop('disabled', true);    // Added to disabled the input elements inside the table.
    // Allow reordering of rows in the table using jquery-ui js.
    $("#modal_existing_video_in_selected_course .table tbody").sortable({
        disabled: false,
        items: "tr",
        appendTo: "parent",
        helper: "clone"
    });
    $("#btn_add_video_in_existing_course_videos_modal_add_new, #btn_reorder_videos").hide();
    $("#btn_save_videos_order").show();

    // Adding these to bypass the issue when user wants to reorder again.
    $("#modal_existing_video_in_selected_course tr").prop("style","cursor: move;");
}

function allowFolderReordering(){
    $("#modal_existing_video_in_selected_course .eg_video_parent_folder button").prop('disabled', true);    // Added to disabled the input elements inside the table.
    $("#modal_existing_video_in_selected_course .eg_video_parent_folder .folder_icon").removeAttr('onclick');   // Remove onclick to disable folders in video course.
    // Allow reordering of rows in the table using jquery-ui js.
    $('#parent_folder').sortable({disabled: false, items: "div.eg_video_parent_folder",appendTo: "parent",helper:'clone'});

    $("#add_new_folder_in_existed_video_course, #btn_reorder_folders").hide();
    $("#btn_save_folders_order").show();

    // Adding these to bypass the issue when user wants to reorder again.
    $("#modal_existing_video_in_selected_course .eg_video_parent_folder").prop("style","cursor: move;");
}

function saveReorderedFolders(element, course_id) {
    $(element).prop('disabled', true);
    let folders_ids_order = [];
    $('#modal_existing_video_in_selected_course .eg_video_parent_folder').each(function(index, node) {
        folders_ids_order.push([index+1, parseInt($(this).data('value'))]);
    });

    // Submit data to server
    let url = "/wl_admin/packages/video_course_packages";
    let request_ds = {
        'action': 'reorder_video_course_folders',
        'folders_ids_order': JSON.stringify(folders_ids_order),
        'course_id':course_id
    };
    $.post(url, request_ds, function(response) {
        if(response.status) {
            // Add onlclick for folders in video course to enable. 
            $('#modal_existing_video_in_selected_course .eg_video_parent_folder').each(function(index, node) {
                $(this).find('.folder_icon').attr('onclick', `showVideosInFolder(${parseInt($(this).data('value'))})`)
            });        
            // Show alert
            alert(response.msg);
            $(element).hide();
            $("#add_new_folder_in_existed_video_course, #btn_reorder_folders").show();
            $("#modal_existing_video_in_selected_course .eg_video_parent_folder button").prop('disabled', false);
            // Added to disable drag and drop functionality from the table.
            $("#modal_existing_video_in_selected_course .eg_video_parent_folder").prop("style", "cursor: default;");
            $('#parent_folder').sortable({disabled: true});
        } else {
            alert(response.msg);
        }
    }).fail(function() {
        alert(false, "Something went wrong!");
    }).always(function(){
        $(element).prop('disabled', false);
    });
}

function saveReorderedVideos(element, course_id) {
    $(element).prop('disabled', true);
    let videos_ids_order = [];
    $('#modal_existing_video_in_selected_course input[name="course_video_hidden_id"]').each(function(index, node) {
        videos_ids_order.push([index+1, parseInt(node.value)]);
    });

    $("#modal_existing_video_in_selected_course .table tr td:first-child").each(function(idx, node) {
        $(node).fadeOut(400+10*idx, function() {
            $(node).html(idx+1).fadeIn();
        });
    });

    // Submit data to server
    let url = "/wl_admin/packages/video_course_packages";
    let request_ds = {
        'action': 'reorder_course_videos',
        'videos_ids_order': JSON.stringify(videos_ids_order),
        'course_id':course_id
    };
    $.post(url, request_ds, function(response) {
        if(response.status) {
            // Show alert
            alert(response.msg);
            // Update number for rows.
            $("#modal_existing_video_in_selected_course .table tr td:first-child").each(function(idx, node) {
                $(node).fadeOut(400+10*idx, function() {
                    $(node).html(idx+1).fadeIn();
                })
            });
            $(element).hide();
            $("#btn_add_video_in_existing_course_videos_modal_add_new, #btn_reorder_videos").show();
            $("#modal_existing_video_in_selected_course table td").children().prop('disabled', false);
            // Added to disable drag and drop functionality from the table.
            $("#modal_existing_video_in_selected_course .table tbody").sortable({disabled: true});
            $("#modal_existing_video_in_selected_course tr").prop("style", "cursor: default;");
        } else {
            alert(response.msg);
        }
    }).fail(function() {
        alert(false, "Something went wrong !");
    }).always(function(){
        $(element).prop('disabled', false);
    });
}

function addInputFeild(element, video_id){
    let input_html = `
        <div class="upload_btn_wrapper">
            <button class="btn_upload_files btn"><i class="fa fa-upload fa-lg" aria-hidden="true"></i></button>
            <input type="file" onchange="uploadStudyMaterialFileToDropBox(this, ${video_id})" accept="application/pdf">
            <input type="text" name="temp_dropbox_upload_data" value="" hidden>
        </div>`;
    $(`#add_input_fields_${video_id}`).html(input_html);
    $(element).hide();
    $(`#add_input_fields_${video_id}, button[name=btn_remove_input_field_${video_id}], button[name=btn_submit_study_material_${video_id}]`).show()
    $('.btn_add_file').prop('disabled', true);
}

function removeInputFeild(element, video_id){
    $(`#add_input_fields_${video_id}`).html('');
    $(`button[name=btn_add_input_field_${video_id}]`).show();
    $(`button[name=btn_submit_study_material_${video_id}], #add_input_fields_${video_id}`).hide();
    $(element).hide();
    $('.btn_add_file').prop('disabled', false);
}

function checkInputFilesType(element){
    if (!$(element).val().length) {
        alert("Please add a file!");
        return false;
    }

    let study_material_object = $(element).prop('files')[0];
    let file_extention = (study_material_object.name).split('.').pop();
    if (file_extention !== 'pdf'){
        alert("Selected wrong file! Only '.pdf' files are allowed.");
        $(element).val('');
        return false;
    }

    let study_material_file_size = study_material_object.size / 1024 / 1024;    // Converting file size in MB
    if (study_material_file_size > 15) {
        alert('Maximum 15 MB size file is allowed.');
        $(element).val('');
        return false;
    }
    $(element).prop('disabled', true);
}

function uploadStudyMaterialFileToDropBox(element, video_id){
    checkInputFilesType(element);
    let study_material_object = $(element).prop('files')[0];
    if (study_material_object) {
        // Update modal HTML and show it
        let html = `
            <h2 style="margin-top: 0; color: #4e3f3f;">Uploading file. Please wait!</h2>
            <div class="mt-4 mb-4" id="progress_bar_area">
                <div id="progress_bar"></div>
            </div>`;
        $("#overall_file_upload_progress_area").html(html);
        $('#modal_existing_video_in_selected_course').hide();
        $("#modal_new_video_upload").modal("show");
        $("#overall_file_upload_progress_area h2").html("Checking file and initializing upload.");
        updateTempDropBoxConfigVariable(function() {
            let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });
            let dropbox_study_material_path = `/${TEMP_DROPBOX_UPLOAD_CONFIG.media_dump_path}/${Date.now()} - ${study_material_object.name}`;
            updateProgressBarWidth(50);
            dbx.filesUpload({ path: dropbox_study_material_path, contents: study_material_object }).then(function (dbx_response) {
                updateProgressBarWidth(100);
                $(element).parent().find("input[name=temp_dropbox_upload_data]").val(JSON.stringify([dbx_response.result.id, study_material_object.name, dropbox_study_material_path]));
                $(`#add_input_fields_${video_id} .upload_btn_wrapper`).children().prop('disabled', true)
                $(`#add_input_fields_${video_id} .btn_upload_files`).html(`<i class="fa fa-file-pdf-o fa-lg" aria-hidden="true" style="color:red; font-size:2.5em"></i>`);
                $(`button[name=btn_submit_study_material_${video_id}]`).prop('disabled', false);
                setTimeout(() => {
                    $("#overall_file_upload_progress_area").fadeOut(200, () => {
                        // Below snippet taken from: https://stackoverflow.com/questions/41078478/css-animated-checkmark#fromHistory
                        let html = `
                            <svg class="checkmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52">
                                <circle class="checkmark_circle" cx="26" cy="26" r="25" fill="none" />
                                <path class="checkmark_check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                            </svg>
                            <br/>
                            <h3 style="margin-top: 0; color: #4e3f3f;">Done! Closing pop-up in 5 seconds.</h3>`;
                        $("#overall_file_upload_progress_area").html(html).show();
                        setTimeout(() => {
                            $("#modal_new_video_upload").modal("hide");
                            $('#modal_existing_video_in_selected_course').show();
                            $(`button[name=btn_submit_study_material_${video_id}]`).tooltip({
                                trigger: 'manual'
                            }).tooltip('show');
                            setTimeout(() => {
                                $(`button[name=btn_submit_study_material_${video_id}]`).tooltip('hide');
                            }, 5000);
                        }, 5000);
                    });
                }, 1850);
            })
        })
    }
}

function submitStudyMaterial(element, video_id){
    $(element).prop('disabled', true);
    let study_material_data = $(`#add_input_fields_${video_id} input[name=temp_dropbox_upload_data]`).val();
    let request_ds = {
        action: 'add_study_material_files',
        video_id: video_id,
        study_material_data: study_material_data
    }

    let url = "/wl_admin/packages/video_course_packages";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            alert("Successfully Added");
            $(`#add_input_fields_${video_id}`).hide();
            $(element).parent().prop("style", "display:none !important;");
            let study_material = JSON.parse(study_material_data);
            let dropbox_file_id = study_material[0];    // Need to changed later when multiple files are allowed
            let attached_study_material_html = `<i class="fa fa-file-pdf-o" style="font-size:2.5em; color:red; cursor:pointer;" onclick="getAttachedStudyMaterial(this, ${video_id}, '${dropbox_file_id}')"></i>`;
            $(`button[name=edit_video_details_${video_id}]`).attr('onclick', `editSelectedVideoDetails(this, ${video_id}, '${dropbox_file_id}')`);
            $(`#show_study_material_${video_id}`).html(attached_study_material_html);
            $(`#show_study_material_${video_id}`).show();
            $('.btn_add_file').prop('disabled', false);
        } else {
            alert(resp.msg);
            $(`#add_input_fields_${video_id} .upload_btn_wrapper`).children().prop('disabled', false);
        }
        $(element).prop('disabled', false);
    }).fail(function () {
        alert("Server side error");
    });
}

function removeAttachedStudyMaterial(element, video_id, dropbox_file_id){
    $(element).css('pointer-events', 'none');
    if (window.confirm("Do you really want to remove this file?")) {
        let url = "/wl_admin/packages/video_course_packages";
        let request_ds = {
            'action': 'delete_study_material_file',
            'video_id': video_id,
            'dropbox_file_id': dropbox_file_id
        };

        $.post(url, request_ds, function(response){
            if (response.status) {
                $(`#study_material_btn_div_${video_id}, button[name=btn_add_input_field_${video_id}]`).show();
                $(`#show_study_material_${video_id}, .fa-trash-o, button[name=btn_submit_study_material_${video_id}], button[name=btn_remove_input_field_${video_id}]`).hide();
                $(`button[name=edit_video_details_${video_id}]`).attr('onclick', `editSelectedVideoDetails(this, ${video_id})`);
                alert("Successfully Deleted!");
            } else {
                alert(response.msg);
                $(element).css('pointer-events', 'auto');
            }
        }).fail(function () {
            alert("Server side error");
        })
    } else {
        $(element).css('pointer-events', 'auto');
    }
}

function getAttachedStudyMaterial(element, video_id, dropbox_file_id){
    let url = "/wl_admin/packages/video_course_packages";
    let request_ds = {
        action: 'get_study_material_data_by_id',
        video_id: video_id,
        dropbox_file_id: dropbox_file_id
    }

    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let dropbox_file_url = resp.result.data;
            $(element).removeAttr('onclick');
            let study_material_node = $(element).parent();
            let study_material_html = study_material_node.html();
            study_material_node.html(`<a href="${dropbox_file_url}" target="_blank">${study_material_html}</a>`);
            window.open(dropbox_file_url, '_blank');
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    })
}

function loadUploadedImageFile(event, row_id, tag_name, input_object, type) {
    if (fileValidation(input_object)) {
        if(input_object.files[0].size >= 1024 * 1024) {
            alert("Image size must be less than 1 MB.");
            input_object.value = "";
            return;
        }

        function setPreview() {
            $(`img[name=${tag_name+row_id}`).show();
            let img_file = event.target.files[0];
            if(img_file){
                let reader = new FileReader();
                reader.onload = function(){
                    $(`img[name=${tag_name+row_id}`).attr("src", reader.result);
                }
                reader.readAsDataURL(img_file);
            }
        }
        checkImageResolution(input_object, type, tag_name+row_id, setPreview);
    }
};

function editSelectedVideoDetails(element, video_id, dropbox_file_id=null){
    let tag_id = `#que_tags_${video_id}`;
    $(tag_id).prop('disabled', false);
    let video_details_node = $(element).parent().parent();
    video_details_node.find(`button[name=edit_video_details_${video_id}]`).hide();
    video_details_node.find(`button[name=save_video_details_${video_id}]`).show();
    video_details_node.find(`img[name=video_thumbnail_${video_id}]`).parent().hide();
    video_details_node.find(':input[type=file]').show();
    video_details_node.find(':input[type=text]').prop('disabled', false);
    $('.btn_add_file').prop('disabled', true);
    if (dropbox_file_id != null){
        let study_material_delete_btn_html = `<i class='fa fa-trash-o' style='color: red;' onclick="removeAttachedStudyMaterial(this, ${video_id}, '${dropbox_file_id}')" data-toggle="tooltip" title="Delete file"></i>`
        $(`#study_material_delete_${video_id}`).html(study_material_delete_btn_html)
        $('[data-toggle="tooltip"]').tooltip();
        video_details_node.find('.fa-trash-o').show();
        video_details_node.find('.fa-file-pdf-o').hide();
    }
}

function saveSelectedVideoNewDetails(element, video_id, previous_title){
    function updateVideoDetails(request_ds) {
        let url = "/wl_admin/packages/video_course_packages";
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                alert("Successfully updated details!");
                if (request_ds.hasOwnProperty('dropbox_thumbnail_file_path')){
                    $(`img[name=video_thumbnail_${video_id}]`).prop('src', getDropboxDownloadURL(resp.result.data));
                }
                if (WHITELABEL_PRIVILEDGE_CLIENT) {
                    $(`#que_tags_${video_id}`).attr('disabled', true);
                }
            } else {
                video_details_node.find(':input[type=text]').val(decodeStringToObject(previous_title))
                alert(resp.msg);
            }
            $(`img[name=new_thumbnail_img_${video_id}`).hide();
            $(element).hide();
            video_details_node.find(':input[type=file]').hide();
            $(`button[name=edit_video_details_${video_id}]`).show();
            $(`img[name=video_thumbnail_${video_id}]`).parent().show();
            $('.btn_add_file').prop('disabled', false);
            video_details_node.find(':input[type=text]').prop('disabled', true);
            video_details_node.find('.fa-trash-o').hide()
            video_details_node.find('.fa-file-pdf-o').show();
        }).fail(function () {
            alert("Server side error");
        }).always(function(){
            $(element).prop('disabled', false);
            $(element).tooltip('hide');
        });
    }

    let video_details_node = $(element).parent().parent();
    let video_title = video_details_node.find(':input[type=text]').val();
    if (!video_title.length) {
        alert("Enter video title!")
        return false
    }

    let video_thumbnail_object = video_details_node.find(':input[type=file]').prop('files')[0];
    $(element).prop('disabled', true);
    let request_ds = {
        action: 'edit_course_video_details',
        video_id: video_id,
        video_title: video_title
    }

    if (WHITELABEL_PRIVILEDGE_CLIENT && $(`#que_tags_${video_id}`).val().length) {
        request_ds['tag_ids'] = JSON.stringify($(`#que_tags_${video_id}`).val().map(tag_id => parseInt(tag_id)));
    }
    if (video_thumbnail_object) {
        updateTempDropBoxConfigVariable(function() {
            let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });
            let dropbox_video_file_path = `/${TEMP_DROPBOX_UPLOAD_CONFIG.media_dump_path}/${Date.now()} - ${video_thumbnail_object.name}`;
            let dropbox_thumbnail_file_path = getThumbnailPathFromVideoPath(dropbox_video_file_path);
            dbx.filesUpload({ path: dropbox_thumbnail_file_path, contents: video_thumbnail_object }).then(function (dbx_response) {
                request_ds['dropbox_thumbnail_file_path'] = dropbox_thumbnail_file_path;
                request_ds['dropbox_thumbnail_file_id'] = dbx_response.result.id;
                updateVideoDetails(request_ds);
            })
        });
    } else {
        updateVideoDetails(request_ds);
    }
}

function changeVideoStatusToPaidOrFree(element, course_id, video_id) {
    $(element).prop('disabled', true);
    let url = "/wl_admin/packages/video_course_packages";
    let request_ds = {
        'action': 'change_video_status_paid_or_free',
        'is_free': element.checked ? 1 : 0,
        'course_id': course_id,
        'video_id': video_id
    }

    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            alert("Successfully Updated");
        } else {
            alert(resp.msg);
            $(element).prop('checked', !element.checked);
        }
        $(element).prop('disabled', false);
    }).fail(function () {
        alert("Server side error");
    })
}

function changeVideoVisibilityStatus(element, course_id, video_id) {
    if (confirm("Do you really want to change visibility status of video?")){
        $(element).prop('disabled', true);
        let url = "/wl_admin/packages/video_course_packages";
        let request_ds = {
            'action': 'change_video_visibility_status',
            'visibility_status': element.checked ? 1 : 0,
            'course_id': course_id,
            'video_id': video_id
        };

        $.post(url, request_ds, function(resp) {
            if (resp.status) {
                alert("Successfully Updated");
                // Show or hide share video button according to the video visibility status changed.
                if (element.checked) {
                    $(element).parent().parent().find('.share_video_url_button').show();
                } else {
                    $(element).parent().parent().find('.share_video_url_button').hide();
                }
            } else {
                alert(resp.msg);
                $(element).prop('checked', !element.checked);
            }
        }).fail(function() {
            alert("Server side error");
        }).always(function() {
            $(element).prop('disabled', false);
        })
    } else {
        $(element).prop('checked', !element.checked);
    }
}


function videoSelectionFromLiveClassRecordedVideoModal(encoded_data) {
    function linkLiveClassVideoToCourse() {
        /*
        Below we have assumed that the selection is happening in the latest slide for 2 reasons:
            1. We don't allow adding new slide until the previous one is updated
            2. We don't allow editing the data added in existing slide
        */
        let latest_slide_index = $(`#${getNewVideoParentContainerId()} .callout:last`).data('last_node_data') ? parseInt($(`#${getNewVideoParentContainerId()} .callout:last`).data('last_node_data')) : 0;
        let video_title = $(`#new_course_video_callout_slide_${latest_slide_index} form`).find('input[name="video_title"]').val().trim();
        let url = "/wl_admin/packages/video_course_packages";
        let request_ds = {
            action: 'link_live_class_video_in_video_courses',
            live_class_schedule_id: live_class_schedule_id,
            video_title: video_title
        }
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                let data = resp.result.data;
                finalizeVideoSelectionInCallout(latest_slide_index, data.video_id, video_title, data.video_duration, data.dropbox_video_thumbnail_preview_url);
                $("#modal_add_video_from_live_class_recordings").modal("hide");
            } else {
                alert(resp.msg);
            }
            toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "off");
            hideBaseLoader();
        }).fail(function () {
            alert("Server side error");
            toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "off");
            hideBaseLoader();
        });
    }

    function updateLiveClassVideoThumbnail(callback) {
        let url = "/wl_admin/live_classes";
        let request_ds = {
            action: 'get_dropbox_recorded_video_data',
            live_class_schedule_id: row[0]
        }
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                let live_class_video_data = resp.result.data;
                getThumbnailFromVideoAndDoCallback(live_class_video_data.temp_link, function (thumbnail_file_object, video_duration) {
                    let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });
                    let dropbox_thumbnail_file_path = getThumbnailPathFromVideoPath(live_class_video_data.dropbox_file_path);
                    dbx.filesUpload({ path: dropbox_thumbnail_file_path, contents: thumbnail_file_object }).then(function (dbx_response) {
                        let url = "/wl_admin/packages/video_course_packages";
                        let request_ds = {
                            action: 'update_live_class_thumbnail_from_temp_location',
                            live_class_schedule_id: row[0],
                            dropbox_thumbnail_file_path: dropbox_thumbnail_file_path,
                            dropbox_thumbnail_file_id: dbx_response.result.id
                        }
                        $.post(url, request_ds, function (resp) {
                            if (resp.status) {
                                callback();
                            } else {
                                alert(resp.msg);
                                toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "off");
                                hideBaseLoader();
                            }
                        }).fail(function () {
                            alert("Server side error");
                            toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "off");
                            hideBaseLoader();
                        });
                    }).catch(function (error) {
                        console.log(error);
                        alert("Error uploading thumbnail");
                        toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "off");
                        hideBaseLoader();
                    });
                });
            } else {
                alert(resp.msg);
                toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "off");
                hideBaseLoader();
            }
        }).fail(function () {
            alert("Server side error");
            toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "off");
            hideBaseLoader();
        });

    }

    toggleLoadAnimation($("#modal_add_video_from_live_class_recordings .modal-dialog"), "on");
    showBaseLoader();
    // DS of below "row" is described in function "getLiveClassVideoDataHTML", because its actually originating from there.
    let row = decodeStringToObject(encoded_data);
    let live_class_schedule_id = row[0], video_thumbnail_preview_url = row[4];
    // When a live class video is getting used for the first time, then we will not be having its thumbnail.
    // For such cases we first generate the thumbnail, and then link to the course.
    if (video_thumbnail_preview_url) {
        linkLiveClassVideoToCourse();
    } else {
        // Before uploading data to dropbox we should also check if Dropbox uploading config was available.
        // If it wasn't we should first retrieve it and then call update the server to link with live class video
        if (TEMP_DROPBOX_UPLOAD_CONFIG === null) {
            updateTempDropBoxConfigVariable(function () {
                updateLiveClassVideoThumbnail(function () {
                    linkLiveClassVideoToCourse();
                });
            });
        } else {
            updateLiveClassVideoThumbnail(function () {
                linkLiveClassVideoToCourse();
            });
        }
    }
}

function getPaginationHTML(total_entries, max_entries_per_page, current_selected_page, callback_function_name) {
    function getPaginationArrayWithDots(current, last) {
        // Pagination system with dot
        let diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
        for (let i = 1; i <= last; i++) {
            if (i == 1 || i == last || i >= left && i < right) {
                if (prev_i && i - prev_i != 1) {
                    paginationData.push(' . . . . ');
                }
                paginationData.push(i);
                prev_i = i;
            }
        }
        return paginationData;
    }

    let no_of_pages = Math.ceil(total_entries / max_entries_per_page);
    let html_pagiation = "";
    let course_id = $("#modal_add_video_from_gallery .modal-body").data('course_id');
    if (no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
        let pages_with_pagination = getPaginationArrayWithDots(current_selected_page, no_of_pages);
        $.each(pages_with_pagination, function (_, page_value) {
            if (isNaN(page_value)) {
                html_pagiation += `<li class="page-item"><a class="page-link dot-pagination">${page_value}</a></li>`;
            } else {
                html_pagiation += `
                <li onclick="${callback_function_name}(${page_value}, ${false}, ${course_id});" class="page-item ${(current_selected_page == page_value) ? 'active' : ''}">
                    <a class="page-link">${page_value}</a>
                </li>`;
            }
        });
        html_pagiation = `
        <div class="row justify-content-center">
            <nav aria-label="...">
                <ul class="pagination justify-content-center" style="margin: auto;">
                    ${html_pagiation}
                </ul>
            </nav>
        </div>`;
    }
    return html_pagiation;
}

function showFormattedDate(date, include_time = false) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = getStandardDate(date);
    let options = { year: 'numeric', month: 'long', day: 'numeric' };
    if (include_time) {
        Object.assign(options, { hour: 'numeric', minute: 'numeric', hour12: true });
    }
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    date = getStandardDate(date);
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    let unit_val = 0;
    if (difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's' : ''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's' : ''} ago`;
    }
}

function encodeDataToString(custom_object) {
    let json_str = JSON.stringify(custom_object);
    // We need to escape the UTF-8 sequences as "btoa" only deals with ASCII
    return btoa(unescape(encodeURIComponent(json_str)));
}

function decodeStringToObject(str) {
    let json_str = decodeURIComponent(escape(atob(str)));
    return JSON.parse(json_str);
}

function updateNextTaxonomyDropdownLevels(id_prefix, selected_level, selected_level_value) {
    function cascadeClear() {
        // In case any dropdown is updated, this call the concerned update, and clears the subsequent selections.
        for (let temp_level = 0; temp_level <= 2; temp_level++) {
            if (temp_level > selected_level + 1) {
                $(`#${id_prefix}_L${temp_level}`).html('').prop('disabled', true);
            }
        }
    }

    var url = `/admin/updateAjaxL${selected_level + 1}?L${selected_level}_id=${selected_level_value}`;
    var html = '';
    $.getJSON(url, function (data) {
        $.each(data, function (_, value) {
            html += `<option value="${value[0]}">${value[1]}</option>`;
        });
        $(`#${id_prefix}_L${selected_level + 1}`).prop('disabled', false).html(html);
        $(`#${id_prefix}_L${selected_level + 1}`)[0].selectedIndex = -1;
        cascadeClear();
    });
}

function round2DecimalPlaces(value) {
    return Number(Math.round(value + 'e2') + 'e-2');
}

function getNewVideoParentContainerId() {
    /*
    This function returns the ID of the parent container in which new videos are getting added. New video can be added in 2 cases:
        Case 1: When a new course is getting created and video is getting added in that container
        Case 2: When video is getting added to an existing courses container.

    The decison of case is made using global variable "NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE".
    This global variable gets set/unset when the function "appendVideoUploadHTML()" is getting called, because this function acts as the
    entry point for added nbew videos to any (new/existing) course.
    */
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        return 'add_video_in_existing_course_videos_modal';
    } else {
        return 'create_video_course_step_2';
    }
}

function getNewlyAddedVideoIdentifierClass() {
    /*
    This function returns the "class" identifier of the container having the newly added videos. New video can be added in 2 cases:
        Case 1: When a new course is getting created and video is getting added in that container
        Case 2: When video is getting added to an existing courses container.

    The decison of case is made using global variable "NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE".
    This global variable gets set/unset when the function "appendVideoUploadHTML()" is getting called, because this function acts as the
    entry point for added nbew videos to any (new/existing) course.
    */
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        return 'existing_video_row_in_video_modal';
    } else {
        return 'new_course_video_callout';
    }
}

function updateProgressBarWidth(width_percentage) {
    if (width_percentage >= 1) {
        // The default width is set to 1% for progress bar. Hence we shoudn't be setting any width less than that.
        document.getElementById("progress_bar").style.width = width_percentage + "%";
    }
}

function uploadFileToDropBox(video_file_object, video_duration, video_title, thumbnail_file_object, callback = null) {
    function uploadVideoThumbnail(dbx, dropbox_video_file_path, dropbox_video_file_id, dropbox_thumbnail_file_path) {
        $("#overall_file_upload_progress_area h2").html("Generating thumbnail and finalizing upload.");
        dbx.filesUpload({ path: dropbox_thumbnail_file_path, contents: thumbnail_file_object }).then(function (response) {
            updateEgServerOfDropboxUploadSuccess(dropbox_video_file_path, dropbox_video_file_id, dropbox_thumbnail_file_path, response.result.id);
        }).catch(function (error) {
            console.log(error);
            checkInternetConnectivity();
        });
    }

    function updateEgServerOfDropboxUploadSuccess(dropbox_video_file_path, dropbox_video_file_id, dropbox_thumbnail_file_path, dropbox_thumbnail_file_id) {
        let url = "/wl_admin/packages/video_course_packages"
        let request_ds = {
            action: 'finalize_temp_uploaded_video',
            video_title: video_title,
            video_duration: video_duration,
            dropbox_video_file_path: dropbox_video_file_path,
            dropbox_video_file_id: dropbox_video_file_id,
            dropbox_thumbnail_file_path: dropbox_thumbnail_file_path,
            dropbox_thumbnail_file_id: dropbox_thumbnail_file_id
        }
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                let video_id = resp.result.data.video_id;
                let dropbox_video_thumbnail_preview_url = resp.result.data.dropbox_video_thumbnail_preview_url;
                // In this case we are showing update ~2 second, because the progress transition gets completed to 100% after 2 second.
                setTimeout(() => {
                    $("#overall_file_upload_progress_area").fadeOut(200, () => {
                        // Below snippet taken from: https://stackoverflow.com/questions/41078478/css-animated-checkmark#fromHistory
                        let html = `
                            <svg class="checkmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52">
                                <circle class="checkmark_circle" cx="26" cy="26" r="25" fill="none" />
                                <path class="checkmark_check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
                            </svg>
                            <br/>
                            <h3 style="margin-top: 0; color: #4e3f3f;">Done! Closing pop-up in 5 seconds.</h3>`;
                        $("#overall_file_upload_progress_area").html(html).show();
                        setTimeout(() => {
                            if (callback !== null) {
                                callback(video_id, dropbox_video_thumbnail_preview_url);
                            }
                            $("#modal_new_video_upload").modal("hide");
                        }, 5000);
                        $('button.create_video_course_step_2_items.go_back_button').fadeIn();
                    });
                }, 1850);
            } else {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        });
    }

    function retryableUploadDropboxSessionAppendV2(cursor, blob, session_id, error_count = 0) {
        // The function used to upload the video will automatically retry after a 3 seconds delay if the API fails for up to 3 attempts.
        return new Promise((resolve, reject) => {
            dbx.filesUploadSessionAppendV2({ cursor: cursor, close: false, contents: blob }).then(() => resolve(session_id)).catch((error) => {
                setTimeout(() => {
                    if (error_count > 3) {
                        reject(error);
                    } else {
                        retryableUploadDropboxSessionAppendV2(cursor, blob, session_id, error_count + 1).then(resolve).catch(reject);
                    }
                }, 3000);
            });
        });
    }

    // Update modal HTML and show it
    let html = `
        <h2 style="margin-top: 0; color: #4e3f3f;">Uploading file. Please wait!</h2>
        <div class="mt-4 mb-4" id="progress_bar_area">
            <div id="progress_bar"></div>
        </div>`;
    $("#overall_file_upload_progress_area").html(html);
    $("#modal_new_video_upload").modal("show");

    // Initialize dropbox service. This code is taken from the official dropbox JS SDK documentation: https://github.com/dropbox/dropbox-sdk-js/blob/main/examples/javascript/upload/index.html
    let dropbox_video_file_path = `/${TEMP_DROPBOX_UPLOAD_CONFIG.media_dump_path}/${Date.now()} - ${video_file_object.name}`;
    let dropbox_thumbnail_file_path = getThumbnailPathFromVideoPath(dropbox_video_file_path);
    let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });

    // Initialize video file upload
    const UPLOAD_FILE_SIZE_LIMIT = 10 * 1024 * 1024;
    if (video_file_object.size < UPLOAD_FILE_SIZE_LIMIT) {
        // File is smaller than 10 Mb - use filesUpload API
        updateProgressBarWidth(50);
        dbx.filesUpload({ path: dropbox_video_file_path, contents: video_file_object })
            .then(function (response) {
                updateProgressBarWidth(100);
                uploadVideoThumbnail(dbx, dropbox_video_file_path, response.result.id, dropbox_thumbnail_file_path);
            }).catch(function (error) {
                checkInternetConnectivity();
            });
    } else {
        // File is bigger than 10 MB - use filesUploadSession API
        const max_blob = 4 * 1024 * 1024; // 4MB - Dropbox JavaScript API suggested max file / chunk size and also suggested by dropbox support team.
        let work_items = [], offset = 0;
        while (offset < video_file_object.size) {
            let chunk_size = Math.min(max_blob, video_file_object.size - offset);
            work_items.push(video_file_object.slice(offset, offset + chunk_size));
            offset += chunk_size;
        }

        const task = work_items.reduce((acc, blob, idx, items) => {
            if (idx == 0) {
                // Starting multipart upload of file
                return acc.then(function () {
                    return dbx.filesUploadSessionStart({ close: false, contents: blob })
                        .then(response => response.result.session_id)
                });
            } else if (idx < items.length - 1) {
                // Append part to the upload session
                return acc.then(function (session_id) {
                    let progress_width_percent = Math.round(idx * 100 / work_items.length);
                    updateProgressBarWidth(progress_width_percent);
                    let cursor = { session_id: session_id, offset: idx * max_blob };
                    return retryableUploadDropboxSessionAppendV2(cursor, blob, session_id).then((session_id) => session_id);
                });
            } else {
                // Last chunk of data, close session
                return acc.then(function (session_id) {
                    updateProgressBarWidth(100);
                    let cursor = { session_id: session_id, offset: video_file_object.size - blob.size };
                    let commit = { path: dropbox_video_file_path, mode: 'add', autorename: true, mute: false };
                    return dbx.filesUploadSessionFinish({ cursor: cursor, commit: commit, contents: blob });
                });
            }
        }, Promise.resolve());

        task.then(function (response) {
            uploadVideoThumbnail(dbx, dropbox_video_file_path, response.result.id, dropbox_thumbnail_file_path);
        }).catch(function (error) {
            checkInternetConnectivity();
        });
    }
    return false;
}

function checkInternetConnectivity() {
    $.ajax({
        url: '/api/v2/mytests/profilecard',
        type: 'GET',
        success: function(data) {
            alert("Error uploading file");
        },
        error: function(jqXHR, textStatus, errorThrown) {
            if (jqXHR.status === 0) alert('Internet Disconnected. Please check your connection and try again.');
            else alert("Error uploading file");
        }
    });
}

function playRecordedVideo(html_play_button_node, video_id_or_live_class_schedule_id, encoded_video_name, is_video_id_live_class_schedule_id = false, is_video_open_from_exist_video_course = false) {
    // Start load animation
    if (!is_video_open_from_exist_video_course) {
        $('#video_player_modal .close').on('click', function() {
            triggerVideoPlayerModalClose(false);
        });
    } else {
        $('#video_player_modal .close').on('click', function() {
            triggerVideoPlayerModalClose(true);
        });
    }
    toggleLoadAnimation(html_play_button_node, "on");

    let api_response_cache_attribute_name = "video-data-response-cache";
    let api_response_encoded_data = $(html_play_button_node).attr(api_response_cache_attribute_name);
    if (api_response_encoded_data) {
        updateEgVideoPlayerHTML(decodeStringToObject(api_response_encoded_data), encoded_video_name);
        toggleLoadAnimation(html_play_button_node, "off");
    } else {
        // Make API call and get data
        let url, request_ds;
        $('#add_loader').css('display', 'flex');
        if (is_video_id_live_class_schedule_id) {
            url = "/wl_admin/live_classes";
            request_ds = {
                action: 'get_dropbox_recorded_video_data',
                live_class_schedule_id: video_id_or_live_class_schedule_id
            }
        } else {
            url = "/wl_admin/packages/video_course_packages";
            request_ds = {
                action: 'get_play_video_data_by_id',
                video_id: video_id_or_live_class_schedule_id
            }
        }
        $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let data = resp.result.data;
            $(html_play_button_node).attr(api_response_cache_attribute_name, encodeDataToString(data));
            // Update video player in HTML
            updateEgVideoPlayerHTML(data, encoded_video_name);
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        toggleLoadAnimation(html_play_button_node, "off");
        $('#add_loader').hide();
    });
}
}

function getThumbnailPathFromVideoPath(file_path) {
    let file_path_parts = file_path.split("/");
    file_path_parts[file_path_parts.length - 1] = `EG_TBN - ${file_path_parts[file_path_parts.length - 1]}.jpg`
    return file_path_parts.join("/");
}


function updateTempDropBoxConfigVariable(callback) {
    let url = "/wl_admin/packages/video_course_packages"
    let request_ds = {
        action: 'get_temp_dropbox_upload_config'
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            TEMP_DROPBOX_UPLOAD_CONFIG = {
                'dropbox_access_token': resp["result"]["data"]["dropbox_access_token"],
                'media_dump_path': resp["result"]["data"]["media_dump_path"]
            }
            callback();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function showVideoAnalytics(element, video_id, video_title) {
    let url = "/wl_admin/packages/video_course_packages";
    let request_ds = {
        action: 'get_video_play_analytics',
        video_id: video_id
    };
    $.post(url, request_ds, function(response){
        if (response.status){
            let analytics_data = response.result.data;
            let html = "";
            if (analytics_data.length){
                html = generateVideoAnalyticsTableHtml(analytics_data);
            } else {
                html = `<center class="mt-2"><h4 class="text-danger">No record available</h4></center>`;
            }

            $('#modal_video_analytics .modal-body .container').html(html);
            $('#modal_video_analytics .modal-title').html(`Video Title: ${decodeStringToObject(video_title)}`);
            $('#modal_video_analytics').modal();
            $('#modal_existing_video_in_selected_course').modal('hide');
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(){
        alert("Server side error");
    })
}

function generateVideoAnalyticsTableHtml(analytics_data) {
    let table_html = ``;
    $.each(analytics_data, function (index, row) {
        table_html += `
            <tr>
                <td>${index + 1}</td>
                <td>${row[0]}</td>
                <td>${row[1]}</td>
                <td>${row[2]}</td>
            </tr>`;
    });
    table_html = `
        <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
            <thead class="thead-light">
                <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Video Play Count</th>
                </tr>
            </thead>
            <tbody>${table_html}</tbody>
        </table>`;
    return table_html;
}

function toggleOptionalSection() {
    $('#validity_duration').parent().parent().toggle(600);
    $(`#validity_duration`).prop("required", false);
    if ($(`#enable_validity`).is(":checked")) {
        $(`#validity_duration`).prop("required", true);
    }
}

function enableCustomHighlights() {
    let defalut_highlight_html = `
        <div class="d-flex flex-row justify-content-center mb-2 course_highlight">
            <input class="form-control" type="text" name="custom_highlights" value="" disabled>
            <button class="btn btn-sm btn-danger ml-2 my-auto delete_custom_highlights" title="Delete Selected Highlights" type="button" style="border-radius: 50%; display: none;" onclick="removeCustomHighlight(this)">
                <i class="fa fa-trash" aria-hidden="true"></i>
            </button>
        </div>`;

    if ($($('input[name="enable_custom_highlights"]')).prop('checked')) {
        $('#add_custom_highlights, .delete_custom_highlights').show();
        $('input[name="custom_highlights"]').prop({'required': true, 'disabled': false});
    } else {
        $('#add_custom_highlights, .delete_custom_highlights').hide();
        $('input[name="custom_highlights"]').prop({'required': false, 'disabled': true});
        $('input[name="custom_highlights"]').parent().remove();
        VIDEO_COURSE_DAFALUT_HIGHLIGHTS.forEach(hightlight => {
            $('#empty_highlight_alert').before(defalut_highlight_html.replace('value=""', 'value="' + hightlight + '"'))
        });
    }
}

function getHighlightsHtml(highlights) {
     return `<div class="d-flex flex-row justify-content-center mb-2 edit_course_highlight">
                <input class="form-control" type="text" name="edit_custom_highlights" value="${scapeSequence(highlights)}" required="required" disabled>
                <button class="btn btn-sm btn-danger ml-2 my-auto edit_delete_custom_highlights" title="Delete Selected Highlights" type="button" style="border-radius: 50%; display: none;" onclick="removeCustomHighlight(this, true)">
                    <i class="fa fa-trash" aria-hidden="true"></i>
                </button>
            </div>`;
}

function editEnableCustomHighlights(c_highlights) {
    c_highlights =  decodeStringToObject(c_highlights);
    if (c_highlights.length > 0) {
        if ($('input[name="edit_enable_custom_highlights"]').prop('checked')) {
            let html = ""
            c_highlights.forEach(highlight => {
                html += getHighlightsHtml(highlight);
            });
            $('#custom_highlights').html(html);
            $('#edit_add_custom_highlights, .edit_delete_custom_highlights').show();
            $('input[name="edit_custom_highlights"]').prop({'disabled': false});
        } else {
            let default_html = "";
            $('#edit_add_custom_highlights, .edit_delete_custom_highlights').hide();
            $('input[name="edit_custom_highlights"]').prop({'required': false, 'disabled': true});
            $('input[name="edit_custom_highlights"]').parent().remove();
            VIDEO_COURSE_DAFALUT_HIGHLIGHTS.forEach(highlight => {
                default_html += getHighlightsHtml(highlight);
            });
            $('#custom_highlights').html(default_html);
        }
    } else {
        if ($('input[name="edit_enable_custom_highlights"]').prop('checked')) {
            $('#edit_add_custom_highlights, .edit_delete_custom_highlights').show();
            $('input[name="edit_custom_highlights"]').prop({'disabled': false});
        } else {
            $('#edit_add_custom_highlights, .edit_delete_custom_highlights').hide();
            $('input[name="edit_custom_highlights"]').prop({'required': false, 'disabled': true});
            $('input[name="edit_custom_highlights"]').parent().remove();
            let default_html = "";
            VIDEO_COURSE_DAFALUT_HIGHLIGHTS.forEach(hightlight => {
                default_html += getHighlightsHtml(hightlight);
            });
            $('#custom_highlights').html(default_html);
        }
    }
}

function removeCustomHighlight(element, edited = false) {
    let delete_button_class = edited ? '.edit_delete_custom_highlights' : '.delete_custom_highlights';
    let alert_selector = edited ? '#edit_atleast_one_highlight_alert' : '#atleast_one_highlight_alert';
    if ($(delete_button_class).length > 1) {
        $(element).parent().remove();
    } else {
        $(alert_selector).show().delay(3000).fadeOut();
    }
}

function addCustomHighlights(editing = false) {
    let highlight_class = editing ? 'edit_course_highlight' : 'course_highlight';
    let alert_selector = editing ? '#edit_empty_highlight_alert' : '#empty_highlight_alert';
    let input_name = editing ? 'edit_custom_highlights' : 'custom_highlights';

    let empty_highlight = false;
    $(`.${highlight_class}`).each(function () {
        if (!$(this).find('input').val().trim()) {
            // Show alert message on previous empty highlight field.
            $(alert_selector).show().delay(3000).fadeOut();
            empty_highlight = true;
            return false;
        }
    });
    if (empty_highlight) return;
    $(alert_selector).hide();
    $(`input[name="${input_name}"]:last`).parent().after(`
        <div class="d-flex flex-row justify-content-center mb-2 ${highlight_class}">
            <input class="form-control" type="text" name="${input_name}" required="required">
            <button class="btn btn-sm btn-danger ml-2 my-auto ${editing ? 'edit_delete_custom_highlights' : 'delete_custom_highlights'}" 
                    title="Delete Selected Highlights" type="button" style="border-radius: 50%;" 
                    onclick="removeCustomHighlight(this, ${editing})">
                <i class="fa fa-trash" aria-hidden="true"></i>
            </button>
        </div>`
    );

}

// The function used to show the full screen loader placed at base.html.
function showBaseLoader() {
    $('#add_loader').css('display', 'flex');
}

// The function used to hide the full screen loader placed at base.html.
function hideBaseLoader() {
    $('#add_loader').hide();
}

//############################## EVENT LISTENER FUNCTIONS #############################################

// Attach event listener to get existing videos when modal is getting opened/closed
$('#modal_add_video_from_gallery').on('show.bs.modal', function (e) {
    setTimeout(() => {
        if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
            $("#modal_existing_video_in_selected_course").modal("hide");
            $('body').css('overflow-y', 'hidden');
        }
        resetSearchGalleryVideoFilters(true, $("#modal_add_video_from_gallery .modal-body").data('course_id'));
    }, 100)
});
$('#modal_add_video_from_gallery').on('hide.bs.modal', function (e) {
    $('body').css('overflow-y', 'scroll');
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_video_in_selected_course").modal("show");
        $('#modal_add_video_from_gallery').removeData('existing_course_temp_array');
        if ($(`#${NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE ? 'add_video_in_existing_course_videos_modal' : 'card_create_new_video_course'} #my_video_btn`).length) {
            $(`#${NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE ? 'add_video_in_existing_course_videos_modal' : 'card_create_new_video_course'} #my_video_btn`).parent().parent().parent().parent().remove();
        }
        NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE = false;
    } else {
        if ($(`#checkbox_filter`)[0].checked === false) {
            if (MULTI_VIDEO_SELECT['new_course'][0] && MULTI_VIDEO_SELECT['new_course'][0].length) {
                $('#modal_add_video_from_gallery').data('new_course_temp_array', [...MULTI_VIDEO_SELECT['new_course'][0]]);
            } else {
                $('#modal_add_video_from_gallery').removeData('new_course_temp_array')
            }
        } else {
            let folder_index = $('#card_create_new_video_course').data('folder_index');
            if (MULTI_VIDEO_SELECT['new_course'][folder_index]) {
                $('#modal_add_video_from_gallery').data('new_course_temp_array', [...MULTI_VIDEO_SELECT['new_course'][folder_index]]);
            } else {
                $('#modal_add_video_from_gallery').removeData('new_course_temp_array')
            }
        }
    }
});

// Attach event listener to hide/show existing video modal when then new vidoe upload modal is getting opened/closed
$('#modal_new_video_upload').on('show.bs.modal', function (e) {
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_video_in_selected_course").modal("hide");
    }
});
$('#modal_new_video_upload').on('hide.bs.modal', function (e) {
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_video_in_selected_course").modal("show");
    }
});

// Attach event listener to get existing live class recorded videos when modal is getting opened/closed
$('#modal_add_video_from_live_class_recordings').on('show.bs.modal', function (e) {
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_video_in_selected_course").modal("hide");
    }
    updateLiveClassRecodedDataInModal(1);
});

function triggerVideoPlayerModalClose(show_previous_modal=true) {
    $('#video_player_modal .modal-body').html('');
    if (show_previous_modal) {
        $('#modal_existing_video_in_selected_course').modal('show');
    }
}

$('#modal_add_video_from_live_class_recordings').on('hide.bs.modal', function (e) {
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_video_in_selected_course").modal("show");
    }
});

$('#modal_video_analytics').on('hide.bs.modal', function (e) {
    $('#modal_existing_video_in_selected_course').modal('show');
});

$('#modal_video_analytics').on('show.bs.modal', function () {
    $('body').addClass('fix-scroll');
}).on('hide.bs.modal', function () {
    $('body').removeClass('fix-scroll')
});
// On page load, auto scroll it to top.
$("html, body").animate({ scrollTop: 0 }, "slow");
// Filter coursers on "enter" keypress by selecting Existing Video Courses modal search
$('.filter_courses').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        updateExistingCoursesCard(1);           // Call the custom filter handler
        e.preventDefault();                     // Prevent default behaviour
        return false;
    }
});
// remove video upload temp data on close existing modal
$('#modal_existing_video_in_selected_course').on('hidden.bs.modal', function () {
    if (NEW_VIDEO_GETTING_ADDED_TO_EXISTING_COURSE) {
        $('#modal_add_video_from_gallery').removeData('existing_course_temp_array');
        MULTI_VIDEO_SELECT['existing_course'] = []
    }
});