"use strict";
let LANG_MAP = {}
let PREVIOUS_PASSAGE_DATA = null;
let PREVIOUS_EXPLANATION_PASSAGE_DATA = null;
let PREVIOUS_SHORT_EXPLANATION_DATA = null;
let TOPIC_TAG_IDS_WHICH_MUST_HAS_PASSAGE = [];
window.onload = init_onload();

function init_onload() {
    function updateGlobalLangMap() {
        $.getJSON('/static/json/languages_map.json', function(json_data) {
            for(var key in json_data)
                LANG_MAP[key] = json_data[key]['fullname'];
        });
    }
    let no_dropdown_case = true;
    updateL0('L5_Section', no_dropdown_case);
    $('.card_001').fadeIn(500);
    updateGlobalLangMap();

    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        addImageHighlightingInEditor();
        if ($('#hidden_q_no').val() === undefined) {
            $('#insert_que_at_button').show();                                                                                    // Show button to insert question at desired position
        }
        $('#btn_add_img').hide();
    }
}

// One by one the functionality of updateL5_SectionMarksCallback() is transferred in init_ontrigger()
$(document).on('add_question_ready', function(data) {
    console.log(">> add_question_ready");
    init_ontrigger(data);
});

function init_ontrigger(data) {
    /*
    Tasks:
        1.Update follow last question.
        2.Update duplicate_into_other.
        3.Update load_data_from_que.
    */

    function objUpdate(id, arr) {
        /*
        Generic function to do the tasks below:
            1. +ve mark update
            2. -ve mark update
            3. Update language choosen
            4. Updating Add Explanation Button for new questions.
        */
        var option_html = "";
        $.each(arr, function(_, value) {
            var option_txt = (id == 'lang_code') ? LANG_MAP[value]: value;
            option_html += `<option value="${value}">${option_txt}</option>`;
        });
        $(`#${id}`).html(option_html);
        var c_val = getCookies()["qs_" + id];
        $(`#${id}`).val(c_val);
    }

    // Show the relevant parts for add question
    $('#follows_previous').parent().show();
    $('#duplicate_into_other').parent().show();
    $('#load_data_from_que').show();
    // Toggle display of duplicate question checkbox if there is only 1 language
    if ( data.length == 1) {
        $('#duplicate_into_other').parent().hide();
    } else {
        $('#duplicate_into_other').parent().show();
    }

    updateSecTopic(data.sec_topic);                 // Update Question Topic Dropdown
    TOPIC_TAG_IDS_WHICH_MUST_HAS_PASSAGE =  data.topic_tag_ids_which_must_has_passage;
    // Updating slug_pos, slug_neg, lang_supported and displayed_q_no which was lastly done in qs_taxonomy_update.js
    objUpdate("max_marks", data.slug_pos);          // +ve mark update
    objUpdate("neg_marks", data.slug_neg);          // -ve mark update
    objUpdate("lang_code", data.lang_supported);    // Update language choosen

    $('#displayed_q_no').html(data.curr_que);       // Update displayed question number
    addQuestionPosition(data.curr_que)
    add_edit_q(data.curr_que); 
    $('#btn_add_exp span').html(`Add Explanation`)  // Updating Add Explanation Button for new questions.
    $('#btn_add_exp').show();
    $('#btn_close_add_exp').hide();
    // Updating options for question (default parse add_template_1)
    var c_val = getCookies()["qs_qa_template"];
    if(c_val) {
        $('#qa_template').val(c_val);
        set_template(c_val);
    }
}

function addExplanationAction(obj) {
    $(obj).hide();
    $('#btn_close_add_exp').show();
    $('.explanation_textarea').parent().fadeIn(500);
}

function closeAddExplanationAction(obj){
    $(obj).hide();
    $('#editable-explanation').trumbowyg('empty');
    $('#editable-short-explanation').trumbowyg('empty');
    $('#editable-explanation-passage').trumbowyg('empty');
    $('.explanation_textarea').parent().fadeOut(500);
    $('#btn_add_exp').show();
}

function addFileAction(obj) {
    $(obj).hide();
    $('.attachments').parent().fadeIn(500);
}

