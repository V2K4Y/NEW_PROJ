// ###################################
let SEC_COUNT = 0;
let LANG_MAP = {};
let QUE_TAG_COUNT = 0;
let SEC_LEVEL_ROW_COUNT = 0;
let VISITED_L2_AND_L3_IN_SECTION = {};
let MODE = "";
/*
    Structure of TAG_DIFFICULTY_MAPPING
    {
        <tag_id> : [0, 1, 2, ''],
        <tag_id> : [0, 1, 2, ''],
        <tag_id> : [0, 1, 2, '']
    }
*/
let TAG_DIFFICULTY_MAPPING = {};
let PARSED_TEST_CONFIG_DATA = {};
let LAST_TAXONOMY_ID_AT_CURR_PAGE = "L4";
let CREATE_SECTION_BY_IMPORT_BLUEPRINT = false;
window.onload = init;
// ###################################

function init() {
    modeSelector();
    generateTaxonomyBand('step_create_test');               // Generate teaxonomy band for New Test creation location
    generateTaxonomyBand('step_select_l3_to_choose_blueprint');   // Generate teaxonomy band to help pick tests from different locations
    initializeTaxonomyBand('step_create_test');
    attachL3UpdateEventListener();
    $('.card_001').fadeIn(500);
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        for(var key in json_data)
            LANG_MAP[key] = json_data[key]['fullname'];
        updateLanguage();
    });
}

function modeSelector() {
    // In this function we check in which mode the test creation page is loaded and accordingly hide some elements from the page
    let fa_plus_circle_icon_html = `<i class="fa fa-plus-circle"></i>`;
    let page_submit_btn_html = 'Create Test';
    let urlParams = new URLSearchParams(window.location.search);
    MODE = urlParams.get('mode');
    if (MODE === "test_by_question_topic") {
        $('#mode').val("test_by_question_topic");
        $('.hide_for_test_by_question_topic').hide();
        $('#test_by_question_topic').addClass('active');         // Change active nav link as coreui handles that automatically.
        $('#test').removeClass('active');
        $('#import_test_config_btn').html(`${fa_plus_circle_icon_html} Import Test Configuration by Blueprint`);
        let create_blueprint_with_the_test_button_html = `
            <button class='btn btn-sm btn-primary' type='button' onClick='submitCheck(false, true)'>
                <i class='fa fa-dot-circle-o'></i> Create Test and Blueprint
            </button>`;
        $('#submit_btn').after(create_blueprint_with_the_test_button_html);
        $('#total_added_questions_popup_btn').after(`<input type='checkbox' name='create_blueprint_from_test_config' value='1' hidden>`);
        if (WHITELABEL_PRIVILEDGE_CLIENT) {
            $('#enable_multi_test_creation').show();
        }
    } else if (MODE === "create_blueprint") {
        page_submit_btn_html = 'Create Blue Print';
        LAST_TAXONOMY_ID_AT_CURR_PAGE = 'L3';
        $('#test_or_blueprint_name_div label').html('Blueprint Name <sup class="red">*</sup>');
        $('#submitModal h4').html('This will create a new blueprint !');
        $('#test_or_blueprint_name_div input').attr('name', 'blueprint_name');
        $('#test_or_blueprint_name_div > div > div').html('Name of blue print displayed to user.');
        $('#mode').val("create_blueprint");
        $('.hide_for_test_by_question_topic').hide();
        $('#create_blueprint').addClass('active');         // Change active nav link as coreui handles that automatically.
        $('#test').removeClass('active');
        $('#import_test_config_btn').html(`${fa_plus_circle_icon_html} Import Test Blueprint`);
    } else {
        $('#import_test_config_btn, #total_added_questions_popup_btn').remove();
    }
    $('#submit_btn').html(`<i class="fa fa-dot-circle-o"></i> ${page_submit_btn_html}`);
}

function generateTaxonomyBand(card_id) {
    let level_4_select_tag_div_html = '';
    let reset_card_function_call = card_id == 'step_create_test' ? 'resetCardOnTaxonomyChange();' : '';
    if (MODE !== "create_blueprint" && card_id !== "step_select_l3_to_choose_blueprint") {
        level_4_select_tag_div_html = `
            <div class="btn-group mb-1 animated_long fadeIn">
                <div class="btn-group-vertical">
                    <button class="btn btn-sm btn-danger" type="button" disabled>Level 4</button>
                    <button class="btn btn-sm btn-light taxonomy_body" type="button">
                        <select name='L4' onchange="${reset_card_function_call} Order(this.value, 'qs_L4');" required>
                        </select>
                    </button>
                </div>
            </div>`;
    }
    let html = `
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 0</button>
                <button class="btn btn-sm btn-light taxonomy_body " type="button">
                    <select name='L0' onchange="${reset_card_function_call} Order(this.value, 'qs_L0');" required>
                    </select>
                </button>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 1</button>
                <button class="btn btn-sm btn-light taxonomy_body" type="button">
                    <select name='L1' onchange="${reset_card_function_call} Order(this.value, 'qs_L1');" required>
                    </select>
                </button>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 2</button>
                <button class="btn btn-sm btn-light taxonomy_body" type="button">
                    <select name='L2' onchange="${reset_card_function_call} Order(this.value, 'qs_L2');" required>
                    </select>
                </button>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 3</button>
                <button class="btn btn-sm btn-light taxonomy_body" type="button">
                    <select name='L3' onchange="${reset_card_function_call} Order(this.value, 'qs_L3'); ${card_id == 'step_select_l3_to_choose_blueprint' ? 'fetchAndGenerateBlueprintList(this.value);' : ''}" required>
                    </select>
                </button>
            </div>
        </div>
        ${level_4_select_tag_div_html}`;
    $(`#${card_id} .taxonomy_band`).html(html);
}

function initializeTaxonomyBand(card_id) {
    /*
    This function has following responsibilities:
        1. Remove L0, L1, L2 ... ids from all taxonomy bands "select" tags defined in "taxonomy_band_modes" except "card_id"
        2. Add L0, L1, L2 ... id to the "select" tag of "card_id"
        3. Initialize the "card_id" taxonomy band
    
    This is done because we have when the update logic was written in ""qs_taxonomy_update.js", it didn't consider the situation,
    when multiple taxonomy bands could be present in the same page.
    So we keep "ID" attributes on the currently active taxonomy band only and remove from others.
    */
    let taxonomy_band_modes = ['step_create_test', 'step_select_l3_to_choose_blueprint'];
    $.each(taxonomy_band_modes, function(_, curr_card_id) {
        if(curr_card_id == card_id) {
            $(`#${curr_card_id} .taxonomy_band select`).each(function(_, select_node) {
                $(select_node).attr('id', select_node.name);
            });
        } else {
            $(`#${curr_card_id} .taxonomy_band select`).removeAttr('id');
        }
    });
    if (card_id === 'step_select_l3_to_choose_blueprint') {
        LAST_TAXONOMY_ID_AT_CURR_PAGE = 'L3';
    }
    // Start the chain update process as programmed in "qs_taxonomy_update.js"
    // It will now automatically pick the right taxonomy band
    updateL0(LAST_TAXONOMY_ID_AT_CURR_PAGE);
}

function attachL3UpdateEventListener() {
    $('#blueprint_list_modal select[name="L3"]')[0].addEventListener('taxonomy_dropdown_updated', function() {
        fetchAndGenerateBlueprintList($(this).val());
    });
}

function fetchAndGenerateBlueprintList(l3_id) {
    let url = `/wl_admin/content/add_test?action=get_blueprint_list&l3_id=${l3_id}`;
    $('#blueprint_list_modal form button').css('display', 'none');
    $.get(url, function(response) {
        let html = ``;
        if(response.status) {
            if (response.result.data.length) {
                $.each(response.result.data, function (index, row) { 
                    let lang_suuported_html = '';
                    $.each(JSON.parse(row[4]), function(index, lang_code) {
                        lang_suuported_html += `<li style="text-align:left;">${LANG_MAP[lang_code]}</li>`;
                    });
                    html += `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${row[1]}</td>
                            <td>${row[2] ? 'Yes' : 'No'}</td>
                            <td>${row[3] / 60}</td>
                            <td><ul>${lang_suuported_html}</ul></td>
                            <td><input type="radio" name="blue_print_id" value="${row[0]}" required /></td>
                        </tr>`;
                });
                $('#blueprint_list_modal button').css('display', 'unset');
            }
        } else {
            html += '<tr><td colspan="6">No Blueprint Available</td></tr>';
        }
        html = `
            <tr>
                <th>Sr. No.</th>
                <th>Name</th>
                <th>Section Time Enabled</th>
                <th>Test Duration in Minutes</th>
                <th>Language Supported</th>
                <th>#</th>
            </tr>
            ${html}`;
        $('#blueprint_list_table').html(html);
    });
}

function updateLanguage() {
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    let html = "";
    for (let key in LANG_MAP) {
        html += `<option value="${key}">${LANG_MAP[key]}</option>`;
    }
    document.getElementById('lang_supported').innerHTML = html;
}

