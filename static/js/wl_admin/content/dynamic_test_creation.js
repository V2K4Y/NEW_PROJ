"use strict";

var NEW_CREATED_L5_DS = {};             // Used to capture the configuration of the newly created L5 at first step
var BUCKET_L5_QDATA_MAP = {};           // Hold the store the raw QDATA string for the selected L5
var L5_SELECTION_DS = {};               // Used to capture the question selection made for each L5
var LANG_MAP = {};                      // Keeps the JSON data of language map obtained in API call

window.onload = init();

function init() {
    updateL0("L4");
    updateSupportedLanguageList();
}

function nextButtonClick(curr_card_id) {
    if(curr_card_id == 'step_create_test') {
        // Ensure form check before proceeding
        var form_handle = $(`#${curr_card_id} form`);
        if (!form_handle[0].checkValidity() ) {
            form_handle.find(':submit').click();
            return;
        }
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $('#step_select_l5_from_taxonomy').fadeIn();
        });
    }
    else if(curr_card_id == 'step_select_l5_from_taxonomy') {
        // Ensure that some L5 is selected before proceeding ahead
        if(!checkTestExistInBucket()) return;
        $(`#${curr_card_id}`).fadeOut(400, function() {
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
        var form_handle = $(`#${curr_card_id} form`);
        if (!form_handle[0].checkValidity() ) {
            form_handle.find(':submit').click();
            return;
        }
        $(`#${curr_card_id}`).fadeOut(400, function() {
            showFinalTestOverview();
        });
    }
}

function backButtonClick(curr_card_id) {
    if(curr_card_id == 'step_select_l5_from_taxonomy') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $("#step_create_test").fadeIn();
        });
    }
    else if(curr_card_id == 'step_selected_l5_overview') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $("#step_select_l5_from_taxonomy").fadeIn();
        });
    }
    else if(curr_card_id == 'step_question_selection') {
        // Switch from question Overview page to L5 Overview page
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $("#step_selected_l5_overview").fadeIn();
        });
    }
    else if(curr_card_id == 'step_final_test_overview') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $("#step_selected_l5_overview").fadeIn();
        });
    }
}

