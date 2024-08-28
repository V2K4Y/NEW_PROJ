"use strict";

let NEW_CREATED_L5_DS = {};             // Used to capture the configuration of the newly created L5 at first step
let BUCKET_L5_QDATA_MAP = {};           // Hold the store the raw QDATA string for the selected L5
let L5_SELECTION_DS = {};               // Used to capture the question selection made for each L5
let LANG_MAP = {};                      // Keeps the JSON data of language map obtained in API call
let ROW_CBOX_FUNC_PREV_CALL_TIME = 0;  // Usage is extensively documented in function "rowClickHighlightCheckbox()"
let SEC_COUNT = 0;
window.onload = init();

function init() {
    generateTaxonomyBand('step_create_test');               // Generate teaxonomy band for New Test creation location
    generateTaxonomyBand('step_select_l5_from_taxonomy');   // Generate teaxonomy band to help pick tests from different locations
    initializeTaxonomyBand('step_create_test');             // Ids are removed in general from taxonomy bands as we have multiple in the same page. Its documented properly in this function.
    attachL5UpdateEventListener();                          // Attach event listener after updating taxonomy band for test selection
    updateSupportedLanguageList();                          // Update the supported languages that will be displayed in new Test creation
}

function nextButtonClick(curr_card_id) {
    if(curr_card_id == 'step_create_test') {
        // Ensure form check before proceeding
        let form_handle = $(`#${curr_card_id} form`);
        if ($('#enable_optional_sec').prop("checked")) {
            let non_compulsory_section_count = $('.non_compulsory_sec:checked').length;
            let mn_non_comp = parseInt($('#mn_non_comp').val());
            let mx_non_comp = parseInt($('#mx_non_comp').val());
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
        if (!form_handle[0].checkValidity() ) {
            form_handle.find(':submit').click();
            return;
        }
        $(`#${curr_card_id}`).fadeOut(400, function() {
            // Disable the first page taxonomy band. As it might lead to invalid behaviour like value change being driven by the cookie ids "set" from the second taxonomy band.
            // So in future if its decided to use both at same time, make sure to remove the Cookies in general when switching between different taxonomy bands.
            $(`#${curr_card_id} .taxonomy_band select`).attr('disabled', true);
            // Ids are removed in general from taxonomy bands as we have multiple in the same page. Its documented properly in this function.
            initializeTaxonomyBand('step_select_l5_from_taxonomy');
            changeStepInProgressBar(curr_card_id, 'step_select_l5_from_taxonomy');
            // Fade in the card
            $('#step_select_l5_from_taxonomy').fadeIn();
        });
    }
    else if(curr_card_id == 'step_select_l5_from_taxonomy') {
        // Ensure that some L5 is selected before proceeding ahead
        if(!checkTestExistInBucket()) return;
        $(`#${curr_card_id}`).fadeOut(400, function() {
            changeStepInProgressBar(curr_card_id, 'step_selected_l5_overview');
            showSelectedL5OverviewPage();
        });
    }
    else if(curr_card_id == 'step_question_selection') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            updateQuestionSelectionDS();
            showSelectedL5OverviewPage();
        });
    }
    else if(curr_card_id == 'step_selected_l5_overview') {
        // Ensure form check before proceeding
        let form_handle = $(`#${curr_card_id} form`);
        if (!form_handle[0].checkValidity() ) {
            form_handle.find(':submit').click();
            return;
        }

        let curr_duration_min_value = 0;
        if ($('#enable_sec_timing').prop("checked")) {
            // When sectional timing is enabled, calculate from individual section time
            for (let i = 0; i <= SEC_COUNT; ++i) {
                let curr_sec_time_minutes = parseInt($(`input[name=sec_time_${i}]`).val());
                curr_duration_min_value += curr_sec_time_minutes;
            }
        } else {
            // When no sectional time enabled, directly convert the total time
            curr_duration_min_value = parseInt($('#step_create_test input[name="duration"]').val());
        }
        
        $('#step_create_test input[name="duration"]').val(curr_duration_min_value);
        
        $(`#${curr_card_id}`).fadeOut(400, function() {
            changeStepInProgressBar(curr_card_id, 'step_final_test_overview');
            showFinalTestOverview();
        });
    }
    else if(curr_card_id == 'step_final_test_overview') {
        submitTestCreation();
    }
}