function addSection() {
    // General existing form checks
    if (!$('#myForm')[0].checkValidity()) {
        $('#myForm input[type="submit"]').click();
        return;
    }
    if (QUE_TAG_COUNT > 0) {
        if (!$(`.confirm_buttton:last`).attr('disabled')) {
            generateAlert(false, "Please confirm the previous tag selection!");
            return;
        }
    }
    let selected_languages = $('#lang_supported').val();
    if (MODE === "test_by_question_topic" || MODE === "create_blueprint") {
        for (let sec_index = 0; sec_index < SEC_COUNT; sec_index++) {
            let total_question_in_section = getTotalQuestionCount(sec_index)
            if (total_question_in_section == 0) {
                let sect_name = getSectName(sec_index);
                generateAlert(false, `Add atleast 1 topic at section (${sect_name})`);
                return;
            }
        }
    }
    $('#import_test_config_btn').prop('disabled', true);
    // First section click actions
    if (SEC_COUNT == 0) {
        if (!CREATE_SECTION_BY_IMPORT_BLUEPRINT) {
            showInfo();                                         // Show instructions in modal
        }
        $('#lang_supported').attr("disabled", true);            // Disable further language selection
        $('#disable_partial_marking').attr("disabled", true);   // Disable partial time checkbox
        $('#enable_sec_timing').attr("disabled", true);         // Disable sectional timing toggle
        $('#enable_optional_sec').attr("disabled", true);       // Disable optional section toggle
        $('#optional_que_in_sec').attr("disabled", true);       // Disable optional section toggle
        $('#all_que_mandatory').attr("disabled", true);     // Disable prevent skipping qno toggle
        $('#add_section_btn_txt').html('Add New section');      // Update the text for "Add Section"
        $('.card_003').show();                                  // Unhide section card
    }
    SEC_LEVEL_ROW_COUNT = 0;
    let max_allowed_sections = 12;
    // Geneal section add
    if (SEC_COUNT < max_allowed_sections) {
        function getInputBox(input_name, text_visible, text_placeholder, type = 'text', text_label = null) {
            let elem = "";
            let required_test = "";
            if (type == 'text') {
                // Required
                elem = `<input class="form-control" type="text" name="${input_name}" placeholder="${text_placeholder}" required>`;
                required_test = ' <sup class="red">*</sup>';
            } else if(type == 'text_not_req') {
                elem = `<input class="form-control" type="text" name="${input_name}" placeholder="${text_placeholder}">`;
                required_test = ' <sup class="optional">optional</sup>';
            } else if (type == 'number') {
                // Required
                elem = `<input class="form-control" type="number" id="${input_name}" name="${input_name}" placeholder="${text_placeholder}" min="0" max="10800" required>`;
                required_test = ' <sup class="red">*</sup>';
            } else if (type == 'checkbox') {
                // Optional
                elem = `<input class="pull-left-md" type="checkbox" id="${input_name}" name="${input_name}" value="1">`;
                required_test = ' <sup class="optional">optional</sup>';
            }
            // For checkbox type, below construct update "for" attribute of label, to increase the area of click
            return `
                <div class="form-group row">
                    <label class="col-md-3 col-form-label" ${type == 'checkbox' ? 'for="' + input_name + '"' : ''}>${text_visible+required_test}</label>
                    <div class="col-md-9">
                        ${elem}
                        ${text_label ? `<div class="text-muted small" style="text-align:left">${text_label}</div>`: ''}
                    </div>
                </div>`;
        }
        // Incrementally ask for all languages section name
        let html = "";
        let input_name = ""; let text_visible = ""; let text_placeholder = "";
        for (let idx_lang = 0; idx_lang < selected_languages.length; ++idx_lang) {
            input_name = `sect_name_${SEC_COUNT}_${selected_languages[idx_lang]}`;
            text_visible = `Section Name (${LANG_MAP[selected_languages[idx_lang]]})`;
            text_placeholder = "Enter name";
            html += getInputBox(input_name, text_visible, text_placeholder);
        }
        
        if ($('#optional_que_in_sec').prop("checked")) {
            html += `
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Allow Optional Questions <sup class="optional">optional</sup></label>
                    <div class="col-md-9">
                        <div class="input-group">
                            <input type="checkbox" class="pull-left-md" id="toggle_optional_que_in_sec_${SEC_COUNT}" name="toggle_optional_que_in_sec_${SEC_COUNT}" onclick="toggleOptionalQuestionsInSection(${SEC_COUNT})" value="1">
                        </div>
                    </div>
                </div>`;
            
            html += `
            <div class="form-group row" style="display:none;">
                <label class="col-md-3 col-form-label">Maximum Allowed Optional Questions <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <div class="input-group">
                        <input type="number" class="form-control" id="mx_que_attempt_${SEC_COUNT}" name="mx_que_attempt_${SEC_COUNT}" min="1" step="1">
                    </div>
                </div>
            </div>`;
        }

        // +ve marks
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Positive Marks <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <div class="input-group">
                        <select class="form-control question_marks" multiple="true" id="mark_pos_${SEC_COUNT}" name="mark_pos_${SEC_COUNT}" required>
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Marks for correct answer. ${MODE === 'test_by_question_topic' || MODE === 'create_blueprint' ? '' : '<span class="multiple_marks_hints">You can enter multiple values here. Multiple marks can be created by entering the marks and then pressing enter key.</span>'} Positive marks provided here will later be shown in the Question Edit / Insert interface.</div>
                </div>
            </div>`;

        // -ve marks
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Negative Marks <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <div class="input-group">
                        <select class="form-control question_marks" multiple="true" id="mark_neg_${SEC_COUNT}" name="mark_neg_${SEC_COUNT}" required>
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Marks deducted for wrong answer. ${MODE === 'test_by_question_topic' || MODE === 'create_blueprint' ? '' : '<span class="multiple_marks_hints">You can enter multiple values here. Multiple marks can be created by entering the marks and then pressing enter key.</span>'} Negative marks provided here will later be shown in the Question Edit / Insert interface.</div>
                </div>
            </div>`;

        if (MODE === "test_by_question_topic" || MODE === "create_blueprint") {
            html += `
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Get Questions From All Exams <sup class="optional">optional</sup></label>
                    <div class="col-md-9" style="text-align:left">
                        <input type="checkbox" id="check_all_exam_${SEC_COUNT}" name="check_all_exam" checked onchange='copyExamPreferencesFromPreviousSection(${SEC_COUNT})'>
                        <div class="text-muted small">Select from all Level 4 exams. Uncheck the checkbox to get questions from only specific Level 4 exams.</div>
                    </div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Question Type <sup class="red">*</sup></label>
                    <div class="col-md-9" style="text-align:left">
                        <select class="form-control select sec_que_templates" multiple="multiple" id="sec_que_template_${SEC_COUNT}" name="sec_que_template_${SEC_COUNT}" onchange="questionsTemplateSectionalLavel('${SEC_COUNT}');" required>
                            ${generateQueTemplateDropdownOption()}
                        </select>
                    </div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Total Options</label>
                    <div class="col-md-9" style="text-align:left">
                        <select class="form-control select" id="sec_total_option_${SEC_COUNT}" name="sec_total_option_${SEC_COUNT}" disabled>
                            <option value="" selected style="background-color:#DCD9D9;">Choose Option</option>
                            <option value="4">4 Options</option>
                            <option value="5">5 Options</option>
                        </select>
                    </div>
                </div>`;
            if (SEC_COUNT > 0) {
                html += `
                    <div id='copy_exam_preferences_from_previous_section_${SEC_COUNT}' class='form-group row' style='display:none;'>
                        <label class='col-md-3 col-form-label'>Copy Exam Preferences From Previous Section
                            <sup class='optional'>optional</sup>
                        </label>
                        <div class='col-md-9' style='text-align:left'>
                            <input type='checkbox' onchange='copyExamPreferencesFromPreviousSection(${SEC_COUNT}, 1);'>
                        </div>
                    </div>`;
            }
        }
            
        // Section time (optional)
        if ($('#enable_sec_timing').prop("checked")) {
            text_placeholder = "Maximum time in minutes";
            input_name = `sec_time_${SEC_COUNT}`;
            text_visible = `Section time`;
            html += getInputBox(input_name, text_visible, text_placeholder, type = "number");
        }

        if ($('#enable_optional_sec').prop("checked")) {
            // Mark as non-compulsory
            input_name = `non_compulsory_${SEC_COUNT}`;
            text_visible = `Mark as Non-Compulsory`;
            html += getInputBox(input_name, text_visible, '', 'checkbox');
        }

        // Show shuffling only if test creation mode is old one.
        input_name = `disable_shuffling_${SEC_COUNT}`;
        text_visible = `Disable Shuffling`;
        html += getInputBox(input_name, text_visible, '', 'checkbox');

        if(MODE !== null) {
            // Add Topic button
            html += `
                <button id="add_questions_${SEC_COUNT}" class="btn btn-sm btn-warning" type="button" style="margin-bottom:10px;" onclick="generateQuestionTagRowHtml(${SEC_COUNT});">
                    <i class="fa fa-plus"></i>&nbsp; Add Topic
                </button>`;
        }

        $('.test_detail').append(html);         // Append html
        initializeSelect2($(`#mark_pos_${SEC_COUNT}, #mark_neg_${SEC_COUNT}`));
    } else {
        alert(`Max allowed sections are ${max_allowed_sections}`);
    }
    if ($('#optional_que_in_sec').prop("checked")) {
        $(`#allow_optional_question_${SEC_COUNT}`).show();
    }
    VISITED_L2_AND_L3_IN_SECTION[SEC_COUNT] = {};
    SEC_COUNT += 1;
}

function toggleOptionalQuestionsInSection(sec_index) {
    $(`input[name=mx_que_attempt_${sec_index}]`).parent().parent().parent().toggle(duration = 600);
    if ($(`input[name=toggle_optional_que_in_sec_${sec_index}]`).prop("checked")){
        $('.multiple_marks_hints').hide();
        $(`input[name=mx_que_attempt_${sec_index}]`).prop('required', true);
        $(`#mark_pos_${sec_index}, #mark_neg_${sec_index}`).removeAttr("multiple");              // Here we remove the "multiple" attribute, because we are not managing the multi marking in optional question marking feature
        $(`#mark_pos_${sec_index}, #mark_neg_${sec_index}`).select2('destroy').select2({         // Initialize Select2
            tags: true,
            language: {
                noResults: function(){
                    return "Enter positive decimal numbers only.";
                }
            },
        });
    } else {
        $(`mark_pos_${sec_index}, mark_neg_${sec_index}`).attr("multiple", "true");
        $('.multiple_marks_hints').show();
        $(`#mark_pos_${sec_index}, #mark_neg_${sec_index}`).select2('destroy').select2({         // Initialize Select2
            tags: true,
            multiple: true,
            language: {
                noResults: function(){
                    return "Enter positive decimal numbers only.";
                }
            },
        });
        $(`input[name=mx_que_attempt_${sec_index}]`).removeAttr('required');
    }
}

