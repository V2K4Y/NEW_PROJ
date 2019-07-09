"use strict";

window.onload = init();

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L0");
}

function createCurrentAffair() {
    // Create current Affairs

    function changeSelectToEditableSelect(id, message) {
        // Make select box editable
        $(`#${id}`).select2({
            placeholder: message,
            allowClear: true,
        });
    }

    if(!isPageDataFormValid()) {
        return;
    }
    var l0_name = $('#L0').find('option:selected').text();
    var html_header = `<i class="fa fa-align-justify"></i><strong>${l0_name}</strong>`;
    $('#create_current_affairs .card-header').html(html_header);
    var html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
            <div class="form-group row mt-2" style="display: none">
                <label class="col-md-3 col-form-label"> ID :</label>
                <div class="col-md-9">  
                    <input id="current_affair_id" type="text" name="current_affair_id">
                </div>
            </div>
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">Title :</label>
                <div class="col-md-9">  
                    <input class="form-control title" id="current_affair_title" type="text" name="current_affair_title" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Tags :</label>
                <div class="col-md-9">
                    <div>
                        <select class="form-control" id='l1_tag' name='l1_tag' onchange="update_L2_TagDropdown(this.value);" required>
                        </select>
                    </div>
                    <br>
                    <div>
                        <select class="form-control" multiple id='l2_tag' name='l2_tag' required>
                        </select>
                    </div>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label" for="text-input">Image :</label>
                <div class="col-md-2 text-center">
                    <input type="file" name="current_affair_img" onchange="showAddedImage(this);" required>
                    <!-- Sample display of image -->
                    <div class="image_hover_container text-center" id="sample_image_container" style="display: none;">
                        <img class="img-fluid" src="" style="max-height: 12em; max-width: 12em; padding: 0.2em">
                        <div>
                            <button class="btn btn-sm btn-warning" type="button" onclick="changeExistingImage()">Change</button>
                        </div>
                    </div>
                </div>
                <!-- Old file. Its value gets updated, when offer gets edited. -->
                <input type="text" name="old_image" value="" style="display: none">
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Description :</label>
                <div class="col-md-9">
                    <div class="textbox_heading">
                        <button class="btn btn-sm btn-primary" id="toggle_editor" type="button" onclick="toggleEditor();">Toggle to HTML</button>
                    </div>
                    <textarea id="current_affair_desc" name="current_affair_desc" required>
                    </textarea>
                    <div class="small text-muted">Supports HTML tags</div>
                </div>
            </div>
        </div>`;
    $('#current_affair_form').append(html);
    update_L1_TagDropdown();                                                // update L1 tag dropdown
    init_trumbowyg(['#current_affair_desc']);                               // Initialize trumbowyg
    changeSelectToEditableSelect('l1_tag', 'Select L1 Tag');                // Make L1-tag dropdown editable
    changeSelectToEditableSelect('l2_tag', 'Select L2 Tag');                // Make L2-tag dropdown editable
}

function submitCurrentAffairs() {
    // Submit created or edited current affairs

    // Ensure form validation
    if (!isPageDataFormValid()) {
        return;
    }
    var l0_id = $("#L0").val();
    // #########################################################################
    // Fill basic form elements
    var formData = new FormData($('#current_affair_form').parent()[0]);

    // #########################################################################
    // Append `l0_id` in POST form data.
    formData.append('l0_id', l0_id);
    formData.append('img_src', $(`#sample_image_container img`).prop('src'));
    // #########################################################################
    // Submit data
    var url = `/wl_admin/customize_website/current_affairs`;
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            // Generate Alert
            if(resp.status) {
                generateAlert(true, "Saved successfully");
                $("#create_current_affairs .back").click();                     // if submitted successfully, go to create Current Affair home page
            } else {
                generateAlert(false, resp.msg);
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        }
    });
}

// ####################### UTILITY FUNCTIONS ##################################
function buttonBackClick() {
    $("#create_current_affairs").hide();
    $("#taxonomy_band").show();
}

function showCurrentAffair() {
    // Show current affair card
    // Card will show up while creating new current affair
    $("#taxonomy_band").hide();
    $("#create_current_affairs").show();
    $("#current_affair_form").html('');
    createCurrentAffair();
}

function reset_L1_Dropdown(el) {
    // Reset L1 and L2 tag dropdown if any change occur in L0 dropdown
    Order($(el)[0].value, 'qs_L0');
    update_L1_TagDropdown();
    $("#l2_tag").html('');
}

function update_L1_TagDropdown() {
    // In order to update L1 dropdown dynamically, first all L1 options are stored
    // in an hidden select box. Then that select box will be used as a reference to update
    // other dropdown whenever they come into existence.
    var options = `<option></option>${$('#L1')[0].innerHTML}`;
    $(`#l1_tag`).html(options);
}

function update_L2_TagDropdown(l1_id) {
    // Same as 1 but instead of storing tags in hidden dropdown,
    // an api will be called to update L1 tag dropdown
    var url = "/admin/updateAjaxL2?L1_id=" + l1_id;
    var html = '';
    $.getJSON(url, function(resp) {
        $.each(resp, function(_, node) {
            html += `<option value="${node[0]}">${node[1]}</option>`;
        });
        $(`#l2_tag`).html(html);
    });
}

function changeExistingImage() {
    $(`#sample_image_container img`).prop('src', '');                   // Clean the "src" for "img"
    $(`#sample_image_container`).hide();                                // Hide the sample image container
    $(`input[name='current_affair_img'`).val('');                       // Clear the existing value due to previous upload
    $(`input[name='old_image'`).val('');                                // Clear old image that might have a stored value, if offer was getting edited
    $(`input[name='current_affair_img'`).prop("disabled", false);       // Enable in-case it got disabled when editing offer was being done, and it got disabled by "edit_case_callback"
    $(`input[name='current_affair_img'`).fadeIn();                      // Show the file upload 
}

function showAddedImage(input) {
    // On image upload shows a live display of it
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            $(`#sample_image_container img`).attr( 'src', e.target.result);
            $(input).fadeOut(200);
            $(`#sample_image_container`).fadeIn(200);
        }
        reader.readAsDataURL(file);
    }
}

function toggleEditor() {
    // Toggle between HTML & WYSIWYG modes
    $('#current_affair_desc').trumbowyg('toggle');
    $('#toggle_editor').text(($('#toggle_editor').text().trim() == 'Toggle to HTML'? 'Toggle to Editor': 'Toggle to HTML'));
}

function isPageDataFormValid() {
    // Checks whether the page editing layout form fields are valid
    var form_handle = $('#current_affair_form').parent();
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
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
    $(".egAlertTop").fadeIn(700).delay(6000).fadeOut();
}