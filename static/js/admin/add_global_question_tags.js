"use strict";

let LANG_MAP;
let ARTICLE_DATA = '';
let TAG_ID_AUTO_SAVING_ARTICLE;
let ARTICLE_PDF_PATH;
window.onload = init;


function cleanHtmlAndMakeTableResponsive(html) {
    /*
    We are overwriing the function getting inherited from "trumbowyg_init.js", because there is an issue in it's regex which needs to be resolved.
    Until it isn't done, we are over-riding the funcationaliy of the original function in this file.
    */

    /*
    This function has 2 responsibilities:
        STEP 1 - Remove inline CSS from pasted text
        STEP 2 - Make table responsive by adding div wrapper with table-responsive class
    */

    /* STEP 1 - Remove inline CSS from pasted text */
    // Remove inline css from text-editor when paste event occur on trumbowyg editor. 
    // Trumbowyg editor will be enabled if 'toggle to html' will be clicked. Initially editor will be trumbowyg editor
    // trumbowyg editor provides a way to do the same but to use its option, we need to define a font size in CSS.
    // For more info check https://alex-d.github.io/Trumbowyg/documentation/#remove-format-pasted
    return html;
}


function init() {
    $.getJSON("/static/json/languages_map.json", function(json_data) {
        LANG_MAP = json_data;
        getTagsData();
    });
}


function getTagsData(page_id=1) {
    let url = `/admin/global_tagging?action=get_global_tags_data&page=${page_id}`;
    let html = ``, html_footer = ``;
    let tag_name = $('#global_tag_search_name').val();
    let has_article = $('#global_tag_has_article').val();
    let data = {};
    if(tag_name != ''){
        data['tag_name'] = tag_name;
    }
    if(has_article != ''){
        data['has_article'] = has_article;
    }
    $.get(url, data, function(resp) {
        if(resp.result.data.tag_data.length == 0) {
            html = `
                <div style="text-align:center;">
                    <b>No Tags</b>
                </div`;
            $('#tags_table').html(html);
            return;
        }
        let sr_no = 0
        $.each(resp.result.data.tag_data, function(tag_id, dt) {
            sr_no += 1;
            let article_button_text = dt[2] && dt[3] ? 'Add Long Article' : 'Edit Long Article';
            let total_question_lang_wise_html = '';
            let total_que_tag_and_lang_wise = dt[4];
            let article_availability_html = '';
            let delete_btn_html = '';
            if(total_que_tag_and_lang_wise.length) {
                $.each(total_que_tag_and_lang_wise, function(idx, total_que_dt) {
                    total_question_lang_wise_html += `<li><a style="cursor: pointer;" onclick="getQuestionsLocation(${tag_id}, ${total_que_dt[0]});">${LANG_MAP[total_que_dt[0]]['fullname']} </a>: ${total_que_dt[1]}</li>`;
                });
                total_question_lang_wise_html = `<td style="text-align:left;"><ul>${total_question_lang_wise_html}<ul></td>`;
            }
            else {
                total_question_lang_wise_html = '<td style="text-align:center;"><span class="created_date">-- No Questions --</span></td>';
                delete_btn_html = `<i class="fas fa-trash-alt action_icons" title="Delete Tag" style="color: red;" onclick="deleteTag(${tag_id});"></i>`;
            }
            article_availability_html += !dt[2] ? `<li>${LANG_MAP[1]['fullname']}: <i class="fa fa-check"></i>` : '';
            article_availability_html += !dt[3] ? `<li>${LANG_MAP[2]['fullname']}: <i class="fa fa-check"></i>` : '';
            if(article_availability_html) {
                article_availability_html = `<td style="text-align:left;"><ul>${article_availability_html}<ul></td>`;
            }
            else {
                article_availability_html = '<td style="text-align:center;"><span class="created_date">-- No Article --</span></td>';
            }

            html += `
                <tr>
                    <td>${sr_no + (page_id - 1) * 50}</td>
                    <td style="text-align:left;">
                        ${dt[0]}
                        <br/>
                        <span class="created_date">Tag Created: ${localDatetimeString(dt[1])}</span>
                        ${dt[5] === true ? '<br/><span class="passage_mandatory">* Passage mandatory</span>' : '' }
                    </td>
                    ${total_question_lang_wise_html}
                    ${article_availability_html}
                    <td><button type="button" onclick="showAddEditArticleCard(${tag_id}, '${encodeDataToString(dt[0])}', ${dt[2]})">${article_button_text}</button></td>
                    <td>
                        <i class="far fa-edit action_icons" title="Edit Tag" style="color: #3d83c1;" onclick="showEditTagModal(${tag_id}, '${encodeDataToString(dt[0])}', ${dt[5]})"></i>
                        <i class="fas fa-exchange-alt action_icons" title="Replace and Delete Tag" style="color: #eea53e;" onclick="deleteDuplicateTag(${tag_id}, '${encodeDataToString(dt[0])}');"></i>
                        ${delete_btn_html}
                    </td>
                </tr>`;
        });
        html = `
            <h4 style="font-weight: bold;">Total Tags: ${resp.result.data.total_rows}</h4>
            <table border="1" style="width:1100px;" align="center">
                <tr>
                    <th>#</th>
                    <th>Tag Name</th>
                    <th>Total Question Count</th>
                    <th>Article Availability Language Wise</th>
                    <th>Add/Edit Long Article</th>
                    <th>Action</th>
                </tr>
                ${html}
            </table>`;
        let no_of_pages = Math.ceil(resp.result.data.total_rows / 50);
        let pages_with_pagination = pagination(page_id, no_of_pages);

        $.each(pages_with_pagination, function(_, data) {
            if(isNaN(data)) {
                html_footer += `<span class="page-link dot-pagination">${data}</span>`;
            }
            else {
                html_footer +=`
                    <button onclick="getTagsData(${data})" class="page-item ${(page_id == data) ? 'active' : ''}">
                        <span class="page-link">${data}</span>
                    </button>`;
            }
        });

        html_footer = `
            <div aria-label="..." style="text-align:center;">
                <div class="pagination">
                    ${html_footer}
                </div>
            </div>`;
        html += html_footer;
        $('#tags_table').html(html);
    });
    $('#tag_name').select2({
        tags: true,
        multiple: true,
        tokenSeparators: [',']
    });
}