function generateQuestionTagRowHtml(sec_index) {
    let question_tags_header_html = '';
    // General existing form checks
    if (!$('#myForm')[0].checkValidity()) {
        $('#myForm input[type="submit"]').click();
        return;
    }

    $(`.question_marks, #check_all_exam_${sec_index}, #sec_que_template_${sec_index}, #sec_total_option_${sec_index}, #mx_que_attempt_${sec_index}, input[name=toggle_optional_que_in_sec_${sec_index}`).prop("disabled", "true");
    let tag_id = `#que_tags_${QUE_TAG_COUNT}`;
    // We add the header row html only if add Topic button is clicked first time
    $(document).off('keypress', '.select2-search__field');
    if($(`input[name="tag_ids_in_section_${sec_index}"]`).length == 0) {
        let available_que_in_selected_tag_heading_html = '';
        question_tags_header_html += '<hr id="que_tag_hr" style="margin-top:20px; margin-bottom:20px;">';
        // If all exams are not to be included and the funciton is called for the first time then show the level selector menu
        if (!$(`#check_all_exam_${sec_index}`).prop('checked') && $(`input[name="selected_levels_in_section_${sec_index}"]`).length === 0) {
            question_tags_header_html += addMoreL4Tags(sec_index);
        }
        available_que_in_selected_tag_heading_html = `
            <label class="col-md-1 text-center">
                <div>
                    <b>Available questions in selected tag</b>
                </div>
            </label>`;

        question_tags_header_html += `
            <button id="add_more_L4_sec_${sec_index}" class="btn btn-sm btn-warning" type="button" style="margin-bottom:10px;" onclick="addMoreRowInputTags('${sec_index}');" disabled>
                <i class="fa fa-plus"></i>&nbsp; Add More L4
            </button>
            <div class="form-group row que_tag_row" id="que_tag_header">
                <label class="col-md-3 text-center">
                    <div>
                        <b>Tag names</b>
                    </div>
                </label>
                <label class="col-md-2 text-center">
                    <div>
                        <b>Question Type</b>
                    </div>
                </label>
                <label class="col-md-1 text-center">
                    <div>
                        <b>Total Options</b>
                    </div>
                </label>
                <label class="col-md-1 text-center">
                    <div>
                        <b>Difficulty</b>
                    </div>
                </label>
                ${available_que_in_selected_tag_heading_html}
                <label class="col-md-1 text-center">
                    <div>
                        <b>Questions to add in test</b>
                    </div>
                </label>
                <label class="col-md-1 text-center">
                    <div>
                        <b>+ve Marks</b>
                    </div>
                </label>
                <label class="col-md-1 text-center">
                    <div>
                        <b>-ve Marks</b>
                    </div>
                </label>
                <label class="col-md-1 text-center">
                    <div>
                        <b>Confirm / Remove</b>
                    </div>
                </label>
            </div>`;
        $(`#add_questions_${sec_index}`).before(question_tags_header_html);
        addInputFieldsInTagRow(sec_index);
        QUE_TAG_COUNT += 1;
    } else {
        if ($(`#que_required_${QUE_TAG_COUNT-1}`).length) {
            if(!$(`#que_required_${QUE_TAG_COUNT-1}`).val()) {
                generateAlert(false, `You have already selected all possible combination of that "Tag" and "Que Difficulty". Please change the "Question tag" to continue.`);
                return;
            }
        }
        addInputFieldsInTagRow(sec_index);
        QUE_TAG_COUNT += 1;
    }
    if ($(`#check_all_exam_${sec_index}`).prop('checked')) {
        $(`#que_tags_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');
        $(`#add_more_L4_sec_${sec_index}`).prop('hidden', true);    // Hide the add more L4 button
    }
    initializeSectionalL2ExamSelect2(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`);
    initializeTopicTagSelect2(tag_id);
    $(`#que_template_${QUE_TAG_COUNT - 1}`).select2({placeholder: "Select Question Type"});
    $(`#cross_button_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).children().prop('disabled', true);   // Disable the cross button of the last row of the tag selection row
}

function copyExamPreferencesFromPreviousSection(sec_index, step = 0) {
    if (step === -1) {
        // Uncheck the checkbox responsible for enabling users to copy exam preferences from previous sections
        $(`#copy_exam_preferences_from_previous_section_${sec_index} input[type='checkbox']`).prop('checked', false);
    } else if (step === 0) {
        // If users want exam level preferences then show them a checkbox enabling them to copy exam preferences from previous sections (via a modal opened in next step)
        if (!$(`#check_all_exam_${sec_index}`).prop('checked')) {
            $(`#copy_exam_preferences_from_previous_section_${sec_index}`).show();
        } else {
            $(`#copy_exam_preferences_from_previous_section_${sec_index}`).hide();
        }
    } else if (step === 1) {
        // Open modal to select section from which to import the exam preferences
        let section_details = '';
        for (let temp_section_count = 0; temp_section_count < SEC_COUNT - 1; temp_section_count++) {
            section_details += `
            <tr>
                <td>${temp_section_count + 1}</td>
                <td>${getSectName(temp_section_count)}</td>
                <td>
                    <input value=${temp_section_count} name='from_sec_index' type="radio" required>
                </td>
            </tr>`;
        }

        let html = `
            <form onsubmit='copyExamPreferencesFromPreviousSection(${sec_index}, 2); return false;'>
                <table class='table table-bordered'>
                    <thead>
                        <tr>
                            <th>S.No.</th>
                            <th>Section Name</th>
                            <th>Select Section</th>
                        </tr>
                        ${section_details}
                    </thead>
                </table>
                <div class="d-flex justify-content-center">
                    <button class='btn btn-sm btn-primary' type='submit'> Import Question Preferences </button>
                </div>
            </form>`;

        $('#copy_exam_preferences_from_previous_section_modal .modal-body').html(html);
        $('#copy_exam_preferences_from_previous_section_modal button.close').attr('onclick', `copyExamPreferencesFromPreviousSection(${sec_index}, -1)`);
        $('#copy_exam_preferences_from_previous_section_modal').modal();
    } else if (step === 2) {
        // Fills in section data from previous sections (selected by user) into the current section
        $('#add_loader').css('display', 'flex');
        generateQuestionTagRowHtml(sec_index);
        from_sec_index = Number($('input[type="radio"][name="from_sec_index"]:checked').attr('value'));
        for (let i = 0; i < $(`.l4_tags_of_section_${from_sec_index}`).length; i++) {
            if (i !== 0) $(`#add_more_L4_sec_${sec_index}`).trigger('click');    // One exam level selection row is added by default according to current flow

            let l2 = $(`#select_l2_exams_${i}_${from_sec_index}`);
            initializeSectionalL2ExamSelect2(`#select_l2_exams_${i}_${sec_index}`, data = [
                {
                    'id': l2.val(),
                    'text': l2[0].innerText
                }
            ]);

            $(`#select_l2_exams_${i}_${sec_index}`).val(l2.val()).trigger('change');
            $(`#select_l3_exams_${i}_${sec_index}`).val($(`#select_l3_exams_${i}_${from_sec_index}`).val()).trigger('change');
            $(`#select_l4_exams_${i}_${sec_index}`).val($(`#select_l4_exams_${i}_${from_sec_index}`).val()).trigger('change');
            if ($(`.l4_tags_of_section_${from_sec_index} input[name="check_all_L2_${i}_${from_sec_index}"]`).prop('checked')) {
                $(`.l4_tags_of_section_${sec_index} input[name="check_all_L2_${i}_${sec_index}"]`).click();
            }
            if ($(`.l4_tags_of_section_${from_sec_index} input[name="check_all_L3_${i}_${from_sec_index}"]`).prop('checked')) {
                $(`.l4_tags_of_section_${sec_index} input[name="check_all_L3_${i}_${sec_index}"]`).click();
            }
        }
        $(`#copy_exam_preferences_from_previous_section_${sec_index} input[type='checkbox']`).attr('disabled', true);
        $('#copy_exam_preferences_from_previous_section_modal').modal('hide');
        $('#add_loader').hide();
    }
}

function addMoreL4Tags(sec_index) {
    return `<div id='add_more_l4_tags_${sec_index}' class='l4_tags_of_section_${sec_index}'>
                <div class="form-group row que_tag_selected_l2_${sec_index}" id="que_tag_selected_l2_${SEC_LEVEL_ROW_COUNT}_${sec_index}">
                    <div class="col-md-4">
                        <div>
                            <label class="text-center hide-label-${SEC_LEVEL_ROW_COUNT}" style="font-weight: bold;">Search Level 2 Exams</label>
                        </div>
                        <div>
                            <select class="form-control disable_${SEC_LEVEL_ROW_COUNT}_${sec_index}" id="select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}" name="${getSelectedL2L3L4RowInputName('selected_l2_exams', SEC_LEVEL_ROW_COUNT, sec_index)}" onchange="generateL3SelectTagAtSectionLevelForTopicWise(${sec_index})" required>
                            </select>
                        </div>
                        <div>
                            <input type="checkbox" class="mt-3 disable_${SEC_LEVEL_ROW_COUNT}_${sec_index}" id="check_all_L2_${SEC_LEVEL_ROW_COUNT}_${sec_index}" onclick="enableDisableL3L4('${SEC_LEVEL_ROW_COUNT}', '${sec_index}', 2)" name="${getSelectedL2L3L4RowInputName('check_all_L2', SEC_LEVEL_ROW_COUNT, sec_index)}" disabled>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div>
                            <label class="text-center hide-label-${SEC_LEVEL_ROW_COUNT}" style="font-weight: bold;">Search Level 3 Exams</label>
                        </div>
                        <div>
                            <select class="form-control disable_${SEC_LEVEL_ROW_COUNT}_${sec_index}" id="select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}" name="${getSelectedL2L3L4RowInputName('selected_l3_exams', SEC_LEVEL_ROW_COUNT, sec_index)}" onchange="generateL4SelectTagAtSectionLevelForTopicWise(${sec_index})" required disabled>
                            </select>
                        </div>
                        <div>
                            <input type="checkbox" class="mt-3 disable_${SEC_LEVEL_ROW_COUNT}_${sec_index}" id="check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}" name="${getSelectedL2L3L4RowInputName('check_all_L3', SEC_LEVEL_ROW_COUNT, sec_index)}" onclick="enableDisableL3L4('${SEC_LEVEL_ROW_COUNT}', '${sec_index}', 3)" disabled>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div>
                            <label class="text-center hide-label-${SEC_LEVEL_ROW_COUNT}" style="font-weight: bold;">Search Level 4 Exams</label>
                        </div>
                        <div>
                            <input type="hidden" name="selected_levels_in_section_${sec_index}" value="${SEC_LEVEL_ROW_COUNT}">
                            <select class="form-control disable_${SEC_LEVEL_ROW_COUNT}_${sec_index}"  id="select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}" name="${getSelectedL2L3L4RowInputName('selected_l4_exams', SEC_LEVEL_ROW_COUNT, sec_index)}" required disabled>
                            </select>
                        </div>
                    </div>
                    <div class="col-md-1" id="cross_button_${SEC_LEVEL_ROW_COUNT}_${sec_index}">
                    </div>
                </div>
            </div>`;
}

function initializeTopicTagSelect2(html_node_id, data = []) {
    let options = {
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
                    results: response.result.data
                };
            },
        },
        data: data,
        placeholder: "Search Tag Name",
        minimumInputLength: 3,
        templateResult: formatTagsInput,
        templateSelection: formatTagsInputSelection
    }
    $(html_node_id).select2(options);
}

function initializeSectionalL2ExamSelect2(html_node_id, data = []) {
    let options = {
        ajax: {
            url: `/wl_admin/content/add_test?action=get_l2_exams`,
            type: "GET",
            delay: 400,    //This is used to stop ajax calling on every key press.
            data: function (params) {
                return {
                    keyword: params.term // Search Term
                };
            },
            processResults: function (response, params) {
                let l2_exams_data = response.result.data;
                if (Object.keys(VISITED_L2_AND_L3_IN_SECTION[SEC_COUNT - 1]).length) {
                    Object.keys(VISITED_L2_AND_L3_IN_SECTION[SEC_COUNT - 1]).forEach(function(L2_id, idx) {
                        if (VISITED_L2_AND_L3_IN_SECTION[SEC_COUNT - 1][L2_id]['allow_all_selected_l2']) {
                            let index = l2_exams_data.findIndex(exam => exam.id == L2_id);
                            l2_exams_data.splice(index,1);
                        }
                    })
                }
                return {
                    results: l2_exams_data
                };
            },
        },
        placeholder: "Search Level 2 Exam Name",
        data: data,
        multiple: false,
        minimumInputLength: 3,
        templateResult: formatTagsInput,
        templateSelection: formatTagsInputSelection
    }
    $(html_node_id).select2(options);
    if ($(`#check_all_L2_${SEC_LEVEL_ROW_COUNT}_${SEC_COUNT - 1}`).is(":checked")) {    // If the level at l2 is checked
        // Extract the sec index from the html_node_id
        let split_id = html_node_id.split('_');
        let sec_index = split_id[split_id.length - 1];
        $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${SEC_COUNT - 1}`).attr('onchange', `enableAddMoreL4AndEnableQueTag(${sec_index})`);
    }
}

function getTagRowInputName(name_prefix, sec_index, que_tag_row_index) {
    return `${name_prefix}_${sec_index}_${que_tag_row_index}`;
}

function getSelectedL2L3L4RowInputName(name_prefix, row_number, sec_index) {
    return `${name_prefix}_${row_number}_${sec_index}`;
}

function generateL3SelectTagAtSectionLevelForTopicWise(sec_index) {
    $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).on('select2:selecting', function (evt) {
        let previous_L2_id = $(this).val();
        if (previous_L2_id in VISITED_L2_AND_L3_IN_SECTION[sec_index]) {
            if (VISITED_L2_AND_L3_IN_SECTION[sec_index][previous_L2_id]['allow_all_selected_l2'] || Object.keys(VISITED_L2_AND_L3_IN_SECTION[sec_index][previous_L2_id]).length === 1) {
                delete VISITED_L2_AND_L3_IN_SECTION[sec_index][previous_L2_id];
            } else {
                let L3_id = $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
                if (Object.keys(VISITED_L2_AND_L3_IN_SECTION[sec_index][previous_L2_id]).length || L3_id) {
                    delete VISITED_L2_AND_L3_IN_SECTION[sec_index][previous_L2_id][L3_id];
                }
            }
        }
    });
    let L2_id = $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
    $(`#check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop('checked', false);
    if (!L2_id || $(`#check_all_L2_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).is(":checked")) {
        return false;
    }
    if (!(L2_id in VISITED_L2_AND_L3_IN_SECTION[sec_index])) {
        $(`#check_all_L2_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).removeAttr("disabled");
    }

    if(!(L2_id in VISITED_L2_AND_L3_IN_SECTION[sec_index])) {
        VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id] = {
            "allow_all_selected_l2" : false
        };
    }
    $.ajax({
        type: 'GET',
        url: `/admin/updateAjaxL3?L2_id=${L2_id}`,
        async: false,
        success: function (resp) {
            let visited_l3s = Object.keys(VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id]);
            let data = [];
            $.each(JSON.parse(resp), function(index, val) {
                if(!(visited_l3s.includes(String(val[0])))) {
                    data.push({id: val[0], text: val[1]})
                }
            });
            $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).empty().trigger('change')
            $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).select2({placeholder: "Search Level 3 Exam Name", data: data});
        }
    });
    $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val('').trigger('change');
    $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).removeAttr('disabled');
    $(`#check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop("disabled", true);
}

function enableDisableL3L4(level_selection_row_count, sec_index, level) {
    let L2_id = $(`#select_l2_exams_${level_selection_row_count}_${sec_index}`).val();
    if ($(`#check_all_L${level}_${level_selection_row_count}_${sec_index}`).is(":checked")) {   // If the level at l2 or l3 is checked
        for (let i = level + 1; i <= 4; i++) {
            $(`#select_l${i}_exams_${level_selection_row_count}_${sec_index}`).val("").trigger('change').attr("disabled", true);
        }
        if (level == 2) {   // If the level at l2 is checked
            $(`#check_all_L3_${level_selection_row_count}_${sec_index}`).prop('disabled', true).prop('checked', false);
            VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id] = {
                'allow_all_selected_l2': true
            };
        } else {    // If the level at l3 is checked
            let L3_id = $(`#select_l3_exams_${level_selection_row_count}_${sec_index}`).val();
            VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id] = [];
        }
        $(`#add_more_L4_sec_${sec_index}, #que_tags_${QUE_TAG_COUNT - 1}`).prop('disabled', false);
    } else {
        if ($(`#select_l2_exams_${level_selection_row_count}_${sec_index}`).val() != null) {
            $(`#select_l${level + 1}_exams_${level_selection_row_count}_${sec_index}`).removeAttr('disabled');
            if (level == 2) {   // If the level at l2 is unchecked
                VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id]['allow_all_selected_l2'] = false;
                generateL3SelectTagAtSectionLevelForTopicWise(sec_index);
            } else if (level == 3) {    // If the level at l3 is unchecked
                generateL4SelectTagAtSectionLevelForTopicWise(sec_index);
            }
        }
        $(`#add_more_L4_sec_${sec_index}, #que_tags_${QUE_TAG_COUNT - 1}`).prop('disabled', true);
        if (level_selection_row_count == 0) {
            $(`#add_more_L4_sec_${sec_index}`).prop('disabled', false).fadeOut();
        }
    }
}

