"user strict";
//###################
SLIDE_COUNT = 0;                    // This counter is used to count the number of slides in the L2_Single_page_description
CLIENT_JSON_BASE_FOLDER = null;     // Base JSON folder path will be used to form the full path of the JSON using the L2 id
NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location
//###################
window.onload = init();

function init() {
    $('.card_001').fadeIn(500);     
    updateL0("L2");
    $('.card_001').fadeIn(500);
    listAllExistingL2Desc();
}

function listAllExistingL2Desc() {
    // List all existing L2 Single Description Page added till now
    var html = "";
    var url = "/api/v1/wl_admin/ajax_L2_single_page_description?action=get_l2_single_desc";
    $.getJSON(url, function (resp) {
        // Update the global variable `CLIENT_JSON_BASE_FOLDER`. This will be used to form the full path of JSON
        CLIENT_JSON_BASE_FOLDER = resp.result.data.base_folder;
        if (resp.result.data.l2_info.length) {
            // Separator for l0_name, l1_name & l2_name
            $.each(resp.result.data.l2_info, function (idx, l2_info) {
                html += `
                    <tr>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle" id="l2_location_${l2_info[3]}">${l2_info.slice(0, l2_info.length-1).join(NAME_SEPARATORS)}</td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-primary" type="button" onclick="showL2Description(${l2_info[3]}, '${l2_info[2]}')">Show</button>
                            <button class="btn btn-sm btn-warning" type="button" id="edit_l2_${l2_info[3]}" onclick="prepareInnerEditingCard(${l2_info[3]}, true)">Edit</button>
                        </td>
                    </tr>`;
            });
            html = `
                <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Page Location</th>
                            <th class="align-middle">Action</th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No Exam Info exists.
                    </div>
                </div>`;
        }
        $('#existing_l2_single_desc').html(html);
    });
}

function createNewL2SingleDescription(called_via_modal=false) {
    /*
    Start the process of preparing the inner editing layout for Creating / Editing. This function has 2 tasks:
        1. Ensure that taxonomies are all choosen
        2. Check whether to follow the editing flow. (This happens when the user click on new, but the choosen L2 was already defined)
    
    This significance of variable `called_via_modal` is to distinguish when it is called by modeal, and when called by clicking
    on the create new button.
    When clicked on create new, and L2 description already exists for that user choice, it calls the modal.
    */
    // Task 1
    var taxonomy_valid = true;
    $.each($('.card_001').find('form'), function(_, form) {
        if(!form.checkValidity()) {
            $(form).find(':submit').click();
            taxonomy_valid = false;
            generateAlert(false, "Required fields missing");
            return false;
        }
    });
    if(taxonomy_valid) {
        // Task 2
        var l2_id = $('#L2').val();
        var getting_edited = $(`#edit_l2_${l2_id}`).length != 0;    // Check whether it already exists. In which case follow the edit path
        if(getting_edited) {
            if(called_via_modal) {
                prepareInnerEditingCard(l2_id, getting_edited);
                $('.modal').modal("hide");
            } else {
                // Get modal confirmation first
                $('.modal').modal("show");
            }
        } else {
            // New creation case
            prepareInnerEditingCard(l2_id);
        }
    }
}

function prepareInnerEditingCard(l2_id, getting_edited) {
    // This function can be used for Editing existing L2 as well when new one is getting created
    // This behaviour change gets decided by varibale `getting_edited`.
    // This design allows the logic to be kept in one place rather than getting spread out across the page.
    $('.card_001').hide();
    $('#card_3').hide();
    $('#step_2').fadeIn(1000);
    $('#l2_id_getting_edited').val(l2_id);      // Set the hidden L2 id value. Will be used at form submit
    if(getting_edited) {
        // Editing case
        var json_url = `${CLIENT_JSON_BASE_FOLDER}/${l2_id}.json`;
        var sidebar_title=null, card_title=null, card_desc=null;
        // Switch off browser cache (otherwise old JSON will be referred back)
        $.ajaxSetup({ cache: false });
        $.getJSON(json_url, function(json_data) {
            $.each(json_data, function(idx, desc_block) {
                // Add field
                sidebar_title = desc_block['sidebar_title'];
                card_title = desc_block['card_title'];
                card_desc = desc_block['card_desc'];
                addSlide(sidebar_title, card_title, card_desc);
            });
        });
        // Switch on browser cache (keep deafult state preserved)
        $.ajaxSetup({ cache: false });
    } else {
        // Newly created case. Add a default slide
        addSlide();
    }
    // Update the header of the inner slide heading showing the location
    var l2_location_html = null;
    if(getting_edited) {
        // Obtain hierarchy info from table
        var l2_location_html = $(`#l2_location_${l2_id}`).html();
    } else {
        // Obtain hierarchy info from taxonomy band
        var level_names = ['L0', 'L1', 'L2'].map( function(id) { return $(`#${id} option:selected`).text().trim() });
        var l2_location_html = level_names.join(NAME_SEPARATORS);
    }
    $('#step_2 .card-header').html(l2_location_html);
}