function backButtonClick(curr_card_id) {
    if(curr_card_id == 'step_select_l5_from_taxonomy') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            changeStepInProgressBar(curr_card_id, 'step_create_test');
            $("#step_create_test").fadeIn();
        });
    }
    else if(curr_card_id == 'step_selected_l5_overview') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            changeStepInProgressBar(curr_card_id, 'step_select_l5_from_taxonomy');
            $("#step_select_l5_from_taxonomy").fadeIn();
        });
    }
    else if(curr_card_id == 'step_question_selection') {
        // Switch from question Overview page to L5 Overview page
        $(`#${curr_card_id}`).fadeOut(400, function() {
            changeStepInProgressBar(curr_card_id, 'step_selected_l5_overview');
            $("#step_selected_l5_overview").fadeIn();
        });
    }
    else if(curr_card_id == 'step_final_test_overview') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            changeStepInProgressBar(curr_card_id, 'step_selected_l5_overview');
            $("#step_selected_l5_overview").fadeIn();
        });
    }
}

function toggleTestDuration() {
    $('#duration').parent().parent().toggle(600, function () {
        // For form check to complete, its import to put a default value
        $('#duration').val(0);
    });
}

function toggleOptionalSection() {
    $('.mx_non_comp_container').toggle(600);
}

function addNewL5Section() {
    // General existing form checks
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    SEC_COUNT = $('#new_l5_added_sections .sec_detail').length;
    let max_allowed_sections = 12;
    // First section click actions
    if (SEC_COUNT == 0) {
        $('.mx_non_comp_container input').prop('required', $('#enable_optional_sec').prop("checked"));
        $('#infoModal').modal("show");                                                                                  // Show instructions in modal
        $('#lang_supported, #enable_sec_timing, #enable_optional_sec, #optional_que_in_sec').attr("disabled", true);    // Disable language selection, sectional timing toggle, enable optional section and optional question in section toggle
        $('#add_section_btn_txt').html('Add more sections');                                                            // Update the text for "Add Section"
        $('#new_l5_added_sections').fadeIn();                                                                           // Unhide section card
    }
    // General section add
    if (SEC_COUNT < max_allowed_sections) {
        function getInputBox(class_name, input_name, text_visible, text_placeholder, type = 'text', min_val = 0, max_val = 20, additional_attributes = { 'onclick': null, 'hide': false, 'required': true }) {
            let elem = "";
            let required_text = "";
            if (type == 'text') {
                // Required
                elem = `<input class="form-control ${class_name}" type="text" id="${input_name}" name="${input_name}" placeholder="${text_placeholder}" ${additional_attributes.required ? 'required' : ''} />`;
                required_text = " <sup class='red'>*</sup>";
            } else if (type == 'number') {
                // Required
                elem = `<input class="form-control ${class_name}" type="number" id="${input_name}" name="${input_name}" placeholder="${text_placeholder}" min="${min_val}" max="${max_val}" step="0.001" ${additional_attributes.required ? 'required' : ''} />`;
                required_text = " <sup class='red'>*</sup>";
            } else if (type == 'checkbox') {
                // Optional
                elem = `<input class="${class_name}" type="checkbox" id="${input_name}" name="${input_name}" value="1" onClick="${additional_attributes.onclick}"/>`;
                required_text = " <sup class='optional'>optional</sup>";
            }
            // For checkbox type, below construct update "for" attribute of label, to increase the area of click
            return `
                <div class="form-group row" style="${additional_attributes.hide ? 'display:none' : ''};">
                    <label class="col-md-4 col-form-label" ${type == 'checkbox' ? 'for="' + input_name + '"' : ''}>${text_visible + required_text}</label>
                    <div class="col-md-7 ${type == 'checkbox' ? 'text-left' : ''}">
                        ${elem}
                    </div>
                </div>`;
        }
        let selected_languages = getL5SelectedLanguages();
        let html = "";
        let input_name = null; var text_visible = null; var text_placeholder = null;
        $.each(selected_languages, function(_, lang_code) {
            input_name = `sect_name_${SEC_COUNT}_${lang_code}`;
            text_visible = `${LANG_MAP[lang_code]['fullname']} Sect. Name`;
            text_placeholder = "Enter name";
            html += getInputBox('new_sect_name', input_name, text_visible, text_placeholder);
        });

        // Allow Optional Questions in Section
        if ($('#optional_que_in_sec').prop("checked")) {
            // Checkbox to assign max optional questions to be attempted in the section
            input_name = `toggle_optional_que_in_sec_${SEC_COUNT}`;
            text_visible = `Allow Optional Questions`;
            html += getInputBox('', input_name, text_visible, '', 'checkbox', 0, 5, { 'onclick': `toggleOptionalQuestionsInSection(${SEC_COUNT})` });

            // Enter box for max optional questions to attempt
            input_name = `mx_que_attempt_${SEC_COUNT}`;
            text_visible = `Maximum Allowed Optional Questions`;
            html += getInputBox('', input_name, text_visible, 'Maximum Questions that can be attempted', 'text', 0, 5, { 'hide': true });
        }

        // +ve marks
        text_placeholder = "Enter Marks";
        input_name = `mark_pos_${SEC_COUNT}`;
        text_visible = `+ve Mark (per question)`;
        html += getInputBox('new_sect_pos_marks', input_name, text_visible, text_placeholder, "number");
        // -ve marks
        text_placeholder = "Enter Marks";
        input_name = `mark_neg_${SEC_COUNT}`;
        text_visible = `-ve Mark (per question)`;
        html += getInputBox('new_sect_neg_marks', input_name, text_visible, text_placeholder, "number");
        // Disable shuffling
        input_name = `disable_shuffling_${SEC_COUNT}`;
        text_visible = `Disable Shuffling`;
        html += getInputBox('disable_shuffling', input_name, text_visible, '', 'checkbox');
        // Section time (optional)
        if ($('#enable_sec_timing').prop("checked")) {
            text_placeholder = "Maximum time in minutes";
            input_name = `sec_time_${SEC_COUNT}`;
            text_visible = `Section time`;
            html += getInputBox('new_sect_sec_time', input_name, text_visible, text_placeholder, "number", 0, 240);
        }
        if ($('#enable_optional_sec').prop("checked")) {
            // Mark as non-compulsory
            input_name = `non_compulsory_${SEC_COUNT}`;
            text_visible = `Mark as Non-Compulsory`;
            html += getInputBox('non_compulsory_sec', input_name, text_visible, '', 'checkbox');
        }
        // append html
        html = `<div id="sec_detail_${SEC_COUNT}" class="sec_detail" style="padding: 1em 0; margin: 1em 0; border: 1px dashed;">${html}</div>`;
        $('#new_l5_added_sections .card-body').append(html);
    } else {
        alert(`Max allowed sections are ${max_allowed_sections}`);
    }
}


