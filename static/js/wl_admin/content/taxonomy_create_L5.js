// ###################################
let SEC_COUNT = 0;
let LANG_MAP = {};
let QUE_TAG_COUNT = 0;
let MODE = "";
let TAG_DIFFICULTY_MAPPING = {};
let TAG_NUMBER = 0;
let SECTIONAL_TOTAL_QUESTION_COUNT = 0;  

window.onload = init;
// ###################################

function init() {
    modeSelector();
    updateL0("L4");
    $('.card_001').fadeIn(500);
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        for(var key in json_data)
            LANG_MAP[key] = json_data[key]['fullname'];
        updateLanguage();
    });
}

function modeSelector() {
    // In this function we check in which mode the test creation page is loaded and accordingly hide some elements from the page
    let urlParams = new URLSearchParams(window.location.search);
    MODE = urlParams.get('mode');
    if(MODE === "test_by_question_topic") {
        $('#mode').val("test_by_question_topic");
        $('#disable_partial_marking_div, #enable_sec_timing_div, #enable_optional_sec_div, #multiple_marks_msg_li, #non_comp_msg_li').hide();
        $('#test_by_question_topic').addClass('active');         // Change active nav link as coreui handles that automatically.
        $('#test').removeClass('active');
    }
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
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    $('.remove_button').prop('disabled', true);
    // First section click actions
    if (SEC_COUNT == 0) {
        $('#infoModal').modal("show");                          // Show instructions in modal
        $('#lang_supported').attr("disabled", true);            // Disable further language selection
        $('#disable_partial_marking').attr("disabled", true);    // Disable partial time checkbox
        $('#enable_sec_timing').attr("disabled", true);         // Disable sectional timing toggle
        $('#enable_optional_sec').attr("disabled", true);       // Disable optional section toggle
        $('#add_section_btn_txt').html('Add more sections');    // Update the text for "Add Section"
        $('.card_003').show();                                  // Unhide section card
    }
    // Geneal section add
    if (SEC_COUNT < 10) {
        function getInputBox(input_name, text_visible, text_placeholder, type = 'text', text_label = null) {
            var elem = "";
            if (type == 'text') {
                // Required
                elem = `<input class="form-control" type="text" name="${input_name}" placeholder="${text_placeholder}" required>`;
            } else if(type == 'text_not_req') {
                elem = `<input class="form-control" type="text" name="${input_name}" placeholder="${text_placeholder}">`;
            } else if (type == 'number') {
                // Required
                elem = `<input class="form-control" type="number" id="${input_name}" name="${input_name}" placeholder="${text_placeholder}" min="0" max="10800" required>`;
            } else if (type == 'checkbox') {
                // Optional
                elem = `<input class="pull-left-md" type="checkbox" id="${input_name}" name="${input_name}" value="1">`;
            }
            // For checkbox type, below construct update "for" attribute of label, to increase the area of click
            return `
                <div class="form-group row">
                    <label class="col-md-3 col-form-label" ${type == 'checkbox' ? 'for="' + input_name + '"' : ''}>${text_visible}</label>
                    <div class="col-md-9">
                        ${elem}
                        ${text_label ? `<div class="text-muted small" style="text-align:left">${text_label}</div>`: ''}
                    </div>
                </div>`;
        }
        let selected_languages = getSelectLanguages();
        // Incrementally ask for all languages section name
        let html = "";
        let input_name = ""; let text_visible = ""; let text_placeholder = "";
        for (let idx_lang = 0; idx_lang < selected_languages.length; ++idx_lang) {
            input_name = `sect_name_${SEC_COUNT}_${selected_languages[idx_lang]}`;
            text_visible = `Section Name (${LANG_MAP[selected_languages[idx_lang]]})`;
            text_placeholder = "Enter name";
            html += getInputBox(input_name, text_visible, text_placeholder);
        }

        // +ve marks
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Positive Marks</label>
                <div class="col-md-9">
                    <div class="input-group">
                        <select class="form-control question_marks" multiple="true" id="mark_pos_${SEC_COUNT}" name="mark_pos_${SEC_COUNT}" required>
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Marks for correct answer. ${MODE === 'test_by_question_topic' ? '' : 'You can enter multiple values here. Multiple marks can be created by entering the marks and then pressing enter key.'} Positive marks provided here will later be shown in the Question Edit / Insert interface.</div>
                </div>
            </div>`;

        // -ve marks
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Negative Marks</label>
                <div class="col-md-9">
                    <div class="input-group">
                        <select class="form-control question_marks" multiple="true" id="mark_neg_${SEC_COUNT}" name="mark_neg_${SEC_COUNT}" required>
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Marks deducted for wrong answer. ${MODE === 'test_by_question_topic' ? '' : 'You can enter multiple values here. Multiple marks can be created by entering the marks and then pressing enter key.'} Negative marks provided here will later be shown in the Question Edit / Insert interface.</div>
                </div>
            </div>`;

        if (MODE === "test_by_question_topic") {
            html += `
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Get Questions From All Exams</label>
                    <div class="col-md-9" style="text-align:left">
                        <input type="checkbox" id="check_all_exam_${SEC_COUNT}" name="check_all_exam" checked>
                        <div class="text-muted small">Select from all Level 2 exams. Uncheck the checkbox to get questions from only specific Level 2 exams.</div>
                    </div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Total Questions Added In Section</label>
                    <div class="col-md-9" style="text-align:left">
                        <input class="form-control" type="number" id="total_question_${SEC_COUNT}" value="0" readonly>
                    </div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Question Type</label>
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
            }
            
        // Section time (optional)
        if ($('#enable_sec_timing').prop("checked")) {
            text_placeholder = "Maximum time in minutes";
            input_name = `sec_time_${SEC_COUNT}`;
            text_visible = `Section time`;
            html += getInputBox(input_name, text_visible, text_placeholder, type = "number");
        }

        if(MODE === null) {
            // Show shuffling only if test creation mode is old one.
            input_name = `disable_shuffling_${SEC_COUNT}`;
            text_visible = `Disable Shuffling`;
            html += getInputBox(input_name, text_visible, '', 'checkbox');
            if ($('#enable_optional_sec').prop("checked")) {
                // Mark as non-compulsory
                input_name = `non_compulsory_${SEC_COUNT}`;
                text_visible = `Mark as Non-Compulsory`;
                html += getInputBox(input_name, text_visible, '', 'checkbox');
            }
        } else {
            // Add Questions button
            html += `
                <button id="add_questions_${SEC_COUNT}" class="btn btn-sm btn-warning" type="button" style="margin-bottom:10px;" onclick="generateQuestionTagRowHtml();">
                    <i class="fa fa-plus"></i>&nbsp; Add Questions
                </button>`;
        }

        $('.test_detail').append(html);         // Append html
        initializeSelect2();
    } else {
        alert("Max allowed section is 10");
    }
    if (SEC_COUNT > 0){
        $(`#add_questions_${SEC_COUNT - 1}`).remove();
    }
    SEC_COUNT += 1;
}

function generateQuestionTagRowHtml() {
    // General existing form checks
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }

    $(`.question_marks, #check_all_exam_${SEC_COUNT - 1}, #sec_que_template_${SEC_COUNT - 1}, #sec_total_option_${SEC_COUNT - 1}`).prop("disabled", "true");
    let tag_id = `#que_tags_${QUE_TAG_COUNT}`;
    // We add the header row html only if add questions button is clicked first time
    $(document).off('keypress', '.select2-search__field');
    if($(`input[name="tag_number_${SEC_COUNT - 1}"]`).length == 0) {
        let question_tags_header_html = `
            <hr id="que_tag_hr" style="margin-top:20px; margin-bottom:20px;">
            <div class="form-group row" id="que_tag_selected_l2_${SEC_COUNT}">
                <label class="col-md-3">Search Level 2 Exams</label>
                <div class="col-md-9">
                    <select class="form-control" id="select_l2_exams_${SEC_COUNT}" name="selected_l2_exams_${SEC_COUNT}" onchange="toggleTagNamesOption(this);" required>
                    </select>
                    <div class="text-muted small" style="text-align:left">Choose any L2 exam to enable "Tag Names" option.</div>
                </div>
            </div>
            <div class="form-group row" id="que_tag_header">
                <label class="col-md-2 text-center">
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
                <label class="col-md-2 text-center">
                    <div>
                        <b>Difficulty level</b>
                    </div>
                </label>
                <label class="col-md-1 text-center">
                    <div>
                        <b>Available questions in selected tag</b>
                    </div>
                </label>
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
        $('.test_detail .btn:last').before(question_tags_header_html);
        TAG_NUMBER = 0;
        addInputFieldsInTagRow();
        QUE_TAG_COUNT += 1;
    } else {
        if(!$(`#que_required_${QUE_TAG_COUNT-1}`).val()) {
            generateAlert(false, "You have already selected all possible combination of that Tag and Que Difficulty, Please change the question tag to continue.");
            return;
        }
        TAG_NUMBER += 1;
        addInputFieldsInTagRow();
        QUE_TAG_COUNT += 1;
    }
    if ($(`#check_all_exam_${SEC_COUNT - 1}`).prop('checked')){
        $(`#que_tag_selected_l2_${SEC_COUNT}`).hide();
        $(`#que_tags_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');
    }
    else{
        $(`#que_tag_selected_l2_${SEC_COUNT}`).show();
    }
    $(`#select_l2_exams_${SEC_COUNT}`).select2({
        ajax: {
            url: "/wl_admin/content/add_test?action=get_l2_exams",
            type: "GET",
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
        placeholder: "Search Level 2 Exam Name",
        multiple: true,
        minimumInputLength: 3,
        templateResult: formatTagsInput,
        templateSelection: formatTagsInputSelection
    });
    $(tag_id).select2({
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
        placeholder: "Search Tag Name",
        minimumInputLength: 3,
        templateResult: formatTagsInput,
        templateSelection: formatTagsInputSelection
    });
    $(`#que_template_${QUE_TAG_COUNT - 1}`).select2({placeholder: "Select Question Type"});
}

function getTagRowInputName(name_prefix) {
    return `${name_prefix}_${SEC_COUNT - 1}_${TAG_NUMBER}`;
}

function toggleTagNamesOption(elem){
    if ($(elem).val().length) {
        $(`#que_tags_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');
    }
    else {
        $(`#que_tags_${QUE_TAG_COUNT - 1}`).attr('disabled', true);
    }
}

function addInputFieldsInTagRow() {
    let disable_tag_name_attr = $(`input[name="tag_number_${SEC_COUNT - 1}"]`).length == 0 ? 'disabled' : '';
    if($('.test_detail .btn-primary:last').prop('disabled') === false) {        // Checking for false here beacuse if we check for not i.e ! it can also execute for undefined.
        return generateAlert(false, "Please submit previous question selections first.");
    }
    // Don't add row if all tags are already used.
    if(Object.keys(TAG_DIFFICULTY_MAPPING).length === ($('#que_tags_0 option').length - 1) && Object.keys(TAG_DIFFICULTY_MAPPING).length != 0) {
        return generateAlert(false, "All question tags already selected!");
    }
        
    let tag_row_html = `
        <div class="form-group row" id="que_tag_div_${QUE_TAG_COUNT}">
            <div class="col-md-2">
                <select class="form-control" id="que_tags_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_tags')}" onchange="addQuestionDifficultyDropdownOption('${QUE_TAG_COUNT}');" required  ${disable_tag_name_attr}></select>
            </div>
            <div class="col-md-2">
                <select class="form-control select topic_tag_details_${QUE_TAG_COUNT}" multiple="multiple" id="que_template_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_template')}" onchange="updateQuestions('${QUE_TAG_COUNT}');"></select>
            </div>
            <div class="col-md-1">
                <select class="form-control select topic_tag_details_${QUE_TAG_COUNT}" id="total_option_${QUE_TAG_COUNT}" name="${getTagRowInputName('total_option')}" onchange="updateQuestions('${QUE_TAG_COUNT}');"></select>
            </div>
            <div class="col-md-2">
                <select class="form-control topic_tag_details_${QUE_TAG_COUNT}" id="que_difficulty_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_difficulty')}" onchange="updateQuestions('${QUE_TAG_COUNT}');"></select>
            </div>
            <div class="col-md-1">
                <input class="form-control" id="que_total_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_total')}" disabled>
            </div>
            <div class="col-md-1">
                <input class="form-control topic_tag_details_${QUE_TAG_COUNT}" id="que_required_${QUE_TAG_COUNT}" name="${getTagRowInputName('que_required')}" type="number" min="1" required>
            </div>
            <div class="col-md-1">
                <select class="form-control select topic_tag_details_${QUE_TAG_COUNT}" id="pos_mark_${QUE_TAG_COUNT}" name="${getTagRowInputName('pos_mark')}" required></select>
            </div>
            <div class="col-md-1">
                <select class="form-control select topic_tag_details_${QUE_TAG_COUNT}" id="neg_mark_${QUE_TAG_COUNT}" name="${getTagRowInputName('neg_mark')}" required></select>
            </div>
            <div class="col-md-1">
                <input type="hidden" name="tag_number_${SEC_COUNT - 1}" value="${TAG_NUMBER}"/>
                <button class="btn btn-sm btn-primary topic_tag_details_${QUE_TAG_COUNT}" id="que_confirm_btn_${QUE_TAG_COUNT}" type="button" onclick="confirmQuestion('${QUE_TAG_COUNT}', '${SEC_COUNT - 1}');">
                <i class="fa fa-check" aria-hidden="true"></i>
                </button>
                <button class="btn btn-sm btn-danger remove_button" type="button" onclick="removeTagRow('${QUE_TAG_COUNT}')">
                <i class="fa fa-remove"></i>
                </button>
            </div>
        </div>
        <hr id="line_${QUE_TAG_COUNT}">`;

    $('.test_detail .btn:last').before(tag_row_html);
    $(`.topic_tag_details_${QUE_TAG_COUNT}`).prop('disabled', true);
    // selected question_template at the sectional level
    $(`#que_template_${QUE_TAG_COUNT}`).html(generateQueTemplateDropdownOption($(`#sec_que_template_${SEC_COUNT - 1}`).val()));
    // selected total_option at sectional level
    let inputed_total_option = $(`#sec_total_option_${SEC_COUNT - 1}`).val();
    if(inputed_total_option) {
        $(`#total_option_${QUE_TAG_COUNT}`).html(`<option value=${inputed_total_option} selected>${inputed_total_option} Options</option>`);
    }
    // add option to the negetive marks dropdown 
    let section_level_selected_pos_marks = $(`#mark_pos_${SEC_COUNT-1}`).val();
    let pos_marks_dropdown_options_html = "";
    $.each(section_level_selected_pos_marks, function(idx) {
        pos_marks_dropdown_options_html += `<option value="${section_level_selected_pos_marks[idx]}">${section_level_selected_pos_marks[idx]}</option>`;
    });
    $(`#pos_mark_${QUE_TAG_COUNT}`).html(pos_marks_dropdown_options_html);
    // add option to the negetive marks dropdown 
    let section_level_selected_neg_marks = $(`#mark_neg_${SEC_COUNT-1}`).val();
    let neg_marks_dropdown_options_html = "";
    $.each(section_level_selected_neg_marks, function(idx) {
        neg_marks_dropdown_options_html += `<option value="${section_level_selected_neg_marks[idx]}">${section_level_selected_neg_marks[idx]}</option>`;
    });
    $(`#neg_mark_${QUE_TAG_COUNT}`).html(neg_marks_dropdown_options_html);
}

function updateQuestions(tag_row) {
    $(`.topic_tag_details_${QUE_TAG_COUNT - 1}`).removeAttr('disabled');   // remove attribute disabled when any topic tag is selected 
    $(`#select_l2_exams_${SEC_COUNT}`).attr("disabled", true);
    let url = `/wl_admin/content/add_test?action=get_question_count`;
    let tag_id = $(`#que_tags_${tag_row}`).val();
    let que_template = $(`#que_template_${QUE_TAG_COUNT - 1}`).val();
    let allowed_total_max_option = $(`#total_option_${QUE_TAG_COUNT - 1}`).val();
    let selected_l2_exams = $(`#select_l2_exams_${SEC_COUNT}`).val();
    if (tag_id === null) {
        generateAlert(false, "Please select Tag to get question count");
        $(`#que_total_${tag_row}`).val("");
        return;
    }
    if ($('#check_all_exam').prop('checked')){
        selected_l2_exams = [];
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
        "que_template": JSON.stringify(que_template),
        "selected_l2_exams": JSON.stringify(selected_l2_exams)
    };
    $.get(url, data, function(response) {
        if(response.status) {
            $(`#que_total_${tag_row}`).val(`${response.result.data}`);
            $(`#que_required_${tag_row}`).attr("max", response.result.data);
        }
    });

    if (que_template) {
        if (!que_template.includes("1") && !que_template.includes("2")){
            $(`#total_option_${QUE_TAG_COUNT - 1}`).prop( "disabled", true);
        } else{
            $(`#total_option_${QUE_TAG_COUNT - 1}`).prop( "disabled", false);
        }
    }
}

function confirmQuestion(tag_row, SEC_COUNT) {
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    let selected_tag = $(`#que_tags_${tag_row}`).val();
    let selected_difficulty = $(`#que_difficulty_${tag_row}`).val();
    let total_questions = 0;
    let total_questions_input_text = $(`#que_total_${tag_row}`).val();
    if(total_questions_input_text) {
        total_questions = total_questions_input_text.match(/\d+/)[0];     // We are apply regex to get only total questions from input text
    } else {
        generateAlert(false, "Please select a tag first to view total available questions.");
        return;
    }
    if(total_questions === "0") {
        generateAlert(false, "This tag does not have any questions available questions, please select a different tag");
        return;
    }

    let selected_questions = $(`#que_required_${tag_row}`).val().trim();
    if(selected_questions === "") {
        generateAlert(false, "Please enter number of questions to include in test.");
        return;
    }
    // Disable the input fiels
    $(`.topic_tag_details_${tag_row}, #que_tags_${tag_row}`).prop('disabled', true);
    // Add tag and difficulty  to TAG_DIFFICULTY_MAPPING so that we can check for unique difficulty while adding more questions
    if (TAG_DIFFICULTY_MAPPING[selected_tag]) {
        TAG_DIFFICULTY_MAPPING[selected_tag].push(selected_difficulty);
    }
    else {
        TAG_DIFFICULTY_MAPPING[selected_tag] = [selected_difficulty];
    }
    getTotalQuestionCount(SEC_COUNT);
}

function removeTagRow(tag_row) {
    current_difficulty = $(`#que_difficulty_${tag_row}`).val();
    current_que_tag = $(`#que_tags_${tag_row}`).val();
    $.each(TAG_DIFFICULTY_MAPPING[current_que_tag], function(index) {
        if(TAG_DIFFICULTY_MAPPING[current_que_tag][index] === current_difficulty){
            TAG_DIFFICULTY_MAPPING[current_que_tag].splice(index, 1);
        }
    });
    if(TAG_DIFFICULTY_MAPPING[current_que_tag]) {
        if(!TAG_DIFFICULTY_MAPPING[current_que_tag].length) {
            delete TAG_DIFFICULTY_MAPPING[current_que_tag];
        }
    }
    $(`#line_${tag_row}`).remove();
    $(`#que_tag_div_${tag_row}`).remove();
    QUE_TAG_COUNT -= 1;
    if($(`input[name="tag_number_${SEC_COUNT - 1}"]`).length == 0) {
        $(`#que_tag_header, #que_tag_hr, #que_tag_selected_l2_${SEC_COUNT}`).remove();
        $(`.question_marks, #check_all_exam_${SEC_COUNT - 1}, #sec_que_template_${SEC_COUNT - 1}`).removeAttr("disabled");
        // remove disabled from total option at sectional level only if "Single Choice" or "Multiple Choice" are selected at the question template in the sectional level
        let inputed_que_template = $(`#sec_que_template_${SEC_COUNT - 1}`).val();
        if (inputed_que_template.includes('2') || inputed_que_template.includes('1')) {
            $(`#sec_total_option_${SEC_COUNT - 1}`).removeAttr("disabled");
            $(`#sec_total_option_${SEC_COUNT - 1}`).prop("required", true);
        }
        initializeSelect2();
    }
    getTotalQuestionCount(SEC_COUNT - 1);
}

function initializeSelect2() {
    let multiple_allow = true;
    if(MODE === "test_by_question_topic") {
        $(`.sec_que_templates`).select2({placeholder: "Select Common Question Type"});
    }
    $('.question_marks').select2({               // Initialize Select2
        tags: true,
        tokenSeparators: [','],
        multiple: multiple_allow,
        language: {
            noResults: function(){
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

function getSelectLanguages() {
    // Function to get selected language values
    var obj = document.getElementById('lang_supported');
    var result = [];
    var options = obj && obj.options;
    var opt;
    for (var i = 0, iLen = options.length; i < iLen; i++) {
        opt = options[i];
        if (opt.selected) {
            result.push(opt.value || opt.text);
        }
    }
    return result;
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

function submitCheck() {
    if (MODE === "test_by_question_topic") {
        if($('.test_detail .btn-primary:last').prop('disabled') === false) {        // Checking for false here beacuse if we check for not i.e ! it can also execute for undefined.
            generateAlert(false, "Please submit previous question selections first.");
            return ;
        }
        // check previous tag are properly submited 
        if(!$(`#que_required_${QUE_TAG_COUNT-1}`).val()) {
            generateAlert(false, "Please submit previous question selections first or remove it");
            return;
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

    if ( !$('form')[0].checkValidity() ) {
        $("form input[type='submit']").click();
        $('html, body').animate({scrollTop: '0px'}, 500);
    } else {
        $('#submitModal').modal("show");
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
function getTotalQuestionCount(SEC_COUNT){
    SECTIONAL_TOTAL_QUESTION_COUNT = 0;  
    $(`input[name="tag_number_${SEC_COUNT}"]`).each(function(){
        SECTIONAL_TOTAL_QUESTION_COUNT += parseInt($(`input[name="que_required_${SEC_COUNT}_${$(this).val()}"]`).val());
    });
    $(`#total_question_${SEC_COUNT}`).prop('value', SECTIONAL_TOTAL_QUESTION_COUNT);
}

function questionsTemplateSectionalLavel(SEC_COUNT){
    let inputed_que_template = $(`#sec_que_template_${SEC_COUNT}`).val();
    if (inputed_que_template.includes('2') || inputed_que_template.includes('1')) {
        $(`#sec_total_option_${SEC_COUNT}`).removeAttr("disabled").prop("required", true);
    } else {
        $(`#sec_total_option_${SEC_COUNT}`).prop("disabled", true).val("");
    }
}

function addQuestionDifficultyDropdownOption(tag_row) {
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
    if(TAG_DIFFICULTY_MAPPING[current_que_tag]){
        if(TAG_DIFFICULTY_MAPPING[current_que_tag].includes("")){
            $(`.topic_tag_details_${tag_row}`).prop('disabled', true);
            generateAlert(false, "You have already selected all possible combination of that Tag and Que Difficulty, Please change the question tag to continue.");
            return;
        }
        else {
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
    updateQuestions(tag_row);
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