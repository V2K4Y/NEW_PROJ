"use strict";

var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;

window.onload = init();

function init() {
    $('.card_001').fadeIn(500);
    $("#show_existing_current_affairs").fadeIn(500);

    updateL0("L0");                                                 // Update L0 Dropdown
    initializeTrumbowygCleanHtmlPlugin();                           // Intialize Trumbowyg plugin
    init_trumbowyg(['#current_affair_desc']);                       // Initialize trumbowyg
    initializeSelect2Dropdpwn('l1_tag', 'Select Level 1  Tag');     // Make L1-tag dropdown editable
    initializeSelect2Dropdpwn('l2_tag', 'Select Level 2 Tags');     // Make L2-tags dropdown editables
    getExistingCurrentAffairs();                                    // Render all existing current affair
}

function createCurrentAffairLayout(existing_current_affair_ds=null) {
    // Check taxonomy band validity
    var form_handle = $('#taxonomy_band form')
    if(!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }

    $("#taxonomy_band").hide();                                     // Hide taxonomy band card
    $("#show_existing_current_affairs").hide();                     // Hide existing current affair card

    var l0_name = $('#L0').find('option:selected').text();          // Get the selecetd L0 name
    $('#create_current_affairs .card-header strong').html(l0_name); // Update the card heading
    update_L1_TagDropdown();                                        // Update L1 tag dropdown based on the choosen L0

    $('#l2_tag').html('');                                          // Empty L2 tags. It will get updated by "update_L2_TagDropdown()" in case of edit and we will be safe in case of new creation as well
    
    // Below logic is written such that if its getting edited, old layout elements data will get updated,
    // and in case of new current affair layout old filled will get cleaned.
    var edit_current_affair_id='', title='', description = '', image_url = '';
    if(existing_current_affair_ds) {
        title = existing_current_affair_ds['title'];
        edit_current_affair_id = existing_current_affair_ds['id'];
        description = existing_current_affair_ds['desc'];
        image_url = existing_current_affair_ds['img'];
        update_L2_TagDropdown(null, existing_current_affair_ds['l2_tags']); 
    }
    changeExistingImage(image_url);                                                                     // This will make the preview ready, or show image required to be uploaded
    $('#create_current_affairs input[name="edit_current_affair_id"]').val(edit_current_affair_id);      // This will help the server to distinguis edit / insert behaviour
    $('#current_affair_title').val(title);                          // Empty / Update title
    $('#current_affair_desc').trumbowyg('html', description);       // Empty / Update description
    $("#create_current_affairs").fadeIn(400, function() {           // Make layout visible
        // Somehow the second Select2 dropdwon is not showing the placeholder text due to "width: 0" style getting attached.
        // Until its not known precisely we are setting it explicitly
        $('input.select2-search__field').css('width' ,'100%');
    });
}

