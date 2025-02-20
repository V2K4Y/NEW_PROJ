"use strict";

let Q_ID = null;
let QC_ID = null;
let QUE_QP_QC_QCR_DATA = {
    'qp': {
        'msg': '',
        'ids': []
    },
    'qc': {
        'msg': '',
        'ids': []
     },
    'qcr': {
        'msg': '',
        'ids': []
    }
};
let CURRENT_USER_ACCESS_LEVEL = null;

$(document).on('card_visible', function () {
    // This trigger implies that the question is getting edited
    console.log(">> card visible");
    load_body();
});

function edit_q(q_no) {
    var url = window.location.href.split('?');
    if ($('#lang_code option')[0].value == 15) {    // Manually setting current question language to Arabic
        document.cookie = `${'qs_lang_code'}=${15};`;
    }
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
        $('.short_expl_button').hide();
        $('#question_view').hide();
    }

    if (alreadyTrumbowyg()) {
        // Destroy
        $('#editable-passage').trumbowyg('empty');
        $('#editable-explanation-passage').trumbowyg('empty');
        $('#editable-short-explanation').trumbowyg('empty');
        $('#editable-question').trumbowyg('empty');
        $('#editable-explanation').trumbowyg('empty');
        $('#add_options').html("");
        $('.answer').html("");
        console.log("already_trumbowyg");
    } else {
        let trumbowyg_custom_options = {
            'enable_fullscreen_option': true,
            'lang': getCookies()['qs_lang_code']
        };
        if (WHITELABEL_PRIVILEDGE_CLIENT) {
            trumbowyg_custom_options['image_resize_options'] = true;
        }
        init_trumbowyg(['#editable-passage', '#editable-question', '#editable-explanation', '#editable-explanation-passage', '#editable-short-explanation'], trumbowyg_custom_options);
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
                let resp_data = resp.result.data;
                CURRENT_USER_ACCESS_LEVEL = resp.result.user.level;
                Q_ID = resp_data.q_id;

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
                            $('#qp_qc_warning_modal_title').html('QP Warning!');
                            passedQuestionFail(0);
                        }
                        else if (verified_type == 'qc') {
                            $('#qp_qc_warning_modal_title').html('QC Warning!');
                            failPreviousQC(0);
                        }
                        else if (verified_type == 'qcr') {
                            $('#qp_qc_warning_modal_title').html('QA Warning!');
                            failPreviousQC(0);
                        }
                        $('#qc_id').val(qc_details.id);
                        if (qc_details.id) {
                            QUE_QP_QC_QCR_DATA[verified_type]['ids'].push(qc_details.id);
                        }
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
                TOPIC_TAG_IDS_WHICH_MUST_HAS_PASSAGE = resp_data.topic_tag_ids_which_must_has_passage;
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

function toggleQuestionSelectionAtDuplicateQuestionsList(){
    $('.target_que_to_edit').each(function(index, elem) {
        if (!$(elem).attr("disabled")){
            $(elem).prop("checked", !$(elem).prop("checked"));
        }
    });
}

