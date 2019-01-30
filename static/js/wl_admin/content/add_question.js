window.onload = init_onload();

function init_onload() {
    updateL0('L5_Section');
    $('.card_001').fadeIn(500);
}

// One by one the functionality of updateL5_SectionMarksCallback() is transferred in init_ontrigger()
$(document).on('add_question_ready', function(data) {
    console.log(">> add_question_ready");
    //console.log(data.length);
    init_ontrigger(data.length);
});

function init_ontrigger(lang_len) {
    /*
    Tasks:
        1.Updating follow last question.
        2.Updating duplicate_into_other.
        3.Updating load_data_from_que.
    */

    // Show the relevant parts for add question
    $('#follows_previous').parent().show();
    $('#duplicate_into_other').parent().show();
    $('#load_data_from_que').show();
    // Toggle display of duplicate question checkbox if there is only 1 language
    if ( lang_len == 1) {
        $('#duplicate_into_other').parent().hide();
    } else {
        $('#duplicate_into_other').parent().show();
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

function add5thOption(obj) {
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
    $(obj).hide();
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