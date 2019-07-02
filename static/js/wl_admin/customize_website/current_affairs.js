"use strict";

window.onload = init()

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L0");
    getCurrentAffairs();
    populateSelectTag();
}

function createEditCurrentAffair(title=null, l1_tag=null, l2_tags=null, desc=null, img=null, current_affair_id=null) {
    // Create current Affairs, additionally if data is passed, it will fill the form elements with it 
    // and initialize the trumbowyg editor. Also while filling data, ensure that the existing slides are valid.
    if(!isPageDataFormValid()) {
        return;
    }
    if(l2_tags) {
        l2_tags = l2_tags.join("|");
    }
    var html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
            <div class="form-group row mt-2" style="display: none">
                <label class="col-md-3 col-form-label"> ID :</label>
                <div class="col-md-9">  
                    <input id="current_affair_id" type="text" name="current_affair_id" value="${current_affair_id ? current_affair_id : ""}">
                </div>
            </div>
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">Title :</label>
                <div class="col-md-9">  
                    <input class="form-control title" id="current_affair_title" type="text" name="current_affair_title" value="${title ? title : ""}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Tags :</label>
                <div class="col-md-9">
                    <div>
                        <select class="form-control l1_tag" id='l1_tag' name='l1_tag' onchange="update_L2_TagDropdown(this.value, '${l2_tags}');" required>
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
                    <img class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${img ? img: ""}" />
                    <!-- For new file -->
                    <input type="file" name="current_affair_img" id="current_affair_img" style="display: none" onchange="showAddedImage(this);">
                </div>
                <!-- Old file -->
                <input class="form-control" type="text" name="current_affair_img" id="current_affair_img" value="${img ? img: ""}" style="display: none">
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
    update_L1_TagDropdown();                                        // update L1 tag dropdown
    init_trumbowyg(['#current_affair_desc']);                               // Initialize trumbowyg
    changeSelectToEditableSelect('l1_tag', 'Select L1 Tag');                // Make L1-tag dropdown editable
    changeSelectToEditableSelect('l2_tag', 'Select L2 Tag');                // Make L2-tag dropdown editable
    if(desc) {
        // Inject the content in trumbowyg as well, if explicitly passed
        $(`#current_affair_desc`).trumbowyg('html', desc);
    }
    if(l1_tag) {
        // select l1 tag and trigger onchange event to select all l2_tags
        $("#l1_tag").val(l1_tag).trigger('change');
    }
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

function getCurrentAffairs() {
    // Render all created current affairs on the table
    $("#show_created_current_affairs").show();
    var args = ["action=search"];
    var title = $("#search_title").val();
    var tag_id = $("#select_tag").val();
    if(title != null && title.trim() != '') {
        args.push("title="+title);
    }
    if(tag_id != null) {
        args.push("tag_id="+tag_id);
    }
    args = args.join('&');
    var url = `/api/v1/current_affairs?${args}`;
    $.getJSON(url, function (response) {
        if(response.status) {
            var data = response.result.data;
            var html = '';
            $.each(data, function(idx, node) {
                var tags = '';
                $.each(node[2], function(idx, tag) {
                    tags += tag
                    if(idx < node[2].length - 1) {
                        tags += "<b> : </b>";
                    }
                 });
                html += `
                    <tr>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle">${node[1]}</td>
                        <td class="align-middle">
                            ${tags}
                        </td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" value="1" onclick="editCurrentAffairs('${node[0]}')">Show / Edit</button>
                        </td>
                    </tr>
                `;
            });
            html = `
                <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Title</th>
                            <th class="align-middle">Tags</th>
                            <th class="align-middle">Action</th>
                        </tr>
                    </thead>
                    <tbody> ${html} </tbody>
                </table>`;
            $("#current_affairs_table").html(html);
        }
    });
}

function editCurrentAffairs(current_affair_id) {
    // allow user to edit already created current affair
    var url = `/api/v1/current_affairs?action=edit_current_affair&current_affair_id=${current_affair_id}`;
    $.getJSON(url, function(resp) {
        if(resp.status) {
            var data = resp.result.data[0];
            var title = data[0];
            var l0_id = data[1];
            var content = JSON.parse(data[2]);
            var desc = content['description'];
            var img = content['img'];
            var l2_tags = data[3];

            // trigger onchange event on l0 so that l1_tags get filled
            $("#L0").val(l0_id).trigger('change');
            if(l2_tags) {
                // api call to get l1_id for selected l2_tags
                url = `/api/v1/current_affairs?action=get_l1_id&l2_id=${l2_tags[0]}`;
                $.getJSON(url, function(resp) {
                    var l1_tag = resp.result.data;
                    showCurrentAffair(title, l1_tag, l2_tags, desc, img, current_affair_id);
                });
            }
        }
    });
}

function resetSearchFields() {
    // If reset button is pressed then all search fields should be reset
    $("#select_tag")[0].selectedIndex = -1;
    $("#search_title").val("");
    getCurrentAffairs();
}
// ####################### UTILITY FUNCTIONS ##################################
function buttonBackClick() {
    $("#create_current_affairs").hide();
    $("#taxonomy_band").show();
    $("#show_created_current_affairs").show();
}

function showCurrentAffair(title = null, l1_tags = null, l2_tags = null, desc = null, img = null, current_affair_id = null) {
    // Show current affair card
    // Card will be shown on two event
    // 1.) while editing current affair
    // 2.) while creating new current affair
    $("#taxonomy_band").hide();
    $("#show_created_current_affairs").hide();
    $("#create_current_affairs").show();
    $("#current_affair_form").html('');
    createEditCurrentAffair(title, l1_tags, l2_tags, desc, img, current_affair_id);
}

function populateSelectTag() {
    // populate select tag dropdown with l2 tags
    var url = `/api/v1/current_affairs?action=get_l2_tags`;
    var html = '';
    $.getJSON(url, function(resp) {
        if(resp.status) {
            $.each(resp.result.data, function(_, data) {
                html += `<option value="${data[0]}">${data[1]}</option>`;
            });
            $("#select_tag").html(html);
            $("#select_tag")[0].selectedIndex = -1;
        }
    });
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

function update_L2_TagDropdown(l1_id, l2_tags = null) {
    // Same as 1 but instead of storing tags in hidden dropdown,
    // an api will be called to update L1 tag dropdown
    var url = "/admin/updateAjaxL2?L1_id=" + l1_id;
    var html = '';
    $.getJSON(url, function(resp) {
        $.each(resp, function(_, node) {
            html += `<option value="${node[0]}">${node[1]}</option>`;
        });
        $(`#l2_tag`).html(html);
        // if existing current affair is being edited, show all previous l2_tags
        l2_tags = l2_tags.split("|");
        $("#l2_tag").val(l2_tags);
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