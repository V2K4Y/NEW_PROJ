"use strict";
//###################
let CLIENT_JSON_BASE_FOLDER = null;     // Base JSON folder path will be used to form the full path of the JSON using the L2 id
let NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location
let PRIVILEDGE_CLIENT = false;
let URL_SLUG_PREFIX = `${window.location.origin}/exam-info/`;

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
//###################
window.onload = init();

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L2");
    listAllExistingL2Desc();
    $('#customize_exampage').parent().parent().parent().parent().parent().addClass('open');
    $('#customize_exampage').parent().parent().parent().addClass('open');
    $('#customize_exampage').addClass('active');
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

    var url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=get_l2_single_desc&page=${page_id}`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    $.getJSON(url, request_ds, function (resp) {
        // Update the global variable `CLIENT_JSON_BASE_FOLDER`. This will be used to form the full path of JSON
        PRIVILEDGE_CLIENT = resp.result.data.priviledge_client;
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
            let edit_btn_html = ``;
            let edit_faq_btn_html = ``;
            let article_count_html = ``;
            let show_btn_html = ``;
            let show_article_in_slide_html = '';
            let extra_exam_details = ''
            let article_last_updated_html = l2_info[6] ?  `<div class="small text-muted">Last Updated : ${getTimeDifferenceFromCurrentTime(l2_info[6])}</div></td>` : '';
            // Below logic handles edit button functionality and text for priviledge and other WL clients.
            if(PRIVILEDGE_CLIENT) {
                edit_btn_html = `<button class="btn btn-sm btn-primary" style="padding: revert;" type="button" id="edit_l2_${l2_info[3]}" onclick="getArticles(${l2_info[3]}, '${l2_info[2]}')">Add/Edit Articles</button>`;
                edit_faq_btn_html = `<button class="btn btn-sm btn-primary" style="padding: revert;" type="button" onclick="generateFaqAddEditModalContent(${l2_info[3]}, '${encodeDataToString(l2_info[2])}')">Add/Edit FAQ</button>`;
                article_count_html = `<td class="align-middle">${l2_info[4]} Articles</td>`;
                show_article_in_slide_html = `<td><input onclick="showArticlesInSlide(this, ${l2_info[3]})" type="checkbox" name="show_articles_in_slide" ${l2_info[5] ? 'checked' : ''}></td>`;
                extra_exam_details = `<button title="These values will show on B2C landing page" class ="btn" style="float: right; padding: 3px;" onclick="examDetails(${l2_info[3]}, '${encodeDataToString(l2_info[7])}', '${current_page}');"><i type="button" class="fa fa-pencil-square-o" style="align:centre; font-size:18px; color:blue" aria-hidden="true"></i></button>`
            } else {
                edit_btn_html = `<button class="btn btn-sm btn-warning" type="button" id="edit_l2_${l2_info[3]}" onclick="prepareInnerEditingCard(${l2_info[3]}, true)">Edit</button>`;
                show_btn_html = `<button class="btn btn-sm btn-primary" type="button" onclick="showL2Description(${l2_info[3]}, '${l2_info[2]}')">Show</button>`;
            }
            html += `
                <tr>
                    <td class="align-middle">${idx+1 + (current_page - 1) * 20}</td>
                    <td class="align-middle" id="l2_location_${l2_info[3]}">
                        <div>${l2_info.slice(0, 3).map(serachKeyHighlighter).join(NAME_SEPARATORS)} ${extra_exam_details}</div>
                        
                        ${article_last_updated_html}
                    </td>
                    ${article_count_html}
                    <td class="align-middle">
                        ${show_btn_html}
                        ${edit_btn_html}
                        ${edit_faq_btn_html}
                    </td>
                    ${show_article_in_slide_html}
                </tr>`;
        });
        html = `
            <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
                <thead class="thead-light">
                    <tr>
                        <th class="align-middle">#</th>
                        <th class="align-middle">Page Location</th>
                        ${PRIVILEDGE_CLIENT ? `<th class="align-middle">Articles Count</th>` : ''}
                        <th class="align-middle">Action</th>
                        ${PRIVILEDGE_CLIENT ? `<th class="align-middle">Show Articles Individually</th>` : ''}
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        return html;    
    } 