function showSelectedL5OverviewPage() {
    // Get all the selected L5 ids
    var selected_l5_ids = Array.from($('#selected_l5_bucket_card .card-body button').map(function(_, node) { return parseInt(node.value) }));
    var url = '/wl_admin/content/dynamic_test_creation?action=get_l5_data';
    // Delete any L5 that is in L5_SELECTION_DS but not in selected_l5_ids. Can happen if user went back and removed any previously choosen L5
    $.each(Object.keys(L5_SELECTION_DS), function(_, l5_id) {
        if(!(selected_l5_ids.includes(parseInt(l5_id)))) {
            delete L5_SELECTION_DS[l5_id];
        }
    });
    // Diable the finalize button in general. Prviously enable state can become obsolte if user went inside and removed all the selections
    $('#step_selected_l5_overview .card-footer .next_button').prop("disabled", true);


    function getDestinationSectionDropdown(curr_l5_id, curr_sec_id, sec_question_selection_count, pre_selecetd_destination_section_id=null) {
        /*
        This function ahs following responsibilities:
            1. If the variable "sec_question_selection_count" is non-zero, only then the select tag is enabled
               Otherwise it won't be open to make selection

            2. If the variable "pre_selecetd_destination_section_id" is choosen, it will add a class 'select_me_please' to the correct option
               This class will be later used to either select an option, or remove default selection.
        */
        var destination_dropdown_html = "";
        $.each(getNewlyAddedL5SectionData(), function(_, sec_data) {
            destination_dropdown_html += `<option value=${sec_data['sec_id']} ${sec_data['sec_id'] == pre_selecetd_destination_section_id ? "class='select_me_please'": ""}>${sec_data['readable_name']}</option>`;
        });
        destination_dropdown_html = `
            <select class="form-control" onchange="destinationSectionUpdate('${curr_l5_id}', '${curr_sec_id}', this.value)" ${sec_question_selection_count ? "required" : "disabled"}>
                ${destination_dropdown_html}
            </select>`;
        return destination_dropdown_html;
    }

    // Generate the overview page
    $.post(url, JSON.stringify(selected_l5_ids), function(resp) {
        BUCKET_L5_QDATA_MAP = resp.result.data;
        var html = '', enable_paper_finalize_button = false;
        $.each(BUCKET_L5_QDATA_MAP, function(l5_id, qdata) {
            var json_data = JSON.parse(qdata[1]);
            var test_name = qdata[0];
            $.each(json_data['sec_details'], function(idx_sec, sec) {
                var sec_name = Object.values(sec['sec_name'])[0], sec_id = sec['sec_id'], sec_question_selection_count = 0;
                var row_html = "", destination_section_id = null;
                if(idx_sec == 0) {
                    row_html += `<td class="align-middle" rowspan="${json_data['sec_details'].length}">${test_name}</td>`;
                }
                if((l5_id in L5_SELECTION_DS) && (sec_id in L5_SELECTION_DS[l5_id])) {
                    sec_question_selection_count = L5_SELECTION_DS[l5_id][sec_id]['qid'].size;
                    destination_section_id = L5_SELECTION_DS[l5_id][sec_id]['destination_section_id'];
                    // If any section's question count is non-zero, enable the finalize button
                    if(sec_question_selection_count) {
                        enable_paper_finalize_button = true;
                    }
                }
                row_html += `
                    <td>${sec_name}</td>
                    <td>${sec['sec_questions'].length}</td>
                    <td id="${sec['sec_id']}">${sec_question_selection_count}</td>
                    <td>
                        <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" onclick="showQuestionsOverviewPage('${l5_id}', '${sec['sec_id']}', '${sec_name}')">Add / Remove Questions</button>
                    </td>
                    <td>${getDestinationSectionDropdown(l5_id, sec_id, sec_question_selection_count, destination_section_id)}</td>`;
                html += `<tr>${row_html}</tr>`;
            });
        });
        html = `
            <form>
                <table class="table table-responsive-sm table-bordered text-center mb-0">
                    <thead class="thead-light">
                        <tr>
                            <th>Selected Tests</th>
                            <th>Sections</th>
                            <th>Total Questions</th>
                            <th>Selected Questions</th>
                            <th>Edit Question Selection</th>
                            <th>Destination Section</th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
                <input type="submit" style="display: none;">
            </form>`;
        $('#step_selected_l5_overview .card-body').html(html);
        // Remove default selection for select options which were not explicitly selected and select the options meant to be selected
        $.each($('#step_selected_l5_overview tbody select'), function(_, node) {
            var select_me_node = $(node).find('.select_me_please');
            if(select_me_node.length) {
                // Make a selection if flag class found
                $(node).find('.select_me_please').prop('selected', true);
            } else {
                // Remove default highlight behaviour
                node.selectedIndex = -1;
            }
        });
        // Enable the paper finalize button if needed
        if(enable_paper_finalize_button) {
            $('#step_selected_l5_overview .card-footer .next_button').prop("disabled", false)
        }
        // Fade in HTML
        $('#step_selected_l5_overview').fadeIn();
    });
}