function checkAllHidden(obj) {
    /*
    It has 2 roles:
        1. When both the btns (Add Explanation & Images) are hidden, there is an extra space available beacuse of div: text-center
           This functions keeps a check, that if all buttons in it are hidden, then entire div gets hidden to prevent extra space floating around.
        2. When "Add Images" button gets clicked and and its not the last button, then file upload section needs have more padding for showing,
           for aesthetic reasons.
    */

    /********************************* TASK 1 *********************************/
    var btns = $(obj).find('button');
    var hidden_count = 0;
    $.each(btns, function(_, btn) {
        if($(btn).is(":hidden")) {
            hidden_count += 1;
        }
    });
    if (hidden_count == btns.length) {
        $(obj).hide();
    }

    /********************************* TASK 2 *********************************/
    if ($('#btn_add_img').is(":hidden")) {
        if ($(obj).find('button:visible').length) {
            // If still some buttons are visible, then add extra space
            $('#file').parent().parent().css("margin-bottom", "12px");
        } else {
            // Otherwise not needed
            $('#file').parent().parent().css("margin-bottom", "");
        }
    }
}

function showAddedFiles() {
    var html = "";
    for (var i = 0; i < $('#file')[0].files.length; ++i) {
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

function editNext() {
    checkQuesEditorValidity();
    if($('#hidden_q_no').length) {
        $('#edit_next').val("1");                   // Set edit next to True
        $('form').find('input:submit').click();    // Trigger form submit
    } else {
        alert('Invalid Flow');
    }
}

function addAnotherOption() {
    function getNewOptionID() {
        // Retrun a unique id for new option
        function getRandomInt(min=1, max=100000) {
            min = Math.ceil(min);
            max = Math.floor(max);
            return Math.floor(Math.random() * (max - min)) + min; //The maximum is exclusive and the minimum is inclusive
        }
        return Date.now()+getRandomInt();
    }

    var existingOptionsLength = $('#answer option').length;
    if (existingOptionsLength > 7) {
        generateAlert(false, 'Max 8 options supported!');
        return;
    }
    var newOptionID = getNewOptionID();
    // Update option with new textarea
    var html = `
        <div class="single_option">
            <div class="textbox_heading">
                <button class="btn btn-sm btn-danger" type="button" disabled>OPTION ${existingOptionsLength+1}
                    <span class="cross" onclick="deleteOption(this);">
                        <i class="cui-circle-x" style="font-size: 1.2em;"></i>
                    </span>
                </button>
            </div>
            <div class="option_textarea">
                <textarea name="options" id="editable-option${newOptionID}" required></textarea>
            </div>
        </div>`;

    $('.card_002 .option:eq(0)').append(html);                                      // Initialize textarea with trumbowyg
    let trumbowyg_custom_options = {
        'enable_fullscreen_option': true,
        'lang': getCookies()['qs_lang_code']
    };
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        trumbowyg_custom_options['image_resize_options'] = true;
    }
    init_trumbowyg([`#editable-option${newOptionID}`], trumbowyg_custom_options);            // Update answer dropdown
    $('.card_002 .answer select').append(`<option value="${existingOptionsLength}">OPTION ${existingOptionsLength+1}</option>`);
    $('#answer').prop("selectedIndex",-1)
    if (existingOptionsLength >= 7) {
        $('#add_another_option').hide();                                                    // Hide `Add 5th Option` button
    }
}

function addImageHighlightingInEditor() {
    let image_highlighting = `
        <style>
            /* Image highlighting*/
            .trumbowyg-editor img {
                display: inline-block;
                font-size: 18px;
                color: #333;
                outline: 2px dashed transparent;
                transition: outline 1s ease;
                animation: outline-pulse 1s ease-in-out infinite;
            }
            /* Define the pulsing animation */
            @keyframes outline-pulse {
                0% {
                    outline-color: #f00;
                }
            }
        </style>`;
    $('head').append(image_highlighting);
}

function showQuestionLoadModal() {
    // Before showing the modal make sure that language is selected
    if($('#lang_code').find(":selected").val()) {
        $('#lang_code_to_load_que_data').html($('#lang_code').html());
        $('#dangerModal').modal("show");
    } else {
        alert("Choose a language first !");
    }
}

function modalSubmitAction() {
    let cookies = getCookies();
    let q_no = $('#que_no_to_load_que_data').find(":selected").val();
    if(q_no === null || q_no === undefined || q_no === '') {
        alert("Please select valid question number.");
        return;
    }
    let lang_code = $('#lang_code_to_load_que_data').find(":selected").val();

    // If the question number and lang_code of the current question and question from where data is to be loaded are same then there will be no need of API call, so return and hide the modal.
    if (q_no === $('#edit_q select').find(':selected').val() && $('#lang_code').val() === $('#lang_code_to_load_que_data').val()) {
        alert("Question number and language are the same as the current question.\nPlease choose a different language or question number.");
        return;
    }

    let request_ds = {
        'q_no': q_no,
        'qs_L2': cookies['qs_L2'],
        'qs_L5': cookies['qs_L5'],
        'qs_L5_Section': cookies['qs_L5_Section'],
        'qs_lang_code': lang_code
    };

    let url = `/admin/updateAjaxQuePreload`;
    $.getJSON(url, request_ds, function (resp) {
        if (resp.status) {
            let data = resp.result.data;
            // Updating question template
            set_edit_template(data.qtmpl, data.q_option, data.q_passage, data.q_string, data.ans_arr, data.sol_passage, data.qa_topic_id, data.qa_difficulty_id, data.max_marks, data.neg_marks);
            if (data.q_passage) $('#edit_passage_btn').trigger('click');
            if (data.sol_passage) $('#edit_explanation_passage_btn').trigger('click');
        }
    });
    $('#dangerModal').modal("hide");
}

function getCookies() {
    var pairs = document.cookie.split(";");
    var cookies = {};
    for (var i = 0; i < pairs.length; i++) {
        var pair = pairs[i].split("=");
        var cname = (pair[0] + '').trim();
        var cvalue = unescape(pair[1]).replace(/['"]+/g, '');
        cvalue = cvalue.replace('\\054', ',');
        cookies[cname] = cvalue;
    }
    return cookies;
}

function add_template_1(options_length=null) {
    function addAnswer(options_length) {
        var html = '';
        for(let i=0; i<options_length; i++) {
            html += `<option value="${i}">OPTION ${i+1}</option>`;
        }
        return `
        <div class="btn btn-sm btn-danger" type="button" style="display: inline-table" disabled>
            <div style="display: table-cell; vertical-align: middle;">
                <span style="font-size: 1.1em; font-weight: bold">ANSWER</span>&nbsp;
            </div>
            <select name='answer' id='answer' required>${html}</select>
        </div>`;
    }

    options_length = options_length ? options_length : 4;
    var html = "";
    for(var opt=0; opt < options_length; opt ++) {
        html += `
            <div class="single_option">
                <div class="textbox_heading">
                    <button class="btn btn-sm btn-danger" type="button" disabled>OPTION ${opt + 1}
                        <span class="cross" onclick="deleteOption(this);">
                            <i class="cui-circle-x" style="font-size: 1.2em;"></i>
                        </span>
                    </button>
                </div>
                <div class="option_textarea">
                    <textarea name="options" id="editable-option${opt}" required></textarea>
                </div>
            </div>`;
    }

    $('#add_options').html(html);
    let trumbowyg_custom_options = {
        'enable_fullscreen_option': true,
        'lang': getCookies()['qs_lang_code']
    };
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        trumbowyg_custom_options['image_resize_options'] = true;
    }
    let t_ele = ['#editable-passage', '#editable-question', '#editable-option0', '#editable-option1', '#editable-option2', '#editable-option3', '#editable-option4', '#editable-option5', '#editable-option6', '#editable-option7', '#editable-explanation', '#editable-explanation-passage', '#editable-short-explanation'];
    init_trumbowyg(t_ele, trumbowyg_custom_options);
    $(".answer").html(addAnswer(options_length));
    $('#answer').parent().show();
    $("#answer").prop("selectedIndex", -1);
    if (options_length > 7) {
        $('#add_another_option').hide();
    }
    else {
        $('#add_another_option').show();
    }
}

function add_template_2(option_length=null) {
    add_template_1(option_length);
    $('#answer').attr('multiple', 'multiple');
    $('.answer').append(`<br><b class="small text-muted">Press <code>ctrl + click</code> for multiselection</b>`);
}

function add_template_3() {
    var html = `
    <div class="form-group row">
        <div class="col-md-12 col-form-label">
            <div class="form-check">
                <input id="trueCheck" class="form-check-input" type="radio" value="1" name="radios" required>
                <label class="form-check-label" for="trueCheck">
                    <button class="btn btn-sm btn-primary disabled" type="button" onclick="trueCheck.click();">True</button>
                </label>
                &nbsp; &nbsp; &nbsp; &nbsp;
                <input id="falseCheck" class="form-check-input" type="radio" value="0" name="radios" required>
                <label class="form-check-label" for="falseCheck">
                    <button class="btn btn-sm btn-primary disabled" type="button" onclick="falseCheck.click();">False</button>
                </label>
            </div>
        </div>
    </div>`;
    $('#add_options').html("");
    $(".answer").html(html);
    let trumbowyg_custom_options = {
        'enable_fullscreen_option': true,
        'lang': getCookies()['qs_lang_code']
    };
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        trumbowyg_custom_options['image_resize_options'] = true;
    }
    init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation', '#editable-explanation-passage', '#editable-short-explanation'], trumbowyg_custom_options);
    $('#add_another_option').hide();
}

function add_template_4() {
    var html = `
    <div class="allow_range">
        <label class="col-md-3">Allow Range
            <input type="checkbox" id="allow_range" onclick="allowRange()">
        </label>
    </div>
    <div class="row justify-content-center">
        <label class="col-md-3 col-form-label" for="min_ans">
            <button class="btn btn-sm btn-danger" type="button" disabled>ANSWER :</button>
        </label>
        <div class="">
            <input class="form-control" id="min_ans" type="number" step='any' name="min_ans" required>
        </div>
    </div>
    <div class="max_ans row justify-content-center" style="display: none">
        <label class="col-md-3 col-form-label" for="max_ans">
            <button class="btn btn-sm btn-danger" type="button" disabled>MAX ANSWER :</button>
        </label>
        <div>
            <input class="form-control" id="max_ans" type="number" step='any' name="max_ans" required>
        </div>
    </div>`;
    $('#add_options').html("");
    $(".answer").html(html);
    $(".answer").css({ "padding-left": "10%", "padding-right": "10%" });

    $('#min_ans').change(function () {
        if(!$('#allow_range').is(":checked")) {
            $('#max_ans').val($('#min_ans').val());
        }
    });
    let trumbowyg_custom_options = {
        'enable_fullscreen_option': true,
        'lang': getCookies()['qs_lang_code']
    };
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        trumbowyg_custom_options['image_resize_options'] = true;
    }
    init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation', '#editable-explanation-passage', '#editable-short-explanation'], trumbowyg_custom_options);
    $('#add_another_option').hide();
}