function showDuplicateQuestionsListModal(submit_type) {
    $('.trumbowyg-editor img').each((_, img_node) => {
        $(img_node).removeAttr('data-trigger').removeAttr('aria-describedby').removeAttr('data-original-title').removeAttr('title').removeAttr('data-toggle').removeAttr('data-placement');
    });
    $('.tooltip').remove();
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        let q_no = parseInt($('#hidden_q_no').val());
        let cookies = getCookies();
        let request_ds = {
            'q_no': q_no,
            'qs_L2': cookies['qs_L2'],
            'qs_L5': cookies['qs_L5'],
            'qs_L5_Section': cookies['qs_L5_Section'],
            'duplicate_data_required': true
        };
        if(cookies['qs_lang_code']) {
            request_ds['qs_lang_code'] = cookies['qs_lang_code'];
        }
        let url = `/admin/updateAjaxQuePreload`;
        $.getJSON(url, request_ds, function (resp) {
            if ((!resp.status) || (!resp.result.data.duplicate_que_data_list)) {
                modalQuestionsAction(submit_type);
            } else {
                let duplicate_que_data_list = resp.result.data.duplicate_que_data_list;
                if (duplicate_que_data_list.length > 1) {
                    let html_table_body = "";
                    let icons_cui_chevron_right_html = `&nbsp; <i class="icons cui-chevron-right"></i> &nbsp;`;
                    let icon_fa_check_html = `<i class="fa fa-check" aria-hidden="true"></i>`;
                    let icon_fa_times_html = `<i class="fa fa-times" aria-hidden="true"></i>`;
                    let qs_l5 = parseInt(cookies['qs_L5']);
                    duplicate_que_data_list.forEach(function (row_que, index) {
                        let qp_qc_msg_html = '';
                        let qp_qc_qcr_status_class = '';
                        if (row_que[10]) {
                            if (row_que[9]) {
                                qp_qc_qcr_status_class = 'qp_pass';
                                qp_qc_msg_html += `<b>QP Pass : &nbsp;</b> ${icon_fa_check_html}`;
                            }
                            else {
                                qp_qc_msg_html += `<b>QP Pass : &nbsp;</b> ${icon_fa_times_html}`;
                            }
                        }
                        if (row_que[12]) {
                            if (row_que[11]) {
                                if (row_que[13] !== null) {
                                    qp_qc_qcr_status_class = 'qcr_pass';
                                    qp_qc_msg_html += `<br/><b>QA Pass : &nbsp;</b> ${icon_fa_check_html}`;
                                }
                                else {
                                    qp_qc_qcr_status_class = 'qc_pass';
                                    qp_qc_msg_html += `<br/><b>QC Pass : &nbsp;</b> ${icon_fa_check_html}`;
                                }
                            }
                            else {
                                qp_qc_qcr_status_class = 'qc_fail';
                                qp_qc_msg_html += `<br/><b>QC Pass : &nbsp;</b> ${icon_fa_times_html}`;
                            }
                        }

                        html_table_body += `
                            <tr>
                                <td>
                                    ${index + 1}
                                </td>
                                <td>
                                    ${row_que[0]} ${icons_cui_chevron_right_html} ${row_que[1]} ${icons_cui_chevron_right_html} ${row_que[2]} ${icons_cui_chevron_right_html} ${row_que[3]} ${icons_cui_chevron_right_html} ${row_que[4]} ${icons_cui_chevron_right_html} ${row_que[5]}
                                </td>
                                <td>
                                    ${qp_qc_msg_html}
                                </td>
                                <td>${LANG_MAP[row_que[14]]}</td>
                                <td>
                                    <a href="/admin/freshdesk_get_question_details?test_id=${row_que[6]}&sec_id=${row_que[7]}&qid=${row_que[8]}&lang_id=${row_que[14]}" target="_blank">Open Question</a>
                                </td>
                                <td>
                                    <input type="checkbox" class="target_que_to_edit ${qp_qc_qcr_status_class}" ${(row_que[6] === parseInt(cookies['qs_L5']) && row_que[7] === cookies['qs_L5_Section'] && row_que[8] === Q_ID) && (row_que[14] === parseInt(resp_data.lang_code) ? true : CURRENT_USER_ACCESS_LEVEL > 5) ? "disabled" : ""} checked data-l5_id="${row_que[6]}" data-sec_id="${row_que[7]}" data-q_id="${row_que[8]}" data-qp_id="${row_que[10]}" data-qc_id="${row_que[12]}" data-lang_id="${row_que[14]}"/>
                                </td>
                            </tr>`;
                    });

                    let table_html = `
                        <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
                            <thead class="thead-light">
                                <tr>
                                    <th class="align-middle">S. No.</th>
                                    <th class="align-middle">Question Location</th>
                                    <th class="align-middle" style="padding-right:25px; padding-left:25px;">QP / QC Status</th>
                                    <th class="align-middle">Language</th>
                                    <th class="align-middle">Question Link</th>
                                    <th class="align-middle"><input class="btn btn-block btn-secondary" value="Toggle" type="button" onclick="toggleQuestionSelectionAtDuplicateQuestionsList()"/></th>
                                </tr>
                            </thead>
                            <tbody>${html_table_body}</tbody>
                        </table>`;
                    $('#duplicate_question_list .modal-body').html(table_html);
                    $("#duplicate_question_list button").attr("onclick", `modalQuestionsAction('${submit_type}');`);
                    $('#duplicate_question_list').modal();
                } else {
                    modalQuestionsAction(submit_type);
                }
            }
        });
    }
    else {
        modalQuestionsAction(submit_type);
    }
}