function generateL4SelectTagAtSectionLevelForTopicWise(sec_index) {
    let L2_id = $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
    let L3_id = $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
    $(`#check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).removeAttr("disabled");
    if(L3_id && !(L3_id in VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id])) {
        VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id] = [];
    }
    if(!L3_id || $(`#check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).is(":checked")) {
        return false;
    }
    $.ajax({
        type: 'GET',
        url: `/admin/updateAjaxL4?L3_id=${L3_id}`,
        async: false,
        success: function (resp) {
            let data = [];
            $.each(JSON.parse(resp), function(index, val) {
                data.push({id: val[0], text: val[1]})
            });
            $(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).select2({placeholder: "Search Level 4 Exam Name", data: data, multiple: true});
        }
    });
    $(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val('').trigger('change');
    $(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).removeAttr('disabled');
    $(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).attr('onchange', `enableAddMoreL4AndEnableQueTag(${sec_index})`);
}

function enableAddMoreL4AndEnableQueTag(sec_index) {
    let L2_id = $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
    let L3_id = $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
    $(`#add_more_L4_sec_${sec_index}`).prop('disabled', true);  // Hide the add more L4 button
    $(`#que_tags_${QUE_TAG_COUNT - 1}`).prop('disabled', true);
    if ($('#myForm')[0].checkValidity()) {
        $(`#que_tags_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');
        $(`#add_more_L4_sec_${sec_index}`).prop('disabled', false).fadeIn();    // Show the add more L4 button
    }
    VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id] = $(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
}

function addMoreRowInputTags(sec_index) {
    let L2_id = $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
    let L3_id = $(`#select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
    if ($(`#check_all_L2_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).is(":checked")) {
        $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}, #check_all_L2_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop('disabled', true);
        if (!(L2_id in VISITED_L2_AND_L3_IN_SECTION[sec_index])) {
            VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id] = {
                'allow_all_selected_l2': true
            };
        } else {
            VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id] = {};
            VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id]['allow_all_selected_l2'] = true;
        }
    } else if ($(`#check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).is(":checked")) {
        $(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}, #check_all_L2_${SEC_LEVEL_ROW_COUNT}_${sec_index}, #select_l3_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}, #check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop('disabled', 'true');
        if (L2_id in VISITED_L2_AND_L3_IN_SECTION[sec_index] && !(L3_id in VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id])) {   // If the L3 is not in the visited list
            VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id] = [];
        }
    } else {
        $(`.disable_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop('disabled', true);
        if (L2_id && L3_id && L2_id in VISITED_L2_AND_L3_IN_SECTION[sec_index]) {   // If the L2 and L3 are selected and L2 is in the visited list
            if (!(L3_id in VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id])) {
                VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id] = [];
            }
            VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id] = $(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val();
        }
    }
    $(`.disable_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop('disabled', true);  // disable L2 $ L3 for previous tag , user only change l4 now
    SEC_LEVEL_ROW_COUNT += 1;
    $(addMoreL4Tags(sec_index)).insertBefore($(`#add_more_L4_sec_${sec_index}`));
    let html = `
        <button class="btn btn-sm btn-danger remove_button" type="button" onclick="removeL4TagRow(${SEC_LEVEL_ROW_COUNT}, ${sec_index})">
            <i class="fa fa-remove"></i>
        </button>`;
    $(`#cross_button_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).append(html);
    $(`.hide-label-${SEC_LEVEL_ROW_COUNT}`).remove();
    $(`#cross_button_${SEC_LEVEL_ROW_COUNT - 1}_${sec_index}`).children().prop('disabled', true)
    $(`#add_more_L4_sec_${sec_index}`).prop('disabled', true);
    $(`#que_tags_${QUE_TAG_COUNT - 1}`).prop('disabled', true);
    initializeSectionalL2ExamSelect2(`#select_l2_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`);
}

function addInputFieldsInTagRow(sec_index) {
    let disable_tag_name_attr = $(`input[name="tag_ids_in_section_${sec_index}"]`).length == 0 ? 'disabled' : '';
    let available_que_in_selected_tag_input_field_html = '';
    if($('.test_detail .btn-primary:last').prop('disabled') === false) {        // Checking for false here beacuse if we check for not i.e ! it can also execute for undefined.
        return generateAlert(false, "Please submit previous question selections first.");
    }
    available_que_in_selected_tag_input_field_html = `
        <div class="col-md-1">
            <input class="form-control" id="que_total_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_total', sec_index, QUE_TAG_COUNT)}" disabled>
        </div>`;

    let tag_row_html = `
        <div class="form-group row que_tag_row" id="que_tag_div_${QUE_TAG_COUNT}">
            <div class="col-md-3">
                <select class="form-control" id="que_tags_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_tags', sec_index, QUE_TAG_COUNT)}" onchange="addQuestionDifficultyDropdownOption('${QUE_TAG_COUNT}', ${sec_index});" required  ${disable_tag_name_attr}></select>
            </div>
            <div class="col-md-2">
                <select class="form-control select topic_tag_details_${QUE_TAG_COUNT}" multiple="multiple" id="que_template_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_template', sec_index, QUE_TAG_COUNT)}" onchange="updateQuestions('${QUE_TAG_COUNT}', ${sec_index});"></select>
            </div>
            <div class="col-md-1">
                <select class="form-control select topic_tag_details_${QUE_TAG_COUNT}" id="total_option_${QUE_TAG_COUNT}" name="${getTagRowInputName('total_option', sec_index, QUE_TAG_COUNT)}" onchange="updateQuestions('${QUE_TAG_COUNT}', ${sec_index});"></select>
            </div>
            <div class="col-md-1">
                <select class="form-control topic_tag_details_${QUE_TAG_COUNT}" id="que_difficulty_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_difficulty', sec_index, QUE_TAG_COUNT)}" onchange="updateQuestions('${QUE_TAG_COUNT}', ${sec_index}, false, true);"></select>
            </div>
            ${available_que_in_selected_tag_input_field_html}
            <div class="col-md-1">
                <input class="form-control topic_tag_details_${QUE_TAG_COUNT}" id="que_required_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_required', sec_index, QUE_TAG_COUNT)}" type="number" min="1" required>
            </div>
            <div class="col-md-1">
                <select class="form-control select topic_tag_marks topic_tag_details_${QUE_TAG_COUNT}" id="pos_mark_${QUE_TAG_COUNT}" name="${getTagRowInputName('pos_mark', sec_index, QUE_TAG_COUNT)}"></select>
            </div>
            <div class="col-md-1">
                <select class="form-control select topic_tag_marks topic_tag_details_${QUE_TAG_COUNT}" id="neg_mark_${QUE_TAG_COUNT}" name="${getTagRowInputName('neg_mark', sec_index, QUE_TAG_COUNT)}"></select>
            </div>
            <div class="col-md-1">
                <input type="hidden" name="tag_ids_in_section_${sec_index}" value="${QUE_TAG_COUNT}" />
                <input type="hidden" id="next_available_passage_group_que_count_${QUE_TAG_COUNT}" />
                <button class="btn btn-sm btn-primary confirm_buttton topic_tag_details_${QUE_TAG_COUNT}" id="que_confirm_btn_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_confirm_btn', sec_index, QUE_TAG_COUNT)}" type="button" onclick="confirmQuestion('${QUE_TAG_COUNT}', ${sec_index});">
                    <i class="fa fa-check" aria-hidden="true"></i>
                </button>
                <button class="btn btn-sm btn-danger remove_button" type="button" onclick="removeTagRow('${QUE_TAG_COUNT}', '${sec_index}')">
                    <i class="fa fa-remove"></i>
                </button>
            </div>
        </div>
        <hr id="line_${QUE_TAG_COUNT}">`;
    
    $(`#add_questions_${sec_index}`).before(tag_row_html);
    $(`.topic_tag_details_${QUE_TAG_COUNT}`).prop('disabled', true);
    // selected question_template at the sectional level
    $(`#que_template_${QUE_TAG_COUNT}`).html(generateQueTemplateDropdownOption($(`#sec_que_template_${sec_index}`).val()));
    // selected total_option at sectional level
    let inputed_total_option = $(`#sec_total_option_${sec_index}`).val();
    if(inputed_total_option) {
        $(`#total_option_${QUE_TAG_COUNT}`).html(`<option value=${inputed_total_option} selected>${inputed_total_option} Options</option>`);
    }
    // add option to the negetive marks dropdown 
    let section_level_selected_pos_marks = $(`#mark_pos_${sec_index}`).val();
    let pos_marks_dropdown_options_html = "";
    /*
    Here we check this condition because when we enable the optional question feature into any section,
    then we are allowed only single marking in section and that time select2 return only string instead of list.
    */
    if (($(`input[name=toggle_optional_que_in_sec_${sec_index}]`).prop("checked"))) {
        pos_marks_dropdown_options_html += `<option value="${section_level_selected_pos_marks}">${section_level_selected_pos_marks}</option>`;
    } else{
        $.each(section_level_selected_pos_marks, function(idx) {
            pos_marks_dropdown_options_html += `<option value="${section_level_selected_pos_marks[idx]}">${section_level_selected_pos_marks[idx]}</option>`;
        });
    }
    $(`#pos_mark_${QUE_TAG_COUNT}`).html(pos_marks_dropdown_options_html);
    // add option to the negetive marks dropdown 
    let section_level_selected_neg_marks = $(`#mark_neg_${sec_index}`).val();
    let neg_marks_dropdown_options_html = "";
    /*
    Here we check this condition because when we enable the optional question feature into any section,
    then we are allowed only single marking in section and that time select2 return only string instead of list.
    */
    if (($(`input[name=toggle_optional_que_in_sec_${sec_index}]`).prop("checked"))) {
        neg_marks_dropdown_options_html += `<option value="${section_level_selected_neg_marks}">${section_level_selected_neg_marks}</option>`;
    } else {
        $.each(section_level_selected_neg_marks, function(idx) {
            neg_marks_dropdown_options_html += `<option value="${section_level_selected_neg_marks[idx]}">${section_level_selected_neg_marks[idx]}</option>`;
        });
    }
    $(`#neg_mark_${QUE_TAG_COUNT}`).html(neg_marks_dropdown_options_html);
}

function updateQuestions(tag_row, sec_index, show_next_available_passage_group_que_count = false, called_from_decisive_node = false) {
    if (!called_from_decisive_node && CREATE_SECTION_BY_IMPORT_BLUEPRINT) { // When imorting from the blueprint and the node isn't helping in making decision according to the flow then don't execute the function code
        return;
    }

    $(`#add_more_l4_tags_${sec_index} select, #add_more_l4_tags_${sec_index} input, #add_more_l4_tags_${sec_index} button`).attr('disabled', 'disabled');
    $(`.topic_tag_details_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');   // remove attribute disabled when any topic tag is selected 
    $(`#select_l2_exams_${sec_index}`).attr("disabled", true);

    let url = `/wl_admin/content/add_test?action=get_question_count`;
    let tag_id = $(`#que_tags_${tag_row}`).val();
    if (tag_id === null) {
        generateAlert(false, "Please select Tag to get question count");
        $(`#que_total_${tag_row}`).val("");
        return;
    }
    let que_template = $(`#que_template_${tag_row}`).val();
    let allowed_total_max_option = $(`#total_option_${tag_row}`).val();
    let selected_l4_exams = [];
    let selected_l3_exams = [];
    let selected_l2_exams = [];
    if (!$(`#check_all_exam_${sec_index}`).prop('checked')) {
        $.each($(`input[name="selected_levels_in_section_${sec_index}"]`), function (elem_index, elem) { 
            let selected_l4_exams_in_row = $(`select[name=selected_l4_exams_${elem.value}_${sec_index}]`).val();
            let selected_l3_exams_in_row = $(`select[name=selected_l3_exams_${elem.value}_${sec_index}]`).val();
            let selected_l2_exams_in_row = $(`select[name=selected_l2_exams_${elem.value}_${sec_index}]`).val();
    
            if (selected_l4_exams_in_row !== null && selected_l4_exams_in_row.length) {
                selected_l4_exams = selected_l4_exams.concat(selected_l4_exams_in_row.map(Number));
            }
            else if (selected_l3_exams_in_row !== null) {
                selected_l3_exams.push(parseInt(selected_l3_exams_in_row));
            }
            else if (selected_l2_exams_in_row !== null) {
                selected_l2_exams.push(parseInt(selected_l2_exams_in_row));
            }
        });
    }
    let difficulty_level = $(`#que_difficulty_${tag_row}`).val();
    let lang_supported = $('#lang_supported').val();
    let data = {
        "tag_id": tag_id,
        "lang_supported": JSON.stringify(lang_supported),
        "difficulty_level": difficulty_level,
        "allowed_total_max_option": allowed_total_max_option,
        "l2_id": $('#L2').val(),
        "l3_id": $('#L3').val(),
        "que_template": JSON.stringify(que_template)
    };
    if (show_next_available_passage_group_que_count) {
        data['limit'] = $(`#que_required_${tag_row}`).val();
        data['show_next_available_passage_group_que_count'] = show_next_available_passage_group_que_count;
    }
    if (selected_l2_exams){
        data["selected_l2_exams"] = JSON.stringify(selected_l2_exams);
    }
    if (selected_l3_exams) {
        data["selected_l3_exams"] = JSON.stringify(selected_l3_exams);
    }
    if (selected_l4_exams) {
        data["selected_l4_exams"] = JSON.stringify(selected_l4_exams);
    }

    if (que_template) {
        if (!que_template.includes("1") && !que_template.includes("2")) {
            $(`#total_option_${QUE_TAG_COUNT - 1}`).prop( "disabled", true);
        } else {
            $(`#total_option_${QUE_TAG_COUNT - 1}`).prop( "disabled", false);
        }
    }

    $.ajax({
        url: url,
        data: data,
        async: false
    }).done(function(response) {
        if(response.status) {
            let total_available_que = response.result.data;
            if (total_available_que === 0) {
                $(`#que_required_${tag_row}`).val('').attr("disabled", true);
            } else {
                $(`#que_required_${tag_row}`).removeAttr("disabled");
            }
            if (show_next_available_passage_group_que_count) {
                $(`#next_available_passage_group_que_count_${tag_row}`).val(total_available_que);
            } else {
                $(`#que_total_${tag_row}`).val(`${total_available_que}`);
                if (MODE !== "create_blueprint") {
                    $(`#que_required_${tag_row}`).attr("max", total_available_que);
                }
            }
        }
    });
}

function confirmQuestion(tag_row, sec_index) {
    if (!$('#myForm')[0].checkValidity()) {
        $('#myForm input[type="submit"]').click();
        return;
    }
    let que_confirm_btn_elem = $(`#que_confirm_btn_${tag_row}`);
    que_confirm_btn_elem.prop('disabled', true);

    let total_required_questions = $(`#que_required_${tag_row}`).val().trim();
    let selected_tag = $(`#que_tags_${tag_row}`).val();
    let selected_difficulty = $(`#que_difficulty_${tag_row}`).val();
    let total_questions = 0;
    let total_questions_input_text = $(`#que_total_${tag_row}`).val();
    if(total_questions_input_text) {
        total_questions = total_questions_input_text.match(/\d+/)[0];     // We are apply regex to get only total questions from input text
    } else {
        if (!CREATE_SECTION_BY_IMPORT_BLUEPRINT) {
            generateAlert(false, "Please select a tag first to view total available questions.");
            return;
        }
    }
    if(total_questions === "0") {
        generateAlert(false, "This tag combination does not have any questions, please select a different tag or combination.");
        return;
    }

    if(total_required_questions === "") {
        generateAlert(false, "Please enter number of questions to include in test.");
        return;
    }
    updateQuestions(tag_row, sec_index, true, true);
    let next_match_available_que_count = parseInt($(`#next_available_passage_group_que_count_${tag_row}`).val());
    if (next_match_available_que_count) {
        if (next_match_available_que_count != total_required_questions) {
            if (CREATE_SECTION_BY_IMPORT_BLUEPRINT) {
                let highlighted_msg_html = `
                    <div class="col-md-12" style="text-align: center; margin-bottom: 10px;">
                        <small style="color: red; font-weight: bold;">* Increased question count from "${total_required_questions}" to "${next_match_available_que_count}".</small>
                    </div>`;
                $(`#que_tag_div_${tag_row}`).prepend(highlighted_msg_html).addClass('passage_que_count_conflict_highlight');
                $(`#que_required_${tag_row}`).val(next_match_available_que_count);
            } else {
                que_confirm_btn_elem.prop('disabled', false);
                generateAlert(false, `You should use ${next_match_available_que_count} question, otherwise some question will be missed from the passsage.`);
                return;
            }
        }
    }
    // Disable the input fiels
    $(`.topic_tag_details_${tag_row}, #que_tags_${tag_row}`).not('.topic_tag_marks').prop('disabled', true);
    $(`#que_tag_div_${tag_row}.remove_button`).prop('disabled', false);
    // Add tag and difficulty  to TAG_DIFFICULTY_MAPPING so that we can check for unique difficulty while adding more questions
    if (TAG_DIFFICULTY_MAPPING[selected_tag]) {
        TAG_DIFFICULTY_MAPPING[selected_tag].push(selected_difficulty);
    } else {
        TAG_DIFFICULTY_MAPPING[selected_tag] = [selected_difficulty];
    }
}

function removeL4TagRow(cur_sec_level_row_count, sec_index) {
    let L2_id = $(`#select_l2_exams_${cur_sec_level_row_count}_${sec_index}`).val();
    let L3_id = $(`#select_l3_exams_${cur_sec_level_row_count}_${sec_index}`).val();
    $(`#que_tag_selected_l2_${cur_sec_level_row_count}_${sec_index}`).remove();
    $(`#add_more_L4_sec_${sec_index}`).prop('disabled', false).fadeIn();    // Show the add more L4 button
    if ($(`#check_all_L2_${cur_sec_level_row_count}_${sec_index}`).is(":checked")) {
        delete VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id];
    } else if ($(`#check_all_L3_${cur_sec_level_row_count}_${sec_index}`).is(":checked")) {
        delete VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id];
    } else {
        if (L2_id && L3_id) {
            if (Object.keys(VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id]).length <= 2) {
                delete VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id];
            } else {
                delete VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id][L3_id];
            }
        } else if (L2_id) {
            if (L2_id in VISITED_L2_AND_L3_IN_SECTION[sec_index]) {
                if (Object.keys(VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id]).length === 1) {
                    delete VISITED_L2_AND_L3_IN_SECTION[sec_index][L2_id];
                }
            }
        }
    }
    if ($(`#check_all_L2_${cur_sec_level_row_count-1}_${sec_index}`).is(":checked")) {
        $(`#select_l2_exams_${cur_sec_level_row_count-1}_${sec_index}, #check_all_L2_${cur_sec_level_row_count-1}_${sec_index}`).removeAttr('disabled');
    } else if ($(`#check_all_L3_${cur_sec_level_row_count-1}_${sec_index}`).is(":checked")) {
        $(`#select_l2_exams_${cur_sec_level_row_count-1}_${sec_index}, #check_all_L2_${cur_sec_level_row_count-1}_${sec_index}, #select_l3_exams_${cur_sec_level_row_count-1}_${sec_index}, #check_all_L3_${cur_sec_level_row_count-1}_${sec_index}`).removeAttr('disabled')
    } else {
        $(`.disable_${cur_sec_level_row_count-1}_${sec_index}`).removeAttr('disabled');
    }
    $(`#cross_button_${SEC_LEVEL_ROW_COUNT-1}_${sec_index}`).children().removeAttr('disabled');
    $(`#que_tags_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');
    let prev_L2_id = $(`#select_l2_exams_${cur_sec_level_row_count - 1}_${sec_index}`).val();
    if (!VISITED_L2_AND_L3_IN_SECTION[sec_index][prev_L2_id].allow_all_selected_l2) {
        for (let added_l3_ids in VISITED_L2_AND_L3_IN_SECTION[sec_index][prev_L2_id]) {
            if (VISITED_L2_AND_L3_IN_SECTION[sec_index][prev_L2_id][added_l3_ids] instanceof Array && VISITED_L2_AND_L3_IN_SECTION[sec_index][prev_L2_id][added_l3_ids].length === 0) {
                $(`#check_all_L2_${cur_sec_level_row_count-1}_${sec_index}`).prop('disabled', true);
            }
        }
    }
    SEC_LEVEL_ROW_COUNT -= 1
}

