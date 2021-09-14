"use strict";

let QC_ID = null;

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

    if (!WHITELABEL_PRIVILEDGE_CLIENT) {
        // Remove Explanation Passage button for non-priveledge client.
        $('.expl_passage_button').hide();
    }

    if(alreadyTrumbowyg()) {
        // Destroy
        $('#editable-passage').trumbowyg('empty');
        $('#editable-explanation-passage').trumbowyg('empty');
        $('#editable-question').trumbowyg('empty');
        $('#editable-explanation').trumbowyg('empty');
        $('#add_options').html("");
        $('.answer').html("");
        console.log("already_trumbowyg");
    } else {
        init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation', '#editable-explanation-passage']);
    }

    var hidden_q_obj = $('#hidden_q_no').length;
    if (hidden_q_obj) {
        console.log('>> Edit case');
        var q_no = parseInt($('#hidden_q_no').val());
        $('#displayed_q_no').html( q_no + 1 );                          // Updating Displayed Que No.

        var cookies = getCookies();
        var request_ds = {
            'q_no': q_no,
            'qs_L2': cookies['qs_L2'],
            'qs_L5': cookies['qs_L5'],
            'qs_L5_Section': cookies['qs_L5_Section']
        };
        if(cookies['qs_lang_code']) {
            request_ds['qs_lang_code'] = cookies['qs_lang_code'];
        }

        var url = `/admin/updateAjaxQuePreload`;
        $.getJSON(url, request_ds, function (resp) {
            if (!resp.status) {
                $('body').html(resp.msg);
            } else {
                var resp_data = resp.result.data;
                
                let qc_details = resp_data.qc_details;
                if (qc_details) {
                    // Show modal if QC is passed
                    if (qc_details.status) {
                        let verified_type = qc_details.verified_type;
                        if (qc_details.verified_type == 'qc' && qc_details.qc_review_user_id) {
                            verified_type = 'qcr';
                        }
                        $('#verification_type').val(verified_type);
                        if (verified_type == 'qp') {
                            $('#qp_qc_warning_modal_title').html('QP Warning!')
                            passedQuestionFail(0);
                        }
                        else if (verified_type == 'qc' || verified_type == 'qcr') {
                            $('#qp_qc_warning_modal_title').html('QC Warning!')
                            failPreviousQC(0);
                        }
                        $('#qc_id').val(qc_details.id);
                        $('#qc_warning_modal').modal();
                    }
                    else {
                        let fail_data = {};
                        // For Question Fail
                        if (qc_details.id) {
                            fail_data = {
                                verified_type: qc_details.verified_type,
                                comment: qc_details.comment,
                                screenshot: qc_details.screenshots ? JSON.parse(qc_details.screenshots)[0] : null
                            };
                        }
                        displayQCfeedback(fail_data);
                    }
                }

                add_edit_q(resp_data.last_q_no+1);                                                                                                                      // Update question number dropdown
                $('#edit_q select').val(q_no);                                                                                                                          // Update selected question number
                $('#load_data_from_que').show();                                                                                                                        // Show load data question, as its a very handy function
                $('.disp_ques_no').hide();                                                                                                                              // Hide the pill which shows currently question number
                $('#edit_q').css("margin-left","0");                                                                                                                    // Remove the set margin as it was meant for ".disp_ques_no" only
                $('.ques_button').html(`Question No. ${q_no+1}`);                                                                                                       // Show the question number in question text-box as well
                $('#max_marks').html(update_slug(resp_data.slug_pos, resp_data.max_marks));                                                                             // Update slug_pos in max_marks
                $('#neg_marks').html(update_slug(resp_data.slug_neg, resp_data.neg_marks));                                                                             // Update slug_neg in neg_marks
                $('#follows_previous').prop('checked', resp_data.follows_previous);                                                                                     // Updating follows previous checkbox
                update_lang_supp(resp_data.lang_supported, resp_data.lang_code);
                set_edit_template(resp_data.qtmpl, resp_data.q_option, resp_data.q_passage, resp_data.q_string, resp_data.ans_arr, resp_data.sol_passage);              // Update question template
                updateSecTopic(resp_data.sec_topic);                                                                                                                    // Update Question Topic Dropdown
                TOPIC_TAG_IDS_WHICH_MUST_HAS_PASSAGE =  resp_data.topic_tag_ids_which_must_has_passage;
                $('#qa_topic_id').val(resp_data.qa_topic_id);                                                                                                           // Update current question topic
                if(resp_data.qa_difficulty_id != null) {                                                                                                                // Update Question Difficulty
                    $('#qa_difficulty_id').val(resp_data.qa_difficulty_id);
                }
                // Updating Edit Explanation Button if question has explantion part in answer array
                $('#btn_add_exp span').html(resp_data.ans_arr[1] ? "Edit Explanation": "Add Explanation");
                $('#btn_add_exp').show();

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
                        // Used to refresh the current textarea
                        $(currentNode).closest('.trumbowyg-editor').next().val($(currentNode).closest('.trumbowyg-editor').html());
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

function set_edit_template(qtmpl, q_option, q_passage, q_string, ans_arr, sol_passage) {
    $('#qa_template').val(qtmpl);
    updateQuestionAndExplanation(q_passage, q_string, ans_arr, sol_passage);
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

function updateQuestionAndExplanation(q_passage, q_string, q_ans_arr, sol_passage) {
    $('#editable-question').trumbowyg('html', q_string);                // Update question string
    $('#editable-explanation').trumbowyg('html', q_ans_arr[1]);         // Update question explanation
    if(q_passage) {
        $('#editable-passage').trumbowyg('html', q_passage);            // Update question passage
        $('#delete_passage_btn').fadeTo(500, 1);                        // Show Delete Button if passage exist
    }
    if(sol_passage){
        $('#editable-explanation-passage').trumbowyg('html', sol_passage);            // Update explanation passage
        $('#delete_explanation_passage_btn').css('visibility', 'visible');                        // Show Delete Button if explanation passage exist
    }
}

function update_slug(slug_arr, marks) {
    var options = "";
    $.each(slug_arr, function(_, value) {
        options += `<option value="${value}" ${marks == value? 'selected': ''}>${value}</option>`
    });
    return options;
}

function update_lang_supp(lg_arr, lang_code) {
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        var options = "";
        $.each(lg_arr, function(_, lang) {
            options += `<option value="${lang}" ${lang_code == lang? 'selected': ''}>${json_data[lang]['fullname']}</option>`;
        });
        $('#lang_code').html(options);
    });
}

function edit_update_template_1(options, q_ans_arr) {
    add_template_1(options.length);
    $.each(options, function(idx, opt) {
        if(idx < ( q_ans_arr[0].length ) && q_ans_arr[0][idx]) {
            $('#answer').val(idx).attr("selected");
        }
        $(`#editable-option${idx}`).trumbowyg('html', opt);
    });
}

function edit_update_template_2(options, q_ans_arr) {
    add_template_2(options.length);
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
        <option id="single_choice" value="1">Single Choice</option>
        <option id="multiple_choice" value="2">Multiple Choice</option>
        <option id="TF" value="3">True/False</option>
        <option id="Sb_numeric" value="4">Subjective Numeric</option>
        <option id="Sb_non_numeric" value="5">Subjective Non-Numeric</option>
        `;
    $('#qa_template').html(html);
}

function updateSecTopic(sec_topic_data) {
    if(sec_topic_data == null) {
        return;
    }

    let html = `<option disabled value="" selected>Select Question Tag</option>`;
    $.each(sec_topic_data, function(topic_id, topic) {
        html += `<option value="${topic_id}">${topic}</option>`;
    });
    $('#qa_topic_id').html(html);
    $('#qa_topic_id').prop('required', true);
    $('#qa_topic_id').parent().fadeIn(500);
}

function alreadyTrumbowyg() {
    return $('#editable-question').parent().hasClass("trumbowyg-box trumbowyg-editor-visible trumbowyg-en trumbowyg");
}

function add_edit_q(last_q_no) {
    // Update the dropdown which lists the question numbers. User can use this dropdown to move to any other question for editing.
    var html_modal_select = "";
    var html = `<option disabled selected>Edit Question</option>`;
    for(var q_no=1; q_no < last_q_no; q_no++) {
        html += `<option value="${q_no-1}">Edit Ques: ${q_no}</option>`;
        html_modal_select += `<option value="${q_no-1}">${q_no}</option>`;
    }
    $('#edit_q select').html(html);                         // Update question edit dropdown
    $('#dangerModal select').html(html_modal_select);       // Update load question modal
}

function failPreviousQC(step=0) {
    /**
     * Step 0: To show the details
     * Step 1: To show the form
     */
    let verification_type = $('#verification_type').val();
    let step_0_body = `
        <p>This question is already marked as <span class="text-success"><u>QC Passed</u></span>.</p>
        <p>You must first fail the QC mentioning the issue with it and then proceed to edit.</p>`;
    let step_0_footer = `
        <button type="button" class="btn btn-success" onclick="failPreviousQC(1)">Mention issue and proceed editing</button>`;
    let step_1_body = `
        <div class="form-group row">
            <div class="col-xl-2 col-lg-2 col-md-2 col-sm-2 col-xs-12" style="margin: auto;">
                Comment
            </div>
            <div class="col-xl-10 col-lg-10 col-md-10 col-sm-10 col-xs-12">
                <textarea class="form-control" id="qc_failed_comment" rows="3" placeholder="Mention the reason for editing this question" required></textarea>
            </div>
        </div>`;
    let step_1_footer = `
        <button type="button" class="btn btn-warning" onclick="failPreviousQC(0)">Back</button>
        <button type="submit" class="btn btn-success">Next</button>`;
    if (step == 0) {
        $('#qc_warning_modal .modal-body').html(step_0_body);
        $('#qc_warning_modal .modal-footer').html(step_0_footer);
    }
    else if (step == 1) {
        $('#qc_warning_modal .modal-body').html(step_1_body);
        $('#qc_warning_modal .modal-footer').html(step_1_footer);
    }
    else {
        let comment = $('#qc_failed_comment').val();
        if (!comment) return;
        $('#qc_warning_modal button').prop('disabled', true);
        let url_ext = '';
        let data = {};
        if (verification_type == 'qc') {
            data = {
                'qc_id': $('#qc_id').val(),
                'qc_review_fail_comment': comment
            };
            url_ext = 'action=set_qc_status&qc_type=fail';
        }
        else if (verification_type == 'qcr') {
            data = {
                'qc_id': $('#qc_id').val(),
                'passed_qc_review_fail_comment': comment
            };
            url_ext = 'action=set_qc_review_status&review_status=fail';
        }
        else {
            return;
        }
        
        $.post(`/api/v1/testapp/testreport/question_quality_check?${url_ext}`, data).done(function(response) {
            if (response.status) {
                $('#qc_warning_modal').modal('hide');
                $('#qc_id').val('');
            }
        }).fail(function(error) {
            console.log(error);
        }).always(function(response) {
            $('#qc_warning_modal button').prop('disabled', false);
        });
    }
}

function passedQuestionFail(step=0) {
    /**
     * Step 0: To show the details
     * Step 1: To show the form
     */
    let step_0_body = `
        <p>This question is already marked as <span class="text-success"><u>Question Passed</u></span>.</p>
        <p>If the issue is at level "Question  Pass", you should first fail the question mentioning the issue with it and then proceed to edit.</p>
        <p>Else if the issue is at level "QC Pass", you can directly start editing.</p>`;
    let step_0_footer = `
        <button type="button" class="btn btn-success" onclick="passedQuestionFail(1)">Mention issue and proceed editing</button>
        <button type="button" class="btn btn-info" onclick="simplyEdit()">Simply edit</button>`;
    let step_1_body = `
        <div class="form-group row">
            <div class="col-xl-2 col-lg-2 col-md-2 col-sm-2 col-xs-12" style="margin: auto;">
                Comment
            </div>
            <div class="col-xl-10 col-lg-10 col-md-10 col-sm-10 col-xs-12">
                <textarea class="form-control" id="qc_failed_comment" rows="3" placeholder="Mention the reason for editing this question" required></textarea>
            </div>
        </div>`;
    let step_1_footer = `
        <button type="button" class="btn btn-warning" onclick="passedQuestionFail(0)">Back</button>
        <button type="button" class="btn btn-success" onclick="passedQuestionFail(2)">Next</button>`;
    if (step == 0) {
        $('#qc_warning_modal .modal-body').html(step_0_body);
        $('#qc_warning_modal .modal-footer').html(step_0_footer);
    }
    else if (step == 1) {
        $('#qc_warning_modal .modal-body').html(step_1_body);
        $('#qc_warning_modal .modal-footer').html(step_1_footer);
    }
    else {
        let form = $('#qc_report_form');
        if(!form[0].checkValidity()) {
            form[0].reportValidity();
            return;
        }
        let comment = $('#qc_failed_comment').val();
        $('#qc_warning_modal button').prop('disabled', true);
        
        let data = {
            'qp_id': $('#qc_id').val(),
            'qp_review_fail_comment': comment
        };
        $.post(`/api/v1/testapp/testreport/question_quality_check?action=set_question_status&status_type=fail`, data).done(function(response) {
            if (response.status) {
                $('#qc_warning_modal').modal('hide');
                $('#qc_id').val('');
            }
        }).fail(function(error) {
            console.log(error);
        }).always(function(response) {
            $('#qc_warning_modal button').prop('disabled', false);
        });
    }
}

function displayQCfeedback(qc_data) {
    let html = '';
    if (qc_data.comment) {
        html += `
            <div class="form-group row">
                <div class="col-xl-3 col-lg-3 col-md-3 col-sm-3 col-xs-12" style="margin: auto;">
                    Comment:
                </div>
                <div class="col-xl-9 col-lg-9 col-md-9 col-sm-9 col-xs-12" style="text-align:left;">
                    <span>${qc_data.comment}</span>
                </div>
            </div>
        `;
    }
    if (qc_data.screenshot) {
        html += `
            <div class="form-group row">
                <div class="col-xl-3 col-lg-3 col-md-3 col-sm-3 col-xs-12" style="margin: auto;">
                    Screenshot:
                </div>
                <div class="col-xl-9 col-lg-9 col-md-9 col-sm-9 col-xs-12" style="text-align:left;">
                    <span><img style="max-width: 60%; cursor:pointer;" src="${qc_data.screenshot}" class="img-responsive qc_screenshot" onclick="expandImage()"></span>
                </div>
            </div>
        `;
    }
    $('.card_003 .card-body').html(html);
    $('.card_003').fadeIn();
}

function expandImage() {
    let img_scr = $('.qc_screenshot').attr('src');
    $('#imgExpanded').attr('src', img_scr);
    $('#expandedImgViewModaal').show();
}

function simplyEdit() {
    $('#qc_warning_modal').modal('hide');
    // We remove qc_id in case of simply edit so that edited question can be submitted.
    $('#qc_id').val('');
}

function validateQCvalidatePassage() {
    if(TOPIC_TAG_IDS_WHICH_MUST_HAS_PASSAGE.includes(parseInt($('#qa_topic_id').val())) && !$('#editable-passage').val()) {                    // check for passage 
        generateAlert(false, 'This Topic Tag must has passage, Insert Passage or change the Topic Tag!');
        return false;
    }
    if($('#qc_id').val() == "") {
        return true;
    } else {
        $('#qc_warning_modal').modal();
        return false;
    }
}