function submitTag() {
    let url = `/admin/global_tagging?action=save_global_tags`;
    let tags = $('#tag_name').val();
    let passage_required_in_question = $('#passage_required_in_question').val();
    let data = {
        'tags': JSON.stringify(tags),
    };
    if (passage_required_in_question) {
        data['passage_required_in_question'] = passage_required_in_question;
    }
    if(tags[0].length == 0) {
        alert('Please enter tag names');
        return;
    }else if(hasNumber(data.tags)) {
        alert('Numbers are not allowed');
        return;
    }else {
        $.post(url, data, function(resp) {
            if(resp.status) {
                alert('Tags Updated');
            } else {
                alert(resp.msg);
            }
            getTagsData();
            $('#tag_name').val(null).trigger('change');
        }).fail(function() {
            alert('Something went wrong');
        });
    }
}

function renderGlobalTagArticle(tag_id) {
    let article_lang = $('#article_lang').val();
    window.open(`/admin/global_tagging?action=render_global_tag_article&tag_id=${btoa(tag_id)}&lang_id=${btoa(article_lang)}`, '_blank');
}

function showArticleEditer(){
    $('#article_textarea').val("")
    $('#article_textarea').trumbowyg('html', "");
    $('#article_textarea').val(ARTICLE_DATA);
    $('#article_textarea').trumbowyg('html', ARTICLE_DATA);
    init_trumbowyg(['#article_textarea'], {'global_tagging_customized_option':true, 'fontsize':true});
}

function showEditTagModal(tag_id, tag_name, passage_required_in_question) {
    passage_required_in_question = passage_required_in_question === true ? 1 : 0;
    tag_name = decodeStringToObject(tag_name);
    $('#edit_tag_new_name').val(tag_name);
    $('#edit_tag_passage_required_in_question').val(passage_required_in_question);
    $('#edit_tag_new_name').data('tag_id', tag_id);
    $('#edit_tag_name-modal').modal('show');
}

