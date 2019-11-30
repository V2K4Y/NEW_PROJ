"use strict";

$(document).on('card_visible', function() {
    // This trigger implies that the question is getting edited
    console.log(">> card visible");
    load_body();
});

function edit_q(q_no) {
    var url = window.location.href.split('?');
    window.location = url[0] + '?q_no=' + (parseInt(q_no) + 1);
}

function load_body() {
    /*
    Tasks:
        0. Create the q_template dropdown
        1. Updating Displayed Que No.
        2. Updating lang_supported in select.
        3. Updating slug_pos and slug_neg.
        4. Updating question string.
        5. Updating Explanation for answer.
        6. Updating Submit & Edit next button.
        7. Updating Edit Explanation Button if question has explantion part in answer array.
        8. Updating Options.
        9. Updating Answer Dropdown.
    */
    updateQtemplateDropdown();

    if(already_trumobyw()) {
        // Destroy
        $('#editable-passage').trumbowyg('empty');
        $('#editable-question').trumbowyg('empty');
        $('#editable-explanation').trumbowyg('empty');
        $('#add_options').html("");
        $('.answer').html("");
        console.log("already_trumbowyg");
    } else {
        init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation']);
    }

    var hidden_q_obj = $('#hidden_q_no').length;
    if (hidden_q_obj) {
        console.log('>> Edit case');
        var q_no = parseInt($('#hidden_q_no').val());
        // Updating Displayed Que No.
        $('#displayed_q_no').html( q_no + 1 );

        var cookies = getCookies();
        var url = `/admin/updateAjaxQuePreload?q_no=${q_no}&qs_L5=${cookies['qs_L5']}&qs_L5_Section=${cookies['qs_L5_Section']}${(cookies['qs_lang_code']) ? '&qs_lang_code='+cookies['qs_lang_code']:''}`;
        $.getJSON(url, function (resp) {
            if (!resp.status) {
                $('body').html(resp.msg);
            } else {
                add_edit_q(resp.result.data.last_q_no+1);               // Update question number dropdown
                $('#edit_q select').val(q_no);                          // Update selected question number
                $('#load_data_from_que').show();                        // Show load data question, as its a very handy function
                $('.disp_ques_no').hide();                              // Hide the pill which shows currently question number
                $('#edit_q').css("margin-left","0");                    // Remove the set margin as it was meant for ".disp_ques_no" only
                $('.ques_button').html(`Question No. ${q_no+1}`)        // Show the question number in question text-box as well
                // Updating lang_supported in select.
                update_lang_supp(resp.result.data.lang_supported, resp.result.data.lang_code);
                // Updating slug_pos in max_marks
                $('#max_marks').html(update_slug(resp.result.data.slug_pos, resp.result.data.max_marks));
                // Updating slug_neg in neg_marks
                $('#neg_marks').html(update_slug(resp.result.data.slug_neg, resp.result.data.neg_marks));
                // Updating follows previous checkbox
                if(resp.result.data.follows_previous) {
                    $('#follows_previous').prop('checked', true);
                }
                // Updating question template
                set_edit_template(resp.result.data.qtmpl, resp.result.data.q_option, resp.result.data.q_passage, resp.result.data.q_string, resp.result.data.ans_arr);
                // Updating Edit Explanation Button if question has explantion part in answer array
                if (resp.result.data.ans_arr[1]) {
                    $('#btn_add_exp span').html(`Edit Explanation`)
                    $('#btn_add_exp').show();
                } else {
                    $('#btn_add_exp span').html(`Add Explanation`)
                    $('#btn_add_exp').show();
                }
                /* Wiris mathml editor */
                var currentNode = null;
                $('.mathMlContainer').on('click', function(e){
                    currentNode = $(this);
                    $('#mathEditorCointainerDiv').toggle();
                    editor.setMathML($(this).html());                
                });
                $('#insert_formula').on('click', function(arg){
                    if(currentNode != null){
                        currentNode.html(editor.getMathML());
                        $('#editable-question').val($('.trumbowyg-editor').html());
                        currentNode = null;
                    }
                });

                // total_question is 1 less than the total no. of options we have. This is because we have one more option 'Edit Question' in the dropdown option list.
                var total_question = $('#edit_q select option').length - 1;
                if(q_no+1 < total_question) {
                    // Show `Submit & Edit Next` button only if we have next question to edit
                    $('#submit_n_edit_next').show();
                }
            }
        });
        $('#duplicate_into_other').parent().hide();
    }
}

