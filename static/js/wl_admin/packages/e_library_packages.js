"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC * 60;
const CONST_HOUR = CONST_MIN * 60;
const CONST_DAY = CONST_HOUR * 24;

let TEMP_DROPBOX_UPLOAD_CONFIG = null;
let NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE = false;
let CURRENCY_SYMBOL = '₹';
let ATTACHED_EBOOK_DS = {};
let FOLDERS = [];
let EBCO_BASE_PRICE = 0;
let INTERNATIONAL_CURRENCY = false;
let EBOOK_DEFAULT_HIGHLIGHTS = null;

$('body').on('website_feature_loaded', function() {
    init();
});

function init() {
    showCreateNewCourseCard();
    resetExistingCoursesFilters(1);
    showAllowDownloadPdfStatus();

    // For desktop view, we need the modal to be larger than achievable from "modal-lg". Hence we are setting it manually below.
    const screen_width = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
    if (screen_width > 768) {
        $("#modal_add_ebook_from_gallery .modal-dialog").css("max-width", "60%");
        $("#modal_new_ebook_upload .modal-dialog").css("max-width", "60%");
        // We explicitly need to make the modal width 80% for WebView
        $("#modal_existing_ebook_in_selected_course .modal-lg").css("max-width", "80%");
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

function fileValidation (element, event) {
    let file = element.files;
    // Check if any file is selected
    if (file.length > 0) {
        let file_extension = file.item(0).name.split('.').pop();
        let accepted_extensions = $('input[name="course_image_mobile"]').attr('accept').replaceAll('image/','').split(', ');
        if(!accepted_extensions.includes(file_extension)) {
            alert("Invalid File. Please select a JPG or PNG File!");
            $(element).val('');
            return false;
        }
    }
    return true;
}

function showCreateNewCourseCard() {
    $(".create_ebook_course_step_1_items").show();
    $(".create_ebook_course_step_2_items").hide();
    $("#card_create_new_ebook_course").fadeIn();
    updateNextTaxonomyDropdownLevels("new_course_target", -1, null);
}

function showAllowDownloadPdfStatus() {
    let url = "/wl_admin/packages/e_library_packages";
    let request_ds = {
        "action": "get_allow_pdf_download_feature_status",
    };
    $.post(url, request_ds, function(resp) {
        if (resp.status) {
            if (resp.result.data == 1) {
                $('#card_existing_courses input[name="enable_disable_allow_download"]').prop("checked", true);
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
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
    };

    // Adding optional filters in DS
    if (exam_filter_level !== null) {
        request_ds['exam_filter_level'] = exam_filter_level;
        request_ds['exam_filter_level_id'] = exam_filter_level_id;
    }
    if (course_name) {
        request_ds['course_name'] = course_name;
    }

    let url = "/wl_admin/packages/e_library_packages";
    $.post(url, request_ds, function(resp) {
        if (resp.status) {
            let html_pagiation = "", html_existing_courses = "";
            let json_data = resp.result.data;
            // On API call, trying to load E-Book default highlights in Global variable EBOOK_DEFAULT_HIGHLIGHTS to update create new video course form.
            if (json_data['default_highlights']) {
                EBOOK_DEFAULT_HIGHLIGHTS = json_data['default_highlights'];
                enableCustomHighlights();
            }
            EBCO_BASE_PRICE = INTERNATIONAL_CURRENCY ? 1 : json_data.ebco_base_price;
            $("input[name='current_price']").attr("min", EBCO_BASE_PRICE);
            $("input[name='original_price']").attr("min", EBCO_BASE_PRICE);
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
                html += `<div class="mt-1">${html_pagiation}</div>`;
            }
            $("#table_existing_classes").html(html); // Add HTML to DOM
            $('[data-toggle="tooltip"]').tooltip(); // Enable the tooltip present in the HTML
            $("#card_existing_courses").fadeIn(); // Fade in the card
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
    window.scrollTo(0, 700);
}

function nextStepAddEbook() {
    [FOLDERS, ATTACHED_EBOOK_DS] = [[], {}];  // Since a new course is being created so there are no ebooks in the current course
    // Check form validity
    let form_node = $("#form_create_ebook_course_step_1");
    let orig_price = parseFloat(form_node.find("input[name='original_price']").val());
    let curr_price = parseFloat(form_node.find("input[name='current_price']").val());
    let course_name = form_node.find('input[name="course_name"]').val().trim();
    form_node.find("input[name='original_price']").attr("min", EBCO_BASE_PRICE);
    form_node.find("input[name='current_price']").attr("max", orig_price);
    let about_course = form_node.find("textarea[name='about_course']").val().trim();
    if (!course_name) form_node.find('input[name="course_name"]').val("");
    if (!about_course) form_node.find("textarea[name='about_course']").val("");
    let course_highlights_list = [];
    $.each($('.course_highlight'), function (_, element) {
        course_highlights_list.push($(this).find('input').val().trim());
    });
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    if (course_highlights_list.includes("")) {
        generateAlert(false, "Course highlights cannot be empty");
        return;
    }
    // Proceed to step 2
    $("html, body").animate({ scrollTop: 0 }, "slow"); // Scroll to top as the page remains little lower in step 1 and user expects it to goto top.
    $(".create_ebook_course_step_1_items").fadeOut(400, function() {
        if ($(`#ebook_checkbox_filter`)[0].checked === false) {
            // If no slides were there in step 2 then add a slide, otherwise it looks empty
            if ($("#create_ebook_course_step_2 .callout").length === 0) {
                appendEbookUploadHTML();
            }
            $(".create_ebook_course_step_2_items").fadeIn();
        } else {
            if ($(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder`).length === 0) {
                addNewEbookFolder();
            }
        }
    });
}

function addNewEbookFolder() {
    // Before proceeding check if previous edit box was completed
    if ($(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder input:not(:disabled)`).length !== 0) {
        generateAlert(false, "Please complete the previous folder before adding a new one");
        return;
    }
    let folder_index = $(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder`).length;
    let html = `
        <div class="my-2 col-md-3 col-6 text-center folder_object eg_ebook_parent_folder">
            <div onclick="addEBooksInFolder(${folder_index}, this)">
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
                <div class="row justify-content-center" id="ebook_folders"></div>
                <button class="btn btn-sm btn-success mt-3 mr-2" title="Add A New Folder" type="button" style="border-radius: 50%; button:hover{cursor: pointer;}" onclick="addNewEbookFolder()">
                    <i class="fa fa-plus" aria-hidden="true"></i>
                </button>
                <button class="btn btn-sm btn-danger mt-3 mr-2" title="Delete Latest Folder" type="button" style="border-radius: 50%;" onclick="removeEBookFolder()">
                    <i class="fa fa-trash" aria-hidden="true"></i>
                </button>
            </div>`;
        $(`#create_ebook_course_step_1_5`).html(html);
    } else {
        $(`#create_ebook_course_step_1_5 .row`).first().append(html);
    }
}

function removeEBookFolder() {
    if (parseInt($(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder`).length) === 1) {
        generateAlert(false, "There Must be At Least One Folder in the E-Book Course");
        return false;
    }
    if (ATTACHED_EBOOK_DS[parseInt($(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder`).length) - 1]) {
        delete ATTACHED_EBOOK_DS[parseInt($(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder`).length) - 1];
    }
    $(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder:last`).remove();
}

function addEBooksInFolder(folder_index, folder_icon) {
    if ($(folder_icon).parent().find(`input`).val().trim() === '') {
        generateAlert(false, "Folder Name Can't be Empty");
        return;
    }
    if (ATTACHED_EBOOK_DS[folder_index]) {
        let [html, slide_index] = ['', 0];
        for (let ebook_ds of ATTACHED_EBOOK_DS[folder_index]) {
            html += `
                <div class="callout callout-info b-t-1 b-r-1 b-b-1 new_course_ebook_callout" id="new_course_ebook_callout_slide_${slide_index}">
                    <form>
                        <div class="row form-group justify-content-center mt-3">
                            <label class="col-md-3 col-form-label">E-Book Title :</label>
                            <div class="col-md-6">
                                <input class="form-control" type="text" name="ebook_title" minlength="6" id="new_ebook_title" value="${ebook_ds[3]}" required disabled>
                            </div>
                        </div>
                        <input type="submit" style="display: none;">
                        <div class="row form-group justify-content-center finalized_ebook_selection">
                            <label class="col-md-3 col-form-label">Preview :</label>
                            <div class="col-md-6">
                                <div class="img_loading_background" style="max-width: 20%";>
                                    <img src="${ebook_ds[2]}" style="max-width: 100%; cursor: pointer;" onclick="getAttachedEbook(this, ${ebook_ds[0]}, ${ebook_ds[6]})"/>
                                </div>
                                <div class="small text-muted">Click on image to open ebook</div>
                            </div>
                        </div>
                        <div class="row form-group justify-content-center">
                            <label class="col-md-3 col-form-label">Free to watch:</label>
                            <div class="col-md-6">
                                <input type="checkbox" name="is_free" disabled>
                                <div class="small text-muted">If the ebook is not marked free, then user needs to buy the course to watch it.</div>
                            </div>
                        </div>
                    </form>
                </div>`;
            slide_index += 1;
        }
        $("#create_ebook_course_step_2").html(html);
        $("#create_ebook_course_step_1_5").fadeOut(400, () => {
            $(".create_ebook_course_step_2_items").fadeIn();
        });
    } else {
        $("#create_ebook_course_step_1_5").fadeOut(400, () => {
            $("#create_ebook_course_step_2").html("");
            // If no slides were there in step 2 then add a slide, otherwise it looks empty
            if ($("#create_ebook_course_step_2 .callout").length === 0) {
                appendEbookUploadHTML(false, folder_index, folder_icon);
            }
            $(".create_ebook_course_step_2_items").fadeIn();
            $(`button[onclick="sendNewEbookCourseDetailsToServer(this)"]`).fadeOut();
        });
    }
    $(`#create_ebook_course_step_1_5 .row .eg_ebook_parent_folder input:not(:disabled)`).attr("disabled", true);
}

function showImagePreview(input_object, type) {
    let file_validation = fileValidation(input_object);
    if (file_validation) {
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

function previousStepEditCourseDetails() {
    if ($(`#ebook_checkbox_filter`)[0].checked === false) {
        $("html, body").animate({ scrollTop: 0 }, "fast"); // Scroll to top as the page remains little lower in step 2 and user expects it to goto top.
        $(".create_ebook_course_step_2_items").fadeOut(400, function() {
            $(".create_ebook_course_step_1_items").fadeIn();
        });
    } else {
        if (!($('input[name="ebook_title"]').val().trim()==='')) {
            let exit = false;
            let new_ebook_parent_container_id  = getNewEbookParentContainerId();
            let form_node = $(`#${new_ebook_parent_container_id} .callout:last`).find('form');
            let [folder_index, curr_folder_name, attached_ebook_data] = [parseInt($("#curr_folder_idx").html()), $("#curr_folder_name").html(), []];
            if (form_node.length && !form_node[0].checkValidity()) {
                form_node.find(':submit').click();
                return;
            }
            $.each($(".new_course_ebook_callout"), function (index, ebook_callout_node) {
                let ebook_id = parseInt($(ebook_callout_node).find("p").attr("ebook_id"));
                if($(ebook_callout_node).find(".finalized_ebook_selection").length === 0 && index > 0) {
                    let ebook_title = $(ebook_callout_node).find("input[name='ebook_title']").val().trim();
                    if(!(ebook_title === '')) {
                        generateAlert(false, `Please add ebook to ${ebook_title}`);
                        exit = true;
                        return;
                    }
                }
                if (ebook_id) {
                    let is_active = $(ebook_callout_node).find("input[name='is_free']").is(":checked");
                    attached_ebook_data.push([ebook_id, is_active,  $(ebook_callout_node).find("img").attr('src'), $(ebook_callout_node).find(`input[name="ebook_title"]`).val(), curr_folder_name]);
                }
            });
            if(exit) return;
            if (attached_ebook_data.length===0) {
                delete ATTACHED_EBOOK_DS[folder_index];
            } else {
                ATTACHED_EBOOK_DS[folder_index] = attached_ebook_data;
            }
        }
        $("#create_ebook_course_step_2").fadeOut(400, () => {
            $("#create_ebook_course_step_1_5").fadeIn();
        });
        $(`button[onclick="previousStepEditCourseDetails()"]`).fadeOut();
        $(`button[onclick="sendNewEbookCourseDetailsToServer(this)"]`).fadeIn();
        $("html, body").animate({ scrollTop: 0 }, "slow");
    }
}

function sendNewEbookCourseDetailsToServer(btn_node) {
    // Make sure that there is at-lesst 1 eboook added to the course.
    let slides_count = $("#create_ebook_course_step_2 .finalized_ebook_selection").length;
    if ($(`#ebook_checkbox_filter`)[0].checked === true && Object.keys(ATTACHED_EBOOK_DS).length === 0 || $(`#ebook_checkbox_filter`)[0].checked === false && slides_count === 0) {
        generateAlert(false, "Please add at-least 1 ebook to create the course.");
        return;
    }
    let new_ebook_parent_container_id = getNewEbookParentContainerId();
    let form_node = $(`#${new_ebook_parent_container_id} .callout:last`).find("form");
    if (form_node.length) {
        if (!form_node[0].checkValidity()) {
            form_node.find(':submit').click();
            return;
        } else {
            let exit = false
            let ebook_title = form_node.find("input[name='ebook_title']").val();
            $(".new_course_ebook_callout").each(function() {
                if($(this).find(".finalized_ebook_selection").length === 0) {
                    generateAlert(false, `Please add ebook to ${ebook_title}.`);
                    exit = true;
                    return;
                }
            });
            if(exit) return;
        }
    }
    toggleLoadAnimation(btn_node, "on");
    // Prepare form data
    let attached_ebook_data = [];
    if ($(`#ebook_checkbox_filter`)[0].checked === true) {
        $.each(ATTACHED_EBOOK_DS, (folder_index, folder_details) => {
            $.each(folder_details, (ebook_index, ebook_details) => {
                if (ebook_details[0] && ebook_details[4]) {
                    attached_ebook_data.push([ebook_details[0], ebook_details[1], ebook_details[4], folder_index]);
                }
            });
        });
    } else {
        $.each($(".new_course_ebook_callout"), function(_, ebook_callout_node) {
            let ebook_id = parseInt($(ebook_callout_node).find("p").attr("ebook_id"));
            let is_active = $(ebook_callout_node).find("input[name='is_free']").is(":checked");
            attached_ebook_data.push([ebook_id, is_active]);
        });
    }
    let form_node_step_1 = $("#form_create_ebook_course_step_1");
    let request_ds = {
        'action': 'create_ebook_course',
        'l2_id': parseInt($("#new_course_target_L2").val()),
        'course_name': form_node_step_1.find("input[name='course_name']").val().trim(),
        'original_price': parseFloat(form_node_step_1.find("input[name='original_price']").val()),
        'current_price': parseFloat(form_node_step_1.find("input[name='current_price']").val()),
        'course_image_mobile': form_node_step_1.find("input[name='course_image_mobile']")[0].files[0],
        'course_image_desktop': form_node_step_1.find("input[name='course_image_desktop']")[0].files[0],
        'attached_ebook_data': JSON.stringify(attached_ebook_data)
    };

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
    $.each(request_ds, function(key, value) {
        form_data.append(key, value);
    });
    // Upload to server
    let url = "/wl_admin/packages/e_library_packages";
    $.ajax({
        url: url,
        type: "POST",
        data: form_data,
        contentType: false,
        processData: false,
        success: function(resp) {
            if (resp.status) {
                // Empty the contents of step 1
                form_node_step_1.find("input[name='course_name']").val("");
                form_node_step_1.find("input[name='original_price']").val("");
                form_node_step_1.find("input[name='current_price']").val("");
                form_node_step_1.find("textarea[name='about_course']").val("");
                resetUploadedImage("course_image_mobile");
                resetUploadedImage("course_image_desktop");
                updateNextTaxonomyDropdownLevels("new_course_target", -1, null);
                // Empty the contents of step 2
                $("#create_ebook_course_step_1_5").html("");
                ATTACHED_EBOOK_DS = {};
                $(`#ebook_checkbox_filter`).prop('checked', false);   // Default back to ebook courses without folders
                $("#create_ebook_course_step_2").html("");
                // Hide step 2 and show step 1
                $(".create_ebook_course_step_2_items").fadeOut(400, function() {
                    $(".create_ebook_course_step_1_items").fadeIn();
                });
                // Update the existing ebook courses card
                resetExistingCoursesFilters();
                // Alert user of the update
                alert('New ebook course created successfully.');
            } else {
                alert(resp.msg);
            }
            toggleLoadAnimation(btn_node, "off");
        },
        error: function() {
            alert("Server side error");
            toggleLoadAnimation(btn_node, "off");
        }
    });
}

function uploadNewEbook(slide_index, trigger_file_select) {
    let ebook_file_object = $('input[name="new_ebook_file"]')[0];
    if (ebook_file_object.files.length > 0) {
        let file_extention = (ebook_file_object.files[0].name).split('.').pop();
        if (file_extention !== 'pdf'){
            alert("Selected wrong file! Only '.pdf' files are allowed.");
            $(ebook_file_object).val("");
            return false;
        }
    }
    let form_node = $(`#new_course_ebook_callout_slide_${slide_index} form`);
    // Make sure if new ebook is getting uploaded, then entering title is mandatory
    form_node.find('input[name="ebook_title"]').attr("required", true).attr("minlength", 6);
    // Check form validity
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    let file_node = form_node.find('input[name="new_ebook_file"]');
    if (trigger_file_select) {
        // Before triggering file select, make sure that we have obtaoned the dropbox file upload configuration
        if (TEMP_DROPBOX_UPLOAD_CONFIG === null) {
            updateTempDropBoxConfigVariable(function() {
                file_node.click();
            });
        } else {
            file_node.click();
        }
    } else {
        // Get handle to ebook file
        let ebook_file_object = file_node[0].files[0];
        // Upload ebook to dropbox
        let ebook_title = form_node.find('input[name="ebook_title"]').val().trim();
        uploadFileToDropBox(ebook_file_object, ebook_title, function(ebook_id) {
            finalizeEbookSelectionInCallout(slide_index, ebook_id, ebook_title, ebook_file_object.name);
        });
    }
}

function useEbookFromGallery(course_id, folder_index) {
    $("#modal_add_ebook_from_gallery").modal("show").find('.modal-body').data({'course_id' : course_id, 'folder_index' : folder_index});
}

function resetSearchGalleryEbookFilters(called_by_button_click=false, course_id) {
    updateNextTaxonomyDropdownLevels("search_ebook", -1, null);
    $("#modal_add_ebook_from_gallery input[name='ebook_name']").val("");
    applySearchEbookFromGalleryFilters(1, true, course_id);
}

function resetExistingCoursesFilters() {
    updateNextTaxonomyDropdownLevels("existing_courses", -1, null);
    $("#card_existing_courses input[name='course_name']").val("");
    updateExistingCoursesCard(1);
}

//################################### UTILITY FUNCTIONS ###############################################

function applySearchEbookFromGalleryFilters(page_id, reset = false, course_id = null) {
    function getExamTaggedEbookDataHTML(dataset, max_entries_per_page, current_selected_page) {
        let html = "";
        if (dataset.length > 0) {
            $.each(dataset, function(idx, row) {
                `
                "row" DS is an array having below indexes:
                    0: id
                    1: ebook_name
                    2: date_created
                `
                html += `
                    <tr>
                        <td>${idx + 1 + (current_selected_page - 1) * max_entries_per_page}</td>
                        <td>${row[1]}</td>
                        <td>${showFormattedDate(row[2], true)}</td>
                        <td>
                            <button class="btn btn-sm btn-primary" type="button" onclick="ebookSelectionFromExamTaggedEbookModal('${encodeDataToString(row)}')">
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
                            <th>Name</th>
                            <th>Date Created</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
        }
        return html;
    }
    let ebook_name = $("#modal_add_ebook_from_gallery input[name='ebook_name']").val().trim();
    let request_ds = {
        'action': 'get_uploaded_ebooks',
        'page_id': page_id,
    };
    course_id = $("#modal_add_ebook_from_gallery .modal-body").data('course_id');
    if (course_id) {
        request_ds['course_id'] = course_id;
    }

    if(!reset) {
        let selcted_l0_id = $(`#search_ebook_L0 option:selected`).val();
        let selcted_l1_id = $(`#search_ebook_L1 option:selected`).val();
        let selcted_l2_id = $(`#search_ebook_L2 option:selected`).val();
        let exam_filter_level = selcted_l2_id ? 2 : (selcted_l1_id ? 1 : (selcted_l0_id ? 0 : null));
        let exam_filter_level_id = selcted_l2_id ? selcted_l2_id : (selcted_l1_id ? selcted_l1_id : selcted_l0_id);
        // Adding optional filters in DS
        if (exam_filter_level !== null) {
            request_ds['exam_filter_level'] = exam_filter_level;
            request_ds['exam_filter_level_id'] = exam_filter_level_id;
        }
        if (ebook_name) {
            request_ds['ebook_name'] = ebook_name;
        }
    }

    let url = "/wl_admin/packages/e_library_packages";
    $.post(url, request_ds, function(resp) {
        if (resp.status) {
            let html_pagiation = "", html_existing_ebooks = "";
            let json_data = resp.result.data;
            if (json_data['count'] > 0) {
                html_existing_ebooks = getExamTaggedEbookDataHTML(json_data['ebooks_data'], json_data['max_row_per_page'], page_id);
                html_pagiation = getPaginationHTML(json_data['count'], json_data['max_row_per_page'], page_id, "applySearchEbookFromGalleryFilters");
            } else {
                html_existing_ebooks = `
                    <div class="text-center">
                        <div class="text-muted">
                            No ebooks available
                        </div>
                        <div>
                            <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                        </div>
                    </div>`;
            }
            let html = `<div class="mt-4">${html_existing_ebooks}</div>`;
            if (html_pagiation) {
                html += `<div class="mt-1">${html_pagiation}</div>`;
            }
            $("#table_tagged_l2_ebooks").html(html);
            $('[data-toggle="tooltip"]').tooltip(); // Enable the tooltip present in the HTML
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}

function ebookSelectionFromExamTaggedEbookModal(encoded_data) {
    /*
    Below we have assumed that the selection is happening in the latest slide for 2 reasons:
        1. We don't allow adding new slide until the previous one is updated
        2. We don't allow editing the data added in existing slide
    */
    let new_ebook_parent_container_id = getNewEbookParentContainerId();
    let added_ebooks_container_class = getNewlyAddedEbookIdentifierClass();
    let latest_slide_index = $(`#${new_ebook_parent_container_id} .callout`).length - 1;
    let row = decodeStringToObject(encoded_data);
    let ebook_id_already_added = false;
    let ebook_id = null;
    $.each($(`.${added_ebooks_container_class}`), function(_, ebook_callout_node) {
        if (added_ebooks_container_class === 'existing_ebook_row_in_ebook_modal') {
            ebook_id = parseInt($(ebook_callout_node).find("input[name='course_ebook_hidden_id']").val());
        } else {
            ebook_id = parseInt($(ebook_callout_node).find("p").attr("ebook_id"));
        }
        if (ebook_id === row[0]) {
            ebook_id_already_added = true;
            return false;
        }
    });

    if (Object.keys(ATTACHED_EBOOK_DS).length && !ATTACHED_EBOOK_DS['folder_name']) {
        $.each(ATTACHED_EBOOK_DS, (folder_index, folder_details) => {
            $.each(folder_details, (ebook_index, ebook_data) => {
                if (ebook_data[0] === row[0]) {
                    ebook_id_already_added = true;
                    return false;
                }
            });
        });
    } else if (Object.keys(FOLDERS).length) {
        $.each(FOLDERS['folder_details'], (folder_index, folder_details) => {
            $.each(folder_details['ebook_details'], (ebook_index, ebook_details) => {
                if (ebook_details[0] === row[0]) {
                    ebook_id_already_added = true;
                    return false;
                }
            });
        });
    }

    if (ebook_id_already_added) {
        alert("Cannot add this ebook, because its already added in the course.");
    } else {
        finalizeEbookSelectionInCallout(latest_slide_index, row[0], row[1], '');
        $("#modal_add_ebook_from_gallery").modal("hide");
    }
}

function addEbookToExistingCourseAndAppendUploadHTML(html_btn_node, course_id, total_ebooks_in_course, encoded_course_name, folder_id=null) {
    $(html_btn_node).attr("disabled", true);    // Disable the button
    // Submit data to server
    let url = "/wl_admin/packages/e_library_packages";
    let ebook_id = parseInt($(".new_course_ebook_callout p").attr("ebook_id"));
    if (isNaN(ebook_id)){
        generateAlert(false, "Selected ebook id is not a number. Please try again.");
        $(html_btn_node).attr("disabled", false); // Enable the button
        return;
    }
    let request_ds = {
        'action': 'add_ebook_to_existing_course',
        'course_id': course_id,
        // In the below design of picking up "ebook_id", its assumed that at any point in time only 1 un-saved ebook is there.
        // Because more than 1 is allowed, then only 1 will get picked up based on below logic.
        'ebook_id': ebook_id,
        'is_free': $(".new_course_ebook_callout input[name='is_free']").is(":checked") ? 1 : 0
    }
    if (folder_id !== null) {
        request_ds['folder_id'] = folder_id
    }
    if (ATTACHED_EBOOK_DS['folder_name']) {
        request_ds['folder_name'] = ATTACHED_EBOOK_DS['folder_name'];
        delete ATTACHED_EBOOK_DS.folder_name;
    }
    $.post(url, request_ds, function(resp) {
        if (resp.status) {
            // Empty the container that stores new ebook
            $("#add_ebook_in_existing_course_ebooks_modal").html("");
            // Enable the button
            $(html_btn_node).attr("disabled", false);
            // Update the existing ebook list
            if (resp.result.data !== 1) {
                showEbooksInSelectedCourse($("#modal_existing_ebook_in_selected_course")[0], course_id, total_ebooks_in_course + 1, encoded_course_name, resp.result.data['parent_id']);
            } else {
                showEbooksInSelectedCourse($("#modal_existing_ebook_in_selected_course")[0], course_id, total_ebooks_in_course + 1, encoded_course_name);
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
    }).fail(function() {
        alert("Server side error");
    });
}

function appendEbookUploadHTML(existing_course_getting_edited, folder_index=null, folder_icon=null) {
    $("#btn_reorder_ebooks").hide();
    if (existing_course_getting_edited) {
        NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE = true;
    } else {
        NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE = false;
    }

    let new_ebook_parent_container_id = getNewEbookParentContainerId();
    let slide_index = 0;
    let last_callout_node_data = $(`#${new_ebook_parent_container_id} .callout:last`).data('last_node_data');
    if (typeof last_callout_node_data !== 'undefined') {
        slide_index = last_callout_node_data + 1;
    }
    // Check normnal form validity
    let form_node = $(`#${new_ebook_parent_container_id} .callout:last`).find("form");
    let ebook_title = form_node.find("input[name='ebook_title']").val();
    if (form_node.length && !form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    // Check if ebook was attahced to the previosly added slide before adding a new slide
    if (form_node.length && !form_node.find(".finalized_ebook_selection").length) {
        generateAlert(false, `Please select a file for "${ebook_title}" from the source.`);
        return;
    }

    let html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1 new_course_ebook_callout" data-last_node_data="${slide_index}" id="new_course_ebook_callout_slide_${slide_index}">
            <button type="button" class="close close_form p-2" onclick="removeUnwantedDivForm(${slide_index}, ${NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE})" style="font-size: 14px">&#10005;</button>
            <form>
                <div class="form-group row mt-1">
                    <div class="col-md-12 text-center">
                        <span class="small text-muted">Ebook ${slide_index + 1}</span>
                    </div>
                </div>
                <div class="row form-group justify-content-center">
                    <label class="col-md-3 col-form-label">Ebook Title <sup class="red">*</sup></label>
                    <div class="col-md-6">
                        <input class="form-control" type="text" name="ebook_title" minlength="6" required>
                    </div>
                </div>
                <div class="row form-group justify-content-center row_ebook_source">
                    <label class="col-md-3 col-form-label">Ebook Source <sup class="red">*</sup></label>
                    <div class="col-md-6">
                        <button class="btn btn-sm btn-primary mb-1" type="button" onclick="useEbookFromGallery(${NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE ? $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").data('course_id') : null}, ${!NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE ? $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").data('folder_index') : null})">
                            <i class="fa fa-folder-open"></i>&nbsp;<span>My Uploaded Ebooks</span>
                        </button>
                        <button class="btn btn-sm btn-primary mb-1" type="button" onclick="uploadNewEbook(${slide_index}, true)">
                            <i class="fa fa-cloud-upload"></i>&nbsp;<span>Upload New</span>
                        </button>
                        <input type="file" accept="application/pdf" name="new_ebook_file" onchange="uploadNewEbook(${slide_index}, false)" style="display: none;">
                    </div>
                </div>
                <input type="submit" style="display: none;">
            </form>
        </div>`;
    if (slide_index == 0) {
        if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE === false) {
            // We don't want to add the button in this case, because its already added in the HTML when new ebook is getting added into the existing course modal.
            html += `
                <div class="row mt-2">
                    <div class="col-md-12 text-center">
                        <div id="curr_folder_idx" style="display: none;">${folder_index}</div>
                        <div id="curr_folder_name" style="display: none;">${$(folder_icon).next().find(`input`).val()}</div>
                        <button class="btn btn-sm btn-warning" type="button" onclick="appendEbookUploadHTML()">
                            <i class="fa fa-plus-circle"></i>&nbsp;Add New Ebook
                        </button>
                    </div>
                </div>`;
        }
        $(`#${new_ebook_parent_container_id}`).html(html).ready(() => {
            if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE === true) {
                // When new slide is added in existing course ebook modal and overall height becomes more than modal, then scrolling down is needed in most of the cases to improve UI experience.
                // This concern is not there when new slide is added in newly wly created course ebook list. Hence we make decision based on that.
                $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").animate({
                    scrollTop: $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").height()
                }, "slow");
            }
        });
    } else {
        $(html).insertAfter(`#${new_ebook_parent_container_id} .callout:last`);
    }
}

function removeUnwantedDivForm(slide_index, NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
    $(`#new_course_ebook_callout_slide_${slide_index}`).remove();
    $(`#${getNewEbookParentContainerId()} .callout.callout-info span.text-muted`).each(function(index,element){
        $(element).text(`Ebook ${index + 1}`);
    });
    if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#btn_add_ebook_in_existing_course_ebooks_modal_save_and_add_new").hide();
        $("#btn_add_ebook_in_existing_course_ebooks_modal_add_new").show();
    }
}

function finalizeEbookSelectionInCallout(slide_index, ebook_id, ebook_title, file_name) {
    let form_node = $(`#new_course_ebook_callout_slide_${slide_index} form`);
    form_node.find('input[name="ebook_title"]').attr("disabled", true).val(ebook_title);
    form_node.find('input[name="ebook_title"]').attr("disabled", true);
    form_node.find('.row_ebook_source').remove();
    form_node.find('button').attr("disabled", true);
    let html = `
        <div class="row form-group justify-content-center finalized_ebook_selection">
            <label class="col-md-3 col-form-label">Ebook File</label>
            <div class="col-md-6 d-flex pt-2">
                <i class="fa fa-file-pdf-o fa-lg mr-3 pt-1" aria-hidden="true" style="color:red;"></i>
                <p ebook_id="${ebook_id}">${file_name}</p>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Free to read <sup class="optional">optional</sup></label>
            <div class="col-md-6">
                <input type="checkbox" name="is_free">
                <div class="small text-muted">If the ebook is not marked free, then user needs to buy the course to read it.</div>
            </div>
        </div>`;
    form_node.append(html);
    if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        // When 1 entry gets finalized for cases when ebook is getting added to existing ebooks, then "Save & Add New Ebook" button should be
        // made visible and "Add Ebook" should get hidden.
        $("#btn_add_ebook_in_existing_course_ebooks_modal_add_new").hide();
        $("#btn_add_ebook_in_existing_course_ebooks_modal_save_and_add_new").show();
    }
}

function resetUploadedImage(input_object_name) {
    let input_object = $(`input[name="${input_object_name}"]`);
    input_object.prop('required', true); // We add "required" because if offer type 2 was used, then "required" attribute is removed because we are generating image automatically
    let preview_container = getInputPreviewContainerByName(input_object_name);
    preview_container.fadeOut(400, function() { // Fade out preview container
        preview_container.html(''); // Empty preview container HTML
        input_object.val(''); // Delete the original file in input container
        input_object.parent().fadeIn(); // Fade in input container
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
            element.fadeOut(400, function() {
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
        $.each(dataset, function(idx, row) {
            `
            "row" DS is an array having below indexes:
                0: id
                1: course_name
                2: orig_price
                3: curr_price
                4: active
                5: total_ebooks
                6: exam_name
                7: exam_url
                8: date_created
                9: course_banner_url
                10: course_logo_desktop
                11: description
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
            html += `
                <tr id="tr_existing_course_id_${row[0]}">
                    <td>${idx + 1 + (current_selected_page - 1) * max_entries_per_page}</td>
                    <td>
                        <input class="form-control" type="text" name="course_name" value="${scapeSequence(row[1])}" title="${scapeSequence(row[1])}" required disabled>
                    </td>
                    <td>
                        <input class="form-control" type="number" name="orig_price" min="${EBCO_BASE_PRICE}" value="${row[2]}" step="0.01" required disabled>
                    </td>
                    <td>
                        <input class="form-control" type="number" name="curr_price" min="${EBCO_BASE_PRICE}" value="${row[3]}" step="0.01" required disabled>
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
                            <input type="file" style="width: 100%" onchange="loadUploadedImageFile(event, ${row[0]}, 'new_selected_img_', this, 'mobile')" accept="image/png, image/jpg, image/jpeg" data-toggle="tooltip" data-placement="bottom" title="Recommended resolution: 600 * 300">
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
                        <button class="btn btn-sm btn-primary mb-1" type="button" onclick="showEbooksInSelectedCourse(this, ${row[0]}, ${row[5]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="See ebooks added to the course" style="width:100px">
                            <i class="fa fa-film"></i> <span>Ebooks (${row[5]})</span>
                        </button>
                        <br>
                        <button class="btn btn-sm btn-warning edit_course_details" type="button" onclick="editSelectedCourseDetails(${row[0]}, '${encodeDataToString(row[1])}', ${row[2]}, ${row[3]}, ${row[4]}, '${row[9]}', '${row[10]}', '${encodeDataToString(JSON.parse(row[11]))}')" data-toggle="tooltip" data-placement="top" data-original-title="Edit course details">
                            <i class="fa fa-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-success save_course_details" type="button" onclick="saveEditedCourseDetails(this, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Save edited course details" style="display: none;">
                            <i class="fa fa-save"></i>
                        </button>
                        <button class="btn btn-sm btn-danger" type="button" onclick="deleteSelectedCourseOrEbookOrFolder(this, ${row[0]}, null, null, ${row[5]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete course">
                            <i class="fa fa-trash"></i>
                        </button>
                        ${row[4] ? `<button class="btn btn-sm btn-success ebook_share_link" type="button" onclick="copyELibraryCourseShareURL(${row[0]}, null, '${row[7]}');" data-toggle="tooltip" data-placement="top" data-original-title="Copy E-library course share URL">
                                        <i class="fa fa-share-alt"></i>
                                    </button>` : ''}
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

function editSelectedCourseDetails(course_id, course_name, original_price, current_price, is_active, desktop_image_url, mobile_image_url, description) {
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
    let ebook_class_course_details_html = `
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
                <input class="form-control d-inline" style="width:calc(100% - 30px);" type="number" min="${EBCO_BASE_PRICE}" step="0.01" max="999999" name="orig_price" value="${original_price}" required>
            </div>
        </div>
        <div class="row form-group justify-content-center">
            <label class="col-md-3 col-form-label">Current Price <sup class="red">*</sup></label>
            <div class="col-md-6 form-inline">
                <div class="currency_box">${CURRENCY_SYMBOL}</div>
                <input class="form-control d-inline" style="width:calc(100% - 30px);" type="number" min="${EBCO_BASE_PRICE}" step="0.01" name="curr_price" value="${current_price}" required>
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
                <div class="small text-muted mb-2">The default highlights will be displayed in the ebook course, even if the toggle is off.</div>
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
    
    $('#edit_ebook_class_course_modal form').html(ebook_class_course_details_html);
    $('#edit_ebook_class_course_modal').modal('show');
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

function deleteSelectedCourseOrEbookOrFolder(btn_node, course_id, ebook_id, folder_id, total_ebooks_in_course) {
    /*
    This function does course/ebook deletion in 2 steps:
    > STEP 1: Do an API call to checks if the current course's ebooks are being used in other courses.
              This allows making the correct decision in the next step.
    > STEP 2: If the course had ebooks that were being used in other courses, then we ask the user if he wants those ebooks to
              be deleted or not. If the course ebooks weren't used in any place, we directly delete the ebooks associated with the course.

    Whether a "ebook" or a "course" has to be deleted is decide by the argument "ebook_id". When "ebook_id" is "null" then its considered to be a case of course deletion.
    And when its not "null" its considered to be a case of deleting only a ebook inside the course.
    */
    function btnAfterSubmitAction() {
        // Enable the disabled button
        $(btn_node).attr("disabled", false);
        // Hide the tooltip after click as it doesnt gets hidden automatically until clicking on it again
        $(btn_node).tooltip("hide");
    }

    $(btn_node).attr("disabled", true);
    // Do API call for step 1 to check if the ebook is being used in any other course.
    let request_ds = {
        "action": "delete_ebook_course",
        "sub_action": "step_1_check_usage_in_other_course",
        "course_id": course_id,
    };
    // For cases when "ebook_id" is passed then "total_ebooks_in_course" in course is not passed intentinally and we choose to calculate it at runtime.
    // This is so because the HTML of delete button inside the ebook modal list does not get updated after 1 delete operation. Hence the static count can go out of sync in such cases.
    if (folder_id !== null) {
        // "folder_id" is an optional argument and should only be passed when its not "null"
        request_ds["folder_id"] = folder_id;
        total_ebooks_in_course = $(btn_node).parents("tbody").find("tr").length;
    }
    if (ebook_id !== null) {
        // "ebook_id" is an optional argument and should only be passed when its not "null"
        request_ds["ebook_id"] = ebook_id;
        total_ebooks_in_course = $(btn_node).parents("tbody").find("tr").length;
        }
    let url = "/wl_admin/packages/e_library_packages";
    // Adding loader while deleting e-books or courses for e-library. Used css() with flex in place of show() because we are using same css for both mobile and desktop.
    $('#add_loader').css('display', 'flex');
    $.post(url, request_ds, function(resp) {
        $('#add_loader').hide('fade', () => {
            if (resp.status) {
                let course_usage_list = resp.result.data;
                let confirm_msg, skip_deleting_ebook_if_used_in_other_course = true;
                if (course_usage_list.length > 0) {
                    confirm_msg = `${ebook_id !== null ? "Selected ebook from this course is" : (folder_id !== null ? "Some ebooks from this folder are" : "Some ebooks from this course are")} being used in other courses listed below:\n${course_usage_list.map((name, idx) => `${idx + 1}. ${name}`).join("\n")}\n\nDo you want to delete the copies of ${ebook_id !== null ? "this" : (folder_id !== null ? "this folder's" : "this course's")} ebook being used in above listed courses as well ?`;
                    skip_deleting_ebook_if_used_in_other_course = !confirm(confirm_msg);
                }
                // Prepare "request_ds" for step 2 course deletion
                if (skip_deleting_ebook_if_used_in_other_course) {
                    request_ds["skip_deleting_ebook_if_used_in_other_course"] = 1;
                }
                // Take final confirmation
                let final_confirmation_msg;
                if (course_usage_list.length > 0) {
                    if (skip_deleting_ebook_if_used_in_other_course) {
                        final_confirmation_msg = `You have chosen to delete the ${ebook_id !== null ? "ebook" : (folder_id !== null ? "folder" : "course")} but exclude deleting ${ebook_id !== null ? "its copies" : "the copy of its ebooks"} which are being used in other courses. Confirm ?`;
                    } else {
                        final_confirmation_msg = `You have chosen to delete the ${ebook_id !== null ? "ebook including its copies" : (folder_id !== null ? "folder and also delete its ebooks that are" : "course and also delete its ebooks that are")} being used in other courses. Confirm ?`;
                    }
                } else {
                    final_confirmation_msg = `You have chosen to delete the ${ebook_id !== null ? "selected ebook" : (total_ebooks_in_course > 0 ? "course including all its ebooks" : (folder_id !== null ? "folder" : "course"))}. Confirm ?`;
                }
                if (confirm(final_confirmation_msg)) {
                    request_ds["sub_action"] = "step_2_delete_course"
                    // Adding loader while deleting e-books or courses for e-library. Used css() with flex in place of show() because we are using same css for both mobile and desktop.
                    $('#add_loader').css('display', 'flex');
                    $.post(url, request_ds, function (resp) {
                        $('#add_loader').hide('fade', () => {
                            if (resp.status) {
                                // If its a case of ebook deletion then delete its entry from the ebook modal. For course deletions its not needed.
                                if (ebook_id !== null) {
                                    // Hide the tooltip in general as it keeps showing even after removing element from HTML
                                    $(btn_node).tooltip("hide");
                                    // When only 1 ebook was remaining, we can hide the modal instead of focussing on deleting the entry
                                    if (total_ebooks_in_course === 1) {
                                        $("#modal_existing_ebook_in_selected_course").modal("hide");
                                    } else {
                                        if (total_ebooks_in_course > 1) {
                                            $('#btn_reorder_ebooks').remove();
                                        }
                                        $(btn_node).parents("tr").remove();
                                    }
                                }
                                // If its a case of folder deletion then delete its entry from the ebook modal. For course deletions its not needed.
                                if (folder_id !== null) {
                                    $.each(FOLDERS['folder_details'], (folder_index, folder_details) => {
                                        $.each(folder_details['ebook_details'], (ebook_index, ebook_details) => {
                                            if (ebook_details[0] === ebook_id) {
                                                folder_details['ebook_details'].splice(ebook_index, 1);
                                                return false;
                                            }
                                        });
                                    })
                                    // Hide the tooltip in general as it keeps showing even after removing element from HTML
                                    $(btn_node).tooltip("hide");
                                    // When only 1 ebook was remaining, we can hide the modal instead of focussing on deleting the entry
                                    if ($(".eg_ebook_parent_folder").length === 1) {
                                        $("#modal_existing_ebook_in_selected_course").modal("hide");
                                    } else {
                                        $(btn_node).parents("div.eg_ebook_parent_folder").remove();
                                    }
                                }
                                // When pagination will not be available below line will become NaN
                                let current_pagination_page_number = parseInt($("#table_existing_classes .pagination li.active").text().trim());
                                if (isNaN(current_pagination_page_number)) {
                                    current_pagination_page_number = 1;
                                }
                                updateExistingCoursesCard(current_pagination_page_number);
                                // Show friendly neighbourhood alert.
                                alert(`${ebook_id !== null ? "Ebook" : (folder_id !== null ? "Folder" : "Course")} deleted.`);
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

function saveEditedCourseDetails(btn_node, course_id) {
    event.preventDefault();
    let tr_handle = $(`#tr_existing_course_id_${course_id}`);
    let form_node = $('#edit_ebook_class_course_modal form');
    let course_name = form_node.find("input[name='course_name']").val().trim();
    let orig_price = parseFloat(form_node.find("input[name='orig_price']").val());
    let curr_price = parseFloat(form_node.find("input[name='curr_price']").val());
    let is_active = form_node.find("input[name='active']").is(":checked");
    let about_course = form_node.find("textarea[name='about_course']").val().trim();
    if (!course_name) form_node.find("input[name='course_name']").val("");
    if (!about_course) form_node.find("textarea[name='about_course']").val("");
    let course_highlights_list = [];
    $.each($('.edit_course_highlight'), function (_, element) {
        course_highlights_list.push($(this).find('input').val().trim());
    });
    // Validate input
    form_node.find("input[name='orig_price']").attr("min", EBCO_BASE_PRICE);
    form_node.find("input[name='curr_price']").attr('max', orig_price);
    if (!$('#edit_ebook_class_course_modal form')[0].checkValidity()) {
        $('#edit_ebook_class_course_modal form')[0].reportValidity();
        return;
    }
    if (course_highlights_list.includes("")){
        generateAlert(false, "Course highlights cannot be empty");
        return;
    }
    // Disable button to prevent repeated inputs
    $(btn_node).attr("disabled", true);
    let request_ds = {
        "action": "save_edited_ebook_course_details",
        "course_id": course_id,
        "course_name": course_name,
        "orig_price": orig_price,
        "curr_price": curr_price,
        "is_active": is_active ? 1 : 0
    };

    request_ds['description'] = {
       'about' : about_course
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
    let url = "/wl_admin/packages/e_library_packages";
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
                $('#edit_ebook_class_course_modal').modal('hide');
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

function showEbooksInSelectedCourse(html_btn_node, course_id, total_ebooks_in_course, encoded_course_name, folder_id=null) {
    $(html_btn_node).tooltip("hide");
    // Clear input if reset button was clicked
    $("#eg_search_container input[name='search_by_ebook_name']").val('');

    function showFoldersInSelectedCourse(ebook_course_details, folder_id_to_name_mapping) {
        `
        "row" DS is an array having below indexes:
            0: id
            1: ebook_name
            2: date_created
            3: is_free
            4: active
            5: Folder ID (If folders exist) 
        `
        let html = ``;
        let folders = {
            'course_id': course_id,
            'encoded_course_name': encoded_course_name,
            'folder_details':[]
        };
        $.each(folder_id_to_name_mapping, (folder_id, folder_name)=> {
            folders['folder_details'].push({
                'folder_id': parseInt(folder_id),
                'folder_name': folder_name,
                'ebook_details': []
            });
        });

        $.each(ebook_course_details, (ebook_dataset_index, ebook_dataset_details) => {
            $.each(folders['folder_details'], (folder_index, folder_details) => {
                if (ebook_dataset_details[5] === folder_details['folder_id']) {
                    folder_details['ebook_details'].push(ebook_dataset_details);
                }
            });
        });
        
        $.each(folders['folder_details'], (folder_index, folder_details) => {
            html += `
                <div class="my-2 col-xl-2 col-lg-3 col-md-3 col-6 text-center folder_object eg_ebook_parent_folder justify-content-center" style="padding: 0px 7px !important;">
                    <div class="border border-secondary pt-1" style="border-radius: 0.3rem"> 
                        <div onclick="showEbooksInFolder(${folder_details['folder_id']}, ${total_ebooks_in_course}, '${encoded_course_name}')">
                            <i class="fa fa-folder-open" style="font-size: 60px; margin: 4px 0;"></i>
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
                            <button class="btn btn-sm btn-danger delete_folder" type="button" onclick="deleteSelectedCourseOrEbookOrFolder(this, ${course_id}, null, ${folder_details['folder_id']})" data-toggle="tooltip" data-placement="top" data-original-title="Delete folder">
                                <i class="fa fa-trash"></i>                        
                            </button>
                        </div>
                    </div>
                </div>`;
        });
        FOLDERS = folders;
        return `<div class="row m-0" style="padding: 10px 14px 0 14px;">${html}</div>
            <div class="row justify-content-center">
                <div class="row justify-content-center" id="folders"></div>
                <button class="btn btn-sm btn-warning mt-3 mr-2" title="Add A New Folder" type="button" style="button:hover{cursor: pointer;}" onclick="addNewFolderInEbookCourse()">
                    <i class="fa fa-plus-circle"></i> Add New Folder</i>
                </button>
            </div>`;
    }

    if (total_ebooks_in_course === 0) {
        // When there are no ebooks in a course, we can directly open without making any API call.
        $("#modal_existing_ebook_in_selected_course .modal-title").html(decodeStringToObject(encoded_course_name));
        $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(getEbooksListHTML([], course_id, encoded_course_name, 0));
        $("#modal_existing_ebook_in_selected_course").modal("show");    // Show the modal
        return;
    }

    toggleLoadAnimation(html_btn_node, "on");
    $('#add_loader').css('display', 'flex');
    let url = "/wl_admin/packages/e_library_packages";
    let request_ds = {
        'action': 'get_ebook_details_in_course',
        'course_id': course_id
    };
    $.post(url, request_ds, function (resp) {
        $('#add_loader').hide('fade', () => {
            if (resp.status) {
                $("#modal_existing_ebook_in_selected_course .modal-title").html(decodeStringToObject(encoded_course_name));
                if (resp.result.data.folder_details) {
                    // Hide searching on folder
                    $('#eg_search_container').hide();
                    $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(showFoldersInSelectedCourse(resp.result.data.ebook_course_details, resp.result.data.folder_details));
                    if (folder_id !== null) {
                        showEbooksInFolder(folder_id)
                    }
                } else {
                    $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(getEbooksListHTML(resp.result.data.ebook_course_details, course_id, encoded_course_name, total_ebooks_in_course));
                    if (resp.result.data.ebook_course_details.length < 2) {
                        $('#eg_search_container').hide();
                    } else {
                        $('#eg_search_container').show();
                    }
                }
                 // Add click events on search and reset button
                setSearchAndResetHandlers(course_id, encoded_course_name, total_ebooks_in_course);
                $('[data-toggle="tooltip"]').tooltip();   
                // Enable the tooltip present in the HTML
                $("#modal_existing_ebook_in_selected_course").modal("show").find('.modal-body').animate({scrollTop: 0}).find('#table_existing_ebooks').data({'course_id': course_id});    // Show the modal and scroll to the top of the modal's body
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
    })
}

function addNewFolderInEbookCourse() {  // Add folder on the front end
    let folder_index = $(`#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks .row .eg_ebook_parent_folder`).length;
    let html = `
        <div class="my-2 col-md-3 col-6 text-center folder_object eg_ebook_parent_folder">
            <div onclick="showEbooksInFolder(${folder_index})">
                <i class="fa fa-folder-open" style="font-size: 6vw;"></i>
            </div>
            <div class="row justify-content-center">
                <input class="text-center w-75 ellipsis-text" value="Folder ${folder_index+1}" required disabled>
                <button class="btn mx-1 btn-sm btn-warning edit_folder_name" type="button" onclick="editSelectedFolderName(this)" data-toggle="tooltip" data-placement="top" data-original-title="Edit Folder Name">
                    <i class="fa fa-pencil"></i>
                </button>
            </div>
        </div>`;
    $(html).insertAfter(`.eg_ebook_parent_folder:last-child`);
    addFolderNameInEbookCourse();
}

function addFolderNameInEbookCourse() {    // Opens a modal to add folder name of the folder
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
                    <button class="btn btn-sm btn-primary mr-2" type="button" onclick="showEbooksInSelectedCourse(${$("#add_ebook_in_existing_course_ebooks_modal")[0]}, ${FOLDERS['course_id']}, 1, '${FOLDERS['encoded_course_name']}')">
                        <i class="fa fa-arrow-left"></i>&nbsp;&nbsp;<span>Back</span>
                    </button>
                    <button class="btn btn-sm btn-primary" onClick='showModalToUploadEbookInFolder(${FOLDERS['course_id']}, "${FOLDERS['encoded_course_name']}")'>
                       Next&nbsp;&nbsp;<i class="fa fa-arrow-right"></i>
                    </button>
                </div>
            </div>
            <input type="submit" hidden>
        </form>`;
    $("#modal_existing_ebook_in_selected_course .modal-title").html('New Folder');
    $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(html);
    $("#modal_existing_ebook_in_selected_course").modal("show");
}

function setSearchAndResetHandlers(course_id, encoded_course_name, total_ebooks_in_course, folder_id) {
    // Add click events 
    let search_ebook_btn = $('#search_ebook_btn');
    if (search_ebook_btn.length) {
        search_ebook_btn.attr(
            'onclick',
            `filterExistingEbooksCard(
                ${course_id},
                '${encoded_course_name}',
                ${total_ebooks_in_course},
                ${folder_id},
                false
            )`
        );
    }

    let reset_search_video_btn = $('#reset_search_ebook_btn');
    if (reset_search_video_btn.length) {
        reset_search_video_btn.attr(
            'onclick',
            `filterExistingEbooksCard(
                ${course_id},
                '${encoded_course_name}',
                ${total_ebooks_in_course},
                ${folder_id},
                true
            )`
        );
    }

    // Bind keydown event to the search input field
    $(document).on('keydown', 'input[name="search_by_ebook_name"]', function (e) {
        // Check if the pressed key is Enter
        if (e.key === 'Enter' || e.keyCode === 13) {
            e.preventDefault();
            // Manually trigger click event on the search button
            search_ebook_btn.click();
        }
    });
}

function filterExistingEbooksCard(course_id, encoded_course_name, total_ebooks_in_course, folder_id=null, is_reset_clicked) {
    let search_by_ebook_name_input = $("#eg_search_container input[name='search_by_ebook_name']").val().trim();
    if (is_reset_clicked) {
        // Clear input if reset button was clicked
        $("#eg_search_container input[name='search_by_ebook_name']").val('');
    }
    let request_ds = {
        'course_id': course_id,
        'action': 'get_ebook_details_in_course',
    }

    if (search_by_ebook_name_input) {
        request_ds['ebook_name'] = is_reset_clicked ? '' : search_by_ebook_name_input;
    }

    let url = "/wl_admin/packages/e_library_packages";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            // Render video list filtered UI based on whether folders are present or not
            if (resp.result.data.folder_details) {
                const total_ebooks = resp.result.data.ebook_course_details;
                let filtered_ebooks_data = total_ebooks.filter(ebook => ebook[5] === folder_id);
                $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(getEbooksListHTML(filtered_ebooks_data, course_id, encoded_course_name, total_ebooks_in_course, folder_id, true));
                $(".go_back_button_in_folder").show();
            } else {
                $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(getEbooksListHTML(resp.result.data.ebook_course_details, course_id, encoded_course_name, total_ebooks_in_course, null, true));
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function showModalToUploadEbookInFolder(course_id, encoded_course_name) {
    if (!$('#new_folder_form')[0].checkValidity()) {
        $('#new_folder_form').find('input[type="submit"]').click();
        return;
    }
    ATTACHED_EBOOK_DS['folder_name'] = $('#new_folder_form').find("input[name='folder_name']").val().trim();

    let html = `
        <div id="add_ebook_in_existing_course_ebooks_modal"></div>
        <div class="text-center">
            <button class="btn btn-sm btn-warning" id="btn_add_ebook_in_existing_course_ebooks_modal_add_new" type="button" onclick="appendEbookUploadHTML(true)">
                <i class="fa fa-plus-circle"></i>&nbsp; Add Ebook
            </button>
            <button class="btn btn-sm btn-success" id="btn_add_ebook_in_existing_course_ebooks_modal_save_and_add_new" type="button" onclick="addEbookToExistingCourseAndAppendUploadHTML(this, ${course_id}, 0, '${encoded_course_name}')" style="display: none;">
                <i class="fa fa-plus-circle"></i>&nbsp; Save & Add Another Ebook
            </button>
        </div>`;

    $("#modal_existing_ebook_in_selected_course .modal-title").html(decodeStringToObject(encoded_course_name));
    $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(html);
    $("#modal_existing_ebook_in_selected_course").modal("show");
    appendEbookUploadHTML(true); 
}

function changeEbookVisibilityStatus(element, course_id, ebook_id) {
    if (confirm("Do you really want to change visibility status of ebook?")){
        $(element).prop('disabled', true);
        let url = "/wl_admin/packages/e_library_packages";
        let request_ds = {
            'action': 'change_ebook_visibility_status',
            'visibility_status': element.checked ? 1 : 0,
            'course_id': course_id,
            'ebook_id': ebook_id
        };
        $.post(url, request_ds, function(resp) {
            if (resp.status) {
                alert("Successfully Updated");
                // Show or hide share ebook button according to the ebook visibility status changed.
                $(element).parent().parent().find('.share_ebook_url_button').toggle(element.checked);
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

function getEbooksListHTML(dataset, course_id, encoded_course_name, total_ebooks_in_course, folder_id=null, is_search_or_reset_case=false) {
    let html = "";
    if (dataset.length > 0) {
        $.each(dataset, function (idx, row) {
            `"row" DS is an array having below indexes:
                0: id
                1: ebook_name
                2: date_created
                3: is_free
                4: active
                5: parent_id
                6: duplicated_ebook_status
                7: dropbox_ebook_file_id
            `

            let ebook_share_url = '';
            if (row[4]) {
                ebook_share_url = `
                    <button class="btn btn-sm btn-success mb-1 share_ebook_url_button" type="button" onclick="copyELibraryCourseShareURL(${course_id}, '${encodeDataToString(row[7])}')" data-toggle="tooltip" data-placement="top" data-original-title="Copy ebook share URL">
                        <i class="fa fa-share-alt"></i>
                    </button>`;
            }
            html += `
                <tr class="existing_ebook_row_in_ebook_modal">
                    <td>${idx + 1}</td>
                    <td style="min-width: 150px;">
                        <input class="form-control" type="text" name="ebook_title" value="${scapeSequence(row[1])}" title="${scapeSequence(row[1])}" required disabled>
                        <input name="course_ebook_hidden_id" type="text" value="${row[0]}" hidden>
                    </td>
                    <td><input type="checkbox" value="1" ${row[3] ? "checked" : ""} onclick="changeEbookStatusToPaidOrFree(this, ${course_id}, ${row[0]})"></td>
                    <td>${showFormattedDate(row[2], true)}</td>
                    <td><span><i class="fa fa-file-pdf-o" style="font-size:2.5em; color:red; cursor:pointer;" onclick="getAttachedEbook(this, ${row[0]}, ${row[6]})"></i></span></td>
                    <td><input type="checkbox" value="1" ${row[4] ? "checked" : ""} onclick="changeEbookVisibilityStatus(this, ${course_id}, ${row[0]})"></td>
                    <td>
                        <!-- We have given mb-1 to each button because when screen is small and alignemnet becomes vertical, then their boundaries overlap -->
                        <button class="btn btn-sm btn-warning mb-1" name="edit_ebook_details_${row[0]}" type="button" onclick="editSelectedEbookDetails(this, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Edit ebook details">
                            <i class="fa fa-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-success mb-1" name="save_ebook_details_${row[0]}" type="button" onclick="saveSelectedEbookNewDetails(this, ${row[0]}, '${encodeDataToString(row[1])}')" data-toggle="tooltip" data-placement="top" data-original-title="Save ebook details" style="display:none;">
                            <i class="fa fa-save"></i>
                        </button>
                        <button class="btn btn-sm btn-danger mb-1" type="button" onclick="deleteSelectedCourseOrEbookOrFolder(this, ${course_id}, ${row[0]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete ebook">
                            <i class="fa fa-trash"></i>
                        </button>
                        ${ebook_share_url}
                    </td>
                </tr>`;
        });
        html = `
            <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Name</th>
                        <th>Free</th>
                        <th>Date Created</th>
                        <th>Click to Download PDF</th>
                        <th>Visibility Status</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
    } else {
        if (!is_search_or_reset_case) {
            $('#eg_search_container').hide();
        } else {
            $('#eg_search_container').show();
        }
        !is_search_or_reset_case ?
            html = `
                <div class="text-center my-4">
                    <div class="text-muted">No ebooks added</div>
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                </div>`
                : 
                html = `
                <div class="text-center my-4">
                    <div class="text-muted">Search Ebook is not found.</div>
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                </div>`
    }

    let reordering_btn = `
        <button type="button" class="btn btn-sm btn-primary ml-2" id="btn_reorder_ebooks" onclick="allowEbookReordering()">
            <i class="fa fa-refresh"></i>&nbsp; Reorder Ebooks
        </button>
        <button class="btn btn-sm btn-success" id="btn_save_ebooks_order" type="button" onclick="saveReorderedEbooks(this, ${course_id})" style="display: none;">
            <i class="fa fa-save"></i>&nbsp; Save Ebooks Order
        </button>`;

    html += `
        <div id="add_ebook_in_existing_course_ebooks_modal">
        </div>
        <div class="text-center" style="margin-bottom: 1rem;">
            <button class="btn btn-sm btn-primary mr-2 go_back_button_in_folder" type="button" onclick="showEbooksInSelectedCourse(this, ${course_id}, 1, '${encoded_course_name}')" style="display: none;">
                <i class="fa fa-arrow-left"></i>&nbsp;&nbsp;<span>Back</span>
            </button>
            <button class="btn btn-sm btn-warning" id="btn_add_ebook_in_existing_course_ebooks_modal_add_new" type="button" onclick="appendEbookUploadHTML(true)">
                <i class="fa fa-plus-circle"></i>&nbsp; Add Ebook
            </button>
            <button class="btn btn-sm btn-success" id="btn_add_ebook_in_existing_course_ebooks_modal_save_and_add_new" type="button" onclick="addEbookToExistingCourseAndAppendUploadHTML(this, ${course_id}, ${total_ebooks_in_course}, '${encoded_course_name}', ${folder_id})" style="display: none;">
                <i class="fa fa-plus-circle"></i>&nbsp; Save & Add New Ebook
            </button>
            ${dataset.length > 1 ? reordering_btn : ''}
        </div>`;
    return html;
}

function showEbooksInFolder(folder_id, total_ebooks_in_course, encoded_course_name) {
    $.each(FOLDERS['folder_details'], (folder_index, folder_details) => {
        if (folder_details['folder_id'] === folder_id) {
            if (folder_details['ebook_details'].length < 2) {
                $('#eg_search_container').hide();
            } else {
                $('#eg_search_container').show();
            }
            $("#modal_existing_ebook_in_selected_course .modal-body #table_existing_ebooks").html(getEbooksListHTML(folder_details['ebook_details'], FOLDERS['course_id'], FOLDERS['encoded_course_name'], folder_details['ebook_details'].length, folder_details['folder_id']));
            $('[data-toggle="tooltip"]').tooltip();                         // Enable the tooltip present in the HTML
            $(".go_back_button_in_folder").show();
            return;
        }
    });
    // Add click events on search and reset button
    setSearchAndResetHandlers(FOLDERS['course_id'], encoded_course_name, total_ebooks_in_course, folder_id)
}

function editSelectedFolderName(edit_folder_name_icon) {
    // Enable the folder name input box
    $(edit_folder_name_icon).parent().siblings('div.edit-folder-name-input').find('input').attr("disabled", false);
    // Hide edit folder name icon
    $(edit_folder_name_icon).hide();
    // Show save folder name icon
    $(edit_folder_name_icon).siblings(`.save_folder_name`).show();
}

function saveEditedFolderName(folder_id, save_folder_name_icon) {
    if ($(save_folder_name_icon).parent().siblings('div.edit-folder-name-input').find('input').val().trim() === '') {
        // Return if the folder name is empty
        return alert("Folder Name Can't be Empty");
    }
    // Disable folder name input box
    $(save_folder_name_icon).parent().siblings('div.edit-folder-name-input').find('input').attr("disabled", true);
    
    let url = "/wl_admin/packages/e_library_packages";
    let post_ds = {
        "action": "update_folder_details",
        "folder_id": folder_id,
        "folder_name": $(save_folder_name_icon).parent().siblings('div.edit-folder-name-input').find('input').val()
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

function allowEbookReordering(){
    $("#modal_existing_ebook_in_selected_course table td").children().prop('disabled', true);    // Added to disabled the input elements inside the table.
    // Allow reordering of rows in table by drag and drop mechanism
    $("#modal_existing_ebook_in_selected_course .table tbody").sortable({
        disabled: false,
        items: "tr",
        appendTo: "parent",
        helper: "clone"
    });
    $("#btn_add_ebook_in_existing_course_ebooks_modal_add_new, #btn_reorder_ebooks").hide();
    $("#btn_save_ebooks_order").show();
    // Adding these to bypass the issue when user wants to reorder again.
    $("#modal_existing_ebook_in_selected_course tr").prop("style","cursor: move;");
}

function saveReorderedEbooks(element, course_id) {
    $(element).prop('disabled', true);
    let ebooks_ids_order = [];
    $('#modal_existing_ebook_in_selected_course input[name="course_ebook_hidden_id"]').each(function(index, node) {
        ebooks_ids_order.push([index+1, parseInt(node.value)]);
    });

    $("#modal_existing_ebook_in_selected_course .table tr td:first-child").each(function(idx, node) {
        $(node).fadeOut(400+10*idx, function() {
            $(node).html(idx+1).fadeIn();
        });
    });

    // Submit data to server
    let url = "/wl_admin/packages/e_library_packages";
    let request_ds = {
        'action': 'reorder_course_ebooks',
        'ebooks_ids_order': JSON.stringify(ebooks_ids_order),
        'course_id':course_id
    };
    $.post(url, request_ds, function(response) {
        if(response.status) {
            // Show alert
            alert(response.msg);
            // Update number for rows.
            $("#modal_existing_ebook_in_selected_course .table tr td:first-child").each(function(idx, node) {
                $(node).fadeOut(400+10*idx, function() {
                    $(node).html(idx+1).fadeIn();
                })
            });
            $(element).hide();
            $("#modal_existing_ebook_in_selected_course table td").children().prop('disabled', false);    // enabling input elements inside the table.
            $("#btn_add_ebook_in_existing_course_ebooks_modal_add_new, #btn_reorder_ebooks").show();
            // Added to disable drag and drop functionality from the table.
            $("#modal_existing_ebook_in_selected_course .table tbody").sortable({disabled: true});
            $("#modal_existing_ebook_in_selected_course tr").prop("style", "cursor: default;");
        } else {
            alert(response.msg);
        }
    }).fail(function() {
        alert(false, "Something went wrong !");
    }).always(function(){
        $(element).prop('disabled', false);
    });
}

function getAttachedEbook(element, ebook_id, is_duplicated_ebook){
    // Prevent download if EduGorilla duplicated ebook for clients.
    if (is_duplicated_ebook) return alert("You cannot download the E-Book as it is not owned by you.");
    let url = "/wl_admin/packages/e_library_packages";
    let request_ds = {
        action: 'get_ebook_by_dropbox_id',
        ebook_id: ebook_id
    };

    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let dropbox_file_url = resp.result.data;
            $(element).removeAttr('onclick');
            $(element).parent().wrap(`<a href="${dropbox_file_url}" target="_blank"></a>`);
            window.open(dropbox_file_url, '_blank');
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    })
}

function enableDisableAllowDownloadEbooks(element) {
    let current_status = element.checked;
    if (confirm(`Are you sure you want to ${current_status ? "enable" : "disable"} the feature to download E-Library PDFs from the portal?`)) {
        $(element).prop('disabled', true);
        let url = "/wl_admin/packages/e_library_packages";
        let request_ds = {
            "action": "change_allow_pdf_download_feature_status",
            "status": current_status ? 1 : 0        // Used value 1 for enable and 0 for disable because used the value to directly store in meta_value
        };
        $.post(url, request_ds, function(resp) {
            if (resp.status) {
                generateAlert(true, "Successfully Updated");
            } else {
                generateAlert(false, resp.msg);
                $(element).prop('checked', !current_status);
            }
        }).fail(function() {
            alert("Server side error");
            $(element).prop('checked', !current_status);
        }).always(function() {
            $(element).prop('disabled', false);
        });
    } else {
        $(element).prop('checked', !current_status);
    }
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

function editSelectedEbookDetails(element, ebook_id){
    let ebook_details_node = $(element).parent().parent();
    ebook_details_node.find(`button[name=edit_ebook_details_${ebook_id}]`).hide();
    ebook_details_node.find(`button[name=save_ebook_details_${ebook_id}]`).show();
    ebook_details_node.find(':input[type=file]').show();
    ebook_details_node.find(':input[type=text]').prop('disabled', false);
}

function saveSelectedEbookNewDetails(element, ebook_id, previous_title){
    let ebook_details_node = $(element).parent().parent();
    let ebook_title = ebook_details_node.find(':input[type=text]').val();
    if (!ebook_title.length) {
        alert("Enter ebook title!");
        return false;
    }

    $(element).prop('disabled', true);
    let request_ds = {
        action: 'edit_course_ebook_details',
        ebook_id: ebook_id,
        ebook_title: ebook_title
    };

    let url = "/wl_admin/packages/e_library_packages";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            alert("Successfully updated details!");
        } else {
            ebook_details_node.find(':input[type=text]').val(decodeStringToObject(previous_title))
            alert(resp.msg);
        }
        $(`img[name=new_thumbnail_img_${ebook_id}`).hide();
        $(element).hide();
        ebook_details_node.find(':input[type=file]').hide();
        $(`button[name=edit_ebook_details_${ebook_id}]`).show();
        ebook_details_node.find(':input[type=text]').prop('disabled', true);
    }).fail(function () {
        alert("Server side error");
    }).always(function(){
        $(element).prop('disabled', false);
        $(element).tooltip('hide');
    });
}

function changeEbookStatusToPaidOrFree(element, course_id, ebook_id) {
    $(element).prop('disabled', true);
    let url = "/wl_admin/packages/e_library_packages";
    let request_ds = {
        'action': 'change_ebook_status_paid_or_free',
        'is_free': element.checked ? 1 : 0,
        'course_id': course_id,
        'ebook_id': ebook_id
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
    if (no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
        let pages_with_pagination = getPaginationArrayWithDots(current_selected_page, no_of_pages);
        $.each(pages_with_pagination, function (_, page_value) {
            if (isNaN(page_value)) {
                html_pagiation += `<li class="page-item"><a class="page-link dot-pagination">${page_value}</a></li>`;
            } else {
                html_pagiation += `
                <li onclick="${callback_function_name}(${page_value});" class="page-item ${(current_selected_page == page_value) ? 'active' : ''}">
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

function getNewEbookParentContainerId() {
    /*
    This function returns the ID of the parent container in which new ebooks are getting added. New ebook can be added in 2 cases:
        Case 1: When a new course is getting created and ebook is getting added in that container
        Case 2: When ebook is getting added to an existing courses container.

    The decison of case is made using global variable "NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE".
    This global variable gets set/unset when the function "appendEbookUploadHTML()" is getting called, because this function acts as the
    entry point for added nbew ebooks to any (new/existing) course.
    */
    if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        return 'add_ebook_in_existing_course_ebooks_modal';
    } else {
        return 'create_ebook_course_step_2';
    }
}

function getNewlyAddedEbookIdentifierClass() {
    /*
    This function returns the "class" identifier of the container having the newly added ebooks. New ebook can be added in 2 cases:
        Case 1: When a new course is getting created and ebook is getting added in that container
        Case 2: When ebook is getting added to an existing courses container.

    The decison of case is made using global variable "NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE".
    This global variable gets set/unset when the function "appendEbookUploadHTML()" is getting called, because this function acts as the
    entry point for added new ebooks to any (new/existing) course.
    */
    if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        return 'existing_ebook_row_in_ebook_modal';
    } else {
        return 'new_course_ebook_callout';
    }
}

function updateProgressBarWidth(width_percentage) {
    if (width_percentage >= 1) {
        // The default width is set to 1% for progress bar. Hence we shoudn't be setting any width less than that.
        document.getElementById("progress_bar").style.width = width_percentage + "%";
    }
}

function uploadFileToDropBox(ebook_file_object, ebook_title, callback = null) {
    function updateEgServerOfDropboxUploadSuccess(dropbox_ebook_file_path, dropbox_ebook_file_id) {
        let url = "/wl_admin/packages/e_library_packages"
        let request_ds = {
            action: 'finalize_temp_uploaded_ebook',
            ebook_title: ebook_title,
            dropbox_ebook_file_path: dropbox_ebook_file_path,
            dropbox_ebook_file_id: dropbox_ebook_file_id
        };
        $.post(url, request_ds, function (resp) {
            if (resp.status) {
                let ebook_id = resp.result.data.ebook_id;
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
                                callback(ebook_id);
                            }
                            $("#modal_new_ebook_upload").modal("hide");
                        }, 5000);
                    });
                }, 1850);
            } else {
                alert(resp.msg);
            }
        }).fail(function () {
            alert("Server side error");
        });
    }

    // Update modal HTML and show it
    let html = `
        <h2 style="margin-top: 0; color: #4e3f3f;">Uploading file. Please wait!</h2>
        <div class="mt-4 mb-4" id="progress_bar_area">
            <div id="progress_bar"></div>
        </div>`;
    $("#overall_file_upload_progress_area").html(html);
    $("#modal_new_ebook_upload").modal("show");

    // Initialize dropbox service. This code is taken from the official dropbox JS SDK documentation: https://github.com/dropbox/dropbox-sdk-js/blob/main/examples/javascript/upload/index.html
    let dropbox_ebook_file_path = `/${TEMP_DROPBOX_UPLOAD_CONFIG.media_dump_path}/${Date.now()} - ${ebook_file_object.name}`;
    let dbx = new Dropbox.Dropbox({ accessToken: TEMP_DROPBOX_UPLOAD_CONFIG.dropbox_access_token });

    // Initialize ebook file upload
    const UPLOAD_FILE_SIZE_LIMIT = 10 * 1024 * 1024;
    if (ebook_file_object.size < UPLOAD_FILE_SIZE_LIMIT) {
        // File is smaller than 10 Mb - use filesUpload API
        updateProgressBarWidth(50);
        dbx.filesUpload({ path: dropbox_ebook_file_path, contents: ebook_file_object })
            .then(function (response) {
                updateProgressBarWidth(100);
                updateEgServerOfDropboxUploadSuccess(dropbox_ebook_file_path, response.result.id);
            }).catch(function (error) {
                alert("Error uploading file");
            });
    } else {
        // File is bigger than 10 MB - use filesUploadSession API
        const max_blob = 4 * 1024 * 1024; // 4MB - Dropbox JavaScript API suggested max file / chunk size and also suggested by dropbox support team.
        let work_items = [], offset = 0;
        while (offset < ebook_file_object.size) {
            let chunk_size = Math.min(max_blob, ebook_file_object.size - offset);
            work_items.push(ebook_file_object.slice(offset, offset + chunk_size));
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
                    return dbx.filesUploadSessionAppendV2({ cursor: cursor, close: false, contents: blob }).then(() => session_id);
                });
            } else {
                // Last chunk of data, close session
                return acc.then(function (session_id) {
                    updateProgressBarWidth(100);
                    let cursor = { session_id: session_id, offset: ebook_file_object.size - blob.size };
                    let commit = { path: dropbox_ebook_file_path, mode: 'add', autorename: true, mute: false };
                    return dbx.filesUploadSessionFinish({ cursor: cursor, commit: commit, contents: blob });
                });
            }
        }, Promise.resolve());

        task.then(function (response) {
            updateEgServerOfDropboxUploadSuccess(dropbox_ebook_file_path, response.result.id);
        }).catch(function (error) {
            alert("Error uploading file");
        });
    }
    return false;
}


function updateTempDropBoxConfigVariable(callback) {
    let url = "/wl_admin/packages/e_library_packages"
    let request_ds = {
        action: 'get_temp_dropbox_upload_config'
    };
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            TEMP_DROPBOX_UPLOAD_CONFIG = {
                'dropbox_access_token': resp["result"]["data"]["dropbox_access_token"],
                'media_dump_path': resp["result"]["data"]["media_dump_path"]
            };
            callback();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function copyELibraryCourseShareURL(course_id, ebook_file_id=null, exam_url=null) {
    $(`#tr_existing_course_id_${course_id}`).find(".ebook_share_link").tooltip("hide");
    if (ebook_file_id !== null) {
        ebook_file_id = decodeStringToObject(ebook_file_id)
        let data = {
        'act_code': 12,
        'act_data': [course_id, ebook_file_id],
        'exam_url': $(`#tr_existing_course_id_${course_id} a#course_exam_name`).attr('href')
    };
    let share_url = window.origin + `/static/media/appx_dl.html?digest=${btoa(JSON.stringify(data))}`;
    navigator.clipboard.writeText(share_url);
    generateAlert(true, 'E-Book share URL copied to clipboard.');
    } else {
        let data = {
            'act_code': 11,
            'act_data': course_id,
            'exam_url': exam_url            // exam_url used to open e_library in L2 page for web
        };
        let share_url = window.origin + `/static/media/appx_dl.html?digest=${btoa(JSON.stringify(data))}`;
        navigator.clipboard.writeText(share_url);
        generateAlert(true, 'Course share URL copied to clipboard.');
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
        EBOOK_DEFAULT_HIGHLIGHTS.forEach(hightlight => {
            $('#empty_highlight_alert').before(defalut_highlight_html.replace('value=""', 'value="' + hightlight + '"'));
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
            EBOOK_DEFAULT_HIGHLIGHTS.forEach(highlight => {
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
            EBOOK_DEFAULT_HIGHLIGHTS.forEach(hightlight => {
                default_html += getHighlightsHtml(hightlight);
            });
            $('#custom_highlights').html(default_html);
        }
    }
}

function addCustomHighlights(editing = false) {
    let highlight_class = editing ? 'edit_course_highlight' : 'course_highlight';
    let alert_selector = editing ? '#edit_empty_highlight_alert' : '#empty_highlight_alert';
    let input_name = editing ? 'edit_custom_highlights' : 'custom_highlights';

    let empty_highlight = false;
    $(`.${highlight_class}`).each(function () {
        if (!$(this).find('input').val().trim()) {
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


//############################## EVENT LISTENER FUNCTIONS #############################################

// Attach event listener to get existing ebooks when modal is getting opened/closed
$('#modal_add_ebook_from_gallery').on('show.bs.modal', function (e) {
    setTimeout(() => {
        if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_ebook_in_selected_course").modal("hide");
    }
    resetSearchGalleryEbookFilters(true, $("#modal_add_video_from_gallery .modal-body").data('course_id'));
    }, 100)
});
$('#modal_add_ebook_from_gallery').on('hide.bs.modal', function (e) {
    if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_ebook_in_selected_course").modal("show");
    }
});

// Attach event listener to hide/show existing ebook modal when then new vidoe upload modal is getting opened/closed
$('#modal_new_ebook_upload').on('show.bs.modal', function (e) {
    if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_ebook_in_selected_course").modal("hide");
    }
});
$('#modal_new_ebook_upload').on('hide.bs.modal', function (e) {
    if (NEW_EBOOK_GETTING_ADDED_TO_EXISTING_COURSE) {
        $("#modal_existing_ebook_in_selected_course").modal("show");
    }
});
// On page load, auto scroll it to top.
$("html, body").animate({ scrollTop: 0 }, "slow");
// Filter coursers on "enter" keypress by selecting Existing ebook Courses modal search
$('.filter_courses').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        updateExistingCoursesCard(1);           // Call the custom filter handler
        e.preventDefault();                     // Prevent default behaviour
        return false;
    }
});