function showQuestionsOverviewPage(l5_id, sec_id, sec_name) {
    // Present all question of selected sec_id in new card

    function random(val) {
        // function to generate same random values every time
        var seed = 1;
        var r = Math.PI * (val ^ seed);
        return Math.floor((r - Math.floor(r)) * 1000);
    }

    $("#step_selected_l5_overview").fadeOut(400, function() {
        var json_data = JSON.parse(BUCKET_L5_QDATA_MAP[l5_id][1]);
        // Generate card-header
        var test_name = BUCKET_L5_QDATA_MAP[l5_id][0];
        $('#step_question_selection .card-header').html(`<div class="col-sm-10">${test_name} <i class="icons cui-chevron-right"></i> ${sec_name}</div>  <div id ="questions_count" class="col-sm-2 p-1 bolder">Questions Selected: 0</div>`);
        // Generate card-body
        var html = "";
        $.each(json_data['sec_details'], function(_, sec) {
            if(sec['sec_id'] == sec_id) {
                var difficulty_level = ['Easy', 'Medium', 'Hard'];
                var difficulty_level_bg_color = ['success', 'primary', 'danger'];
                $.each(sec.sec_questions, function(idx, question_details) {
                    var checked = "";
                    var question_id = question_details.qid;
                    var q_string = Object.values(question_details.que).sort()[0].q_string;
                    var question_len = q_string.length;
                    var random_val = random(question_len + idx) % 100;
                    if(random_val < 65) {
                        // 65% questions should be easy
                        random_val = 0;
                    } else if(random_val < 90) {
                        // 25% question should be medium
                        random_val = 1;
                    } else {
                        // 10% question should be difficult
                        random_val = 2;
                    }
                    // Check if question is already selected, if so mark it checked.
                    if((l5_id in L5_SELECTION_DS) && (sec_id in L5_SELECTION_DS[l5_id]) && (L5_SELECTION_DS[l5_id][sec_id]['qid'].has(question_id))) {
                        checked = "checked";
                    }
                    // If you are wondering why "rowClickHighlightCheckbox()" is used twice, check function definition body for extensive documentation.
                    html += `
                        <tr style="cursor: pointer;" onclick="rowClickHighlightCheckbox(this)">
                            <td class="text-center">
                                <input class="question_checkbox" name="${l5_id}_${sec_id}_${question_id}" type="checkbox" onclick="rowClickHighlightCheckbox(this)" ${checked}>
                            </td>
                            <td class="display_inline"><span class="font-weight-bold">Q ${idx+1}.</span> <span class="d-inline">${q_string}</span></td>
                            <td class="text-center">
                                <span class="badge badge-${difficulty_level_bg_color[random_val]}">
                                    ${difficulty_level[random_val]}
                                </span>
                            </td>
                        </tr>`;
                });
            }
        });
        html = `
            <table class="table table-responsive-sm table-bordered table-hover mb-0">
                <thead class="thead-light">
                    <tr class="text-center">
                        <th>
                            <button class="btn btn-block btn-light" type="button" onclick="toggleQuestionSelection()">Toggle</button>
                        </th>
                        <th>Questions</th>
                        <th>Difficulty</th>
                    </tr>
                </thead>
                <tbody >${html}</tbody>
            </table>`;
        $('#step_question_selection .card-body').html(html);
        if (Object.keys(MathJax).length > 0) {
            MathJax.typesetPromise();
        }
        $("#step_question_selection").fadeIn();
    });
}

