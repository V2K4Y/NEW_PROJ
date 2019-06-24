"use strict";

var DESTINATION_L5_IDS = [];
var BUCKET_L5_QDATA_MAP = {};           // GLobal variable to hold the QDATA of L5 slected in the bucket
var L5_SELECTION_DS = {};               // GLobal Varibale to capture the selection made for each L5
var LANG_MAP = {}
var SELECTED_LANGUAGES = [];

window.onload = init();

function init() {
    updateL0("L4");
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        for(var key in json_data)
            LANG_MAP[key] = json_data[key]['fullname'];
        updateLanguage();
    });
}

function updateLanguage() {
    // Initialize the select options with supported languages. Later it is to be obtained through API call.
    var html = "";
    for (var key in LANG_MAP) {
        html += `<option value="${key}">${LANG_MAP[key]}</option>`;
    }
    $('#lang_supported').html(html);
}

function showSelectedL5OverviewPage() {
    // Get all the selected L5 ids
    var selected_l5_ids = Array.from($('#selected_l5_bucket_card .card-body button').map(function(_, node) { return parseInt(node.value) }));
    if(selected_l5_ids.length == 0) {
        generateAlert(false, "Please select any test");
        return;
    }
    $("#step_select_l5_from_taxonomy").fadeOut(400, function() {
        var url = '/wl_admin/content/dynamic_test_creation?action=get_l5_data';
        $.post(url, JSON.stringify(selected_l5_ids), function(resp) {
            BUCKET_L5_QDATA_MAP = resp.result.data;
            var html = '';
            $.each(BUCKET_L5_QDATA_MAP, function(l5_id, qdata) {
                var json_data = JSON.parse(qdata);
                $.each(json_data['sec_details'], function(idx_sec, sec) {
                    var sec_name = Object.values(sec['sec_name'])[0];
                    var row_html = "";
                    if(idx_sec == 0) {
                        row_html += `<td class="align-middle" rowspan="${json_data['sec_details'].length}">${json_data['test_name']}</td>`;
                    }
                    row_html += `
                        <td>${sec_name}</td>
                        <td>${sec['sec_questions'].length}</td>
                        <td id="${sec['sec_id']}">0</td>
                        <td>
                            <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" onclick="showQuestions(${l5_id}, '${sec['sec_id']}')">Select / Remove Questions</button>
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
    });
}

function showQuestions(l5_id, section_id) {
    // Present all question of selected section_id in new card
    $("#step_selected_l5_overview").fadeOut(400, function() {
        var json_data = JSON.parse(BUCKET_L5_QDATA_MAP[l5_id]);
        var html = "";
        $('#step_question_description .card-header strong').html(json_data.test_name); // Card header will show test name of selected l5_id
        $.each(json_data['sec_details'], function(_, sec) {
            if(sec['sec_id'] == section_id) {
                $.each(sec.sec_questions, function(idx, question_details) {
                    var checked = "";
                    var question_id = question_details.qid;
                    // Check if question is already selected, if so mark it checked.
                    if(l5_id in L5_SELECTION_DS && section_id in L5_SELECTION_DS[l5_id]) {
                        var idx = $.inArray(question_id, L5_SELECTION_DS[l5_id][section_id]);
                        if(idx >= 0) {
                            checked = "checked";
                        }
                    }
                    var q_string = Object.values(question_details.que)[0].q_string;
                    html += `
                        <tr>
                            <td class="align-middle text-center">
                                <div class="form-check">
                                <input class="form-check-input checkboxall" id="${l5_id}_${section_id}_${question_id}" name="${question_id}" type="checkbox" value="${question_id}" onclick="handleSelectAllCheckbox(this)" ${checked}>
                                </div>
                            </td>
                            <td id="${question_id}">${q_string}</td>
                        </tr>
                    `;
                });
            }
        });
        // if all questions are selected make "Select All" checkbox checked 
        var all_checked = "";
        if(isAllChecked()) {
            all_checked = "checked";
        }
        html = `
            <table class="table table-smtable-responsive-sm table-bordered mb-0">
                <thead class="thead-light">
                    <tr>
                        <th class="align-middle text-center">
                            <div class="form-check" style="float:left";>
                                <input class="form-check-input" id="select_all_question" name="select_all_question" type="checkbox" value="select_all_question" onclick="selectAllCheckbox(this)" ${all_checked}>
                                Select
                            </div>
                        </th>
                    <th class="align-middle text-center">Questions</th>
                    </tr>
                </thead>
                <tbody >${html}</tbody>
            </table>`;
        $('#step_question_description .card-body').html(html);
        $("#step_question_description").fadeIn();
    });
}

function submitQuestions() {
    /*
        Maintain a data structure which will store question ids
        structure of data structure will be like
        {
            l5_id: section_id: [question_id1, question_id2, .....]
        }
    */
    var total_selected_question = 0, l5_id, section_id;
    $('.checkboxall').each(function() {
        // get l5_id, section_id, and question_id
        var id = $(this)[0].id.split('_');
        l5_id = id[0];
        section_id = id[1];
        var question_id = id[2];
        if(!(l5_id in L5_SELECTION_DS)) {
            L5_SELECTION_DS[l5_id] = {};
        }
        if(!(section_id in L5_SELECTION_DS[l5_id])) {
            L5_SELECTION_DS[l5_id][section_id] = [];
        }
        var idx = $.inArray(question_id, L5_SELECTION_DS[l5_id][section_id]);
        if($(this).prop('checked')) {
            // if question_id is already marked, do nothhing otherwise push it into the DS
            total_selected_question ++;
            if(idx == -1) {
                L5_SELECTION_DS[l5_id][section_id].push(question_id);
            }
        } else {
            if(idx >= 0) {
                // if marked question is unmarked now then remove it from the array
                L5_SELECTION_DS[l5_id][section_id].splice(idx, 1);
            }
        }
    });
    $(`#${section_id}`).text(total_selected_question);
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
function goToTaxonomyPage() {
    if ( !$('form')[0].checkValidity() ) {
        $("form input[type='submit']").click();
        return;
    }
    $("#step_create_test").hide();
    $("#step_select_l5_from_taxonomy").show();
}

function goToCreateTest() {
    $("#step_select_l5_from_taxonomy").hide();
    $("#step_create_test").show();
}

function goToSelectedL5OverviewPage() {
    $("#step_question_description").hide();
    $("#step_selected_l5_overview").show();
}

function handleSelectAllCheckbox(el) {
    if(!$(el).prop('checked')) {
        $("#select_all_question").prop("checked", false);
    } else {
        if(isAllChecked()) {
            $("#select_all_question").prop("checked", true);
        }
    }
}

function selectAllCheckbox(el) {
    // if "Select All" is marked, make all checkbox marked or vice versa
    if($(el)[0].checked) {
        $('.checkboxall').each(function() {
            $(this).prop('checked', true);
        });
    } else {
        $('.checkboxall').each(function() {
            $(this).prop('checked', false);
        });
    }
}

function isAllChecked() {
    var total_checked_checkbox = $('input.checkboxall[type="checkbox"]:checked').length;
    var total_checkbox = $('input.checkboxall[type="checkbox"]').length;
    if(total_checkbox == total_checked_checkbox && total_checkbox > 0) {
        return true;
    } 
    return false;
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

function addL5ToBucket(obj) {
    // this add exams button in selected exams card
    SELECTED_LANGUAGES = getSelectLanguages();
    var url = `/wl_admin/content/dynamic_test_creation?action=get_l5_lang&l5_id=${obj.value}`;
    var already_included = false;
    $.getJSON(url, function(json_data) {
        var l5_lang_id =JSON.parse(json_data.result.data); 
        $.each(l5_lang_id, function(_, value) {
            $.each(SELECTED_LANGUAGES, function(_, lang) {
                if(value == lang && !already_included ) {
                    var html = `
                        <button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${obj.value}" ">
                            <span style="vertical-align: middle;">${obj.name}</span>
                            <i class="mt-1 nav-icon cui-circle-x" onclick="removeL5FromBucket(this)" style="vertical-align: middle;"></i>
                        </button>`;
                    $('#selected_l5_bucket_card').fadeIn(500);
                    $('#selected_l5_bucket_card .card-body').append(html);
                    $(obj).parent().fadeOut(500);
                    $(obj).prop('checked', false);
                    already_included = true;
                }
            })
        });
    });
}

function removeL5FromBucket(obj) {
    $(`input#btn_ids[value="${$(obj).parent().val()}"]`).remove();                                  // Removes L5 from bucket on clicking on cross button
    $(`#new_taxonomy_l5_ui_to_select input[value="${$(obj).parent().val()}"]`).parent().fadeIn();   // Show the L5 in the new taxonomy style
    $(obj).parent().remove();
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