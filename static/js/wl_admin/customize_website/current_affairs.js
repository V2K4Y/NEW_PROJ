"use strict";

window.onload = init()

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L0");
}

function createCurrentAffair() {
    // Create current Affairs
    if(!isPageDataFormValid()) {
        return;
    }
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
                        <select class="form-control l1_tag" id='l1_tag' name='l1_tag' onchange="update_L2_TagDropdown(this.value);" required>
                        </select>
                    </div>
                    <br>
                    <div>
                        <select class="form-control l2_tag" multiple id='l2_tag' name='l2_tag' required>
                        </select>
                    </div>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label" for="text-input">Image :</label>
                <div class="col-md-8">
                    <!-- To show old existing file, or locally selected file yet to be uploaded -->
                    <button class="btn btn-sm btn-warning" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to change image</button>
                    <img class="img-responsive" style="max-height: 80px; max-width: 120px;" />
                    <!-- For new file -->
                    <input type="file" name="current_affair_img" id="current_affair_img" style="display: none" onchange="showAddedImage(this);">
                </div>
                <!-- Old file -->
                <input class="form-control" type="text" name="current_affair_img" id="current_affair_img" style="display: none">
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
    
    /********************* Utility Funcitons ***********************/
    function changeSelectToEditableSelect(id, message) {
        // Make select box editable
        $(`#${id}`).select2({
            placeholder: message,
            allowClear: true,
        });
    }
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
    formData.append('img_src', $("#current_affair_img").val())
    // #########################################################################
    // Submit data
    var url = `/api/v1/current_affairs`;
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
                $("#create_current_affairs .back").click(); // if submitted successfully, go to create Current Affair home page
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

function showCurrentAffair(title = null, l1_tags = null, l2_tags = null, desc = null, img = null, current_affair_id = null) {
    // Show current affair card
    // Card will show up while creating new current affair
    $("#taxonomy_band").hide();
    $("#create_current_affairs").show();
    $("#current_affair_form").html('');
    createCurrentAffair(title, l1_tags, l2_tags, desc, img, current_affair_id);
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

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('img').fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function showAddedImage(input) {
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            var img_handle = $(input).parent().find('img');
            img_handle.attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }

    function imageChangeHandlerImageFileChoosen(input_obj) {
        // When image file has been choosen locally by client
        $(input_obj).fadeOut(200);
        $(input_obj).parent().find('img').fadeIn(200);
        $(input_obj).parent().find('button').fadeIn(1500);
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