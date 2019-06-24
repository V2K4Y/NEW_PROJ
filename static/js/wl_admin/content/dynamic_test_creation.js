"use strict";

var NEW_CREATED_L5_DS = {};             // Used to capture the configuration of the newly created L5 at first step
var BUCKET_L5_QDATA_MAP = {};           // Hold the store the raw QDATA string for the selected L5
var L5_SELECTION_DS = {};               // Used to capture the question selection made for each L5
var SEC_COUNT = 0                       // Keep a Count of number of Section
var LANG_MAP = {};                      // Store the mapping of language name with its id

window.onload = init();

function init() {
    updateL0("L4");
    updateSupportedLanguageList();
}

function addSection() {
    // General existing form checks
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return; 
    }
    // First section click actions
    if (SEC_COUNT == 0) {
        $('#infoModal').modal("show");                          // Show instructions in modal
        $('#lang_supported').attr("disabled", true);            // Disable further language selection
        $('#add_section_btn_txt').html('Add more sections');    // Update the text for "Add Section"
        $('.card_003').show();                                  // Unhide section card
    }
    // Geneal section add
    if (SEC_COUNT < 10) {
        function getInputBox(input_name, text_visible, text_placeholder, type = 'text') {
            var elem = "";
            if (type == 'text') {
                // Required
                elem = `<input class="form-control" type="text" name="${input_name}" placeholder="${text_placeholder}" required>`;
            } else if (type == 'number') {
                // Required
                elem = `<input class="form-control" type="number" id="${input_name}" name="${input_name}" placeholder="${text_placeholder}" min="0" max="10800" required>`;
            } else if (type == 'checkbox') {
                // Optional
                elem = `<input class="pull-left-md" type="checkbox" id="${input_name}" name="${input_name}" value="1">`;
            }
            // For checkbox type, below construct update "for" attribute of label, to increase the area of click
            return `
                <label class="col-md-4 col-form-label" ${type == 'checkbox' ? 'for="' + input_name + '"' : ''}>${text_visible}</label>
                <div class="col-md-8">
                    ${elem}
                </div>
                `;
        }
        var selected_languages = getSelectLanguages();
        // Incrementally ask for all languages section name
        var html = "";
        var input_name = ""; var text_visible = ""; var text_placeholder = "";
        for (var idx_lang = 0; idx_lang < selected_languages.length; ++idx_lang) {
            input_name = `sect_name_${SEC_COUNT}_${selected_languages[idx_lang]}`;
            text_visible = `${LANG_MAP[selected_languages[idx_lang]]} Sect. Name`;
            text_placeholder = "Enter name";
            html += getInputBox(input_name, text_visible, text_placeholder);
        }
        // +ve marks
        text_placeholder = "Enter Marks";
        input_name = `mark_pos_${SEC_COUNT}`;
        text_visible = `+ve Mark variations (per question)`;
        html += getInputBox(input_name, text_visible, text_placeholder);
        // -ve marks
        text_placeholder = "Enter Marks";
        input_name = `mark_neg_${SEC_COUNT}`;
        text_visible = `-ve Mark variations (per question)`;
        html += getInputBox(input_name, text_visible, text_placeholder);
        // append html
        html = `<div class="form-group row" id="sec_detail_${SEC_COUNT}" style="padding-top: 0.5rem; border: 1px dashed;">${html}</div>`;
        $('.test_detail').append(html);
    } else {
        alert("Max allowed section is 10");
    }
    SEC_COUNT += 1;
}

function nextButtonClick(curr_card_id) {
    if(curr_card_id == 'step_create_test') {
        // Ensure form check before proceeding
        if ( !$('form')[0].checkValidity() ) {
            $("form input[type='submit']").click();
            return;
        }
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $('#step_select_l5_from_taxonomy').fadeIn();
        });
    }
    else if(curr_card_id == 'step_select_l5_from_taxonomy') {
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
}

function backButtonClick(curr_card_id) {
    if(curr_card_id == 'step_select_l5_from_taxonomy') {
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $("#step_create_test").fadeIn();
        });
    }
    else if(curr_card_id == 'step_question_selection') {
        // Switch from question Overview page to L5 Overview page
        $(`#${curr_card_id}`).fadeOut(400, function() {
            $("#step_selected_l5_overview").fadeIn();
        });
    }
}