function modalQuestionsAction(submit_type){
    $('#duplicate_question_list').modal('hide');
    let total_qp_pass_selected_question = $('.target_que_to_edit.qp_pass:checked').length;
    let total_qc_pass_selected_question = $('.target_que_to_edit.qc_pass:checked').length;
    let total_qcr_pass_selected_question = $('.target_que_to_edit.qcr_pass:checked').length;
    if (total_qp_pass_selected_question || total_qc_pass_selected_question || total_qcr_pass_selected_question) {
        if (total_qp_pass_selected_question && !QUE_QP_QC_QCR_DATA.qp.msg) {
            $('#verification_type').val('qp');
            $('#qp_qc_warning_modal_title').html('QP Warning!');
            passedQuestionFail(0);
            $('#qc_warning_modal').modal();
        }
        else if (total_qc_pass_selected_question && !QUE_QP_QC_QCR_DATA.qc.msg) {
            $('#verification_type').val('qc');
            $('#qp_qc_warning_modal_title').html('QC Warning!');
            failPreviousQC(0);
            $('#qc_warning_modal').modal();
        }
        else if (total_qcr_pass_selected_question && !QUE_QP_QC_QCR_DATA.qcr.msg) {
            $('#verification_type').val('qcr');
            $('#qp_qc_warning_modal_title').html('QA Warning!');
            failPreviousQC(0);
            $('#qc_warning_modal').modal();
        }
        else {
            submitForm(submit_type);
        }
    }
    else {
        submitForm(submit_type);
    }
}

function submitForm(submit_type) {
    enableTaxonomyDropdown();
    let update_question_list = {};
    let qp_qc_qcr_promise_list = [];
    $.each($('.target_que_to_edit:checked'), function (index, elem) {
        let l5_id = $(elem).data('l5_id');
        let sec_id = $(elem).data('sec_id');
        let [q_id, lang_id] = [$(elem).data('q_id'), $(elem).data('lang_id')];
        if (!update_question_list[l5_id]) {
            update_question_list[l5_id] = {};
        }
        if (!update_question_list[l5_id][sec_id]) {
            update_question_list[l5_id][sec_id] = [];
        }
        update_question_list[l5_id][sec_id].push([q_id, lang_id]);
    });
    
    $.each($('.target_que_to_edit.qp_pass:checked'), function (index, elem) {
        QUE_QP_QC_QCR_DATA.qp.ids.push($(elem).data('qp_id'));
    });
    if (QUE_QP_QC_QCR_DATA.qp.ids.length && QUE_QP_QC_QCR_DATA.qp.msg) {
        $('#verification_type').val('qp');
        let promise = passedQuestionFail(2);
        qp_qc_qcr_promise_list.push(promise);
        promise.done(function (response) {
            if (response.status) {
                QUE_QP_QC_QCR_DATA.qp = {
                    'msg': '',
                    'ids': []
                };
                $('.target_que_to_edit').removeClass('qp_pass');
            }
        });
    }
    
    $.each($('.target_que_to_edit.qc_pass:checked'), function (index, elem) {
        QUE_QP_QC_QCR_DATA.qc.ids.push($(elem).data('qc_id'));
    });
    if (QUE_QP_QC_QCR_DATA.qc.ids.length && QUE_QP_QC_QCR_DATA.qc.msg) {
        $('#verification_type').val('qc');
        let promise = failPreviousQC(2);
        qp_qc_qcr_promise_list.push(promise);
        promise.done(function (response) {
            if (response.status) {
                QUE_QP_QC_QCR_DATA.qc = {
                    'msg': '',
                    'ids': []
                };
                $('.target_que_to_edit').removeClass('qc_pass');
            }
        });
    }
    
    $.each($('.target_que_to_edit.qcr_pass:checked'), function (index, elem) {
        QUE_QP_QC_QCR_DATA.qcr.ids.push($(elem).data('qc_id'));
    });
    if (QUE_QP_QC_QCR_DATA.qcr.ids.length && QUE_QP_QC_QCR_DATA.qcr.msg) {
        $('#verification_type').val('qcr');
        let promise = failPreviousQC(2);
        qp_qc_qcr_promise_list.push(promise);
        promise.done(function (response) {
            if (response.status) {
                QUE_QP_QC_QCR_DATA.qcr = {
                    'msg': '',
                    'ids': []
                };
                $('.target_que_to_edit').removeClass('qcr_pass');
            }
        });
    }

    $('input[name="update_question_list"]').val(JSON.stringify(update_question_list));

    if (qp_qc_qcr_promise_list.length) {
        Promise.all(qp_qc_qcr_promise_list).then(() => {
            $('#qc_id').val('');
            if (submit_type == 'submit_next') {
                editNext();
            } else {
                checkQuesEditorValidity();
                $('form').find('input:submit').click();    // Trigger form submit
            }
        });
    }
    else {
        if (submit_type == 'submit_next') {
            editNext();
        } else {
            checkQuesEditorValidity();
            $('form').find('input:submit').click();    // Trigger form submit
        }
    }

}