function add_template_5() { 
    let html = `
    <div>
        <div class="textbox_heading">
            <button class="btn btn-sm btn-danger" type="button" disabled>ANSWER :</button>
        </div>
        <div style="text-align: left;">
            <div class="answer_inputarea">
                <textarea placeholder="Enter the Subjective Answer" name="ans" id="ans" required></textarea>
            </div>
            <span class="text-muted small">Case Sensitive</span>
        </div>
    </div>`;
    $('#add_options').html("");
    $(".answer").html(html);
    $(".answer").css({ "padding-left": "20%", "padding-right": "20%" });
    let trumbowyg_custom_options = {
        'enable_fullscreen_option': true,
        'lang': getCookies()['qs_lang_code']
    };
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        trumbowyg_custom_options['image_resize_options'] = true;
    }
    init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation', '#editable-explanation-passage', '#ans', '#editable-short-explanation'], trumbowyg_custom_options);
    $('#add_another_option').hide();
    }

function set_template(template_type) {
    Order(template_type, 'qs_qa_template');
    if (template_type == 1) {
        add_template_1();
    } else if (template_type == 2) {
        add_template_2();
    } else if (template_type == 3) {
        add_template_3();
    } else if (template_type == 4) {
        add_template_4();
    } else if (template_type == 5) {
        add_template_5();
    }
}

