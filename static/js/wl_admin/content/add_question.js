window.onload = init_onload();

function init_onload() {
    updateL0('L5_Section');
    $('.card_001').fadeIn(500);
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
        for (var idx = 0; idx < arr.length; ++idx) {
            child = arr[idx];
            if(id == 'lang_code') {
                options += `<option value="${child[0]}">${child[1]}</option>`;
            } else {
                options += `<option value="${child}">${child}</option>`;
            }
        }
        obj = document.getElementById(id);
        obj.innerHTML = options;
        c_val = getCookies()["qs_" + id];
        if (c_val) {
            obj.value = c_val;
        } else {
            obj.selectedIndex = -1;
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
    document.getElementById("displayed_q_no").innerHTML = data.curr_que
    // Updating Add Explanation Button for new questions.
    $('#btn_add_exp span').html(`Add Explanation`)
    $('#btn_add_exp').show();
    // Updating options for question (template_1)
    add_template_1();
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
        </table>`);
    $('#file').hide();
    $('#fileList').fadeIn(500);
}

function editNext() {
    if($('#hidden_q_no').length) {
        $('#edit_next').val("1");             // Set edit next to True
        $('form').find(':submit').click();    // Trigger form submit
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
    var url = `/admin/updateAjaxQuePreload?q_no=${q_no}&qs_L5=${cookies['qs_L5']}&qs_L5_Section=${cookies['qs_L5_Section']}&qs_lang_code=${cookies['qs_lang_code']}`;
    $.getJSON(url, function (resp) {
        // Update question
        $('#editable-question').trumbowyg('html', resp.result.data.q_string);
        // Update options
        $.each(resp.result.data.q_option, function(idx, opt) {
            $(`#editable-option${idx}`).trumbowyg('html', opt);
        });
        // Update explanation
        $(`#editable-explanation`).trumbowyg('html', resp.result.data.explanation);
    });
    $('#dangerModal').modal("hide");
}

function getCookies() {
    var pairs = document.cookie.split(";");
    var cookies = {};
    for (var i = 0; i < pairs.length; i++) {
        var pair = pairs[i].split("=");
        cname = (pair[0] + '').trim();
        cvalue = unescape(pair[1]).replace(/['"]+/g, '');
        cvalue = cvalue.replace('\\054', ',');
        cookies[cname] = cvalue;
    }
    return cookies;
}

function add_template_1() {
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
    var t_ele = ['#editable-question', '#editable-option0', '#editable-option1', '#editable-option2', '#editable-option3', '#editable-option4', '#editable-explanation'];
    init_trumbowyg(t_ele);
    html = `
        <option value="0">OPTION 1</option>
        <option value="1">OPTION 2</option>
        <option value="2">OPTION 3</option>
        <option value="3">OPTION 4</option>`;
    $('#answer').html(html);
    $('#add_5th_option').show();
}