function set_edit_template(qtmpl, q_option, q_passage, q_string, ans_arr, sol_passage, qa_topic_id = null, qa_difficulty_id = null, max_marks = null, neg_marks = null) {
    $('#qa_template').val(qtmpl);
    updateAddEditQuestionFormData(q_passage, q_string, ans_arr, sol_passage, qa_topic_id, qa_difficulty_id, max_marks, neg_marks);
    if (qtmpl == 1) {
        edit_update_template_1(q_option, ans_arr);
    } else if (qtmpl == 2) {
        edit_update_template_2(q_option, ans_arr);
    } else if (qtmpl == 3) {
        edit_update_template_3(ans_arr);
    } else if (qtmpl == 4) {
        edit_update_template_4(ans_arr);
    } else if (qtmpl == 5) {
        edit_update_template_5(ans_arr);
    }
}

function updateAddEditQuestionFormData(q_passage, q_string, q_ans_arr, sol_passage, qa_topic_id, qa_difficulty_id, max_marks, neg_marks) {
    $('#editable-question').trumbowyg('html', q_string);                // Update question string
    $('#editable-explanation').trumbowyg('html', q_ans_arr[1]);         // Update question explanation
    if (q_passage) {
        $('#editable-passage').trumbowyg('html', q_passage);            // Update question passage
        $('#delete_passage_btn').fadeTo(500, 1);                        // Show Delete Button if passage exist
    }
    if (sol_passage) {
        $('#editable-explanation-passage').trumbowyg('html', sol_passage);            // Update explanation passage
        $('#delete_explanation_passage_btn').css('visibility', 'visible');                        // Show Delete Button if explanation passage exist
    }
    if (q_ans_arr.length === 3 && 'sh_exp' in q_ans_arr[2]) {
        $('#editable-short-explanation').trumbowyg('html', q_ans_arr[2]['sh_exp']);            // Update short explanation
    }
    if (qa_topic_id !== null) $('#qa_topic_id').val(qa_topic_id).trigger('change');
    if (qa_difficulty_id !== null) $('#qa_difficulty_id').val(qa_difficulty_id).trigger('change');
    if (max_marks !== null) $('#max_marks').val(max_marks).trigger('change');
    if (neg_marks !== null) $('#neg_marks').val(neg_marks).trigger('change');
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
    $('#ans').trumbowyg('html',q_ans_arr[0][0]);
}