function showSelectedL5OverviewPage() {
    // Get all the selected L5 ids
    var selected_l5_ids = Array.from($('#selected_l5_bucket_card .card-body button').map(function(_, node) { return parseInt(node.value) }));
    var url = '/wl_admin/content/dynamic_test_creation?action=get_l5_data';
    $.post(url, JSON.stringify(selected_l5_ids), function(resp) {
        BUCKET_L5_QDATA_MAP = resp.result.data;
        var html = '';
        $.each(BUCKET_L5_QDATA_MAP, function(l5_id, qdata) {
            var json_data = JSON.parse(qdata[1]);
            var test_name = qdata[0];
            $.each(json_data['sec_details'], function(idx_sec, sec) {
                var sec_name = Object.values(sec['sec_name'])[0], sec_id = sec['sec_id'], sec_question_selection_count = 0;
                var row_html = "";
                if(idx_sec == 0) {
                    row_html += `<td class="align-middle" rowspan="${json_data['sec_details'].length}">${test_name}</td>`;
                }
                if((l5_id in L5_SELECTION_DS) && (sec_id in L5_SELECTION_DS[l5_id])) {
                    sec_question_selection_count = L5_SELECTION_DS[l5_id][sec_id].size;
                }
                row_html += `
                    <td>${sec_name}</td>
                    <td>${sec['sec_questions'].length}</td>
                    <td id="${sec['sec_id']}">${sec_question_selection_count}</td>
                    <td>
                        <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" onclick="showQuestionsOverviewPage('${l5_id}', '${sec['sec_id']}')">Select / Remove Questions</button>
                    </td>`;
                html += `<tr>${row_html}</tr>`;
            });
        });
        html = `
            <table class="table table-smtable-responsive-sm table-bordered text-center mb-0">
                <thead class="thead-light">
                    <tr>
                        <th>Exams</th>
                        <th>Sections</th>
                        <th>Total Question</th>
                        <th>Selected Question</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        $('#step_selected_l5_overview .card-body').html(html);
        $('#step_selected_l5_overview').fadeIn();
    });
}

function showQuestionsOverviewPage(l5_id, sec_id) {
    // Present all question of selected sec_id in new card
    $("#step_selected_l5_overview").fadeOut(400, function() {
        var json_data = JSON.parse(BUCKET_L5_QDATA_MAP[l5_id][1]);
        var html = "";
        var test_name = BUCKET_L5_QDATA_MAP[l5_id][0];
        $('#step_question_selection .card-header strong').html(test_name); // Card header will show test name of selected l5_id
        $.each(json_data['sec_details'], function(_, sec) {
            if(sec['sec_id'] == sec_id) {
                $.each(sec.sec_questions, function(idx, question_details) {
                    var checked = "";
                    var question_id = question_details.qid;
                    // Check if question is already selected, if so mark it checked.
                    if((l5_id in L5_SELECTION_DS) && (sec_id in L5_SELECTION_DS[l5_id]) && (L5_SELECTION_DS[l5_id][sec_id].has(question_id))) {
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
            <table class="table table-smtable-responsive-sm table-bordered mb-0">
                <thead class="thead-light">
                    <tr>
                        <th class="text-center">
                            <div>
                                <input type="checkbox" onclick="toggleQuestionSelection()"> Toggle Selection
                            </div>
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

function updateQuestionSelectionDS() {
    // Update the question selection DS
    $('#step_question_selection .question_checkbox').each(function(_, checkbox) {
        // get l5_id, sec_id, and question_id
        var nameslpits = checkbox.name.split('_');
        var l5_id = parseInt(nameslpits[0]);
        var sec_id = nameslpits[1];
        var question_id = nameslpits[2];
        // Add L5 id if not already existed
        if(!(l5_id in L5_SELECTION_DS)) {
            L5_SELECTION_DS[l5_id] = {};
        }
        // Add section id if not already existed
        if(!(sec_id in L5_SELECTION_DS[l5_id])) {
            L5_SELECTION_DS[l5_id][sec_id] = new Set();
        }
        // Update question id
        if($(checkbox).prop('checked')) {
            L5_SELECTION_DS[l5_id][sec_id].add(question_id);
        }
        else {
            L5_SELECTION_DS[l5_id][sec_id].delete(question_id);
        }
    });
}

function checkTestExistInBucket() {
    if($('#selected_l5_bucket_card .card-body button').length == 0) {
        generateAlert(false, "Please Select Any Test");
        return;
    } else {
        showSelectedL5OverviewPage();
    }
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

function updateSupportedLanguageList() {
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    var url = '/static/json/languages_map.json';
    $.getJSON(url, function(json_data) {
        var html = "";
        $.each(json_data, function(key, value) {
            LANG_MAP[key] = value['fullname'];
            html += `<option value="${key}">${value['fullname']}</option>`;
        });
        $('#lang_supported').html(html);
    });
}

function addL5ToBucket(obj) {
    // this add exams button in selected exams card
    var selected_languages = getSelectLanguages();
    var url = `/wl_admin/content/dynamic_test_creation?action=get_l5_lang&l5_id=${obj.value}`;
    $.getJSON(url, function(json_data) {
        var l5_lang_id =JSON.parse(json_data.result.data);
        var html;
        $.each(l5_lang_id, function(_, lang) {
            if($.inArray(lang, selected_languages) > -1) {
                html = `
                    <button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${obj.value}" ">
                        <span style="vertical-align: middle;">${obj.name}</span>
                        <i class="mt-1 nav-icon cui-circle-x" onclick="removeL5FromBucket(this)" style="vertical-align: middle;"></i>
                    </button>`;
                return;
            }
        });
        if(html) {
            $('#selected_l5_bucket_card').fadeIn(500);
            $('#selected_l5_bucket_card .card-body').append(html);
            $(obj).parent().fadeOut(500);
            $(obj).prop('checked', false);
        } else {
            generateAlert(false, "Sorry, This Test doesn't contain any question of selected language(s). Please Select another Test.");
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
        $(checkbox).attr("checked", !$(checkbox).attr("checked"));
    });
}

function getNewL5SelectedLanguages() {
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