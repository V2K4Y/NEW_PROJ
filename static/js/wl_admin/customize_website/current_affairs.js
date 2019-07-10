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
    updateL0("L0");                                                                     // Update L0 Dropdown
    init_trumbowyg(['#current_affair_desc']);                                           // Initialize trumbowyg
    changeSelectToEditableSelect('l1_tag', 'Select L1 Tag');                            // Make L1-tag dropdown editable
    changeSelectToEditableSelect('l2_tag', 'Select L2 Tag');                            // Make L2-tag dropdown editable
    populateL2TagSearchDropdown();                                                      // Populate L2-tag Search dropdown
    getExistingCurrentAffairs();                                                        // Render all existing current affair
}

function createCurrentAffair(title=null, l2_tags=null, desc=null, img=null, current_affair_id=null) {
    // Create current Affairs
    var l0_name = $('#L0').find('option:selected').text();
    $('#create_current_affairs .card-header strong').html(l0_name);
    update_L1_TagDropdown();                                                            // update L1 tag dropdown

    $("#taxonomy_band").hide();
    $("#show_existing_current_affairs").hide();

    // Update Current Affair fields if editing is being done
    if(current_affair_id)  $('#current_affair_id').val(current_affair_id);              // update current_affair_id
    if(title) $('#current_affair_title').val(title);                                    // update current_affair_title
    if(desc) $('#current_affair_desc').trumbowyg('html', desc);                         // update current_affair_description
    if(l2_tags) update_L2_TagDropdown(null, l2_tags);                                   // update l2-tag dropdown
    $("#create_current_affairs").fadeIn(400);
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
    var formData = new FormData($('#create_current_affairs form')[0]);

    // #########################################################################
    // Append `l0_id` in POST form data.
    formData.append('l0_id', l0_id);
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

function getExistingCurrentAffairs() {
    // Render all created current affairs on the table
    $("#show_existing_current_affairs").show();
    var args = ["action=get_current_affairs"];
    var title = $("#search_title").val();
    var tag_id = $("#select_tag").val();
    if(title != null && title.trim() != '') {
        args.push("title="+title);
    }
    if(tag_id != null) {
        args.push("tag_id="+tag_id);
    }
    args = args.join('&');
    var url = `/wl_admin/customize_website/current_affairs?${args}`;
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
                            <div>${localDatetimeString(node[3])}</div>
                            <div class="small text-muted">${getTimeDifferenceFromCurrentTime(node[3])}</div>
                        </td>
                        <td class="align-middle">
                            <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" value="1" onclick="editCurrentAffairs('${node[0]}')">Show / Edit</button>
                        </td>
                    </tr>`;
            });
            html = `
                <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Title</th>
                            <th class="align-middle">Tags</th>
                            <th class="align-middle">Date</th>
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
    var url = `/wl_admin/customize_website/current_affairs?action=edit_current_affair&current_affair_id=${current_affair_id}`;
    $.getJSON(url, function(resp) {
        if(resp.status) {
            var data = resp.result.data[0];
            var title = data[0];
            var l0_id = data[1];
            var content = JSON.parse(data[2]);
            var desc = content[0];
            var img = content[1];
            var l2_tags_id = data[3];
            var l2_tags_name = data[4];
            
            var l2_tags = {
                'l2_tags_id': l2_tags_id,
                'l2_tags_name': l2_tags_name,
            };

            // trigger onchange event on l0 so that l1_tags get filled
            $("#L0").val(l0_id).trigger('change');
            createCurrentAffair(title, l2_tags, desc, img, current_affair_id);
        }
    });
}

function populateL2TagSearchDropdown() {
    // populate select tag dropdown with l2 tags
    var url = `/wl_admin/customize_website/current_affairs?action=get_l2_tags_for_search`;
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

function resetSearchFields() {
    // If reset button is pressed then all search fields should be reset
    $("#select_tag")[0].selectedIndex = -1;
    $("#search_title").val("");
    getExistingCurrentAffairs();
}

// ####################### UTILITY FUNCTIONS ##################################
function buttonBackClick() {
    $("#create_current_affairs").hide();
    $("#taxonomy_band").fadeIn(400);
    $("#show_existing_current_affairs").fadeIn(400);

    // Clear all fields in current affair form
    $('#l1_tag').html('');
    $('#l2_tag').html('');
    $('#current_affair_title').val('');
    $('#current_affair_id').val('');
    $('#current_affair_desc').trumbowyg('html', '');
    changeExistingImage();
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
        $.each(l2_tags['l2_tags_id'], function(idx, value) {
            var l2_id = value;
            var l2_name = l2_tags['l2_tags_name'][idx];
            html += `<option value="${l2_id}" selected>${l2_name}</option>`;
        });
        $(`#l2_tag`).append(html);
    }
}


function changeExistingImage() {
    $(`#sample_image_container img`).prop('src', '');                   // Clean the "src" for "img"
    $(`#sample_image_container`).hide();                                // Hide the sample image container
    $(`input[name='current_affair_img'`).val('');                       // Clear the existing value due to previous upload
    $(`input[name='old_image'`).val('');                                // Clear old image that might have a stored value, if current affair was getting edited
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
    var form_handle = $('#create_current_affairs form');
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    return true;
}

function changeSelectToEditableSelect(id, message) {
    // Make select dropdown editable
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