function addSlide(sidebar_title=null, card_title=null, card_desc=null) {
    // Check if the previous slide was completed before adding the new one
    if(SLIDE_COUNT > 0 && !isEditingLayoutFormValid()) {
        return;
    }
    var html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">Side-bar Title :</label>
                <div class="col-md-9">
                    <input class="form-control exam_sidebar_title" type="text" name="exam_sidebar_title_${SLIDE_COUNT}" id="exam_sidebar_title_${SLIDE_COUNT}" value="${sidebar_title ? sidebar_title : ""}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Title :</label>
                <div class="col-md-9">
                    <input class="form-control exam_title" type="text" name="exam_title_${SLIDE_COUNT}" id="exam_title_${SLIDE_COUNT}" value="${card_title ? card_title : ""}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Description :</label>
                <div class="col-md-9">
                    <textarea class="exam_desc" id="exam_desc_${SLIDE_COUNT}" name="exam_desc_${SLIDE_COUNT}" required>
                    </textarea>
                    <div class="help-block text-muted">Supports HTML tags</div>
                </div>
            </div>
            <div class="form-group text-center">
                <button class="delete_field btn btn-sm btn-outline-danger" type="button" id="delete_field_${SLIDE_COUNT}" onclick="deleteSlide(this);">Delete</button>
            </div>
        </div>`;
        $('#editing_layout').append(html);
        init_trumbowyg([`#exam_desc_${SLIDE_COUNT}`]);      // Initialize trumbowyg
    if(card_desc) {
        // Inject the content in trumbowyg as well, if explicitly passed
        $(`#exam_desc_${SLIDE_COUNT}`).trumbowyg('html', card_desc);
    }
    SLIDE_COUNT += 1;       // Increment slide count if all of the above steps are done successfully
}

function deleteSlide(obj) {
    // Deletes the slide choosen by user
    if (SLIDE_COUNT > 1) {
        $(obj).parent().parent().remove();
        SLIDE_COUNT -= 1;
    } else {
        generateAlert(false, "Atleast 1 slide should be there !");
    }
}

function formSubmit() {
    // Ensure form inputs are valid
    if (!isEditingLayoutFormValid()) return;
    // Append 2 keys `slide_count` & `l2_id` in POST form data
    var formData = new FormData($('#editing_layout').parent()[0]);
    formData.append('slide_count', SLIDE_COUNT);
    formData.append('l2_id', $('#l2_id_getting_edited').val());
    // Submit data
    var url = "/api/v1/wl_admin/ajax_L2_single_page_description";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            // Generate Alert
            window.location.href = window.location;
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
    $('#submitModal').modal('hide');
}

function showL2Description(l2_id, l2_name) {
    // When user clicks to show L2 description, then this function gets its URL and opens it in new window
    var url = `/api/v1/wl_admin/ajax_L2_single_page_description?action=get_l2_single_page_url&l2_id=${l2_id}&l2_name=${l2_name}`;
    $.getJSON(url, function(resp) {
        var win = window.open(resp.result.data, '_blank');
        win.focus();
    });
}


// ################################################### UTILITIES ##################################################


function buttonBackClick() {
    SLIDE_COUNT = 0;                            // Reset the slide counter
    $('#editing_layout').html('');              // Empty the editing layout
    $('#step_2').hide();                        // Hide the card container of editing layout
    $('.card_001').fadeIn(1000);                // Show the primary card
    $('#card_3').fadeIn(1000);                  // Show the card listing all L2s
}

function isEditingLayoutFormValid() {
    // Checks whether the editing layout form fields are valid
    if (!$('#editing_layout').parent()[0].checkValidity()) {
        $('#editing_layout').parent().find(':submit').click();
        return false;
    }
    return true;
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