function showFinalTestOverview() {
    //####################################################
    var selected_languages_html = "";
    $.each(getL5SelectedLanguages(), function(_, lang_code) {
        selected_languages_html += `<option>${LANG_MAP[lang_code]['fullname']}</option>`;
    });
    selected_languages_html = `
        <select class="form-control" size="3" multiple="" disabled>
            ${selected_languages_html}
        </select>`;
    //####################################################
    /*
    Here we do following tasks:
        1. As the destination section id was kept as a value. We are reformulating the DS here so that
           we can show the net questions accumlated on the final section basis
    */
    var sec_id_que_organization_ds = {};
    $.each(getNewlyAddedL5SectionData(), function(_, sec) {
        sec_id_que_organization_ds[sec['sec_id']] = 0;
    })
    $.each(L5_SELECTION_DS, function(l5_id, l5_data){
        $.each(l5_data, function(sec_id, sec_data) {
            sec_id_que_organization_ds[sec_data['destination_section_id']] += sec_data['qid'].size;
        });
    });

    var sections_html = "";
    $.each(getNewlyAddedL5SectionData(), function(_, sec) {
        var total_marks = roundDecimals(sec_id_que_organization_ds[sec['sec_id']]*sec['pos_marks']);
        sections_html += `
            <tr>
                <td>${sec['readable_name']}</td>
                <td>${sec_id_que_organization_ds[sec['sec_id']]}</td>
                <td><input class="form-control" value="${sec['pos_marks']}" disabled></td>
                <td><input class="form-control" value="${sec['neg_marks']}" disabled></td>
                <td><input class="form-control" value="${total_marks}" disabled></td>
            </tr>`;
    });
    sections_html = `
        <table class="table table-responsive-sm table-bordered text-center mb-0">
            <thead class="thead-light">
                <tr>
                    <th>Section Name</th>
                    <th>Questions</th>
                    <th>+ve Mark variations (per question)</th>
                    <th>-ve Mark variations (per question)</th>
                    <th>Total Marks</th>
                </tr>
            </thead>
            <tbody>${sections_html}</tbody>
        </table>`;
    //####################################################
    var test_name = $('#step_create_test input[name="test_name"').val();
    var test_duration = $('#step_create_test input[name="duration"').val();
    var html = `
        <div class="form-group row">
            <label class="col-md-3 col-form-label">Test Name</label>
            <div class="col-md-9">
                <input class="form-control" type="text" value="${test_name}" disabled>
            </div>
        </div>
        <div class="form-group row">
            <label class="col-md-3 col-form-label">Test Duration</label>
            <div class="col-md-9">
                <input class="form-control" type="number" value="${test_duration}" disabled>
                <span class="text-muted small">Time in minutes</span>
            </div>
        </div>
        <div class="form-group row">
            <label class="col-md-3 col-form-label">Language(s) Supported</label>
            <div class="col-md-9">${selected_languages_html}</div>
        </div>
        <hr class="mb-4 mt-4"/>
        ${sections_html}`;
    $('#step_final_test_overview .card-body').html(html);
    $('#step_final_test_overview').fadeIn();
}

