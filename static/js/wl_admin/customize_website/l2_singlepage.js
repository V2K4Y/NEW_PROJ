"use strict";
//###################
var CLIENT_JSON_BASE_FOLDER = null;     // Base JSON folder path will be used to form the full path of the JSON using the L2 id
var NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location
//###################
window.onload = init();

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L2");
    listAllExistingL2Desc();
}

function listAllExistingL2Desc(page_id=1, show_after_update=true) {
    function generateRequestDS() {
        // Generate the datastructure that will be sent to the server as part of POST request of getting L5 for
        let request_ds = {};
        let search_fields = ['exam_name'];
        $.each(search_fields, function(_, field_name) {
            let cleaned_val = ($(`input[name="${field_name}"]`).val() || '').trim();
            if(!cleaned_val) {
                // empty should always be null
                cleaned_val = null;
            }
            request_ds[field_name] = cleaned_val;
        });
        return request_ds;
    }

    var url = `/api/v1/wl_admin/ajax_L2_single_page_description?action=get_l2_single_desc&page=${page_id}`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    $.getJSON(url, request_ds, function (resp) {
        // Update the global variable `CLIENT_JSON_BASE_FOLDER`. This will be used to form the full path of JSON
        CLIENT_JSON_BASE_FOLDER = resp.result.data.base_folder;
        let json_data_for_table = resp.result.data; 

        if (show_after_update) {
            let html_table ="";
            if (json_data_for_table['l2_info'].length) {
                html_table = generateL2DescTableHTML(json_data_for_table['l2_info'], page_id)
            }else {
                noDataAction();
            }
            $('#card_3').fadeIn(500);
            $('#existing_l2_single_desc').html(html_table);
            updatePaginationFooter(page_id, json_data_for_table['count']);
        }
    });
}
    function generateL2DescTableHTML(filter_data, current_page) {
        let html = "";
        let search_keyword = ($(`input[name="exam_name"]`).val() || '').trim().toLowerCase();           // We turn it to lower case for case-insensitive highlighting
        function serachKeyHighlighter(full_name) {
            // This function highlights the "search_keyword" in the "full_name" via HTML syntax in case in-sensitive way.
            // And if there was no "search_keyword" it returns the original "full_name".
            if(search_keyword) {
                let start_index = full_name.toLowerCase().indexOf(search_keyword);                                  // We turn it to lower case for case-insensitive highlighting
                if (start_index != -1) {
                    return full_name.substring(0, start_index) + 
                            `<span style="background-color: #fbe54e;">${full_name.substring(start_index, start_index + search_keyword.length)}</span>` +
                            full_name.substring(start_index + search_keyword.length, full_name.length);
                }
            }
            return full_name;
        }
        // Separator for l0_name, l1_name & l2_name
        $.each(filter_data, function (idx, l2_info) {
            html += `
                <tr>
                    <td class="align-middle">${idx+1 + (current_page - 1) * 20}</td>
                    <td class="align-middle" id="l2_location_${l2_info[3]}">${l2_info.slice(0, l2_info.length-1).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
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
        return html;    
    } 
          
function updatePaginationFooter(page_id, data_count) {
    if(data_count == 0) {
        noDataAction();
        $('.pagination_footer').hide();             // Hide pagination footer
        return;
    }

    var no_of_pages = Math.ceil(data_count / 20);
    if(no_of_pages == 1) {
        $('.pagination_footer').hide();             // If there is only one page data then don't show pagination
        return;
    }

    var html_footer = "";
    var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
    $.each(pages_with_pagination, function(_, data){
        if(isNaN(data)) {
            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
        } else {
            html_footer += `
                <li onclick="listAllExistingL2Desc(${data});" class="page-item ${page_id == data ? 'active' : ''}">
                    <a class="page-link">${data}</a>
                </li>`;
        }
    });
    html_footer = `
        <nav aria-label="..." style="float:right; margin-top:10px;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}

function createNewL2SingleDescription(called_via_modal=false) {
    /*
    Start the process of preparing the inner editing layout for Creating / Editing. This function has 2 tasks:
        1. Ensure that taxonomies are all choosen
        2. Check whether to follow the editing flow. (This happens when the user click on new, but the choosen L2 was already defined)
    
    This significance of variable `called_via_modal` is to distinguish when it is called by modal, and when called by clicking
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
    // #########################################################################
    $('.card_001').hide();
    $('#card_3').hide();
    $('#step_2').fadeIn(1000);
    $('#l2_id_getting_edited').val(l2_id);      // Set the hidden L2 id value. Will be used at form submit
    // #########################################################################
    if(getting_edited) {
        // Editing case
        var json_url = `${CLIENT_JSON_BASE_FOLDER}/${l2_id}.json`;
        var sidebar_title=null, card_title=null, card_desc=null;
        var page_title=null, hide_breadcrumb=false, logo_redirect_url=null;
        // Switch off browser cache (otherwise old JSON will be referred back)
        $.ajaxSetup({ cache: false });
        $.getJSON(json_url, function(json_data) {
            // Update pagedata
            $.each(json_data.page_data, function(idx, desc_block) {
                // Add field
                sidebar_title = desc_block['sidebar_title'];
                card_title = desc_block['card_title'];
                card_desc = desc_block['card_desc'];
                addSlide(sidebar_title, card_title, card_desc);
            });
            
            // Update SEO Data
            if (json_data.page_title) {
                page_title = json_data.page_title;
            }
            if (json_data.hide_breadcrumb) {
                hide_breadcrumb = json_data.hide_breadcrumb;
            }
            if (json_data.logo_redirect_url) {
                logo_redirect_url = json_data.logo_redirect_url;
            }
            addSEOData(page_title, hide_breadcrumb, logo_redirect_url);
            
            // Update metadata
            updateMetaFormDataFromHTML(json_data.meta_data);
        });
        // Switch on browser cache (keep deafult state preserved)
        $.ajaxSetup({ cache: false });
    }
    // #########################################################################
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
    // #########################################################################
    var l2_location_html_1 = `<span style="font-size: large;">Page Data</span><div class="small text-muted mt-2">${l2_location_html}</div>`;
    var l2_location_html_2 = `<span style="font-size: large;">Meta Data</span><div class="small text-muted mt-2">${l2_location_html}</div>`;
    var l2_location_html_3 = `<span style="font-size: large;">SEO Data</span><div class="small text-muted mt-2">${l2_location_html}</div>`;
    // #########################################################################
    $('#step_2 .data_card .card-header').html(l2_location_html_1);
    $('#step_2 .meta_card .card-header').html(l2_location_html_2);
    $('#step_2 .seo_card .card-header').html(l2_location_html_3);
}

function addSlide(sidebar_title=null, card_title=null, card_desc=null) {
    // Function to add single slide in the page data card.
    // Additionally if data is passed, it will fill the form elements with it and lazy initialize the tinymce editor i.e., editor will be initialized when the textarea will be in viewport.
    // Also while filling data, ensure that the existing slides are valid.
    if(!isPageDataFormValid()) {
        return;
    }
    var slide_id = getNewSlideID();
    var html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">Side-bar Title :</label>
                <div class="col-md-9">
                    <input class="form-control exam_sidebar_title" type="text" name="exam_sidebar_title_${slide_id}" id="exam_sidebar_title_${slide_id}" value="${sidebar_title ? sidebar_title : ""}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Title :</label>
                <div class="col-md-9">
                    <input class="form-control exam_title" type="text" name="exam_title_${slide_id}" id="exam_title_${slide_id}" value="${card_title ? card_title : ""}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Description :</label>
                <div class="col-md-9">
                    <div class="textbox_heading">
                        <button class="btn btn-sm btn-primary" type="button" id="toggle_editor_${slide_id}" onclick="toggleEditor(${slide_id});">Toggle to HTML</button>
                    </div>
                    <textarea class="exam_desc" id="exam_desc_${slide_id}" name="exam_desc_${slide_id}" style="width: 100%; height: 400px; resize:none;" onpaste="removeInlineCssFromTextOnPasteEvent(event)" required></textarea>
                    <div class="small text-muted">Supports HTML tags</div>
                </div>
            </div>
            <div class="form-group text-center">
                <button class="delete_field btn btn-sm btn-outline-danger" type="button" id="delete_field_${slide_id}" onclick="deleteSlide(this);">Delete</button>
            </div>
        </div>`;
        $('#edit_page_layout').append(html);
        if(card_desc) {
            $(`#exam_desc_${slide_id}`).val(card_desc);     // update textarea with exam_description if editing is done on existing customization
        }
        $(window).scroll();                                 // trigger scroll event to initialize tinymce-editor
}

function addMetaSlide(meta_tag = null, meta_data = null) {
    // Function to add single slide in the meta data card.
    // Additionally if the data is passed, it will fill the form elements with it
    // Also while filling data, ensure that the existing slides are valid.
    if(!isMetaDataFormValid()) {
        return;
    }
    var slide_id = getNewSlideID();
    var html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">Meta Tag :</label>
                <div class="col-md-9">
                    <input class="form-control" type="text" name="meta_tag_${slide_id}" id="meta_tag_${slide_id}" value="${meta_tag ? meta_tag : ""}" required> </input>
                </div>
            </div>
          <div class="form-group row mt-2">
              <label class="col-md-3 col-form-label">Meta Data :</label>
              <div class="col-md-9">
                  <input class="form-control" type="text" name="meta_data_${slide_id}" id="meta_data_${slide_id}" value="${meta_data ? meta_data : ""}" required> </input>
              </div>
          </div>
          <div class="form-group text-center">
                <button class="delete_field btn btn-sm btn-outline-danger" type="button" id="delete_meta_field_${slide_id}" onclick="deleteSlide(this);">Delete</button>
          </div>
        </div>`;
  $('#edit_meta_layout').append(html);
}

function addSEOData(page_title=null, hide_breadcrumb=false, logo_redirect_url=null) {
    // Function to add values in the seo data card.

    if (page_title) {
        $(`#page_title`).val(page_title);
    }
    if (logo_redirect_url) {
        $(`#logo_redirect_url`).val(logo_redirect_url);
    }
    $(`#hide_breadcrumb`).prop('checked', hide_breadcrumb);
}

function htmlSpecialCharsMapping(str) {
    var map = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    };
    return str.replace(/[&<>"']/g, function(m) { return map[m]; });
}

function generateSEODataFromFormData(form_data) {
    let title = null, hide_breadcrumb = false, logo_redirection_link = null;
    let DS = {};
    if (form_data.has('page_title')) {
        DS['page_title'] = form_data.get('page_title');
    }
    if (form_data.has('hide_breadcrumb')) {
        DS['hide_breadcrumb'] = true;
    }
    if (form_data.has('logo_redirect_url')) {
        DS['logo_redirect_url'] = form_data.get('logo_redirect_url');
    }
    if (Object.keys(DS).length > 0) {
        return JSON.stringify(DS);
    }
    else {
        return null;
    }
}

function generateMetaHTMLFromFormData() {
    // Generate the HTML from Meta Card form elements. This is supposed to be the exact reverse of "updateMetaFormDataFromHTML()"
    // We also use the htmlSpecialCharsMapping to escape the HTML sensitive characters if added inside the text of form elements.
    var html = "";
    var formData = new FormData($('#edit_meta_layout').parent()[0]);
    var meta_tag = null, meta_data = null;
    for(var pair of formData.entries()) {
        var regex = /meta_tag_([\d]+)/
        var mid = regex.exec(pair[0]);
        if(mid) {
            meta_tag  = htmlSpecialCharsMapping($(`#meta_tag_${mid[1]}`).val());
            meta_data = htmlSpecialCharsMapping($(`#meta_data_${mid[1]}`).val());
            html += `<meta name="${meta_tag}" content="${meta_data}">`;
        }
    }
    return html;
}

function updateMetaFormDataFromHTML(data) {
    // Fill the form elements of the Meta Card using the HTML obtained in API call.
    // htmlSpecialCharsMapping is used to escape the HTML sensitive characters if added inside the text of form elements.
    var html = ""
    $.each($(data), function(_, node) {
        var meta_tag = htmlSpecialCharsMapping($(node).attr('name'));
        var meta_data = htmlSpecialCharsMapping($(node).attr('content'));    
        addMetaSlide(meta_tag, meta_data); 
    });
}

function dataSubmit(page_edit=false, meta_edit=true, keys_edit=false) {
    // Submit data for both the cards. Ideally its supposed to submit based on either "page_edit" or "meta_edit".
    // But its written like this to allow server to update JSON in a single disk IO call. If this has to happen, then JS should send all the data,
    // and server will just write the data in JSON without any need to read the existing JSON file from disk.

    // Ensure form validation
    if (!isPageDataFormValid() || !isMetaDataFormValid()) {
        return;
    }
    var l2_id = $('#l2_id_getting_edited').val();
    // #########################################################################
    var slide_ids = [];
    // Server will serach only on the ids aggregated here.
    // This helps to notify the server about the IDs it should expect. For each of the ID, there are 3 keys associated with it in page_data.
    // They are exam_title, exam_description and exam_sidebar_title.
    $('.exam_title').each(function(_, val) {
        var title_id = $(val)[0].id;
        var sid = title_id.split('_')[2];
        slide_ids.push(sid);
    });
    // #########################################################################
    // Fill basic form elements
    let formData = new FormData($('#edit_page_layout').parent()[0]);
    let rawSEOData = new FormData($('#edit_seo_page_layout').parent()[0]);
    let seoData = generateSEODataFromFormData(rawSEOData);
    
    if (seoData) {
        formData.append('seo_data', seoData);
    }
    
    formData.append('meta_data', generateMetaHTMLFromFormData());
    // #########################################################################
    // Append 2 keys `slide_id` & `l2_id`` in POST form data. This will help server to get the right keys from POST data
    formData.append('slide_ids', JSON.stringify(slide_ids));
    formData.append('l2_id', l2_id);
    // #########################################################################
    // Submit data
    if(!page_edit ^ meta_edit ^ keys_edit) {
        generateAlert(false, "Invalid selection of variables: page_edit, meta_edit and keys_edit. All cannot be same !");
        return;
    }

    let update_type = page_edit ? 1 : (meta_edit ? 2 : (keys_edit ? 3 : 0));
    formData.append('update_type', update_type);

    let url = `/api/v1/wl_admin/ajax_L2_single_page_description`;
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
            } else {
                generateAlert(false, resp.msg);
            }
            // If page_edit is happening & new exam was added, existing customization list needs to be updated
            var getting_edited = $(`#edit_l2_${l2_id}`).length != 0;
            if(!getting_edited) {
                listAllExistingL2Desc(1, false);
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
    $('#submitModal').modal('hide');
}

function noDataAction() {
    let html = `
            <div class="text-center">
                <div>
                    <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                </div>
                <div class="text-muted">No customizations created Exams</div>
            </div>`;
    $(`#existing_l2_single_desc`).html(html);
}

function showHideCrossBtn(el) {
    let card_id = $(el).closest('.callout')[0].id;
    if($(`#${card_id} input[name="exam_name"]`).val().trim() == '') {
        $(`#${card_id} .cross`).fadeOut(400);
    } else {
        $(`#${card_id} .cross`).fadeIn(400);
    }
}

function resetFilter(el) {
    let card_id = $(el).closest('.callout')[0].id;
    $(`#${card_id} input[name="exam_name"]`).val('');
    $(`#${card_id} .cross`).fadeOut(400);
    applyFilter();
}

function applyFilter() {
    listAllExistingL2Desc();        
}

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        applyFilter(this);    
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ################################################### UTILITIES ##################################################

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

function showL2Description(l2_id, l2_name) {
    // When user clicks to show L2 description, then this function gets its URL and opens it in new window
    var url = `/api/v1/wl_admin/ajax_L2_single_page_description?action=get_l2_single_page_url&l2_id=${l2_id}&l2_name=${l2_name}`;
    $.getJSON(url, function(resp) {
        var win = window.open(resp.result.data, '_blank');
        win.focus();
    });
}

function deleteSlide(obj) {
    // Delete either a slide in meta or page layout
    $(obj).parent().parent().remove();
}

function getNewSlideID() {
    // Retrun a unique id for meta and page layout
    function getRandomInt(min=1, max=100000) {
        min = Math.ceil(min);
        max = Math.floor(max);
        return Math.floor(Math.random() * (max - min)) + min; //The maximum is exclusive and the minimum is inclusive
    }
    return Date.now()+getRandomInt();
}

function buttonBackClick() {
    // This function prepares the step 1 card and empties the data in step 2 cards
    tinymce.remove();
    $('#edit_page_layout').html('');            // Empty the page editing layout
    $('#edit_meta_layout').html('');            // Empty the meta editing layout
    $('#step_2').hide();                        // Hide the card container of editing layout
    $('.card_001').fadeIn(1000);                // Show the primary card
    $('#card_3').fadeIn(1000);                  // Show the card listing all L2s
}

function isPageDataFormValid() {
    // Checks whether the page editing layout form fields are valid
    var form_handle = $('#edit_page_layout').parent();
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    return true;
}

function isMetaDataFormValid() {
    // Checks whether the meta editing layout form fields are valid
    var form_handle = $('#edit_meta_layout').parent();
    if(!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    return true;
}

function toggleEditor(slide_id) {
    // Toggle between HTML & WYSIWYG modes
    var editor_id = `exam_desc_${slide_id}`;
    var btn_id = `#toggle_editor_${slide_id}`;
    $(`#${editor_id}`).toggleClass('showtextarea');
    tinymce.execCommand('mceToggleEditor', false, editor_id);
    $(btn_id).text(($(btn_id).text().trim() == 'Toggle to HTML'? 'Toggle to Editor': 'Toggle to HTML'));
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

$(window).on('scroll',function(){ 
    function isInViewPort(el) {
        const scroll = window.scrollY || window.pageYOffset
        const boundsTop = el.getBoundingClientRect().top + scroll
        const viewport = {
            top: scroll,
            bottom: scroll + window.innerHeight,
        }
        const bounds = {
            top: boundsTop,
            bottom: boundsTop + el.clientHeight,
        }
        return ( bounds.bottom >= viewport.top && bounds.bottom <= viewport.bottom ) || ( bounds.top <= viewport.bottom && bounds.top >= viewport.top );
    }

    $('.exam_desc').each(function(_, val) {
        var exam_id = $(val)[0].id;
        if(isInViewPort(val) && !(exam_id in tinymce.editors)) {
            // initialize textarea with tinymce if it is in viewport and not already initialized
            initializeTinyMCE(exam_id);
        }
    });
});

function removeInlineCssFromTextOnPasteEvent(el) {
    // Remove inline css from text-editor when paste event occur on text-editor. 
    // Text editor will be enabled when 'toggle to editor' will be clicked
    var pasted_text = el.clipboardData.getData('text');
    // clean pasted_text from inline styling and make table-responsive by calling 'cleanHtmlAndMakeTableResponsive()' which is defined in tinymce_init.js
    var style_issue_cleaned = cleanHtmlAndMakeTableResponsive(pasted_text);
    document.execCommand('insertText', false, style_issue_cleaned);
    el.preventDefault();
}