function updateQtemplateDropdown() {
    var html = `
        <option value="0" disabled selected>Select Ques. Type</option>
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
    $.each(sec_topic_data, function(_, topic) {
        html += `<option value="${topic[0]}">${topic[1]}</option>`;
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
    $('#que_no_to_load_que_data').html(html_modal_select);       // Update load question modal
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
        <button type="button" class="btn btn-success" onclick="failPreviousQC(1)">Mention issue and proceed editing</button>
        ${(verification_type === 'qc' && CURRENT_USER_ACCESS_LEVEL <= 7 || verification_type === 'qcr' && CURRENT_USER_ACCESS_LEVEL <= 6)
            ? `<button type='button' class='btn btn-info' onclick='simplyEdit("${verification_type}")'>Simply edit</button>`
            : ''}`;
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
    else if (step == 2) {
        let comment = QUE_QP_QC_QCR_DATA[verification_type].msg;
        if (!comment) return;
        $('#qc_warning_modal button').prop('disabled', true);
        let url_ext = '';
        let data = {};
        if (verification_type == 'qc') {
            data = {
                'qc_id': JSON.stringify(QUE_QP_QC_QCR_DATA[verification_type].ids),
                'qc_review_fail_comment': comment
            };
            url_ext = 'action=set_qc_status&qc_type=fail';
        }
        else if (verification_type == 'qcr') {
            data = {
                'qc_id': JSON.stringify(QUE_QP_QC_QCR_DATA[verification_type].ids),
                'passed_qc_review_fail_comment': comment
            };
            url_ext = 'action=set_qc_review_status&review_status=fail';
        } else {
            return false;
        }
        return $.post(`/api/v1/testapp/testreport/question_quality_check?${url_ext}`, data);
    }
    else {
        let comment = $('#qc_failed_comment').val();
        if (!comment) return;
        QUE_QP_QC_QCR_DATA[verification_type].msg = comment;
        $('#qc_warning_modal').modal('hide');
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
        <button type="button" class="btn btn-success" onclick="passedQuestionFail(3)">Next</button>`;
    if (step == 0) {
        $('#qc_warning_modal .modal-body').html(step_0_body);
        $('#qc_warning_modal .modal-footer').html(step_0_footer);
    }
    else if (step == 1) {
        $('#qc_warning_modal .modal-body').html(step_1_body);
        $('#qc_warning_modal .modal-footer').html(step_1_footer);
    }
    else if (step == 2) {
        let form = $('#qc_report_form');
        if(!form[0].checkValidity()) {
            form[0].reportValidity();
            return;
        }
        let comment = QUE_QP_QC_QCR_DATA.qp.msg;
        if (!comment) return;
        $('#qc_warning_modal button').prop('disabled', true);

        let data = {
            'qp_id': JSON.stringify(QUE_QP_QC_QCR_DATA.qp.ids),
            'qp_review_fail_comment': comment
        };
        return $.post(`/api/v1/testapp/testreport/question_quality_check?action=set_question_status&status_type=fail`, data);
    }
    else {
        let comment = $('#qc_failed_comment').val();
        if (!comment) return;
        QUE_QP_QC_QCR_DATA.qp.msg = comment;
        $('#qc_warning_modal').modal('hide');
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

function simplyEdit(status = 'qp') {
    $('#qc_id').val('');    // We remove qc_id in case of simply edit so that edited question can be submitted.
    $('.target_que_to_edit').removeClass(`${status}_pass`);
    $('#qc_warning_modal').modal('hide');
}

function validateQCvalidatePassage() {
    let reg_ex_for_numeric_and_decimal = new RegExp(/^[1-9 \+ \-]\d*(\.\d+)?$/)
    
    if(TOPIC_TAG_IDS_WHICH_MUST_HAS_PASSAGE.includes(parseInt($('#qa_topic_id').val())) && !$('#editable-passage').val()) {                    // check for passage 
        generateAlert(false, 'This Topic Tag must has passage, Insert Passage or change the Topic Tag!');
        return false;
    }

    if($('#qa_template').val() === '4'  &&  (!reg_ex_for_numeric_and_decimal.test($('#min_ans').val()) || !reg_ex_for_numeric_and_decimal.test($('#max_ans').val()))) {
        generateAlert(false, 'Please use only digits in Answer');
        return false;
    }
    
    if($('#qc_id').val() == "") {
        return true;
    } else {
        $('#qc_warning_modal').modal();
        return false;
    }
}

async function getCurrentQuestionView() {
    async function replaceShortcodeWithBase64Image(html) {
        return new Promise(async (resolve) => {
            let files = $('#file')[0].files;
            if (files.length) {
                for (let i = 0; i < files.length; ++i) {
                    let reader = new FileReader();
                    let file = files[i];
                    reader.onload = function(event) {
                        let image_html = `<img src='${event.target.result}' class='img-fluid'>`;
                        let regex_pattern = new RegExp(`{{(.*?)}}`, "g");
                        let shortcode_list = html.match(regex_pattern, image_html);
                        if (shortcode_list) {
                            shortcode_list.forEach((lookup_value) => {
                                if (lookup_value.includes(file.name)) {
                                    html = html.replace(lookup_value, image_html);
                                }
                            });
                        }
                        if (i === $('#file')[0].files.length - 1) {
                            resolve(html);
                        }
                    };
                    reader.readAsDataURL(file);
                }
            } else {
                resolve(html);
            }
        });
    }

    let option_str = [], answer_str = '', options = [], passage = null, is_passage = null, sec_questions = [], sol_passage = null, is_sol_passage = null, sh_exp=null, qno_passage_no={}, sol_passage_no={};
    let question_template = $('#qa_template').val();
    let data = {
        passage : await replaceShortcodeWithBase64Image(($('#editable-passage').val())).then((result) => {return result}),
        question : await replaceShortcodeWithBase64Image(($('#editable-question').val())).then((result) => {return result}),
        explanation : await replaceShortcodeWithBase64Image(($('#editable-explanation').val())).then((result) => {return result}),
        sol_passage : await replaceShortcodeWithBase64Image(($('#editable-explanation-passage').val())).then((result) => {return result}),
        sh_exp : await replaceShortcodeWithBase64Image(($('#editable-short-explanation').val())).then((result) => {return result}),
        lang_code : $('#lang_code').val(),
        q_no : parseInt($('#hidden_q_no').val())+1
    }
    $('.single_option textarea').each(function(_, data) {
        options.push($(data).val());
    }); 
    if (question_template === '1') {
        if ($('#answer').val() !== undefined) {
            answer_str =  parseInt($('#answer').val());
        }
    } else if (question_template === '2') {
        answer_str = $('#answer').val().map((item) => parseInt(item)).join(', ');
    } else if (question_template === '3') {
        options = ['True', 'False'];
        if ($('#trueCheck').prop('checked')) {
            answer_str = '1';
        } else if ($('#falseCheck').prop('checked')) {
            answer_str = '0';
        }
    } else if (question_template === '4') {
        answer_str = $('#allow_range').prop('checked') ? `${$('#min_ans').val()} - ${$('#max_ans').val()}` : $('#min_ans').val(); 
    } else if (question_template === '5') {
        if ($('#ans').val() !== undefined) {
            answer_str = $('#ans').val();
        }
    }

    for (let i = 0; i < options.length; i++) {
        let opt_data = await replaceShortcodeWithBase64Image(options[i]).then((result) => {return result});
        option_str.push(opt_data);
    }
    
    if ((data.passage + data.question + data.explanation + data.sh_exp + data.sol_passage + option_str + answer_str).length <= 0) {
        generateAlert(false, "Enter the data first");
        return;
    }

    if (data.passage) {
        // Here we have added hardcoded pasage id because in this page not getting passage id and there is not any side effect with only one question.
        passage = {
            "1": {}
        };
        passage["1"][data.lang_code] = data.passage;
        qno_passage_no['1'] = 1;
        is_passage = "1";
    }

    if (data.sol_passage) {
        // Here we have added hardcoded sol_pasage id because in this page not getting sol_passage id and there is not any side effect with only one question.
        sol_passage = {
            "1": {}
        };
        sol_passage["1"][data.lang_code] = data.sol_passage;
        sol_passage_no['1'] = 1;
        is_sol_passage = "1";
    }

    if (data.sh_exp) {
        sh_exp = data.sh_exp;
    }

    sec_questions.push([data.q_no, null, data.question, option_str, [answer_str], null, data.explanation, null, null, null, null, null, null, data.lang_code, is_passage, is_sol_passage, false, null, 'English', sh_exp]);

    let json_data = JSON.stringify([{
        "passage" : passage,
        "sec_questions" : sec_questions,
        "sol_passage" : sol_passage,
        "qno_passage_no": qno_passage_no,
        "sol_passage_no": sol_passage_no
    }]);
    sessionStorage.setItem("q_data", json_data);
    $("#preview_iframe").attr("src", `/admin/global_tagging?action=render_global_tag_article&book_web_view=true&lang_code=${data.lang_code}`);
    $('#preview_question').modal('show');
}

function closePreviewModal() {
    $("#preview_iframe").attr("src", "");
    $('#preview_question').modal('hide');
}