"use strict";
var LANG_MAP = {}
var PREVIOUS_PASSAGE_DATA = null;
window.onload = init_onload();

function init_onload() {
    updateL0('L5_Section');
    $('.card_001').fadeIn(500);
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        for(var key in json_data)
            LANG_MAP[key] = json_data[key]['fullname'];
    });
}

// One by one the functionality of updateL5_SectionMarksCallback() is transferred in init_ontrigger()
$(document).on('add_question_ready', function(data) {
    console.log(">> add_question_ready");
    init_ontrigger(data);
});

function init_ontrigger(data) {
    /*
    Tasks:
        1.Updating follow last question.
        2.Updating duplicate_into_other.
        3.Updating load_data_from_que.
    */
    function objUpdate(id, arr) {
        /*
        Generic functiuon to do the tasks below:
         1. +ve mark update
         2. -ve mark update
         3. Update language choosen
         4. Updating Add Explanation Button for new questions.
        */
        var options = "";
        if(id == 'lang_code') {
            for(var idx = 0; idx<arr.length; ++idx) {
                options += `<option value="${arr[idx]}">${LANG_MAP[arr[idx]]}</option>`;
            }
            $(`#${id}`).html(options);
        }
        else {
            for (var idx = 0; idx < arr.length; ++idx) {
                child = arr[idx];
                options += `<option value="${child}">${child}</option>`;
            }
            $(`#${id}`).html(options);
        }
        var c_val = getCookies()["qs_" + id];
        if (c_val) {
            $(`#${id}`).val(c_val);
        } else {
            $(`#${id}`)[0].selectedIndex = -1;
        }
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

    // Updating slug_pos, slug_neg, lang_supported and displayed_q_no which was lastly done in qs_taxonomy_update.js
    // +ve mark update
    objUpdate("max_marks", data.slug_pos);
    // -ve mark update
    objUpdate("neg_marks", data.slug_neg);
    // Update language choosen
    objUpdate("lang_code", data.lang_supported);
    // Update displayed question number
    $('#displayed_q_no').html(data.curr_que);
    add_edit_q(data.curr_que); 
    // Updating Add Explanation Button for new questions.
    $('#btn_add_exp span').html(`Add Explanation`)
    $('#btn_add_exp').show();
    // Updating options for question (default parse add_template_1)
    var c_val;
    if(getCookies()["qs_qa_template"])
        c_val = getCookies()["qs_qa_template"];
    if(c_val) {
        $('#qa_template').val(c_val);
        set_template(c_val);
    } else {
        document.getElementById('qa_template').selectedIndex = -1;
    }
}

function addExplanationAction(obj) {
    $(obj).hide();
    $('.explanation_textarea').fadeIn(500);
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
    // Task 1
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
    // Task 2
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
    $('#fileList').html(`
        <table border="1" align="center">
            <tr><th style="padding:0 20px;">Files Added</th></tr>
            ${html}
        </table>
        <br>
        <button class="btn btn-sm" type="button" onclick="resetImages()">Reset Images</button>
        `);
    $('#file').hide();
    $('#fileList').fadeIn(500);
}

function resetImages() {
    $('#fileList').html('');
    $('#file').val('');
    $('#file').show();
}

function editNext() {
    if($('#hidden_q_no').length) {
        $('#edit_next').val("1");                   // Set edit next to True
        $('form').find('button:submit').click();    // Trigger form submit
    } else {
        alert('Invalid Flow');
    }
}

function add5thOption() {
    // Update option with new textarea
    var html = `
        <div>
            <div class="textbox_heading">
                <button class="btn btn-sm btn-danger" type="button" disabled>OPTION 5
            </div>
            <div class="option_textarea">
                <textarea name="option4" id="editable-option4" required></textarea>
            </div>
        </div>
        `;
    $('.card_002 .option:eq(0)').append(html);
    // Initialize textarea with trumbowyg
    $('#editable-option4').trumbowyg(createOption('#editable-option4'));
    // Update answer dropdown
    $('.card_002 .answer select').append('<option value="4">OPTION 5</option>');
    $('#answer').prop("selectedIndex",-1)
    // Hide the button
    $('#add_5th_option').hide();
}

function showQuestionLoadModal() {
    // Before showing the modal make sure that language is selected
    if($('#lang_code').find(":selected").val()) {
        $('#dangerModal').modal("show");
    } else {
        alert("Choose a language first !");
    }
}

function modalSubmitAction() {
    function updateEditor(id, data) {
        //$(`#${id}`).parent().find('.trumbowyg-editor').html(data);
        $(`#${id}`).trumbowyg('html', data);
    }
    var cookies = getCookies();
    var q_no = $('#dangerModal select').find(":selected").val();
    var lang_code = cookies['qs_lang_code'];
    if(!lang_code) {
        lang_code = $("#lang_code").val();
    }
    var url = `/admin/updateAjaxQuePreload?q_no=${q_no}&qs_L5=${cookies['qs_L5']}&qs_L5_Section=${cookies['qs_L5_Section']}&qs_lang_code=${lang_code}`;
    $.getJSON(url, function (resp) {
        // Update question
        $('#editable-question').trumbowyg('html', resp.result.data.q_string);
        // Updating question template
        set_edit_template(resp.result.data.qtmpl, resp.result.data.q_option, resp.result.data.q_passage,  resp.result.data.q_string, resp.result.data.ans_arr);
        // Update explanation
        $(`#editable-explanation`).trumbowyg('html', resp.result.data.ans_arr[1]);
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

function add_template_1() {
    function addAnswer() {
        return `
        <div class="btn btn-sm btn-danger" type="button" disabled>
            <span style="font-size: 1.1em; font-weight: bold">ANSWER</span>&nbsp;
            <select name='answer' id='answer' required>
                <option value="0">OPTION 1</option>
                <option value="1">OPTION 2</option>
                <option value="2">OPTION 3</option>
                <option value="3">OPTION 4</option>
            </select>
        </div>
        `;
    }
    var html = `
    <div>
        <div class="textbox_heading">
            <button class="btn btn-sm btn-danger" type="button" disabled>OPTION 1
        </div>
        <div class="option_textarea">
            <textarea name="option0" id="editable-option0" required></textarea>
        </div>
    </div>
    <div>
        <div class="textbox_heading">
            <button class="btn btn-sm btn-danger" type="button" disabled>OPTION 2
        </div>
        <div class="option_textarea">
            <textarea name="option1" id="editable-option1" required></textarea>
        </div>
    </div>
    <div>
        <div class="textbox_heading">
            <button class="btn btn-sm btn-danger" type="button" disabled>OPTION 3
        </div>
        <div class="option_textarea">
            <textarea name="option2" id="editable-option2" required></textarea>
        </div>
    </div>
    <div>
        <div class="textbox_heading">
            <button class="btn btn-sm btn-danger" type="button" disabled>OPTION 4
        </div>
        <div class="option_textarea">
            <textarea name="option3" id="editable-option3" required></textarea>
        </div>
    </div>`;
    $('#add_options').html(html);
    var t_ele = ['#editable-passage', '#editable-question', '#editable-option0', '#editable-option1', '#editable-option2', '#editable-option3', '#editable-option4', '#editable-explanation'];
    init_trumbowyg(t_ele);
    $(".answer").html(addAnswer());
    $('#answer').parent().show();
    $("#answer").prop("selectedIndex", -1);
    $('#add_5th_option').show();
}

function add_template_2() {
    add_template_1();
    $('#answer').attr('multiple', 'multiple');
}

function add_template_3() {
    var html = `
    <div class="form-group row">
        <div class="col-md-9 col-form-label">
            <div class="form-check">
                <input class="form-check-input" type="radio" value="1" name="radios" required>
                <label class="form-check-label" for="true">
                    <button class="btn btn-sm btn-primary" type="button" disabled>True</button>
                </label>
            </div>
            <br>
            <div class="form-check">
                <input class="form-check-input" type="radio" value="0" name="radios" required>
                <label class="form-check-label" for="false">
                    <button class="btn btn-sm btn-primary" type="button" disabled>False</button>
                </label>
            </div>
        </div>
    </div>`;
    $('#add_options').html("");
    $(".answer").html(html);
    init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation']);
    $('#add_5th_option').hide();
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
            <input class="form-control" id="min_ans" type="text" name="min_ans" required>
        </div>
    </div>
    <div class="max_ans row justify-content-center" style="display: none">
        <label class="col-md-3 col-form-label" for="max_ans">
            <button class="btn btn-sm btn-danger" type="button" disabled>MAX ANSWER :</button>
        </label>
        <div>
            <input class="form-control" id="max_ans" type="text" name="max_ans" required>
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
    init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation']);
    $('#add_5th_option').hide();
}

function add_template_5() {
    var html = `
    <div class="form-group row">
        <label class="col-md-3 col-form-label" for="ans">
            <button class="btn btn-sm btn-danger" type="button" disabled>ANSWER :</button>
        </label>
        <div class="col-md-9 col-form-label" style="text-align: left;">
            <input class="form-control" type="text" placeholder="Enter the Subjective Answer" class="answer_inputarea" name="ans" id="ans" required></input>
            <span class="text-muted small">Case Sensitive</span>
        </div>
    </div>`;
    $('#add_options').html("");
    $(".answer").html(html);
    $(".answer").css({ "padding-left": "10%", "padding-right": "10%" });
    init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation']);
    $('#add_5th_option').hide();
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
        var cookies = getCookies();
        var q_no = $('#edit_q select').val();
        if(!$.isNumeric(q_no)) {
            q_no = $('#dangerModal select option:last-child').val();
        } else {
            q_no = parseInt(q_no) - 1;
        }
        var lang_code = cookies['qs_lang_code'];
        if(!lang_code) {
            lang_code = $("#lang_code").val();
        }
        var url = `/admin/updateAjaxQuePreload?q_no=${q_no}&qs_L5=${cookies['qs_L5']}&qs_L5_Section=${cookies['qs_L5_Section']}&qs_lang_code=${lang_code}`;
        $.getJSON(url, function (resp) {
            var resp_data = resp.result.data;
            PREVIOUS_PASSAGE_DATA = resp_data.q_passage;
            $('#editable-passage').trumbowyg('html', resp_data.q_passage);
        });
    } else {
        $('#editable-passage').trumbowyg('html', '');
    }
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
    var question_val = $('#editable-question').trumbowyg('html').trim();
    if (!question_val) {
        showQuestionEditor();
        $('form').find('input:submit').click();    // Trigger form submit
        return;
    }
    $('#editable-passage').trumbowyg('enable');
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