function removeTagRow(tag_row, sec_index) {
    current_difficulty = $(`#que_difficulty_${tag_row}`).val();
    current_que_tag = $(`#que_tags_${tag_row}`).val();
    $.each(TAG_DIFFICULTY_MAPPING[current_que_tag], function (index) {
        if (TAG_DIFFICULTY_MAPPING[current_que_tag][index] === current_difficulty) {
            TAG_DIFFICULTY_MAPPING[current_que_tag].splice(index, 1);
        }
    });
    if (TAG_DIFFICULTY_MAPPING[current_que_tag]) {
        if (!TAG_DIFFICULTY_MAPPING[current_que_tag].length) {
            delete TAG_DIFFICULTY_MAPPING[current_que_tag];
        }
    }
    $(`#line_${tag_row}`).remove();         // Remove the hr below the tag row
    $(`#que_tag_div_${tag_row}`).remove();  // Remove the tag row
    if ($(`input[name="tag_ids_in_section_${sec_index}"]`).length === 0) {   // if no tag rows in the current section
        $(`#que_tag_header, #que_tag_hr, #add_more_L4_sec_${sec_index}`).remove();  // Remove the title row for columns in tag rows and the hr above the l4 rows
        $(`.question_marks, #sec_que_template_${sec_index}`).removeAttr("disabled");
        VISITED_L2_AND_L3_IN_SECTION[sec_index] = {};
        // remove disabled from total option at sectional level only if "Single Choice" or "Multiple Choice" are selected at the question template in the sectional level
        let inputed_que_template = $(`#sec_que_template_${sec_index}`).val();
        if (inputed_que_template.includes('2') || inputed_que_template.includes('1')) {
            $(`#sec_total_option_${sec_index}`).removeAttr("disabled");
            $(`#sec_total_option_${sec_index}`).prop("required", true);
        }
        initializeSelect2($(`#mark_pos_${sec_index}, #mark_neg_${sec_index}`));
        $(`#add_questions_${sec_index}`).click();
        $(`#add_more_L4_sec_${sec_index}`).prop('disabled', false);   // Show the add more L4 button
        // If the level selector menu has anything set at any level then enable the topic selction menu
        if ($(`.que_tag_selected_l2_${sec_index}`).length) {
            if ($(`#check_all_L2_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop('checked') || $(`#check_all_L3_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).prop('checked') || ($(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`) && $(`#select_l4_exams_${SEC_LEVEL_ROW_COUNT}_${sec_index}`).val().length)) {    // If all L2, all L3 or a L4 are selected then enable the tag row
                $(`#que_tags_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');
            }
        }
        $(`.l4_tags_of_section_${sec_index} .remove_button`).prop('disabled', false);
    }
}

function initializeSelect2(element) { 
    let multiple_allow = true;
    if(MODE === "test_by_question_topic" || MODE === "create_blueprint") {
        $(`.sec_que_templates`).select2({placeholder: "Select Common Question Type"});
    }
    element.select2({               // Initialize Select2
        tags: true,
        tokenSeparators: [','],
        multiple: multiple_allow,
        language: {
            noResults: function() {
                return "Enter positive decimal numbers only.";
            }
        },
    });
    $(document).on('keypress', '.select2-search__field', function(event) {
        $(this).val($(this).val().replace(/[^\.0-9].+/, ""));
        if((event.which < 48 || event.which > 57) && event.which != 46) {
            generateAlert(false, "Please enter positive decimal number only.");
            event.preventDefault();
        }
    });
}

function showInfo() {
    $('#infoModal').modal("show");
}

function toggleTestDuration() {
    $('#duration').parent().parent().toggle(duration = 600, complete = function () {
        // For form check to complete, its import to put a defalt value
        $('#duration').val(0);
    });
}

function toggleOptionalSection() {
    $('#mn_non_comp').parent().parent().toggle(duration = 600, complete = function () {
    });
    $('#mx_non_comp').parent().parent().toggle(duration = 600, complete = function () {
    });
}

function toggleOptionalQuestion() {
    $('#all_que_mandatory').parent().parent().toggle(duration = 600, complete = function () {});
    $('#all_que_mandatory').prop('checked', false);
}

function toggleQueMandatory() {
    $('#optional_que_in_sec').parent().parent().toggle(duration = 600, complete = function () {});
    $('#optional_que_in_sec').prop('checked', false);
}

function updateProgressBarWidth(width_percentage, text_to_show_above_progress_bar = '') {
    $('#progress_bar').css('width', `${width_percentage}%`);
    if (width_percentage === 1) {   // Update text to show the progress bar title
        $("#overall_file_upload_progress_area h3").html(text_to_show_above_progress_bar);
        $('#blueprint_application_progress_bar').modal();
    }
}

jQuery(function ($) {
    /*
    Tasks to complete before form submit:
        1. Certain input tags like select are not submitted when "disabled"
           Enable them before submit
        2. When sectional timing is enabled, total duration gets hidden and holds a dummy value.
           Summation of individual sectional time, needs to be totalled into "duration"
        3. Convert minutes into second before submitting to server (main and sectional timing both)
           Because server expects the time in seconds
    */
    $('form').bind('submit', function () {
        // TASK 1
        $(this).find(':input').prop('disabled', false);
        // TASK 2
        if ($('#enable_sec_timing').prop("checked")) {
            // When sectional timting is enabled, calculate from individual section time
            var total_time_in_minutes = 0;
            for (var i = 0; i < SEC_COUNT; ++i) {
                // TASK 3
                var curr_sec_time_minutes = parseInt($(`#sec_time_${i}`).val());
                $(`#sec_time_${i}`).val(curr_sec_time_minutes*60);
                total_time_in_minutes += curr_sec_time_minutes;
            }
        } else {
            // When no sectional time enabled, directly convert the total time
            total_time_in_minutes = parseInt($('#duration').val());
        }
        $('#duration').val(total_time_in_minutes*60);
    });
});