function addNewL5Section() {
    // General existing form checks
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return; 
    }
    var sec_count = $('#new_l5_added_sections .card-body .row').length;
    var max_allowed_sections = 10;
    // First section click actions
    if (sec_count == 0) {
        $('#infoModal').modal("show");                          // Show instructions in modal
        $('#lang_supported').attr("disabled", true);            // Disable further language selection
        $('#add_section_btn_txt').html('Add more sections');    // Update the text for "Add Section"
        $('#new_l5_added_sections').fadeIn();                     // Unhide section card
    }
    // General section add
    if (sec_count < max_allowed_sections) {
        function getInputBox(class_name, input_name, text_visible, text_placeholder, type = 'text', min_val=0, max_val=5) {
            var elem = "";
            if (type == 'text') {
                // Required
                elem = `<input class="form-control ${class_name}" type="text" name="${input_name}" placeholder="${text_placeholder}" required>`;
            } else if (type == 'number') {
                // Required
                elem = `<input class="form-control ${class_name}" type="number" name="${input_name}" placeholder="${text_placeholder}" min="${min_val}" max="${max_val}" required>`;
            } else if (type == 'checkbox') {
                // Optional
                elem = `<input class="pull-left-md ${class_name}" type="checkbox" name="${input_name}" value="1">`;
            }
            // For checkbox type, below construct update "for" attribute of label, to increase the area of click
            return `
                <label class="col-md-4 col-form-label" ${type == 'checkbox' ? 'for="' + input_name + '"' : ''}>${text_visible}</label>
                <div class="col-md-8">
                    ${elem}
                </div>`;
        }
        var selected_languages = getL5SelectedLanguages();
        var html = "";
        var input_name = null; var text_visible = null; var text_placeholder = null;
        $.each(selected_languages, function(_, lang_code) {
            input_name = `sect_name_${sec_count}_${lang_code}`;
            text_visible = `${LANG_MAP[lang_code]['fullname']} Sect. Name`;
            text_placeholder = "Enter name";
            html += getInputBox('new_sect_name', input_name, text_visible, text_placeholder);
        });

        // +ve marks
        text_placeholder = "Enter Marks";
        input_name = `mark_pos_${sec_count}`;
        text_visible = `+ve Mark (per question)`;
        html += getInputBox('new_sect_pos_marks', input_name, text_visible, text_placeholder, "number");
        // -ve marks
        text_placeholder = "Enter Marks";
        input_name = `mark_neg_${sec_count}`;
        text_visible = `-ve Mark (per question)`;
        html += getInputBox('new_sect_neg_marks', input_name, text_visible, text_placeholder, "number");
        // append html
        html = `<div class="form-group row" id="sec_detail_${sec_count}" style="padding: 1em 0; border: 1px dashed;">${html}</div>`;
        $('#new_l5_added_sections .card-body').append(html);
    } else {
        alert(`Max allowed section is ${max_allowed_sections}`);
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
            <select class="form-control" onchange="destinationSectionUpdated('${curr_l5_id}', '${curr_sec_id}', this.value)" ${sec_question_selection_count ? "required" : "disabled"}>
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
    $("#step_selected_l5_overview").fadeOut(400, function() {
        var json_data = JSON.parse(BUCKET_L5_QDATA_MAP[l5_id][1]);
        // Generate card-header
        var test_name = BUCKET_L5_QDATA_MAP[l5_id][0];
        $('#step_question_selection .card-header').html(`${test_name} <i class="icons cui-chevron-right"></i> ${sec_name}`);
        // Generate card-body
        var html = "";
        $.each(json_data['sec_details'], function(_, sec) {
            if(sec['sec_id'] == sec_id) {
                $.each(sec.sec_questions, function(idx, question_details) {
                    var checked = "";
                    var question_id = question_details.qid;
                    // Check if question is already selected, if so mark it checked.
                    if((l5_id in L5_SELECTION_DS) && (sec_id in L5_SELECTION_DS[l5_id]) && (L5_SELECTION_DS[l5_id][sec_id]['qid'].has(question_id))) {
                        checked = "checked";
                    }
                    var q_string = Object.values(question_details.que)[0].q_string;
                    html += `
                        <tr>
                            <td class="text-center">
                                <input class="question_checkbox" name="${l5_id}_${sec_id}_${question_id}" type="checkbox" ${checked}>
                            </td>
                            <td>${q_string}</td>
                        </tr>`;
                });
            }
        });
        html = `
            <table class="table table-responsive-sm table-bordered mb-0">
                <thead class="thead-light">
                    <tr>
                        <th class="text-center">
                            <div><input type="checkbox" onclick="toggleQuestionSelection()"></div>
                            <div>Toggle Selection</div>
                        </th>
                        <th>Questions</th>
                    </tr>
                </thead>
                <tbody >${html}</tbody>
            </table>`;
        $('#step_question_selection .card-body').html(html);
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
        sections_html += `
            <tr>
                <td>${sec['readable_name']}</td>
                <td>${sec_id_que_organization_ds[sec['sec_id']]}</td>
                <td><input class="form-control" value="${sec['pos_marks']}" disabled></td>
                <td><input class="form-control" value="${sec['neg_marks']}" disabled></td>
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
        <hr/>
        ${sections_html}`;
    $('#step_final_test_overview .card-body').html(html);
    $('#step_final_test_overview').fadeIn();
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
    // This is helpful when after selecting questions, in the next roud of editing those selection are removed.
    // In such cases "destination_section_id" would still be carrying the old "destination_section_id" which will be of no use
    if(!L5_SELECTION_DS[l5_id][sec_id]['qid'].size) {
        delete L5_SELECTION_DS[l5_id][sec_id];
    }
}

function destinationSectionUpdated(curr_l5_id, curr_sec_id, destination_sec_id) {
    // Update the global variable
    L5_SELECTION_DS[curr_l5_id][curr_sec_id]['destination_section_id'] = destination_sec_id;
}

function checkTestExistInBucket() {
    if($('#selected_l5_bucket_card .card-body button').length == 0) {
        generateAlert(false, "Please select any test to proceed next !");
        return false;
    }
    return true;
}

// ########################## EVENT LISTENERS #################################

$('#L5')[0].addEventListener('taxonomy_dropdown_updated', function() {
    $('#new_taxonomy_l5_ui_to_select').fadeIn();
    var html = "";
    $("#L5 option").each(function()
    {
        var vl = $(this).val();
        var nm = $(this).text();
        html +=
            `<label class="btn btn-light" style="margin-bottom: 0; margin: 1px;">
                <input type="checkbox" name="${nm}" value="${vl}" id="${vl}_ids" onchange="addL5ToBucket(this)" style="vertical-align: middle;">
                <span style="vertical-align: middle;"> ${nm}</span>
            </label>`;
    });
    $('#new_taxonomy_l5_ui_to_select').html(html);
});

// ####################### UTILITY FUNCTIONS ##################################

function showInfo() {
    $('#infoModal').modal("show");
}

function updateSupportedLanguageList() {
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    var url = '/static/json/languages_map.json';
    $.getJSON(url, function(json_data) {
        var html = "";
        $.each(json_data, function(key, value) {
            LANG_MAP[key] = value;
            html += `<option value="${key}">${value['fullname']}</option>`;
        });
        $('#lang_supported').html(html);
    });
}

function addL5ToBucket(obj) {
    function isArrayEquivalent(a1, a2) {
        return a1.map(function(val) { return a2.includes(val) }).every(Boolean) && 
                a2.map(function(val) { return a1.includes(val) }).every(Boolean);
    }
    // Before adding exam make sure that the language of test matches with the one choosen
    var new_test_languages = getL5SelectedLanguages().sort();
    var url = `/wl_admin/content/dynamic_test_creation?action=get_l5_lang&l5_id=${obj.value}`;
    $.getJSON(url, function(json_data) {
        var choosen_test_languages = JSON.parse(json_data.result.data).sort();
        var html;
        if(isArrayEquivalent(new_test_languages, choosen_test_languages)) {
            html = `
                <button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${obj.value}" ">
                    <span style="vertical-align: middle;">${obj.name}</span>
                    <i class="mt-1 nav-icon cui-circle-x" onclick="removeL5FromBucket(this)" style="vertical-align: middle;"></i>
                </button>`;
            $(obj).parent().fadeOut(400,function() {
                $(obj).prop('checked', false);
                $('#selected_l5_bucket_card').fadeIn(500);
                $('#selected_l5_bucket_card .card-body').append(html);    
            });
        } else {
            $(obj).prop('checked', false);
            var choosen_test_language_names = Array.from(choosen_test_languages.map(function(lang_code) { return LANG_MAP[lang_code]['fullname'] }));
            var new_test_language_names = Array.from(new_test_languages.map(function(lang_code) { return LANG_MAP[lang_code]['fullname'] }));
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
}

function getNewlyAddedL5SectionData() {
    var data = [];
    $.each($('#new_l5_added_sections .card-body .row'), function(_, sec) {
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
    $(".egAlertTop").fadeIn(700).delay(6000).fadeOut();
}