function allowRange() {
    var temp = $('#max_ans').val();
    if($('#allow_range').is(":checked")) {
        $('#min_ans').parent().parent().find('label button').html("MIN ANSWER");
        $('.max_ans').fadeIn(500);
        $('#max_ans').val(temp);
    }
    else {
        $('#min_ans').parent().parent().find('label button').html("ANSWER");
        $('.max_ans').fadeOut(500);
        $('#max_ans').val($('#min_ans').val());
    }
}

function updatePassageEditorFromPreviousQuestion(value) {
    var edit_delete_passage = $('#edit_delete_passage').val();
    if(edit_delete_passage == '1' || edit_delete_passage == '2') {
        // If passage is neither edited nor deleted then only change the passage data to its initial value
        return;
    }
    if(value) {
        $('#edit_delete_passage').val('');             // Since the passage is updated by previous question passage hence update input value to its initial value
        if(PREVIOUS_PASSAGE_DATA != null) {
            $('#editable-passage').trumbowyg('html', PREVIOUS_PASSAGE_DATA);
            return;
        }
        $('#edit_delete_explanation_passage').val('');             // Since the explanation passage is updated by previous explanation passage hence update input value to its initial value
        if(PREVIOUS_EXPLANATION_PASSAGE_DATA != null) {
            $('#editable-explanation-passage').trumbowyg('html', PREVIOUS_EXPLANATION_PASSAGE_DATA);
            return;
        }
        if (PREVIOUS_SHORT_EXPLANATION_DATA != null) {
            $('#editable-short-explanation').trumbowyg('html', PREVIOUS_SHORT_EXPLANATION_DATA);
            return;
        }
        let cookies = getCookies();
        let q_no = $('#edit_q select').val();
        if(!$.isNumeric(q_no)) {
            if ($('#que_no_to_load_que_data option:last-child').length > 0) {
                q_no = $('#que_no_to_load_que_data option:last-child').val();
            } else {
                alert("No previous question available.")
                $('#follows_previous').prop('checked', false);
                return;
            }
        } else {
            q_no = parseInt(q_no) - 1;
        }
        var lang_code = cookies['qs_lang_code'];
        if(!lang_code) {
            lang_code = $("#lang_code").val();
        }
        var url = `/admin/updateAjaxQuePreload?qs_L2=${cookies['qs_L2']}&q_no=${q_no}&qs_L5=${cookies['qs_L5']}&qs_L5_Section=${cookies['qs_L5_Section']}&qs_lang_code=${lang_code}`;
        $.getJSON(url, function (resp) {
            var resp_data = resp.result.data;
            PREVIOUS_PASSAGE_DATA = resp_data.q_passage;
            $('#editable-passage').trumbowyg('html', resp_data.q_passage);
            PREVIOUS_EXPLANATION_PASSAGE_DATA = resp_data.sol_passage;
            $('#editable-explanation-passage').trumbowyg('html', resp_data.sol_passage);
            if (resp_data.ans_arr.length === 3 && 'sh_exp' in resp_data.ans_arr[2]) {
                PREVIOUS_SHORT_EXPLANATION_DATA = resp_data.ans_arr[2]['sh_exp'];
                $('#editable-short-explanation').trumbowyg('html', resp_data.ans_arr[2]['sh_exp']);
            }
        });
    } else {
        $('#editable-passage').trumbowyg('html', '');
    }
}