function set_edit_template(qtmpl, q_option, q_passage, q_string, ans_arr) {
    $('#qa_template').val(qtmpl);
    updateQuestionAndExplanation(q_passage, q_string, ans_arr);
    if( qtmpl == 1 ) {
        edit_update_template_1(q_option, ans_arr);
    } else if( qtmpl == 2 ) {
        edit_update_template_2(q_option, ans_arr);
    } else if( qtmpl == 3 ) {
        edit_update_template_3(ans_arr);
    } else if( qtmpl == 4 ) {
        edit_update_template_4(ans_arr);
    } else if( qtmpl == 5 ) {
        edit_update_template_5(ans_arr);
    }
}

function updateQuestionAndExplanation(q_passage, q_string, q_ans_arr) {
    $('#editable-question').trumbowyg('html', q_string);                // Update question string
    $('#editable-explanation').trumbowyg('html', q_ans_arr[1]);         // Update question explanation
    if(q_passage) {
        $('#editable-passage').trumbowyg('html', q_passage);            // Update question passage
        $('#delete_passage_btn').fadeTo(500, 1);                        // Show Delete Button if passage exist
    }
}

function update_slug(slug_arr, marks) {
    var options = "";
    for (var idx = 0; idx < slug_arr.length; ++idx) {
        if (marks == slug_arr[idx])
            options += `<option value="${slug_arr[idx]}" selected>${slug_arr[idx]}</option>`;
        else
            options += `<option value="${slug_arr[idx]}">${slug_arr[idx]}</option>`;
    }
    return options;
}

function update_lang_supp(lg_arr, lang_code) {
    var options = "";
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        for(var idx = 0; idx<lg_arr.length; ++idx) {
            if(lang_code == lg_arr[idx])
                options += `<option value="${lg_arr[idx]}" selected>${json_data[lg_arr[idx]]['fullname']}</option>`;
            else
                options += `<option value="${lg_arr[idx]}">${json_data[lg_arr[idx]]['fullname']}</option>`;
        }
        $('#lang_code').html(options);
    });
}

function edit_update_template_1(options, q_ans_arr) {
    add_template_1();
    if(options.length == 5) {
        add5thOption();
    }
    $.each(options, function(idx, opt) {
        if( idx < ( q_ans_arr[0].length ) && q_ans_arr[0][idx] ) {
            $('#answer').val(idx).attr("selected");
        }
        $(`#editable-option${idx}`).trumbowyg('html', opt);
    });
}

function edit_update_template_2(options, q_ans_arr) {
    add_template_2();
    if( options.length == 5) {
        add5thOption();
    }
    var id = [];
    $.each(options, function(idx, opt) {
        if( idx < ( q_ans_arr[0].length ) && q_ans_arr[0][idx] ) {
            id.push(idx);
        }
        $(`#editable-option${idx}`).trumbowyg('html', opt);
    });
    $("#answer").val(id);
}

function edit_update_template_3(q_ans_arr) {
    add_template_3();
    $(`input:radio[class=form-check-input][value=${q_ans_arr[0][0]}]`).prop('checked', true);
}

function edit_update_template_4(q_ans_arr) {
    add_template_4();
    if( q_ans_arr[0][0] != q_ans_arr[0][1] ) {
        $('#allow_range').click();
    }
    $('#min_ans').val(q_ans_arr[0][0]);
    $('#max_ans').val(q_ans_arr[0][1]);
}

function edit_update_template_5(q_ans_arr) {
    add_template_5();
    $('#ans').val(q_ans_arr[0][0]);
}

function updateQtemplateDropdown() {
    var html = `
        <option id="4_option" value="1">4 Option</option>
        <option id="MCQ" value="2">Multi-Tick</option>
        <option id="TF" value="3">True/False</option>
        <option id="Sb_numeric" value="4">Subjective Numeric</option>
        <option id="Sb_non_numeric" value="5">Subjective Non-Numeric</option>
        `;
    $('#qa_template').html(html);
}

function already_trumobyw() {
    return $('#editable-question').parent().hasClass("trumbowyg-box trumbowyg-editor-visible trumbowyg-en trumbowyg");
}

function add_edit_q(last_q_no) {
    // Update the dropdown which lists the question numbers. User can use this dropdown to move to any other question for editing.
    var html_modal_select = "";
    var html = `<option disabled selected>Edit Question</option>`;
    for(var q_no=1; q_no < last_q_no;q_no++) {
        html += `<option value="${q_no-1}">Edit Ques: ${q_no}</option>`;
        html_modal_select += `<option value="${q_no-1}">${q_no}</option>`;
    }
    $('#edit_q select').html(html);                         // Update question edit dropdown
    $('#dangerModal select').html(html_modal_select);       // Update load question modal
}