function examDetails(l2_id, l2_extra_info, current_page) {
    let extra_exam_data = JSON.parse(decodeStringToObject(l2_extra_info));
    let optional_html = '';
    let details = {
        'Exam Rating': ['', 'exam_rating'],
        'Selected Students': ['', 'selected_students' ]
    }

    if(extra_exam_data) {
        details['Exam Rating'][0] = extra_exam_data.exam_rating,
        details['Selected Students'][0] = extra_exam_data.selected_students
    }

    let extra_data_keys = [] ;
    $.each(details, function(name, value) {
        optional_html += `<div class="row mb-2">
                             <div class="col-4">
                                 <strong> ${name} : </strong>
                             </div>
                             <div class="col">
                                <input name=${value[1]} value="${value[0]}" type="number" min="0" step=".01" class="form-control extra_exam_input" required>
                             </div>
                         </div>`
                         extra_data_keys.push(value[1]);
                }); 
    let html = `
            <div class="modal-header">
                <h5 class="modal-title">Exam Details</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="container" style="text-align:left;">
                    <form>
                        ${optional_html}
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-primary" onclick="submitExtraexamDetails(${l2_id},'${encodeDataToString(extra_data_keys)}','${current_page}');">Submit</button>
                <button type="button" class="btn btn-secondary" id="close_rating_modal" data-dismiss="modal">Close</button>
            </div>`;
    $('#modal_exam_details .modal-content').html(html);
    $('#modal_exam_details').modal();
}