function showExplanationEditor(el) {
    $('.explanation_passage_container').hide();                     // Hide sol_passage editor
    $('.short_explanation_container').hide(); 
    $('#delete_explanation_passage_btn').parent().hide();
    $('.explanation_container').show();                             // Show explanation editor
    $('.expl_button').addClass('active disabled');
    $('.expl_passage_button').removeClass('active disabled');
    $('.short_expl_button').removeClass('active disabled');
}

function showExplanationPassageEditor(el) {
    $('.explanation_container').hide();                             // Hide explanation editor
    $('.short_explanation_container').hide(); 
    $('.explanation_passage_container').show();                     // Show sol_passage editor
    $('.expl_button').removeClass('active disabled');
    $('.short_expl_button').removeClass('active disabled');
    $('.expl_passage_button').addClass('active disabled');
    $('#edit_explanation_passage_btn').parent().fadeIn(500);
}

function showShortExplanationEditor() {
    $('#editable-short-explanation').trumbowyg('enable');
    $('.explanation_container').hide();                           // Hide explanation editor
    $('.explanation_passage_container').hide(); 
    $('.short_explanation_container').show();  
    $('#delete_explanation_passage_btn').parent().hide();
    $('.expl_button').removeClass('active disabled');
    $('.expl_passage_button').removeClass('active disabled');
    $('.short_expl_button').addClass('active disabled');
}