function submitTestCreation() {
    if(!confirm("Are you sure ?")) {
        return;
    }
    // Disable the back button
    $('#step_final_test_overview .card-footer .back_button').attr('disabled', true);
    // Remove the disabled input like "Enable section timing", "Enable optional section", taxonomy band (they were disabled to prevent conflicting with the other taxonomy band)
    // and language selection. Otherwise its form elements won't be submitted with the form
    $('#step_create_test .taxonomy_band select').removeAttr('disabled');
    $('#lang_supported, #enable_sec_timing, #enable_optional_sec, #optional_que_in_sec').removeAttr("disabled");
    // Convert the Set() object into Array before submit. Otherwise JSON.stringify will ignore it/
    // Then revert back the changes as well to prevent corrupting the global variable
    $.each(L5_SELECTION_DS, function(l5_id, l5_data) {
        $.each(l5_data, function(sec_id, sec_data) { sec_data['qid'] = Array.from(sec_data['qid']) });
    });
    let que_dist_data_json = JSON.stringify(L5_SELECTION_DS);
    $.each(L5_SELECTION_DS, function(l5_id, l5_data) {
        $.each(l5_data, function(sec_id, sec_data) { sec_data['qid'] = new Set(sec_data['qid']) });
    });

    if ($('#enable_sec_timing').prop("checked")) {
        // When sectional timing is enabled, calculate from individual section time
        for (let i = 0; i <= SEC_COUNT; ++i) {
            let curr_sec_time_minutes = parseInt($(`input[name=sec_time_${i}]`).val());
            $(`input[name=sec_time_${i}]`).val(curr_sec_time_minutes*60);
        }
    }

    let curr_duration_min_value = parseInt($('#step_create_test input[name="duration"]').val());
    $('#step_create_test input[name="duration"]').val(curr_duration_min_value * 60);

    // Form submit
    let formData = new FormData($('#step_create_test form')[0]);
    formData.append('que_dist_data_json', que_dist_data_json);
    let url = '/wl_admin/content/dynamic_test_creation?action=test_create';
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            // Generate Alert
            if(resp.status) {
                window.location = `/wl_admin/content/all_test?tst=${Date.now()}&msg=${btoa(resp.msg)}`;
            } else {
                generateAlert(false, resp.msg);
            }
            // Again disable in general and undo time change
            $('#lang_supported').attr('disabled', true);
            $('#step_create_test input[name="duration"]').val(curr_duration_min_value);
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
            // Again disable in general
            $('#step_create_test .taxonomy_band select').attr('disabled', true);
            $('#lang_supported').attr('disabled', true);
            $('#step_create_test input[name="duration"]').val(curr_duration_min_value);
        }
    });
}

function updateQuestionSelectionDS() {
    // Update the question selection DS
    var nameslpits=null, l5_id=null, sec_id=null, question_id=null;
    $('#step_question_selection .question_checkbox').each(function(_, checkbox) {
        // get l5_id, sec_id, and question_id
        nameslpits = checkbox.name.split('_');
        l5_id = nameslpits[0], sec_id = nameslpits[1], question_id = nameslpits[2];
        // Add L5 id if not already existed
        if(!(l5_id in L5_SELECTION_DS)) {
            L5_SELECTION_DS[l5_id] = {};
        }
        // Add section id if not already existed
        if(!(sec_id in L5_SELECTION_DS[l5_id])) {
            L5_SELECTION_DS[l5_id][sec_id] = {
                'destination_section_id': null,
                // Set is used for quick key serach & easy removal of element by value.
                // Later it will be converted to array, otherwise it will be ignored by JSON.stringify
                'qid': new Set()
            };
        }
        // Update question id
        if($(checkbox).prop('checked')) {
            L5_SELECTION_DS[l5_id][sec_id]['qid'].add(question_id);
        } else {
            L5_SELECTION_DS[l5_id][sec_id]['qid'].delete(question_id);
        }
    });
    // Remove the sec_id if it doesn't contains questions.
    // This is helpful question selection is done, and in the next roud of editing those selection are removed.
    // In such cases "destination_section_id" would still be carrying the old "destination_section_id" which will be of no use
    if(!L5_SELECTION_DS[l5_id][sec_id]['qid'].size) {
        delete L5_SELECTION_DS[l5_id][sec_id];
    }
}

function destinationSectionUpdate(curr_l5_id, curr_sec_id, destination_sec_id) {
    // Update the global variable
    L5_SELECTION_DS[curr_l5_id][curr_sec_id]['destination_section_id'] = parseInt(destination_sec_id);
}

function checkTestExistInBucket() {
    if($('#selected_l5_bucket_card .card-body button').length == 0) {
        generateAlert(false, "Please select any test to proceed next !");
        return false;
    }
    return true;
}

// ########################## EVENT LISTENERS #################################

function attachL5UpdateEventListener() {
    $('#step_select_l5_from_taxonomy select[name="L5"')[0].addEventListener('taxonomy_dropdown_updated', function() {
        $('#new_taxonomy_l5_ui_to_select').fadeIn();
        var html = "";
        $("#L5 option").each(function() {
            var vl = $(this).val();
            var nm = $(this).text();
            // Show HTML only if this L5 id is not already added in bucket
            if($(`#selected_l5_bucket_card button[value="${vl}"]`).length) {
                generateAlert(true, "Some tests from this list are already added below !", true);
                return;
            }
            html +=
                `<label class="btn btn-light" style="margin-bottom: 0; margin: 1px;">
                    <input type="checkbox" name="${nm}" value="${vl}" id="${vl}_ids" onchange="addL5ToBucket(this)" style="vertical-align: middle;">
                    <span style="vertical-align: middle;"> ${nm}</span>
                </label>`;
        });
        html = html ? html : '<div class="text-center"><div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div><div class="text-muted">No Test Available</div></div>'
        $('#new_taxonomy_l5_ui_to_select').html(html);
    });
}