function getExistingCurrentAffairs() {
    // Render all created current affairs on the table
    var url = `/wl_admin/customize_website/current_affairs?action=get_existing_current_affairs`;
    $.getJSON(url, function (response) {
        if(response.status) {
            var data = response.result.data;
            var html = '';
            if(data.length) {
                $.each(data, function(idx, node) {
                    var tags_html = '';
                    $.each(node[2], function(_, tag) {
                        tags_html += ` <button class="btn btn-sm btn-pill btn-light mt-1">${tag}</button> `;
                    });
                    // current_affair_#{node[i]} is used to delete row if current affair gets deleted
                    html += `
                        <tr id="current_affair_${node[0]}">
                            <td>${idx+1}</td>
                            <td style="min-width: 14em;">${node[1]}</td>
                            <td style="max-width: 14em;">${tags_html}</td>
                            <td style="min-width: 10em;">
                                <div>${localDatetimeString(node[3])}</div>
                                <div class="small text-muted">${getTimeDifferenceFromCurrentTime(node[3])}</div>
                            </td>
                            <td>
                                <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" value="1" onclick="editCurrentAffairs('${node[0]}')">Edit</button>
                                <button class="btn btn-sm btn-danger animated fadeIn mt-1" type="button" value="2" onclick="showConfirmModal(${node[0]}, '${node[1]}')">Delete</button>
                            </td>
                        </tr>`;
                });
                html = `
                    <table class="table table-responsive-sm table-bordered mb-0 text-center">
                        <thead class="thead-light">
                            <tr>
                                <th>#</th>
                                <th>Title</th>
                                <th>Tags</th>
                                <th>Date</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>${html}</tbody>
                    </table>`;
                $("#current_affairs_table").html(html);
                $('.no_data').hide();
                $("#current_affairs_table").fadeIn();
            } else {
                updateNoActivityHTML();
            }
            $("#show_existing_current_affairs").fadeIn();
        }
    });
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

    // Removing 'font-size: 0.875rem;' from inline css which is inserted by trumbowyg while editing
    var font_issue_cleaned = $("#current_affair_desc").val().replace(/<(.*?)style="(.*?)font-size: 0\.875rem;(.*?)">/g, '<$1style="$2$3">');
    $("#current_affair_desc").val(font_issue_cleaned);
    // #########################################################################
    var formData = new FormData($('#create_current_affairs form')[0]);
    // #########################################################################
    // Append `l0_id` in POST form data.
    formData.append('l0_id', l0_id);
    // #########################################################################
    // Submit data
    var url = `/wl_admin/customize_website/current_affairs?action=insert_or_update_current_affair`;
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

function editCurrentAffairs(current_affair_id) {
    // Obtain current affair data by ID and form DS that will be consumed by "createCurrentAffairLayout()"
    var url = `/wl_admin/customize_website/current_affairs?action=get_current_affair_by_id&current_affair_id=${current_affair_id}`;
    $.getJSON(url, function(resp) {
        if(resp.status) {
            var data = resp.result.data[0];
            var content = JSON.parse(data[2]);
            var l0_id = data[1];
            var data = {
                'id': current_affair_id,
                'title': data[0],
                'desc': content[0],
                'img': content[1],
                'l2_tags': {
                    'l2_tags_id': data[3],
                    'l2_tags_name': data[4],
                },
            }
            $("#L0").val(l0_id).trigger('change');      // Set the L0 id and trigger on change event so that the L1 dropdown can be updated automatically
            createCurrentAffairLayout(data);            // Create the layout by passing the formed DS
        }
    });
}

function deleteCurrentAffairs() {
    $("#deletebtn").attr('disabled', true);
    $("#deletebtn").css('cursor', 'not-allowed');
    var url = `/wl_admin/customize_website/current_affairs?action=delete_current_affair_by_id`;
    var delete_current_affair_id = $(".modal input").val();
    var request_ds = { 'delete_current_affair_id': delete_current_affair_id };
    $.post(url, request_ds, function(resp) {
        $('#dangerModal').modal("hide");                                                                          // Hide modal
        $("#deletebtn").attr('disabled', false);                                                                  // Enable deltebtn
        $("#deletebtn").css('cursor', 'default');                                                                 // Change to default cursor
        if(resp.status) {
            generateAlert(true, 'Deleted Successfully');
            $(`#current_affair_${delete_current_affair_id}`).remove();                                                   // Remove corresponding row from the table
            if($('#current_affairs_table table tr').length == 1) {                                                // Show No activity if all current affair gets deleted
                updateNoActivityHTML();
            }
        } else {
            generateAlert(false, 'Something went wrong');
        }
    });
}

function changeExistingImage(img_url='') {
    /*
    This function can be called in 2 situations:
        1. When a user goes to edit a current affair and old uploaded image has to be shown as preview. In this case "img_url" has a value.
            • Old uploaded input file should be cleared and be hidden
            • Update old image URL hidden input tag (this tag helps the server in edit cases when the image is unchanged)
            • Update sample image preview "src" with correct image URL obtained by API and make its container visible
            • Required attribute should be removed from input file tag (Otherwise we won't be able to submit without changing the file)

        2. When an image is changed after getting uploaded in the same form. In this case "img_url" is empty string.
            • Old uploaded input file data should be cleared and made visible
            • Clear the old image URL hidden input tag (this tag helps the server in edit cases when the image is unchanged)
            • Clear sample image preview "src" and hide its container
            • Required should be added in input file tag
    */
    $(`input[name='current_affair_img'`).val('');                       // Clear the existing value due to previous upload
    $(`input[name='old_image_url'`).val(img_url);                       // Clear / Update old image URL (this tag helps the server in edit cases when the image is unchanged)
    $(`#sample_image_container img`).prop('src', img_url);              // Clean / Updaye the "src" for preview image
    if(img_url) {
        $(`#sample_image_container`).fadeIn();                          // Show the sample image container if img path exist
        $(`input[name='current_affair_img'`).hide();                    // Hide the input file tag
        $(`input[name='current_affair_img'`).removeAttr("required");    // Remove required attribute
    } else {
        $(`#sample_image_container`).hide();                            // Hide the sample image container
        $(`input[name='current_affair_img'`).fadeIn();                  // Show the file upload tag
        $(`input[name='current_affair_img'`).attr("required", true);    // Add the required attribute
    }
}

function buttonBackClick() {
    $("#create_current_affairs").hide();
    $("#taxonomy_band").fadeIn();
    getExistingCurrentAffairs();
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

// ####################### UTILITY FUNCTIONS ##################################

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
    var options = $('#L1').html();
    $(`#l1_tag`).html(options);
    $("#l1_tag")[0].selectedIndex = -1;
}

function update_L2_TagDropdown(l1_id=null, l2_tags=null) {
    // Same as 1 but instead of storing tags in hidden dropdown,
    // an api will be called to update L1 tag dropdown
    var html = '';
    if(l1_id) {
        var url = "/admin/updateAjaxL2?L1_id=" + l1_id;
        $.getJSON(url, function(resp) {
            $.each(resp, function(_, node) {
                if($(`#l2_tag option[value='${node[0]}']`).length == 0) {
                    // Add option only if it does not exist already in select dropdown
                    html += `<option value="${node[0]}">${node[1]}</option>`;
                }
            });
            $(`#l2_tag`).append(html);
        });
    } else if(l2_tags) {
        // update l2-tags dropdown with l2_tag list if current affair is being edited
        $.each(l2_tags['l2_tags_id'], function(idx, value) {
            var l2_id = value;
            var l2_name = l2_tags['l2_tags_name'][idx];
            html += `<option value="${l2_id}" selected>${l2_name}</option>`;
        });
        $(`#l2_tag`).append(html);
    }
}

function isPageDataFormValid() {
    // Checks whether the page editing layout form fields are valid
    var form_handle = $('#create_current_affairs form');
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    return true;
}

function updateNoActivityHTML() {
    var html = `
        <div class="text-center">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">No Activity</div>
        </div>`;
    $('.no_data').html(html);
    $('#current_affairs_table').hide();
    $('.no_data').fadeIn();
}

function showConfirmModal(current_affair_id, name) {
    $('#dangerModal').modal("show");
    $('.current_affair_modal_title_name').html(name);
    $('.modal input').val(current_affair_id);
}

function toggleEditor() {
    // Toggle between HTML & WYSIWYG modes
    $('#current_affair_desc').trumbowyg('toggle');
    $('#toggle_editor').text(($('#toggle_editor').text().trim() == 'Toggle to HTML'? 'Toggle to Editor': 'Toggle to HTML'));
}

function initializeSelect2Dropdpwn(id, message) {
    // Initalize select2 dropdown
    $(`#${id}`).select2({
        placeholder: message,
        allowClear: true,
        width: '100%',
    });
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");

    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
    }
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

function removeInlineCssFromTextOnPasteEvent(el) {
    // Remove inline css from text-editor when paste event occur on text-editor. Text editor will be enabled when 'toggle to editor' will be clicked
    var pasted_text = el.clipboardData.getData('text');
    var style_issue_cleaned = cleanHtml(pasted_text);
    document.execCommand('insertText', false, style_issue_cleaned);
    el.preventDefault();
}

function cleanHtml(html) {
    // Remove inline css from text-editor when paste event occur on trumbowyg editor. 
    // Trumbowyg editor will be enabled if 'toggle to html' will be clicked. Initially editor will be trumbowyg editor
    // trumbowyg editor provides a way to do the same but to use its option, we need to define a font size in CSS.
    // For more info check https://alex-d.github.io/Trumbowyg/documentation/#remove-format-pasted
    html = html.replace(/<(.+?)style="(.|\s)*?"(.*?)>/g, '<$1$3>');
    // Make table responsive by adding 'table-responsive' class in parent <div> tag
    html = html.replace(/<table(.*?)>((.|\s)*?)<\/table>/, '<div class="table-responsive"><table$1>$2</table></div>');
    return html;
}

function initializeTrumbowygCleanHtmlPlugin() {
    // trumbowyg plugin to clean html on paste event.
    // this will clean the inserted contents, it does a compare, before and after paste to determine the pasted contents
    $.extend(true, $.trumbowyg, {
        plugins: {
            cleanPaste: {
                init: function (trumbowyg) {
                    trumbowyg.pasteHandlers.push(function () {
                        setTimeout(function () {
                            try {
                                trumbowyg.$ed.html(cleanHtml(trumbowyg.$ed.html()));
                            } catch (c) {
                            }
                        }, 0);
                    });
                }
            }
        }
    });
}