function showQuestionEditor(el) {
    $('.passage_container').hide();                     // Hide passage editor
    $('#delete_passage_btn').parent().hide();
    $('.question_container').show();                    // Show question editor
    $('.ques_button').addClass('active disabled');
    $('.passage_button').removeClass('active disabled');
}

function showPassageEditor(el) {
    $('.question_container').hide();                    // Hide question editor
    $('.passage_container').show();                     // Show passage editor
    $('.ques_button').removeClass('active disabled');
    $('.passage_button').addClass('active disabled');
    $('#edit_passage_btn').parent().fadeIn(500);
}

function checkQuesEditorValidity() {
    // Question editor and passage editor will not be present both at the same time.
    // If the question editor is hidden by the passage editor then it will raise
    // 'form element is not focusable' error. That's why this extra check is required
    // to explicitly check question editor value.
    let question_val = $('#editable-question').trumbowyg('html').trim();
    // This code is added to update all trumbowyg editors on page with changes made in them
    // by external extensions like grammarly. If any keyboard key is not pressed after insert
    // editor does not sync those changes automatically.
    // So we run this code before form submit to ensure correct data submission.
    $('textarea.trumbowyg-textarea').each(function() {
        $(this).trumbowyg('execCmd', {cmd: 'syncTextarea'});
    });
    if (!question_val) {
        showQuestionEditor();
        $('form').find('input:submit').click();    // Trigger form submit
        return;
    }
    $('#editable-passage').trumbowyg('enable');
    $('#editable-explanation-passage').trumbowyg('enable');
}

function editDeleteExplanationPassage(value) {
    // Enable Explanation passage editor so the changes can be done
    $('#editable-explanation-passage').trumbowyg('enable');
    if(value == 1) {
        $('#edit_explanation_passage_btn').removeClass('disabled');
        // Show Delete Explanation passage btn
        $('#delete_explanation_passage_btn').css('visibility', 'visible');
    } else {
        // Enable Explanation Passage editor and clear current data of the passage
        $('#editable-explanation-passage').trumbowyg('html', '');
    }
    $('#copy_explanation_btn').css('visibility', 'visible');    // Show Copy Explanation btn
    $('#edit_delete_explanation_passage').val(value);
}

function copyExplanationContentIntoExplanationPassageEditor(){
    $('#editable-explanation-passage').trumbowyg('html', $('#editable-explanation').val());
}

function editDeletePassage(value) {
    if(value == 1) {
        // Enable passage editor so the changes can be done
        $('#editable-passage').trumbowyg('enable');
        $('#edit_passage_btn').removeClass('disabled');
        // Show Delete passage btn
        $('#delete_passage_btn').fadeTo(500, 1);
    } else {
        // Enable Passage editor and clear current data of the passage
        $('#editable-passage').trumbowyg('html', '');
        $('#editable-passage').trumbowyg('enable');
    }
    $('#edit_delete_passage').val(value);
}

function enableTaxonomyDropdown() {
    // Enable all taxonomy dropdowns before post request so that their value can be passed on to the server.
    $.each(['L0', 'L1', 'L2', 'L3', 'L4', 'L5'], function(_, html_id) {
        $(`#${html_id}`).prop('disabled', false);
    });
}