function submitEditTagNameForm(){
    let url = `/admin/global_tagging?action=edit_tag_details`;
    let tag_name = $('#edit_tag_new_name').val();
    let passage_required_in_question = $('#edit_tag_passage_required_in_question').val();
    let data = {
        'tag_name': tag_name,
        'tag_id': $('#edit_tag_new_name').data('tag_id')
    };
    if (passage_required_in_question) {
        data['passage_required_in_question'] = passage_required_in_question;
    }

    if(hasNumber(tag_name)) {
        alert('Numbers are not allowed');
        return;
    }

    $.ajax({
        type: 'POST',
        url: url,
        data: data,
        success: function (resp) {
            if(resp.status) {
                alert('Tag updated!');
                $('#edit_tag_name-modal').modal('hide');
                getTagsData();
                showPrevInterfaceForAddQuestionTag();
            } else {
                alert(resp.msg);
            }
        }
    }).fail(function () {
        alert('Server Side Error, Please try again later!');
    });
}

function showAddEditArticleCard(tag_id, tag_name, article_is_null) {
    tag_name = decodeStringToObject(tag_name);
    TAG_ID_AUTO_SAVING_ARTICLE = tag_id;
    $('#add_tag_step').hide();
    let article_card_html = `
        <div class="col-sm-12">
            <label for="article_lang">Language</label>
            <select id="article_lang" onchange="getAndShowArticleDataInEditor(${tag_id});">
                <option value="1" selected>English</option>
                <option value="2">हिन्दी</option>
            </select>
        </div>
        <div class="col-sm-12">
            <ul class="nav nav-tabs" id="primary_tablist">
                <input type="hidden" id="article_ui">
                <li class="nav-item active" onclick="getToEditorUI()" id="editor_view">
                    <a class="nav-link active show" id="tab1-tab" data-toggle="tab" href="#tab1" role="tab" aria-controls="tab1" aria-selected="true">Editor Article</a>
                </li>
                <li class="nav-item" onclick="getToPdfUI()" id="pdf_view">
                    <a class="nav-link" id="tab2-tab" data-toggle="tab" href="#tab2" role="tab" aria-controls="tab2" aria-selected="false">PDF Article</a>
                </li>
            </ul>
        </div>
        <div class="col-sm-12 tab-content">
            <div class="col-sm-12" style="margin-bottom: 25px;margin-top: 15px;">
                <button type="button" data-toggle="modal" class="article_text_area" data-target="#import_long_artical_docx-modal" style="margin-top:10px; text-align:center;">Import From Docx</button>
                <button type="button" onclick="renderGlobalTagArticle(${tag_id});" class="article_text_area" style="margin-top:10px; text-align:center;">Render Article</button>
                <button type="button" data-toggle="modal" onclick="renderPdfUploader(${tag_id});" class="article_pdf_area" style="margin-top:10px; text-align:center;">Import From PDF</button>
                <span id="add_pdf_link"></span>
            </div>
            <div class="col-sm-12 article_text_area" style="padding: 0 50px; text-align: left;margin: -17px auto;">
                <textarea type="text" id="article_textarea" style="width:80%; height:400px; resize:none;"></textarea>
            </div>
            <div class="col-sm-12" id="uploaded_pdf_file"></div>
            <div class="col-sm-12" style="display: none;">
                <div class="attachments">
                    <input type="file" name="attachments" onchange="showAddedFiles()" id="file" style="margin-left: 40%" multiple/>
                    <div id="fileList" style="display: none;"></div>
                </div>
            </div>
            <div class="col-sm-12">
                <button type="button" onclick="showPrevInterfaceForAddQuestionTag();" style="margin-top:10px;margin-bottom:10px; text-align:center;">Back</button>
                <button type="button" onclick="submitArticleData(${tag_id})" class="article_text_area" style="margin-bottom:10px;margin-top:10px; text-align:center;">Submit</button>
                <button id="btn_add_img" class="article_text_area" type="button" onclick="addFileAction(this);">Add Images</button>
            </div>
            
            <div class="col-sm-12" id="save_article_msg"><p>Saving...</p></div>
        </div>
        `;
    // Change heading message of Page.
    $('#header_msg').html(`${article_is_null ? 'Add' : 'Edit'} Article for tag '${tag_name}'`);
    $('#add_article_step').append(article_card_html);
    $('#uploaded_pdf_file').html("");
    $('#add_pdf_link').html("");
    $('.article_pdf_area').hide();
    if (!article_is_null) {
        // Get article data if it is not null.
        getAndShowArticleDataInEditor(tag_id);
    } else {
        showArticleEditer();
    }
}
function getAndShowArticleDataInEditor(tag_id) {
    let lang_id = $('#article_lang').val() ? $('#article_lang').val() : 1;
    let url = `/admin/global_tagging?action=get_article_data&tag_id=${tag_id}&lang_id=${lang_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            ARTICLE_DATA = resp.result.data.article_data;
            ARTICLE_PDF_PATH = resp.result.data.article_pdf_file;
            if (ARTICLE_PDF_PATH) {
                if ($('#article_ui').val()) {
                    $('.article_pdf_area').show();
                    $('.article_text_area').hide();
                    $('#uploaded_pdf_file').html("");
                    $('#add_pdf_link').html("");
                    if (JSON.parse(ARTICLE_PDF_PATH)[lang_id]){
                        let html = `<iframe src="${JSON.parse(ARTICLE_PDF_PATH)[lang_id]}" width="1000" height="600"></iframe>`;
                        $('#uploaded_pdf_file').html(html);
                        $('#add_pdf_link').html(`<button type="button"><a href="${JSON.parse(ARTICLE_PDF_PATH)[lang_id]}" style="margin-top:10px; text-align:center;color: black;text-decoration: none;" target="_blank">Fullscreen PDF</a></button>`)
                    }
                }
                else {
                    $('.article_pdf_area').hide();
                    $('#add_pdf_link').html("");
                    $('.article_text_area').show();
                }
            }
        }
        else {
            alert(resp.msg);
            showPrevInterfaceForAddQuestionTag();
        }
        showArticleEditer();
    });
}
function submitArticleData(tag_id, auto_submit=false) {
    let url = `/admin/global_tagging?action=save_article_data`;
    let formData = new FormData();
    if (ARTICLE_PDF_PATH === null || ARTICLE_PDF_PATH === undefined){
        ARTICLE_PDF_PATH = null
    }
    let article_data = $('#article_textarea').val();
    let article_lang = $('#article_lang').val();
    if(!article_data) {
        alert('Please enter article data.');
        return;
    };
    $("#save_article_msg").css("display", "block");
    formData.append('tag_id', tag_id);
    formData.append('article_lang', article_lang);
    formData.append('article_data', article_data);
    for (let idx=0; idx < $('#file')[0].files.length; idx++) {
        formData.append(`image_file_${idx}`, $('#file')[0].files[idx]);
    }
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            if(resp.status) {
                if(!auto_submit){
                    alert('Article Updated Successfully!');
                }
            } else {
                alert(resp.msg);
            }
            $("#save_article_msg").css("display", "none");
        }
    }).fail(function () {
        $("#save_article_msg").css("display", "none");
        clearInterval(autoSavingArticle);
        alert('Server Side Error, Please try again later!');
    });
}

let autoSavingArticle = setInterval(function(){ // Set interval for checking
    if(TAG_ID_AUTO_SAVING_ARTICLE) {
        if($('#article_textarea').val()) {
            submitArticleData(TAG_ID_AUTO_SAVING_ARTICLE, true);
        }
    }
}, 60000);

function deleteTag(tag_id) {
    if(confirm('Confirm?')) {
        let url = `/admin/global_tagging?action=delete_tag`;
        let data = {'tag_id': tag_id};
        $.ajax({
            type: 'POST',
            url: url,
            data: data,
            success: function (resp) {
                if (resp.status) {
                    alert('Tag Deleted');
                    getTagsData();
                    showPrevInterfaceForAddQuestionTag();
                } else {
                    alert(resp.msg);
                }
            },
            error: function (xhr, status, err) {
                alert('Something went wrong');
            }
        });
    }
}
function deleteDuplicateTag(tag_id, tag_name) {
    tag_name = decodeStringToObject(tag_name);
    // This function triggers next step to search and select a tag to replace the tag which was previously selected to delete.
    $('#add_tag_step').hide();
    $('#header_msg').html('Delete Duplicate Tag');
    let tag_input_html = `
        <div id="delete_tag_step_div">
            <label>Search question tag to replace selected tag "<strong>${tag_name}</strong>":&nbsp;
                <select class="question_tags"></select>
            </label>
            <button type="button" onClick="submitDelete(${tag_id});" style="margin-top:20px; text-align:center;">Submit</button>
        </div>
        <button type="button" onClick="showPrevInterfaceForAddQuestionTag();" style="margin-top:20px; text-align:center;">Back</button>`;

    $('#delete_tag_step').html(tag_input_html);

    $("#delete_tag_step_div .question_tags").select2({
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
                  results: response.result.data.filter(node => node.id != tag_id)
                };
            },
        },
        multiple: false,
        minimumInputLength: 3
    });
}

function showPrevInterfaceForAddQuestionTag() {
    TAG_ID_AUTO_SAVING_ARTICLE = undefined;
    ARTICLE_DATA = '';
    $('#header_msg').html('Global Question Tags');
    $('#add_article_step, #delete_tag_step').html('');
    $('#question_locations, #question_location_footer').html('');
    $('#add_tag_step').show();
    $('#uploaded_pdf_file').html("");
    $('#add_pdf_link').html("");
    $('#article_ui').val(null);
    $('.article_pdf_area').hide();
    ARTICLE_PDF_PATH = null;
}

function submitDelete(duplicate_tag_id) {
    let target_tag_id = $('#delete_tag_step_div .question_tags').val();
    if(target_tag_id == duplicate_tag_id){
        alert("Please select a different tag to replace the selected tag.");
        return;
    }
    let url = `/admin/global_tagging?action=delete_duplicate_tag`;
    let data = {
        'duplicate_tag_id': duplicate_tag_id,
        'target_tag_id': target_tag_id
    };
    $.post(url, data, function(resp) {
        if(resp.status) {
            alert("Tag replaced successfully!");
            showPrevInterfaceForAddQuestionTag();
            getTagsData();
        } else {
            alert(resp.msg);
        }
    });
}

function addFileAction(obj) {
    $(obj).hide();
    $('.attachments').parent().fadeIn(500);
}

function showAddedFiles() {
    let html = "";
    for (let i = 0; i < $('#file')[0].files.length; ++i) {
        html += `<tr><td style="padding:0 20px;">${$('#file')[0].files.item(i).name}</td></tr>`;
    }
    html = `
        <table border="1" align="center">
            <tr>
                <th style="padding:0 20px;">Files Added</th>
            </tr>
            ${html}
        </table>
        <br>
        <button class="btn btn-sm" type="button" onclick="resetImages()">Reset Images</button>`;

    $('#file').hide();
    $('#fileList').html(html);
    $('#fileList').fadeIn(500);
}

function resetImages() {
    $('#fileList').html('');
    $('#file').val('');
    $('#file').show();
}

// Checks is string contains any number.
function hasNumber(myString) {
    return /\d/.test(myString);
}

function pagination(current, last) {
    let diff = 3, left = current - diff, right = current + diff +1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . .');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let options = { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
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

$('#search_tag_form').on('submit', function(event) {
    event.preventDefault();
    getTagsData();
});

function submitImportLongArticalDocxForm(){
    $('#import_long_artical_docx_submit').click();
}

$('#import_long_artical_docx_form').on('submit', function(event) {
    event.preventDefault();
    let this_form = $(this);
    let formData = new FormData(this_form[0]);
    let url = "/admin/global_tagging?action=convert_docx_to_html";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            if (resp.status) {
                $('#article_textarea').trumbowyg('html', resp.result.data);
                $('#import_long_artical_docx-modal').modal('hide');
                this_form[0].reset();
            } else {
                alert(resp.msg);
            }
        },
        error: function (xhr, status, err) {
            alert('Something went wrong');
        }
    });
});

function renderPdfUploader(tag_id) {
    $('#import_long_artical_pdf-modal').modal('show');
    $('#tag_id').val(tag_id);
}

function submitImportLongArticalPdfForm() {
    $('#import_long_artical_pdf_submit').click();
}

$('#import_long_artical_pdf_form').on('submit', function(event) {
    event.preventDefault();
    let formData = new FormData($('#import_long_artical_pdf_form')[0]);
    let article_lang = $('#article_lang').val();
    formData.append('article_lang', article_lang);

    let url = "/admin/global_tagging?action=save_article_pdf";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            if(resp.status) {
                alert('Article Updated Successfully!');
            } else {
                alert(resp.msg);
            }
            $('#import_long_artical_pdf-modal').modal('hide');
            $('#import_long_artical_pdf_form').trigger("reset");
            getAndShowArticleDataInEditor($('#tag_id').val())
        }
    }).fail(function () {
        alert('Server Side Error, Please try again later!');
    });
});

function getToEditorUI() {
    $('.article_text_area').show();
    $('.article_pdf_area').hide();
    $('#add_pdf_link').html("");
    $('#uploaded_pdf_file').html("");
    $('#article_ui').val(null);
    $('#pdf_view').removeClass('active');
    $('#editor_view').addClass('active');
}

function getToPdfUI() {
    $('.article_pdf_area').show();
    $('.article_text_area').hide();
    $('#add_pdf_link').html("");
    $('#uploaded_pdf_file').html("");
    $('#article_ui').val(true);
    $('#editor_view').removeClass('active');
    $('#pdf_view').addClass('active');
    if (ARTICLE_PDF_PATH) {
        let lang_id = $('#article_lang').val() ? $('#article_lang').val() : 1;
        if (JSON.parse(ARTICLE_PDF_PATH)[lang_id]){
            let html = `<iframe src="${JSON.parse(ARTICLE_PDF_PATH)[lang_id]}" width="1000" height="600"></iframe>`;
            $('#uploaded_pdf_file').html(html);
            $('#add_pdf_link').html(`<button type="button"><a href="${JSON.parse(ARTICLE_PDF_PATH)[lang_id]}" style="margin-top:10px; text-align:center;color: black;text-decoration: none;" target="_blank">Fullscreen PDF</a></button>`)
        }
    }
}

function getQuestionsLocation(tag_id, lang_id, page_id=1) {
    $('#add_tag_step').hide();
    if(!tag_id) {
        return;
    }

    let url = `/admin/global_tagging?action=get_question_location`;
    $.get(url, {'tag_id': tag_id, "lang_id": lang_id, "page_id": page_id}, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
                html_table = generateTableHTMLforTests(json_data['paged_results'], json_data['page_max_row'], page_id);
                // Update pagination numbers with correct URLs
                let no_of_pages = Math.ceil(json_data['count'] / json_data['page_max_row']);
                if(no_of_pages > 0) {
                    // Show Pagination only if "no_of_pages" is more than 1
                    let pages_with_pagination = pagination(page_id, no_of_pages);
                    $.each (pages_with_pagination, function(_, data){
                        if (isNaN(data)) {
                            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            let link_info = `getQuestionsLocation(${tag_id}, ${lang_id}, ${data});`;
                            html_footer += `
                                <li onclick='${link_info}' class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    html_footer = `
                        <div class="col-sm-12" style="margin-top:20px; text-align:center;">
                            <button type="button" onclick="showPrevInterfaceForAddQuestionTag();" >Back</button>
                        </div>
                        <div aria-label="..." style="text-align:center;">
                            <div class="pagination">
                                ${html_footer}
                            </div>
                        </div>`;
                } else {
                    html_table = '<center><h4 class="text-danger">No details avaible</h4></center>';
                }
            } 
            else {
                alert(false, "Something went wrong");
            }
            $('#question_locations').html(html_table);                                               // Update table
            $("#question_location_footer").html(html_footer);
        }
    });
}


function generateTableHTMLforTests(filter_data, page_max_row, page_id = null) {
    let html = "";
    let current_page = page_id || 1;
    $.each (filter_data, function (index, data) {
        html += `
            <tr>
                <td style="vertical-align:middle;">${index + 1 + (current_page - 1) * page_max_row}</td>
                <td>${data.slice(0, 6).concat([`<u>${data[5]}</u>`]).join("<i class='glyphicon glyphicon-chevron-right' style='padding:5px;'></i>")}</td>
                <td style="vertical-align:middle;">
                    <a style="cursor: pointer;" href="/admin/freshdesk_get_question_details?test_id=${data[6]}&sec_id=${data[7]}&qid=${data[8]}" target="_blank">Open</a>
                </td>
            </tr>`;
    });
    html = `
        <table class="table table-bordered table-hover">
            <thead class="thead-light">
                <tr>
                    <th class="text-center">#</th>
                    <th class="text-center">Question Location</th>
                    <th class="text-center">Question Link</th>
                </tr>
            </thead>
            <tbody>
                ${html}
            </tbody>
        </table>`;
    return html;
}