// ####################### UTILITY FUNCTIONS ##################################

function initializeTaxonomyBand(card_id) {
    /*
    This function has following responsibilities:
        1. Remove L0, L1, L2 ... ids from all taxonomy bands "select" tags defined in "taxonomy_band_card_ids" except "card_id"
        2. Add L0, L1, L2 ... id to the "select" tag of "card_id"
        3. Initialize the "card_id" taxonomy band
    
    This is done because we have when the update logic was written in ""qs_taxonomy_update.js", it didn't consider the situation,
    when multiple taxonomy bands could be present in the same page.
    So we keep "ID" attributes on the currently active taxonomy band only and remove from others.
    */
    var taxonomy_band_card_ids = ['step_create_test', 'step_select_l5_from_taxonomy'];
    $.each(taxonomy_band_card_ids, function(_, curr_card_id) {
        if(curr_card_id == card_id) {
            $(`#${curr_card_id} .taxonomy_band select`).each(function(_, select_node) {
                $(select_node).attr('id', select_node.name);
            });
        } else {
            $(`#${curr_card_id} .taxonomy_band select`).removeAttr('id');
        }
    });
    // Start the chain update process as programmed in "qs_taxonomy_update.js"
    // It will now automatically pick the right taxonomy band
    updateL0("L4");
}

function updateSupportedLanguageList() {
    let international_currency = getCurrencySymbol() === '₹'? false : true;
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    var url = '/static/json/languages_map.json';
    $.getJSON(url, function(json_data) {
        var html = "";
        $.each(json_data, function(key, value) {
            LANG_MAP[key] = value;
            // For International clients, show only international languages as an option.
            if (!international_currency || (international_currency & checkInternationalLanguages(json_data[key]['lang_code']))) {
                html += `<option value="${key}">${value['fullname']}</option>`;
            } 
        });
        $('#lang_supported').html(html);
        $(`#lang_supported`).select2({
            'placeholder': 'Select language'
        });
    });
}

function addL5ToBucket(obj) {
    // Before adding exam make sure that the language of test matches with the one choosen
    let new_test_languages = getL5SelectedLanguages();
    let url = `/wl_admin/content/dynamic_test_creation?action=get_l5_lang&l5_id=${obj.value}`;
    $.getJSON(url, function(json_data) {
        let choosen_test_languages = JSON.parse(json_data.result.data);
        let html;
        if (new_test_languages.every(target_element => choosen_test_languages.includes(target_element))) {  // Check if all languages selected for the test being created are present in the source test
            html = `
                <button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${obj.value}">
                    <span style="vertical-align: middle;">${obj.name}</span>
                    <i class="mt-1 nav-icon cui-circle-x" onclick="removeL5FromBucket(this)" style="vertical-align: middle;"></i>
                </button>`;
            $(obj).parent().fadeOut(400,function() {
                $(obj).prop('checked', false);
                $('#selected_l5_bucket_card').fadeIn(500);
                // Make sure this button deosn't already exists. It can happen that a user might click multiple times, before its faded out
                if($(`#selected_l5_bucket_card button[value="${obj.value}"]`).length) {
                    return;
                }
                $('#selected_l5_bucket_card .card-body').append(html);    
            });
        } else {
            $(obj).prop('checked', false);
            let choosen_test_language_names = Array.from(choosen_test_languages.map(function(lang_code) { return LANG_MAP[lang_code]['fullname'] }));
            let new_test_language_names = Array.from(new_test_languages.map(function(lang_code) { return LANG_MAP[lang_code]['fullname'] }));
            generateAlert(false, `Cannot add this test. Its language is: ${choosen_test_language_names.join(', ')}<br>Whereas the newly created test language is: ${new_test_language_names.join(', ')}`);
        }
    });
}

function removeL5FromBucket(obj) {
    $(`input#btn_ids[value="${$(obj).parent().val()}"]`).remove();                                  // Removes L5 from bucket on clicking on cross button
    $(`#new_taxonomy_l5_ui_to_select input[value="${$(obj).parent().val()}"]`).parent().fadeIn();   // Show the L5 in the new taxonomy style
    $(obj).parent().remove();
}

function toggleQuestionSelection() {
    $('#step_question_selection .question_checkbox').each(function(_, checkbox) {
        $(checkbox).prop("checked", !$(checkbox).prop("checked"));
    });
    countQuestions();
}