function formSubmit() {
    $('#myForm').submit();
}

// Below array function just compares that the two array contain the same values or not
function isArrayEquivalent(a1, a2) {
    return a1.map(function(val) { return a2.includes(val) }).every(Boolean) && 
            a2.map(function(val) { return a1.includes(val) }).every(Boolean);
}

function getSectName(sec_index) {
    let selected_languages = $('#lang_supported').val();
    return $(`input[name="sect_name_${sec_index}_${selected_languages[0]}"]`).val();
}

function submitCheck(called_from_multi_test_creation_modal=false, create_blueprint_from_test_config=false) {
    if (MODE === "test_by_question_topic" || MODE === "create_blueprint") {
        $('.topic_tag_marks').attr('required', true);
    }
    if ( !$('#myForm')[0].checkValidity() ) {
        $("#myForm input[type='submit']").click();
        return;
    }
    if (MODE === "test_by_question_topic" || MODE === "create_blueprint") {
        if($('.test_detail .btn-primary:last').prop('disabled') === false) {        // Checking for false here beacuse if we check for not i.e ! it can also execute for undefined.
            generateAlert(false, "Please submit previous question selections first.");
            return;
        }
        // check previous tag are properly submited 
        if (!$(`.confirm_buttton:last`).attr('disabled')) {
            generateAlert(false, "Please submit previous question selections first or remove it");
            return;
        }
        // check questions available in all added sections
        for (let sec_index=0; sec_index<SEC_COUNT; sec_index++) {
            let total_question_in_section = getTotalQuestionCount(sec_index)
            let sect_name = getSectName(sec_index);
            if (total_question_in_section == 0) {
                generateAlert(false, `Add atleast 1 topic at section (${sect_name})`);
                return;
            }
        }
    }

    if ($('#enable_optional_sec').prop("checked")) {
        let non_compulsory_section_count = 0;
        for (let i=0; i<SEC_COUNT; i++) {
            if ($(`#non_compulsory_${i}`).prop("checked")) {
                non_compulsory_section_count++;
            }
        }
        $('#mn_non_comp').prop('required', true);
        $('#mx_non_comp').prop('required', true);
        var mn_non_comp = parseInt($('#mn_non_comp').val() || 0);
        var mx_non_comp = parseInt($('#mx_non_comp').val() || 0);
        if(mn_non_comp > SEC_COUNT) {
            generateAlert(false, "Minimum non compulsory sections can not exceed total sections");
            $('#mn_non_comp').focus();
            return;
        }
        if(mx_non_comp > SEC_COUNT) {
            generateAlert(false, "Maximum non compulsory sections can not exceed total sections");
            $('#mx_non_comp').focus();
            return;
        }
        if(mn_non_comp > mx_non_comp) {
            generateAlert(false, "Maximum non compulsory sections can not exceed minimum non compulsory sections");
            $('#mx_non_comp').focus();
            return;
        }
        if (non_compulsory_section_count < mn_non_comp) {
            generateAlert(false, `You have to add minimum ${mn_non_comp} section${mn_non_comp>1?'s':''} as non compulsory`);
            return;
        }
    }

    // Check/Uncheck the hidden checkbox based on parameter
    if (!(called_from_multi_test_creation_modal && $('input[name="create_blueprint_from_test_config"]').prop('checked'))) {
        $('input[name="create_blueprint_from_test_config"]').prop('checked', create_blueprint_from_test_config);
    }

    if (!called_from_multi_test_creation_modal) {
        if ($('#enable_multi_test_creation input[name="enable_multi_test_creation"]').prop('checked')) {
            createMultiTestsFromBlueprint(1)
        } else {
            $('#submitModal').modal();
        }
    } else {
        $('#submitModal').modal();
    }
}