function deleteOption(e) {
    // Minimum options should be 4
    if ($("#add_options .single_option").length > 3) {
        // Remove current option
        $(e).parent().parent().parent().fadeOut('slow', function() {
            $(this).remove();
            addUpdateTooltipOnTrumbowygEditorContentImages();
            // $(e).parent().parent().parent().remove('slow');
            let allOptions = $("#add_options .single_option");
            // Update option number for remaining
            allOptions.each(function(index, node) {
                $(node).find('.textbox_heading button').html(`
                OPTION ${index+1}
                <span class="cross" onclick="deleteOption(this);">
                    <i class="cui-circle-x" style="font-size: 1.2em;"></i>
                </span>`);
                $(node).find('.delete_option').html(`DELETE OPTION ${index+1}`);
            });
            // Remove the last option from answer select box
            $("#answer option:last").remove();
            $('#answer').prop("selectedIndex",-1);
            // Show add_another_option button if the total no of options is less than 8
            if (allOptions.length < 8) {
                $('#add_another_option').show();
            }
        });
    }
    else {
        generateAlert(false, 'Minimum 3 options should be there !');
    }
}

function submitLatexInput() {
    // Get input container id in which the text has to be routed
    let triggerer_trumbowyg_id = $('#latex_modal_container .triggerer_trumbowyg_id').html();
    // Earlier below insertion was done using "exec" command. Bu it was having some side-effects like sometimes extra html tags were getting introduced
    // So currently we are going with appending at end, as a less friendly method, just to preseve the original text formatting.
    let current_html = $(triggerer_trumbowyg_id).trumbowyg('html');
    let text_area_html = $('#latex_modal_container textarea').val();
    // We remove the white-spacing only bwteen "start if tag and first character" and "last chracter and end tag". E.g. <p>\n Hello\nWorld\n </p>
    // In the example above we remove the new line before "Hello" and after "World" but preserved everything in between.
    // Its done because we would be converting newlines to <br /> tags. And for that reason we need only valid whitespaces to preserve the real alignment.
    text_area_html = text_area_html.replace(/(<(pre|script|style|textarea)[^]+?<\/\2)|(^|>)\s+|\s+(?=<|$)/g, "$1$3");           // Regex source: https://stackoverflow.com/a/40026669/6554681
    // Covert the newline to <br/> tags to preserve alignment in HTML
    text_area_html = text_area_html.replace(/(?:\r\n|\r|\n)/g, '<br />');
    // Wrap the content in a HTML tag. Otherwise Trumbowyg will wrap every newline character with a Paragaraph tag through its function "semanticCode()"
    // That would lead to the destruction of LaTeX code.
    text_area_html = `<div>${text_area_html}</div>`;
    // Update the new HTML in textarea
    let new_html = current_html + text_area_html;
    $(triggerer_trumbowyg_id).trumbowyg('html', new_html);
    // Close the modal
    $('#latex_modal_container').modal('hide');
}

$('#latex_modal_container').on('shown.bs.modal', function () {
    // Event listener to automatically highlight the cursor in the text-area
    $('#latex_modal_container textarea').focus();
});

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

function addQuestionPosition(last_q_no) { // Add dropdown options to the Insert Question At select menu
    let html = `<option disabled selected>Question Postion</option>`;
    for (let q_no = 1; q_no < last_q_no; q_no++) {
        html += `<option value="${q_no - 1}">${q_no}</option>`;
    }
    $('select[name="insert_que_at"').html(html);    // Update question edit dropdown
}

function refreshEditorForLanguage() {
    for (const iterator of $('textarea')) {
        $(iterator).trumbowyg('destroy');
    }
    let trumbowyg_custom_options = {
        'enable_fullscreen_option': true,
        'lang': getCookies()['qs_lang_code']
    };
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        trumbowyg_custom_options['image_resize_options'] = true;
    }
    let textarea_elements = ['#editable-option0', '#editable-option1', '#editable-option2', '#editable-option3', '#editable-option4', '#editable-option5', '#editable-option6', '#editable-option7', '#editable-passage', '#editable-question', '#editable-explanation', '#editable-explanation-passage', '#ans', '#editable-short-explanation']
    init_trumbowyg(textarea_elements, trumbowyg_custom_options);
}