function rowClickHighlightCheckbox(obj) {
    /*
    We have made the entire row to catch click event and trigger checkbox select.
    This becomes an issue when checkbox is itself clicked as the natural behaviour of checkbox selection gets reversed because
    parent container will trigger this function of toggling as well.

    So when a checkbox is clicked we call this function to register the time of first call, without doing anything to the state of checkbox.
    Then as the event propogates and parent element also calls this function it will do nothing because the time difference will be almost 0.

    An alternate idea of using event listeners won't be feasible as the DOM elements are dynamic.
    */
    if ((Date.now() - ROW_CBOX_FUNC_PREV_CALL_TIME) > 150) {
        if(obj.type !== 'checkbox') {
            var checkbox = $(obj).find(':checkbox');
            $(checkbox).prop("checked", !$(checkbox).prop("checked"));
        }
        ROW_CBOX_FUNC_PREV_CALL_TIME = Date.now();
    }
    countQuestions();
}

function countQuestions() {
    let check_boxes = document.querySelectorAll('.question_checkbox');
    let check_count = 0;
    check_boxes.forEach((checkbox) => {
        if (checkbox.checked) {
            check_count += 1;
        }
    });
    $('#questions_count').html(`<span>Questions Selected: ${check_count}</span>`);
}

function getNewlyAddedL5SectionData() {
    var data = [];
    $.each($('#new_l5_added_sections .sec_detail'), function(_, sec) {
        var sec_name_handle = $(sec).find('.new_sect_name')[0];
        var section_id = /sect_name_(\d)+_\d+/.exec(sec_name_handle.name)[1];
        data.push({
            'full_identifier': sec_name_handle.name,
            'sec_id': section_id,                                       // sec_id is part of full_identifier
            'readable_name': sec_name_handle.value,
            'pos_marks': $(sec).find('.new_sect_pos_marks').val(),
            'neg_marks': $(sec).find('.new_sect_neg_marks').val()
        });
    });
    return data;
}

function getL5SelectedLanguages() {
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

function generateTaxonomyBand(card_id) {
    var html = `
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 0</button>
                <button class="btn btn-sm btn-light taxonomy_body " type="button">
                    <select name='L0' onchange="Order(this.value, 'qs_L0');" required>
                    </select>
                </button>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 1</button>
                <button class="btn btn-sm btn-light taxonomy_body" type="button">
                    <select name='L1' onchange="Order(this.value, 'qs_L1');" required>
                    </select>
                </button>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 2</button>
                <button class="btn btn-sm btn-light taxonomy_body" type="button">
                    <select name='L2' onchange="Order(this.value, 'qs_L2');" required>
                    </select>
                </button>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 3</button>
                <button class="btn btn-sm btn-light taxonomy_body" type="button">
                    <select name='L3' onchange="Order(this.value, 'qs_L3');" required>
                    </select>
                </button>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 4</button>
                <button class="btn btn-sm btn-light taxonomy_body" type="button">
                    <select name='L4' onchange="Order(this.value, 'qs_L4')" required>
                    </select>
                    <select name='L5' style="display: none;">
                    </select>
                </button>
            </div>
        </div>`;
    $(`#${card_id} .taxonomy_band`).html(html);
}

function showInfoModal() {
    $('#infoModal').modal("show");
}

function generateAlert(status, msg, neutral_class_name=false) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    $('.egAlertTop div').removeClass('alert-warning');
    if (status) {
        if(neutral_class_name) {
            $('.egAlertTop div').addClass('alert-warning');
        } else {
            $('.egAlertTop div').addClass('alert-success');
        }
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(700).delay(6000).fadeOut();
}

function roundDecimals(x) { 
    return Number(Math.round(x+'e2')+'e-2'); 
}

function changeStepInProgressBar(curr_card_id, next_card_id) {
    // change_direction indicates the direction in which we will move
    // -1 => Move to previous step
    //  0 => Step won't change
    //  1 => Move to next step
    var curr_step_no = $(`#${curr_card_id}`).attr('data-step');
    var next_step_no = $(`#${next_card_id}`).attr('data-step');

    $(`#step_progress_bar li:eq(${curr_step_no})`).removeClass('is-active');
    $(`#step_progress_bar li:eq(${next_step_no})`).removeClass('is-complete');
    $(`#step_progress_bar li:eq(${next_step_no})`).addClass('is-active');
    if (curr_step_no < next_step_no) {      // next button click
        // Step will be considered as completed if the next button is clicked.
        // In case of next button click, curr_step_no will always be less than next_step_no
        // otherwise the reverse will be true.
        $(`#step_progress_bar li:eq(${curr_step_no})`).addClass('is-complete');
    }
}

function toggleOptionalQuestionsInSection(sec_index) {
    $(`input[name=mx_que_attempt_${sec_index}]`).parent().parent().toggle(600);
    if ($(`input[name=toggle_optional_que_in_sec_${sec_index}]`).prop("checked")) {
        $(`input[name=mx_que_attempt_${sec_index}]`).prop('required', true);
    } else {
        $(`input[name=mx_que_attempt_${sec_index}]`).removeAttr('required');
    }
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});