function createMultiTestsFromBlueprint(stage=1) {
    function getMaxL5CreationPosibilityByUsingCurrentBlueprint() {
        let max_set_list = [];
        for (let sec_index = 0; sec_index <= SEC_COUNT - 1; sec_index++) {
            $(`input[name="tag_ids_in_section_${sec_index}"]`).each(function () {
                let que_required = $(`input[name="que_required_${sec_index}_${$(this).val()}"]`).val();
                let que_total = $(`input[name="que_total_${sec_index}_${$(this).val()}"]`).val();
                max_set_list.push(parseInt(que_total / que_required));
            });
        }
        return max_set_list.sort(function (a, b) { return a - b })[0];
    }

    if (stage === 0) {
        // Stage when user clicks on enable multi test checkbox
        $('#test_or_blueprint_name_div').toggle(complete = () => {
            const multi_test_enabled = $("#enable_multi_test_creation input[name='enable_multi_test_creation']").prop("checked");
            $('#test_or_blueprint_name_div input[name="test_name"]').attr('required', !multi_test_enabled);
            $('#myForm').attr('action', multi_test_enabled ? '/api/v1/generic_handler?action=multi_test_creation_from_tibet' : '/wl_admin/content/add_test')
        });
    }
    else if (stage === 1) {
        // Stage when user clicks on "Create Test" or "Create Test & Blueprint" and we ask user for number of tests to be created
        if (!$('#myForm')[0].checkValidity()) {
            $("#myForm input[type='submit']").click();
            return;
        }
        let max_tests_possible = getMaxL5CreationPosibilityByUsingCurrentBlueprint();
        let html = `
            <div class="form-group row align-items-center">
                <label class="col-md-4 text-center mb-0">Enter Number Of Tests To Be Created</label>
                <div class="col-md-8">
                    <input class="form-control" type="number" name="test_count" max="${max_tests_possible}" min="1" placeholder="A maximum of ${max_tests_possible} tests can be created with the current configuration" required>
                </div>
            </div>`;
        $('#id_test_count_enter_div').html(html);
        $('#id_modal_for_all_test_names').modal();
    } else if (stage === 2) {
        // Stage when user has entered number of tests to create and we ask for the respective test names and the respective L4s under which to create those tests
        if (!$('#myForm')[0].checkValidity()) {
            $("#myForm input[type='submit']").click();
            return;
        }
        let number_of_tests_to_create = $('#myForm input[name="test_count"]').val();
        let html = '';
        for (let row_count = 0; row_count < number_of_tests_to_create; row_count++) {
            html += `
                <tr>
                    <td scope="row">${row_count + 1}</td>
                    <td>
                        <select class="form-control" name="l4_id_list">
                            ${$('select[name="L4"]').html()}
                        </select>
                    </td>
                    <td>
                        <input class="form-control" type="text" name="test_name_list" required>
                    </td>
                <tr>`;
        }

        html = `
            <div class="table-responsive">
                <table class="table table-bordered w-100">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col" class="col-1">S.No.</th>
                            <th scope="col" class="col-5">Level 4</th>
                            <th scope="col" class="col-6">Test Name</th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
            </div>`;

        if ($('input[name="create_blueprint_from_test_config"]').prop('checked')) {
            html += `<hr/><h5 class="text-center">Blueprint will be created with the Test Name given at S.No. 1</h5>`;
        }
        $('#id_test_name_rows').html(html)
        $('#myForm button[name="add_test_name_input_fields"], #id_test_count_enter_div').fadeOut();
        $('#myForm button[name="show_final_submit_modal"], #myForm button[name="go_back_to_editing_the_test_count"], #id_test_name_rows').fadeIn();
    } else if (stage === 3) {
        // Stage when user closes the modal
        $('#id_test_count_enter_div').html('');
        createMultiTestsFromBlueprint(4);
    } else if (stage === 4) {
        // Stage when user goes back from Stage 2 to Stage 1
        $('#myForm button[name="show_final_submit_modal"], #myForm button[name="go_back_to_editing_the_test_count"], #id_test_name_rows').fadeOut();
        $('#myForm button[name="add_test_name_input_fields"], #id_test_count_enter_div').fadeIn();
        $('#id_test_name_rows').html('');
    }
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

function formatTagsInput(response) {
    if (response.loading) {
        return response.text;
    }
    if(response.text != undefined) {
        let tag_container = $(
            `<option value='${response.id}'>${response.text}</option>`
        );
      return tag_container;
    }
}

function formatTagsInputSelection(response) {
  return response.text;
}

// function to show the total selected question 
function getTotalQuestionCount(sec_index) {
    let SECTIONAL_TOTAL_QUESTION_COUNT = 0;
    $(`input[name="tag_ids_in_section_${sec_index}"]`).each(function() {
        let que_required = $(`input[name="que_required_${sec_index}_${$(this).val()}"]`).val();
        SECTIONAL_TOTAL_QUESTION_COUNT += que_required ? parseInt(que_required) : 0;
    });
    return SECTIONAL_TOTAL_QUESTION_COUNT;
}

function showTotalQuesModal() {
    if ( !$('#myForm')[0].checkValidity() ) {
        $("#myForm input[type='submit']").click();
        return;
    }
    let html = '';
    let total_questions = 0;
    for(let sec_index = 0; sec_index <= SEC_COUNT-1; sec_index++) {
        let section_name = getSectName(sec_index);
        let section_ques_count = getTotalQuestionCount(sec_index);
        total_questions += section_ques_count;
        html += `
            <tr>
                <td style="padding:2px 70px; text-align:center;">${section_name}</td>
                <td style="padding:2px 70px; text-align:center;">${section_ques_count}</td>
            </tr>`;
    }
    html += `
        <tr>
            <td style="padding:2px; 70px; font-weight: bold; text-align:center;">Total Questions</td>
            <td style="padding:2px; 70px; font-weight: bold; text-align:center;">${total_questions}</td>
        </tr>`;
    $('#total_question_count_modal table').html(html);
    $('#total_question_count_modal').modal();
}

function openBluePrintListModal() {
    if ($('#test_or_blueprint_name_div input').val() === '') {
        if (!$('#enable_multi_test_creation input[name="enable_multi_test_creation"]').prop('checked')) {
            $('#myForm input[type="submit"]').click();
            return;
        }
    }
    $('#blueprint_list_modal').modal('show');
    $('#step_create_test select').prop('disabled', true);
    initializeTaxonomyBand('step_select_l3_to_choose_blueprint');
}

function genrateSectionDataHtmlForTestConfiguration() {
    CREATE_SECTION_BY_IMPORT_BLUEPRINT = true;
    $('#fetch_test_config_modal').modal('hide');
    let progress_bar_percentage = 1;
    updateProgressBarWidth(progress_bar_percentage, 'Importing Test Configuration by Blueprint');
    $('#blueprint_application_progress_bar').modal('show');
    setTimeout(async () => {
        let test_config_sections_data = JSON.parse(PARSED_TEST_CONFIG_DATA['sections']);
        let selected_section_index_and_sec_details_mapping = {};
        let final_selected_section_order_list = [];
        let no_of_tag_deleted = 0;

        $('#fetch_test_config_modal input[type="checkbox"]:checked').each(function(new_sec_idx, elem) {
            let sec_idx_import_from_blueprint = $(elem).val();
            selected_section_index_and_sec_details_mapping[new_sec_idx] = {
                'sec_time': $(`input[name="custom_sec_time_${sec_idx_import_from_blueprint}"]`).val(),
                'pos_marks_list': $(`#custom_sec_pos_marks_${sec_idx_import_from_blueprint}`).val().map(Number),
                'neg_marks_list': $(`#custom_sec_neg_marks_${sec_idx_import_from_blueprint}`).val().map(Number)
            }
            final_selected_section_order_list.push(sec_idx_import_from_blueprint);
        });
        if (Object.keys(selected_section_index_and_sec_details_mapping).length == 0) {
            $('#no_section_selected_error_msg').html('Select atleast one section').fadeIn(1000).delay(2000).fadeOut();
            $('#blueprint_application_progress_bar').modal('hide');
            return;
        }
        PARSED_TEST_CONFIG_DATA['sections'] = {};
        let section_index = 0;
        let steps = 0;
        for (let i = 0; i < final_selected_section_order_list.length; i++) {
            let sec_indx = final_selected_section_order_list[i];
            if (Object.hasOwn(test_config_sections_data, sec_indx)) {
                PARSED_TEST_CONFIG_DATA['sections'][section_index] = test_config_sections_data[sec_indx];
                section_index += 1;
                steps += test_config_sections_data[sec_indx].topic_tag.length;
            }
        }
        step_size = Math.floor(99 / steps); // Prgoress starts at 1%. Thus, dividing the other 99 to get the step size.
        let error_in_prev_sec = false;
        let test_lang_supported = JSON.parse(PARSED_TEST_CONFIG_DATA.lang_supported);
        let test_sec_timing = PARSED_TEST_CONFIG_DATA.sec_timing || $('#enable_sec_timing').prop("checked");
        $('#duration').val(parseInt(PARSED_TEST_CONFIG_DATA.duration)/60);
        $('#lang_supported').val(test_lang_supported);
        if (test_sec_timing) {
            if (!$('#enable_sec_timing').prop("checked")) { // Here we check this condition because user can already check this feature manually. If we click again then this feature will be disabled
                $('#enable_sec_timing').trigger('click');
            }
        }
        if (PARSED_TEST_CONFIG_DATA.optional_que_in_sec === true) {
            $('input[name="optional_que_in_sec"]').trigger('click');
        }
        if (PARSED_TEST_CONFIG_DATA.optional_sec === true) {
            let min_max_non_comp = JSON.parse(PARSED_TEST_CONFIG_DATA.min_max_non_comp);
            $('#enable_optional_sec').trigger('click');
            $('#mn_non_comp').val(min_max_non_comp.mn_non_comp);
            $('#mx_non_comp').val(min_max_non_comp.mx_non_comp);
        }
        let current_que_tag_row_index = QUE_TAG_COUNT;    // It is used for the count of available question tag rows added in all sections
        for (const [sec_index, sec_details] of Object.entries(PARSED_TEST_CONFIG_DATA.sections)) {
            if (error_in_prev_sec) {
                $('#blueprint_application_progress_bar').modal('hide');
                return;
            }
            let current_sec_index = SEC_COUNT;
            let pos_marks_list = selected_section_index_and_sec_details_mapping[current_sec_index]['pos_marks_list'] ? selected_section_index_and_sec_details_mapping[current_sec_index]['pos_marks_list'] : sec_details.pos_marks_list;
            let neg_marks_list = selected_section_index_and_sec_details_mapping[current_sec_index]['neg_marks_list'] ? selected_section_index_and_sec_details_mapping[current_sec_index]['neg_marks_list'] : sec_details.neg_marks_list;
            let pos_marks_json = [];
            let neg_marks_json = [];

            $('#add_section_btn').trigger('click');
            
            if (sec_details.mx_que_attempt) {
                $(`input[name="toggle_optional_que_in_sec_${current_sec_index}"]`).trigger('click');
                $(`input[name="mx_que_attempt_${current_sec_index}"]`).val(sec_details.mx_que_attempt);
            }

            $.each(sec_details.sect_name, function(lang_code, sect_name) {
                $(`input[name="sect_name_${current_sec_index}_${lang_code}"]`).val(sect_name);
                $(`input[name="sect_name_${current_sec_index}_${lang_code}"]`).val(sect_name);
            });

            $.each(pos_marks_list, function(idx, mark_pos) {
                pos_marks_json.push({
                    id: mark_pos,
                    text: mark_pos,
                    selected: true
                });
            });
            $(`#mark_pos_${current_sec_index}`).select2({ data: pos_marks_json});

            $.each(neg_marks_list, function(idx, mark_neg) {
                neg_marks_json.push({
                    id: mark_neg,
                    text: mark_neg,
                    selected: true
                });
            });
            $(`#mark_neg_${current_sec_index}`).select2({ data: neg_marks_json});

            let selected_l2_ids = sec_details.selected_l2_ids;
            let selected_l3_ids = sec_details.selected_l3_ids;
            let selected_l4_ids = sec_details.selected_l4_ids;
            
            if (selected_l2_ids.length || selected_l3_ids.length || selected_l4_ids.length) {
                $(`#check_all_exam_${current_sec_index}`).removeAttr('checked');
            }

            $(`#sec_que_template_${current_sec_index}`).val(sec_details.sec_qtmpl_list).trigger('change');
            $(`#sec_total_option_${current_sec_index}`).val(sec_details.total_option).trigger('change');
            if (sec_details.disable_shuffling) {
                $(`#disable_shuffling_${current_sec_index}`).trigger('click');
            }
            if (test_sec_timing) {
                let sec_time = selected_section_index_and_sec_details_mapping[current_sec_index]['sec_time'] !== undefined ? selected_section_index_and_sec_details_mapping[current_sec_index]['sec_time'] : (sec_details.sec_time / 60);
                $(`#sec_time_${current_sec_index}`).val(sec_time).trigger('change');
            }
            if (PARSED_TEST_CONFIG_DATA.optional_sec === true) {
                if (sec_details.non_compulsory === true) {
                    $(`#non_compulsory_${current_sec_index}`).trigger('click');
                }
            }

            for (let tag_row_index = 0; tag_row_index < sec_details.topic_tag.length; tag_row_index++) {
                updateProgressBarWidth(progress_bar_percentage += step_size);
                tag_details = sec_details.topic_tag[tag_row_index]
                if (error_in_prev_sec) {
                    $('#blueprint_application_progress_bar').modal('hide');
                    return;
                }

                $(`#add_questions_${current_sec_index}`).trigger('click');

                if (tag_row_index == 0) {
                    let l4_tag_count = 0;
                    if (selected_l2_ids.length) {
                        await $.ajax({
                            url: `/wl_admin/content/add_test?action=get_l2_name`,
                            data: {
                                'l2_ids': JSON.stringify(selected_l2_ids)
                            },
                        }).done(function(resp) {
                            $.each(selected_l2_ids, function(index, l2_id) {
                                if (l4_tag_count !== 0) {
                                    $(`#add_more_L4_sec_${sec_index}`).trigger('click');
                                }
                                let l2_exams_select_node = `#select_l2_exams_${l4_tag_count}_${current_sec_index}`;
                                initializeSectionalL2ExamSelect2(
                                    l2_exams_select_node,
                                    data = resp.result.data
                                );
                                $(l2_exams_select_node).val(l2_id).trigger('change');
                                $(`#check_all_L2_${l4_tag_count}_${current_sec_index}`).trigger('click');
                                $(`#cross_button_${l4_tag_count}_${current_sec_index} button.remove_button`).prop('disabled', true);
                                l4_tag_count += 1;
                            });
                        });
                    }
                    if (selected_l3_ids.length) {
                        await $.ajax({
                            url: `/wl_admin/content/add_test?action=get_parent_data_of_l3_id`,
                            data: {
                                'l3_ids': JSON.stringify(selected_l3_ids)
                            },
                        }).done(function(resp) {
                            $.each(selected_l3_ids, function(index, l3_id) {
                                if (l4_tag_count !== 0) {
                                    $(`#add_more_L4_sec_${sec_index}`).trigger('click');
                                }
                                let data = resp.result.data;
                                let l2_exams_select_node = `#select_l2_exams_${l4_tag_count}_${current_sec_index}`;
                                let l3_exams_select_node = `#select_l3_exams_${l4_tag_count}_${current_sec_index}`;
                                let l2_id_and_name = data[l3_id.toString()];
                                initializeSectionalL2ExamSelect2(
                                    l2_exams_select_node,
                                    data = l2_id_and_name
                                );
                                $(l2_exams_select_node).val(l2_id_and_name[0].id).trigger('change');
                                $(l3_exams_select_node).val(l3_id).trigger('change');
                                $(`#check_all_L3_${l4_tag_count}_${current_sec_index}`).trigger('click');
                                $(`#cross_button_${l4_tag_count}_${current_sec_index} button.remove_button`).prop('disabled', true);
                                l4_tag_count += 1;
                            });
                        });
                    }
                    if (selected_l4_ids.length) {
                        await $.ajax({
                            url: `/wl_admin/content/add_test?action=get_parent_data_of_l4_id`,
                            data: {
                                'l4_ids': JSON.stringify(selected_l4_ids)
                            },
                        }).done(function(resp) {
                            $.each(resp.result.data, function(l2_id, l2_details) {
                                $.each(l2_details.L3, function (l3_id, l4_ids) { 
                                    if (l4_tag_count !== 0) {
                                        $(`#add_more_L4_sec_${sec_index}`).trigger('click');
                                    }
                                    let l2_exams_select_node = `#select_l2_exams_${l4_tag_count}_${current_sec_index}`;
                                    let l3_exams_select_node = `#select_l3_exams_${l4_tag_count}_${current_sec_index}`;
                                    let l4_exams_select_node = `#select_l4_exams_${l4_tag_count}_${current_sec_index}`;
                                    initializeSectionalL2ExamSelect2(
                                        l2_exams_select_node,
                                        data = l2_details['l2_data']
                                    );
                                    $(l2_exams_select_node).val(l2_id).trigger('change');
                                    $(l3_exams_select_node).val(l3_id).trigger('change');
                                    $(l4_exams_select_node).val(l4_ids).trigger('change');
                                    $(`#cross_button_${l4_tag_count}_${current_sec_index} button.remove_button`).prop('disabled', true);
                                    l4_tag_count += 1;
                                });
                            });
                        });
                    }
                }

                await $.ajax({
                    url: `/wl_admin/content/add_test?action=get_question_tag_name_by_tag_id&tag_id=${tag_details.tag_id}`,
                }).done(function(resp) {
                    let tag_name = resp.result.data;
                    if (tag_name === null) {
                        no_of_tag_deleted += 1;
                        return;
                    }
                    let que_tag_select_node = `select[name="${getTagRowInputName('que_tags', sec_index, current_que_tag_row_index)}"]`;
                    initializeTopicTagSelect2(
                        que_tag_select_node,
                        data = [{ id: tag_details.tag_id, text: tag_name, selected: true }]
                    );
                    $(que_tag_select_node).trigger('change');

                    $(`select[name="${getTagRowInputName('que_template', sec_index, current_que_tag_row_index)}"]`).val(tag_details.qtmpl_list).trigger('change');
                    $(`select[name="${getTagRowInputName('total_option', sec_index, current_que_tag_row_index)}"]`).val(tag_details.total_options_allowed).trigger('change');
                    $(`select[name="${getTagRowInputName('que_difficulty', sec_index, current_que_tag_row_index)}"]`).val(tag_details.difficulty_level).trigger('change');
                    $(`select[name="${getTagRowInputName('pos_mark', sec_index, current_que_tag_row_index)}"]`).val(tag_details.pos_marks).trigger('change');
                    $(`select[name="${getTagRowInputName('neg_mark', sec_index, current_que_tag_row_index)}"]`).val(tag_details.neg_marks).trigger('change');
                    let total_avail_que = parseInt($(`input[name="${getTagRowInputName('que_total', sec_index, current_que_tag_row_index)}"]`).val());
                    let que_required = parseInt(tag_details.total_questions_added);
                    let all_selected_q_tmpl = $(`select[name="${getTagRowInputName('que_template', sec_index, current_que_tag_row_index)}"] option:selected`).toArray().map(item => item.text).join(', ');
                    let que_difficulty_text = $(`select[name="${getTagRowInputName('que_difficulty', sec_index, current_que_tag_row_index)}"] option:selected`)[0].text;
                    if (MODE !== "create_blueprint") {
                        if (total_avail_que < que_required) {
                            alert(`● Section "${PARSED_TEST_CONFIG_DATA.sections[0].sect_name[test_lang_supported[0]]}" needed ${que_required} questions with below combination, out of which 0 questions are available.\n    (1.) Tag Name: ${tag_name}\n    (2.) Que. Type: ${all_selected_q_tmpl}\n    (3.) Total Option: ${tag_details.total_options_allowed}\n    (4.) Dificulty Level: ${que_difficulty_text}\n\n● Therefore any configuration update after that tag in that section is stopped.`);
                            error_in_prev_sec = true;
                            $('#blueprint_application_progress_bar').modal('hide');
                            return;
                        }
                    }
                    $(`input[name="${getTagRowInputName('que_required', sec_index, current_que_tag_row_index)}"]`).val(tag_details.total_questions_added).trigger('change');

                    $(`button[name="${getTagRowInputName('que_confirm_btn', sec_index, current_que_tag_row_index)}"]`).trigger('click');
                    current_que_tag_row_index += 1;
                });
            }
        }
        setTimeout(() => {
            $('#blueprint_application_progress_bar').modal('hide');
        }, 500);
        if ($('.passage_que_count_conflict_highlight').length) {
            alert('Question count of some topic tags has been increased from the actual blueprint requirement so that all questions belonging to passages are picked up.\nSuch affected topic tag rows have been highlighted with a red border for clarity.');
        }
        if (no_of_tag_deleted > 0) {
            alert(`${no_of_tag_deleted} tags are delete in this Blueprint.`);
        }
        CREATE_SECTION_BY_IMPORT_BLUEPRINT = false;
    }, 1000);
}

function fetchTestConfiguration() {
    $('#blueprint_list_modal').modal('hide');
    $('#ajax_loader').fadeIn();
    let url = `/wl_admin/content/add_test?action=get_topic_wise_created_test_configuration_data&blueprint_id=${$('input[name=blue_print_id]:checked').val()}`;
    $.get(url, function(response) {
        if(response.status) {
            PARSED_TEST_CONFIG_DATA = response.result.data;
            let section_data = JSON.parse(PARSED_TEST_CONFIG_DATA['sections']);
            let sec_count = (Object.keys(section_data)).length;
            let enable_sec_timing = $('#enable_sec_timing').prop("checked");
            let html = ``;

            for(let sec_index = 0; sec_index < sec_count; sec_index++) {
                let pos_marks_select_tag_opt_html = '';
                let neg_marks_select_tag_opt_html = '';
                let pos_marks_list = section_data[sec_index].pos_marks_list;
                let neg_marks_list = section_data[sec_index].neg_marks_list;
                for (let i=0; i<pos_marks_list.length; i++ ) {
                    pos_marks_select_tag_opt_html += `<option value="${pos_marks_list[i]}" selected>${pos_marks_list[i]}</option>`;
                }
                for (let i=0; i<neg_marks_list.length; i++ ) {
                    neg_marks_select_tag_opt_html += `<option value="${neg_marks_list[i]}" selected>${neg_marks_list[i]}</option>`;
                }
                html += `
                    <tr>
                        <td>${sec_index + 1}</td>
                        <td>${section_data[sec_index]['sect_name'][1]}</td>
                        ${enable_sec_timing ? `<td><input type="number" class="form-control" name="custom_sec_time_${sec_index}" value="${section_data[sec_index].sec_time / 60}" required /></td>` : ``}
                        <td><select class="form-control question_marks" multiple="true" id="custom_sec_pos_marks_${sec_index}" required>${pos_marks_select_tag_opt_html}</select></td>
                        <td><select class="form-control question_marks" multiple="true" id="custom_sec_neg_marks_${sec_index}" required>${neg_marks_select_tag_opt_html}</select></td>
                        <td><input type="checkbox" value="${sec_index}" checked></td>
                    </tr>`;
            }
            html = `
                <thead>
                    <tr>
                        <th>S.No.</th>
                        <th>Section Name</th>
                        ${enable_sec_timing ? '<th>Section time in minutes</th>' : ''}
                        <th>+ve marks</th>
                        <th>-ve marks</th>
                        <th>Select Section</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>`;
            $('#fetch_test_config_modal table').html(html);
            $("#fetch_test_config_modal table tbody").tableDnD();

            $('#fetch_test_config_modal h4').html(`Select Sections to Import`);
            $('#fetch_test_config_modal').modal();
            initializeSelect2($('#fetch_test_config_modal .question_marks'));
        } else {
            generateAlert(false, response.msg);
            $('#infoModal').modal("hide");
        }
        $('#ajax_loader').fadeOut();
    })
    .fail(function() {
        $('#ajax_loader').fadeOut();
        generateAlert(false, "Server side error.");
    });
}

function questionsTemplateSectionalLavel(sec_index) {
    let inputed_que_template = $(`#sec_que_template_${sec_index}`).val();
    if (inputed_que_template.includes('2') || inputed_que_template.includes('1')) {
        $(`#sec_total_option_${sec_index}`).removeAttr("disabled").prop("required", true);
    } else {
        $(`#sec_total_option_${sec_index}`).prop("disabled", true).val("");
    }
}

function addQuestionDifficultyDropdownOption(tag_row, sec_index) {
    current_que_tag = $(`#que_tags_${tag_row}`).val();
    // question_difficulty dropdown options 
    let difficulty_dropdown_option_maping = {
        "" : 'Any',
        "0": 'Easy',
        "1": 'Medium',
        "2": 'Hard'
    };
    let difficulty_dropdown_html = '';
    // remove all difficulty options which are already used 
    if(TAG_DIFFICULTY_MAPPING[current_que_tag]) {
        if(TAG_DIFFICULTY_MAPPING[current_que_tag].includes("")) {
            $(`.topic_tag_details_${tag_row}`).prop('disabled', true);
            generateAlert(false, `You have already selected all possible combination of that "Tag" and "Que Difficulty", Please change the "Question tag" to continue.`);
            return;
        } else {
            $.each(TAG_DIFFICULTY_MAPPING[current_que_tag], function(id, difficulty) {
                delete difficulty_dropdown_option_maping[difficulty];
            });
            delete difficulty_dropdown_option_maping[''];
        }
    } 

    $.each(difficulty_dropdown_option_maping, function(difficulty_value, difficulty_name) {
        difficulty_dropdown_html += `<option value="${difficulty_value}">${difficulty_name}</option>`;
    });
    $(`#que_difficulty_${QUE_TAG_COUNT-1}`).html(difficulty_dropdown_html);
    if(Object.keys(difficulty_dropdown_option_maping).includes('')) {
        $(`#que_difficulty_${QUE_TAG_COUNT-1}`).val('');
    }
    updateQuestions(tag_row, sec_index);
}

// function to create Question template dropdown options
function generateQueTemplateDropdownOption(req_que_temp_dropdown_option = []) {
    let que_temp_dropdown_option_mapping  = {
        "1" : "Single Choice",
        "2" : "Multiple Choice",
        "3" : "True/False",
        "4" : "Subjective Numeric",
        "5" : "Subjective Non-Numeric"
    };
    let select_data_at_que_temp_dropdown_option_html = '';
    if (req_que_temp_dropdown_option.length) {
        select_data_at_que_temp_dropdown_option_html = 'selected';
    }
    let que_temp_dropdown_option_html = '';
    $.each(que_temp_dropdown_option_mapping, function(que_temp, que_temp_name) {
        if (req_que_temp_dropdown_option.length && !req_que_temp_dropdown_option.includes(que_temp)) {
            return;
        }
        que_temp_dropdown_option_html += `<option value="${que_temp}" ${select_data_at_que_temp_dropdown_option_html}>${que_temp_name}</option>`;
    });
    return que_temp_dropdown_option_html;
}

function resetCardOnTaxonomyChange() {
    SEC_COUNT = 0;
    QUE_TAG_COUNT = 0;
    TAG_DIFFICULTY_MAPPING = {};
    SEC_LEVEL_ROW_COUNT = 0;
    VISITED_L2_AND_L3_IN_SECTION = {};
    PARSED_TEST_CONFIG_DATA = {};
    $('.card_002, .card_003').fadeOut(500);    // Hide cards for Test name and section details
    $('.test_detail').html('');    // Clear section details HTML
    $('#add_section_btn_txt').html('Add sections');    // Rename button as it will changed to "Add New Section" when section is created
    $("input[name=test_name], input[name=blueprint_name], input[name=duration], select[name=lang_supported], #mn_non_comp, #mx_non_comp").val("");    // Reset values in test details card
    $('#duration').parent().parent().show();
    $("input[name=disable_partial_marking], input[name=enable_sec_timing], input[name=enable_optional_sec], input[name=optional_que_in_sec], input[name=all_que_mandatory]").prop('checked', false);
    $('#mn_non_comp, #mx_non_comp').parent().parent().css('display', "none");
    $('#lang_supported, input[name=disable_partial_marking], input[name=enable_sec_timing], input[name=enable_optional_sec], input[name=optional_que_in_sec], input[name=all_que_mandatory], #import_test_config_btn').attr("disabled", false);    // Enable fields which are disabled at the time of adding section
}

$('#id_modal_for_all_test_names').on('hidden.bs.modal', function () {
    createMultiTestsFromBlueprint(3);
});

function enterKeyPressEventHandller(event) {
    if (event.which === 13 && $('button[name="add_test_name_input_fields"]').is(':visible')) {
        event.preventDefault();
        $('button[name="add_test_name_input_fields"]').click();
    }
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});