function submitExtraexamDetails(l2_id, extra_data_keys, current_page) {
    let form_handle = $('.extra_exam_input').parent().parent().parent();
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return;
    }
    let keys = decodeStringToObject(extra_data_keys);
    let data = {
                'l2_id' : parseInt(l2_id),
                'extra_exam_details' : {}
            };
    for(let i=0; i<keys.length; i++) {
        data['extra_exam_details'][keys[i]] = $(".extra_exam_input")[i].value;
    };
    
    data['extra_exam_details'] = JSON.stringify(data['extra_exam_details']);
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=update_exam_rating_and_student_count`;
        $.post(url, data , function(response) {
            if(response.status) {
                // generate alert after successful update   
                generateAlert(true, "Successfully Updated!");
                listAllExistingL2Desc(parseInt(current_page));
                $( "#close_rating_modal" ).trigger( "click" );
                
            } else {
                generateAlert(false, response.msg);
            }
        }).fail(function() {
            generateAlert(false, "Server Side Error.");
        });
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
                $('#submitModal').modal("hide");
            } else {
                // Get modal confirmation first
                $('#submitModal').modal("show");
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
        let json_url = `${CLIENT_JSON_BASE_FOLDER}/${l2_id}.json`;
        let sidebar_title=null, card_title=null, seo_post_title=null, card_desc=null;
        let page_title=null, hide_breadcrumb=false, logo_redirect_url=null;
        // Switch off browser cache (otherwise old JSON will be referred back)
        $.ajaxSetup({ cache: false });
        $.getJSON(json_url, function(json_data) {
            // Update pagedata
            $.each(json_data.page_data, function(idx, desc_block) {
                // Add field
                sidebar_title = desc_block['sidebar_title'];
                card_title = desc_block['card_title'];
                card_desc = desc_block['card_desc'];
                seo_post_title = desc_block['seo_post_title'];
                addSlide(sidebar_title, card_title, seo_post_title, card_desc);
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

function addSlide(sidebar_title=null, card_title=null, seo_post_title=null, card_desc=null) {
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
                <label class="col-md-3 col-form-label">SEO Title :</label>
                <div class="col-md-9">
                    <input class="form-control" type="text" name="seo_post_title_${slide_id}" id="seo_post_title_${slide_id}" value="${seo_post_title ? seo_post_title : ''}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Description :</label>
                <div class="col-md-9">
                    <textarea class="exam_desc" id="exam_desc_${slide_id}" name="exam_desc_${slide_id}" style="width: 100%; height: 400px; resize:none;" onpaste="removeInlineCssFromTextOnPasteEvent(event)" required></textarea>
                    <div class="small text-muted">Supports HTML tags</div>
                </div>
            </div>
            <div class="form-group text-center">
                ${!PRIVILEDGE_CLIENT ? `<button class="delete_field btn btn-sm btn-outline-danger" type="button" id="delete_field_${slide_id}" onclick="deleteSlide(this);">Delete</button>` : ''}
            </div>
        </div>`;
        $('#edit_page_layout').append(html);
        if(card_desc) {
            $(`#exam_desc_${slide_id}`).val(card_desc);     // update textarea with exam_description if editing is done on existing customization
        }
        $(window).scroll();                                 // trigger scroll event to initialize tinymce-editor
    return slide_id;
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

    if (PRIVILEDGE_CLIENT) {
        if (!isUrlSlugFormValid()) {
            return;
        }
    }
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
    // Append article_id only in case of priviledge client
    if(PRIVILEDGE_CLIENT) {
        let url_slug = $('#input_url_slug').val();
        if (url_slug.match(/[^a-zA-Z0-9-_]/)) {
            return generateAlert(false, "Invalid Article URL");
        }
        formData.append('url_slug', url_slug);
        formData.append('article_id', $('#article_id_getting_edited').val());
    }
    // #########################################################################
    // Submit data
    if(!page_edit ^ meta_edit ^ keys_edit) {
        generateAlert(false, "Invalid selection of variables: page_edit, meta_edit and keys_edit. All cannot be same !");
        return;
    }

    let update_type = page_edit ? 1 : (meta_edit ? 2 : (keys_edit ? 3 : 0));
    formData.append('update_type', update_type);

    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=update_exampage_details`;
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
                if (PRIVILEDGE_CLIENT) {
                    $('#card_url_slug button[name="submit_btn"]').hide();
                    $('#input_url_slug').prop('disabled', true);
                    $('#input_url_slug').css('color', '#888');
                }
            } else {
                generateAlert(false, resp.msg);
            }
            // If page_edit is happening & new exam was added, existing customization list needs to be updated
            var getting_edited = $(`#edit_l2_${l2_id}`).length != 0;
            if(!getting_edited) {
                listAllExistingL2Desc();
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

function submitArticleOrdering() {
    let hidden_article_ids_order = []
    // Idea is to not keep order values consecutive. So that later when we need to adjust one, we don't need to change values above / below
    //  Also the first value shouldn't start with 0, as its the default value.
    let multiplier = 2;
    $('#modal_article_details input[name="article_hidden_id"]').each(function(index, node) {
        hidden_article_ids_order.push([parseInt(node.value), (index+1)*multiplier]);
    });
    
    // Check before proceeding
    if(hidden_article_ids_order.length == 0) {
        return generateAlert(false, 'No article ordered');
    }
    let enable_disable_btn_obj = $('.submit_article_order, #add_article');
    enable_disable_btn_obj.prop('disabled', true);

    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=update_article_order`;
    $.post(url, {'article_ordering_data': JSON.stringify(hidden_article_ids_order)}, function(response) {
        if (response.status) {
            generateAlert(true, 'Updated Successfully');
            enable_disable_btn_obj.prop('disabled', false);
        } else {
            generateAlert(false, response.msg);
            enable_disable_btn_obj.prop('disabled', false);
        }
    });

}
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
    var url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=get_l2_single_page_url&l2_id=${l2_id}&l2_name=${l2_name}`;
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

function isUrlSlugFormValid() {
    // Checks whether the meta editing layout form fields are valid
    let form_handle = $('#card_url_slug form');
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

function getArticles(l2_id, l2_name) {
    // Get articles of the L2 id passed
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=get_articles_data&l2_id=${l2_id}`;
    $.get(url, function(response) {
        if(response.status) {
            let articles_data = response.result.data.paged_results;
            let html = generateArticlesHtml(articles_data, l2_id, l2_name);
            let html_footer = `
                    <nav aria-label="..." style="float:left;">
                        <button class="btn btn-sm btn-success submit_article_order" type="button" onclick="submitArticleOrdering();">
                            <i class="fa fa-dot-circle-o"></i>
                            <span style="font-weight: bold;"> Save </span>
                        </button>
                    </nav>`;

            html = `
                <div class="modal-header">
                    <h5 class="modal-title" style="text-decoration : underline;">${l2_name} Articles List</h5>
                    <div style="text-align:right; margin-left:350px;">
                        <button id="add_article" class="btn btn-sm btn-success" type="button" onclick="prepareArticleEditingCard(${l2_id})">
                            <i class="fa fa-plus"></i> Add New Article
                        </button>
                    </div>
                    <div style="text-align:right;">
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                </div>
                <div class="modal-body text-center">
                    <button class="btn btn-ghost-light active mb-2">
                        <i class="fa fa-lightbulb-o" style="color: #4dbd74;"></i>&nbsp;
                        Drag and Drop articles in the below table first column to reorder
                    </button>
                    <select class="mb-2" id="selectpickerall" multiple data-done-button="true" data-width="11em" data-container="body" data-l2_id="${l2_id}" data-l2_name="${l2_name}">
                        <optgroup label="Status" data-max-options="1">
                            <option value="published" >Published</option>
                            <option value="in_review" >In Review</option>
                            <option value="archived">Archived</option>
                        </optgroup>
                    </select>
                    <button class="btn btn-sm btn-success mb-2 ml-2 submit_article_order" type="button" onclick="submitArticleOrdering();" style="display:None">
                        <i class="fa fa-dot-circle-o"></i>
                        <span style="font-weight: bold;"> Save </span>
                    </button>
                    <div class="container" style="text-align:left;">${html}</div>
                </div>
                <div class="modal-footer justify-content-center">
                    ${html_footer}
                </div>`;
                $('#modal_article_details .modal-content').html(html);
                $('#modal_article_details').modal();
                initializeSelectPicker();
                initializeSelectPickerall();
                // Allow reordering of rows in table by drag and drop mechanism
                $("#article_table").tableDnD({
                    onDragClass: "row_hover",
                    onDragStop: function() {
                        $('.submit_article_order').show();
                    },
                });
                $('#back_to_modal').click(function(){
                    $('#modal_article_details').modal();
                });
        }
    });
}

function generateFaqAddEditModalContent(l2_id, l2_name) {
    l2_name = decodeStringToObject(l2_name);
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=get_faq_data&l2_id=${l2_id}`;
    $.get(url, function(response) {
        if(response.status) {
            let all_faq_data = JSON.parse(response.result.data);
            let html_footer = `
                <nav aria-label="..." style="float:left;">
                    <button class="btn btn-sm btn-primary" type="button" onclick="submitFaqData(${l2_id}, '${encodeDataToString(l2_name)}');">
                        <i class="fa fa-dot-circle-o"></i>
                        <span style="font-weight: bold;"> Save </span>
                    </button>
                </nav>`;

            let html = `
                <div class="modal-header">
                    <h5 class="modal-title" style="text-decoration : underline;">${l2_name} FAQ</h5>
                    <div style="text-align:right;">
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                </div>
                <div class="modal-body justify-content-center">
                    <form>
                        <div class="container" id="faq_details" style="text-align:left;"></div>
                        <input type="submit" style="display: none;">
                        <div class="text-center">
                            <button class="btn btn-sm btn-success" type="button" onclick="addNewFaqFieldHtmlAndinitializeTinyMCE()">
                                <i class="nav-icon icon-plus"></i> Add FAQ
                            </button>                    
                        </div> 
                    </form>
                </div>
                <div class="modal-footer justify-content-center">
                    ${html_footer}
                </div>`;
            $('#modal_faq .modal-content').html(html);
            $('#modal_faq').modal(); 

            if (all_faq_data){
                // Remove tinymce editor before initializing again
                tinymce.remove();
                $.each(all_faq_data, function (idx, single_faq_data) {
                    addNewFaqFieldHtmlAndinitializeTinyMCE(single_faq_data);
                });
            }
        } 
        else {
            generateAlert(false, "Server Side Error.");
        }
    });    
}

function addNewFaqFieldHtmlAndinitializeTinyMCE(faq_data = null) {
    // Function to add single faq data fields in the faq popup.
    // Additionally if the data is passed, it will fill the form elements with it
    // Also while filling data, ensure that the existing fields are valid.
    if(!isFaqDataFormValid()) {
        return;
    }
    let faq_slide_id = getNewSlideID(); 
    let html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1 single_faq_data">
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">FAQ Question :</label>
                <div class="col-md-9">
                    <input class="form-control" type="text" value="${faq_data ? faq_data[0] : ''}" required>
                </div>
            </div>
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">FAQ Answer :</label>
                <div class="col-md-9">
                    <textarea class="form-control" id="faq_answer_${faq_slide_id}" style="width: 100%; height: 400px; resize:none;" onpaste="removeInlineCssFromTextOnPasteEvent(event)" required>${faq_data ? faq_data[1] : ''}</textarea>
                </div>
            </div>
            <div class="form-group text-center">
                <button class="delete_field btn btn-sm btn-outline-danger" type="button" onclick="deleteSlide(this);">Delete</button>
            </div>
        </div>`;
    $('#faq_details').append(html);
    
    initializeTinyMCE(`faq_answer_${faq_slide_id}`, '', true);
}

function isFaqDataFormValid() {
    // Checks whether the faq layout form fields are valid
    let form_handle = $('#faq_details').parent();
    if(!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    return true;
}

function submitFaqData(L2_id, L2_name) {
    if(!isFaqDataFormValid()) {
        return;
    }

    L2_name = decodeStringToObject(L2_name);
    let all_faq_data = [];
    $('.single_faq_data').each(function(){
        all_faq_data.push([$(this).find("input").val(), $(this).find("textarea").val()]);
    });

    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=update_faq`;
    let data = {
        'l2_id': L2_id,
        'faq_data': JSON.stringify(all_faq_data)
    };
    $.post(url, data, function(response) {
        if(response.status) {
            // generate alert after successful update  
            generateAlert(true, "Updated Successfully");
            generateFaqAddEditModalContent(L2_id, encodeDataToString(L2_name));
        } else {
            generateAlert(false, "Something Went Wrong, Try Again Later!");
        }
    }).fail(function() {
        generateAlert(false, "Server Side Error.");
    });   
}

function generateArticlesHtml(articles_data, l2_id, l2_name) {
    let table_html = ``;
    $.each(articles_data, function (index, article) {
        table_html += `
            <tr>
                <td>${index + 1}</td>
                <td>
                    <div>${article[1]}</div>
                    <div class="small text-muted">Last Updated: ${getTimeDifferenceFromCurrentTime(article[3])}</div>
                </td>
                <td>
                    <select class="selectpicker" multiple data-done-button="true" data-width="11em" data-container="body">
                        <optgroup label="Status" data-max-options="1">
                            <option value="published" ${article[2] == 9 ? 'selected' : ''}>Published</option>
                            <option value="in_review" ${article[2] == 7 ? 'selected' : ''}>In Review</option>
                            <option value="archived" ${article[2] == 5 ? 'selected' : ''}>Archived</option>
                        </optgroup>
                    </select>
                    <!-- Store aticled ID to be used to update database -->
                    <input style="display:none" value="${article[0]}">
                </td>
                <td style="display: flex; justify-content: space-between; ">
                    <button class="btn" type="button" onclick="prepareArticleEditingCard(${l2_id}, ${article[0]}, true);"><i class="fa fa-pencil-square-o" style='align:center; font-size:24px; color:blue;' aria-hidden="true"></i></button>
                    <button class="btn" id="delete_btn" type="button" onclick="deleteArticle(${article[0]});" data-l2_id="${l2_id}" data-l2_name="${l2_name}"><i class="fa fa-trash-o" style='align:center; font-size:24px; color:red;' aria-hidden="true"></i></button>
                    <button class="btn" type="button" title="Article Preview" style="margin-left: 5px;" onclick="previewArticle('${article[4]}');"><i class="fa fa-external-link"  style='align:center; font-size:24px; color:blue;' aria-hidden="true"></i></button>
                    <input name="article_hidden_id" type="text" value="${article[0]}" style="display: none;">
                </td>
                <td style="vertical-align: inherit;">
                    <input type="checkbox" class="select_check" onclick="checkAllCheckboxSelected(this);" value="${article[0]}">
                </td>            
            </tr>`;        
    });
    table_html = `
        <table id="article_table" class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
            <thead class="thead-light">
                <tr>
                    <th>#</th>
                    <th>Article Title</th>
                    <th>Article Status</th>
                    <th>Action</th>
                    <th style="display: flex; justify-content: space-between; align-items: center;"><label style="margin-bottom: 0;" for='check_box'> Select All</label> <input type="checkbox" id='check_box' class="checkAll" onclick="selectAllCheckbox(this);"/> </th>
                </tr>
            </thead>
            <tbody>${table_html}</tbody>
        </table>`;
    return table_html;
}

function selectAllCheckbox(node) {
    if($(node).prop("checked")) {
        $('.select_check').prop('checked', true); 
    }
    else {
        $('.select_check').prop('checked', false);
    }
}

function checkAllCheckboxSelected(node) {
    if($(node).prop("checked") === false) {
        $('.checkAll').prop("checked", false);
    }
    if($(".select_check:checked").length === $('.select_check').length) {
        $(".checkAll").prop("checked",true);
    }
}

function prepareArticleEditingCard(l2_id, article_id=null, getting_edited=false) {
    $('.card_001').hide();
    $('#card_3').hide();
    $('#step_2').fadeIn(1000);
    $('#l2_id_getting_edited').val(l2_id);
    $('#article_id_getting_edited').val(article_id);
    $('#modal_article_details').modal('hide');

    // Obtain hierarchy info from table
    let l2_location_html = $(`#l2_location_${l2_id}`).find('div').first().html();
    // #########################################################################
    // This block of code adds L2 location to article cards as shown in L2 list table 
    let l2_location_html_1 = `<span style="font-size: large;">Article Data</span><div class="small text-muted mt-2">${l2_location_html}</div>`;
    let l2_location_html_2 = `<span style="font-size: large;">Meta Data</span><div class="small text-muted mt-2">${l2_location_html}</div>`;
    var l2_location_html_3 = `<span style="font-size: large;">Article Link</span><div class="small text-muted mt-2">${l2_location_html}</div>`;
    
    // #########################################################################
    $('#step_2 .data_card .card-header').html(l2_location_html_1);
    $('#step_2 .meta_card .card-header').html(l2_location_html_2);
    
    if (PRIVILEDGE_CLIENT) {
        $('#card_url_slug  .card-header').html(l2_location_html_3);
        $('#input_url_slug').val('');
        $('#card_url_slug span span').html(URL_SLUG_PREFIX);
    }
    if(getting_edited) {
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=get_articles_data&article_id=${article_id}`;
        $.get(url, function(response) {
            if(response.status) {
                let article_data = response.result.data;
                if (PRIVILEDGE_CLIENT) {
                    $('#input_url_slug').val(article_data[4]);
                    $('#card_url_slug button[name="submit_btn"]').hide();
                    $('#input_url_slug').prop('disabled', true);
                    $('#input_url_slug').css('color', '#888');
                    $('#card_url_slug span span').val(URL_SLUG_PREFIX);
                }
                let slide_id = addSlide(article_data[1], article_data[0], article_data[5], article_data[2]);
                // Check the article name if its overview then add an extra tool
                if (article_data[0].toLowerCase().includes('overview')) {
                    // Remove tinymce editor before initializing again
                    tinymce.remove();
                    initializeTinyMCE(`exam_desc_${slide_id}`, '', true)
                }
                updateMetaFormDataFromHTML(article_data[3]);
            }
        });
    }else {
        // Just add a slide for Article if not being edited.
        addSlide();
        if (PRIVILEDGE_CLIENT) {
            $('#card_url_slug button[name="submit_btn"]').show();
            $('#input_url_slug').prop('disabled', false);
            $('#input_url_slug').css('color', '#000');
        }
    }
}

function showArticlesInSlide(obj, l2_id) {
    $(`#edit_l2_${l2_id}`).prop('disabled', true);
    let show_article_individually = obj.checked ? 1 : 0;
    let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=update_exam_show_article_individually&l2_id=${l2_id}&show_article_individually=${show_article_individually}`;
    $.post(url, function(response) {
        generateAlert(response.status, response.msg);
        $(`#edit_l2_${l2_id}`).prop('disabled', false);
    }).fail(function() {
        generateAlert(false, "Server Side Error.");
        $(`#edit_l2_${l2_id}`).prop('disabled', false);
    });
}

function initializeSelectPickerall() {
    // Initialize bootstrap select to each select dropdown
    $('#selectpickerall').selectpicker({
        noneSelectedText: 'Select Status'
    });
    // When select dropdown show add two button for "apply" and "close" at the end
    $('#selectpickerall').on('shown.bs.select', function() {
        $( ".bs-donebutton" ).html(`
            <div class="btn-group btn-block">
                <button onclick="applytoUpdateAllSelectedCheckbox();" type="button" class="btn btn-sm btn-light btn-bs-apply">Apply</button>
                <button type="button" class="btn btn-sm btn-light btn-bs-cancel">Cancel</button>
            </div>`
        );
    });
}

function applytoUpdateAllSelectedCheckbox() {
    // to collect article data from checkbox      
    let article_id_all = [];
    $('.select_check:checked').each(function(){
        article_id_all.push(parseInt($(this).val())) ; 
    });
    if (!article_id_all.length){
        generateAlert(false, "Please select an Article.");
        return;
    }
    //update the data in Database
    let selected_option = $("#selectpickerall").val();
    let l2_id = $("#selectpickerall").data('l2_id');
    let l2_name = $("#selectpickerall").data('l2_name');
    let article_visibility = null;
    if(selected_option.length) {
        article_visibility = selected_option[0];
    } else {
        generateAlert(false, "Please select a visibility option.");
        return;
    }
    if(article_visibility) {
        // Prepare for API call 
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=update_article_visibility_to_all`;
        let data = {
            'article_id_all': JSON.stringify(article_id_all),
            'article_visibility': article_visibility
        };
        $.post(url, data, function(response) {
            if(response.status) {
                // generate alert after successful update  
                generateAlert(true, response.msg);
                getArticles(l2_id, l2_name);
            } else {
                generateAlert(false, "Server Side Error.");
            }
        }).fail(function() {
            generateAlert(false, "Server Side Error.");
        })
    }
}

//to delete a particular article 
function deleteArticle(article_id) {
    if(confirm("Do you really want to delete this Sub-Article?")) {
        let l2_id = $("#delete_btn").data('l2_id');
        let l2_name = $("#delete_btn").data('l2_name');
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=delete_article`;
        let data = {
            'article_id': article_id
        };
        $.post(url, data, function(response) {
            if(response.status) {
                // generate alert after successful update  
                generateAlert(true, response.msg);
                getArticles(l2_id, l2_name);
            } else {
                generateAlert(false, "Server Side Error.");
            }
        }).fail(function() {
            generateAlert(false, "Server Side Error.");
        })   
    }
}

function previewArticle(post_url_slug) {
    // This function is used to open the article in preview mode 
    window.open(`${URL_SLUG_PREFIX}${post_url_slug}?render=preview`);
}

function initializeSelectPicker() {
    // Initialize bootstrap select to each select dropdown
    $('.selectpicker').selectpicker({
        noneSelectedText: ''
    });
    // When select dropdown show add two button for "apply" and "close" at the end
    $('.selectpicker').on('shown.bs.select', function() {
        $( ".bs-donebutton" ).html(`
            <div class="btn-group btn-block">
                <button type="button" class="btn btn-sm btn-light btn-bs-apply">Apply</button>
                <button type="button" class="btn btn-sm btn-light btn-bs-cancel">Cancel</button>
            </div>`
        );
    });

    $('.selectpicker').on('hide.bs.select', function(e, target_event) {
        if(target_event.clickEvent != null && $(target_event.clickEvent.target).hasClass('btn-bs-apply')) {
            // update dropdown and save changes to database if apply button is clicked
            updateArticleVisibility(this);
        } else {
            // Trigger cancel button on dropdown hide so that unsaved changes made in dropdown can be reset
            resetArticleStatusDropdown(this);
        }
    });
}

function updateArticleVisibility(article_select) {
    // Function to update visibility of article in database
    let selected_option = $(article_select).val();
    let article_visibility = null;

    if(selected_option.length) {
        article_visibility = selected_option[0];
    } else {
        generateAlert(false, "Please select a visibility option.");
        resetArticleStatusDropdown(article_select);
        return;
    }
    if(article_visibility) {
        // Prepare for API call
        let article_id = $(article_select).parent().parent().children('input').val();
        let url = `/wl_admin/customize_website/customize_web_pages?action=customize_exampage&sub_action=update_article_visibility&article_id=${article_id}&article_visibility=${article_visibility}`;

        $.post(url, function(response) {
            if(response.status) {
                // Trigger change only if value gets successfully updated in database
                $(article_select).triggerNative('change');
            } else {
                resetArticleStatusDropdown(article_select);
            }
            generateAlert(response.status, response.msg);
        }).fail(function() {
            generateAlert(false, "Server Side Error.");
            resetArticleStatusDropdown(article_select);
        })
    }
}

function resetArticleStatusDropdown(article_select) {
    // Reset visibility dropdown in case cancel button is clicked
    // Get title text from dropdown button
    let dropdown_title_value_list = $(article_select).parent().children('.dropdown-toggle').attr('title').split(' ');

    // Get previous selected option values
    let previous_selected_values = [];
    $.each(dropdown_title_value_list, function(_, text) {
        let selected_value = $(article_select).find(`option:contains('${text.trim()}')`).val();
        previous_selected_values.push(selected_value);
    });
    // Select option
    $(article_select).val(previous_selected_values);
    // Refresh selectpicker to update value
    $(article_select).selectpicker('refresh');
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    return date;
}

function getTimeDifferenceFromCurrentTime(date) {
    date = getStandardDate(date);
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    let unit_val = 0;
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

// This Funtion copy the urlslug to clipboard
function copySlug() {
    let temp = $("<input>");
    let url = URL_SLUG_PREFIX + $("#input_url_slug").val();
    $("body").append(temp);
    temp.val(url).select();
    document.execCommand("copy");
    temp.remove();
};

// Added to fix issue of link and table in tinymce editor
$(document).on('focusin', function(event) {
    // For more info go ref: https://github.com/tinymce/tinymce/issues/4878
    if ($(event.target).closest(".tox-tinymce-aux, .mce-window, .moxman-window").length) {
        event.stopImmediatePropagation();
    }
});