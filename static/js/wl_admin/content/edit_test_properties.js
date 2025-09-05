"use strict";
let LANG_MAP = {};              // Store language name mapped by language id
let sect_data = {};             // Store Section Data

window.onload = init();

function init() {
    // Get L5_id from url
    var l5_id = getUrlArgument("l5_id");
    if(l5_id) {
        updateTestDetails(l5_id);
        updateTaxonomyLevel(l5_id);
    } else {
        invalidTestHandle();
    }
}

function updateTestDetails(l5_id) {
    var test_data = [];
    // ##################### PROMISES RELEVANT TO CURRENT FUNCTION ###########################
    // Promise to obtain test data on given "l5_id" via API call
    var promise_1 = new Promise(resolve => {
        var url = `/wl_admin/content/edit_test_properties?action=get_l5_test_details&l5_id=${l5_id}`;
        $.get(url, function(resp) {
            if(resp.status) {
                test_data = resp.result.data;
            }
            resolve();
        });
    });

    // Promise to update "LANG_MAP" via API call
    var promise_2 = new Promise(resolve => {
        $.getJSON('/static/json/languages_map.json', function(json_data) {
            for(var key in json_data) {
                LANG_MAP[key] = json_data[key]['fullname'];
            }
            resolve();
        });
    });

    Promise.all([promise_1, promise_2]).then(function() {
        if(test_data.length == 0) {
            invalidTestHandle();
            return;
        }
        var qdata = JSON.parse(test_data[1]);
        var custom_features = test_data[4] ? JSON.parse(test_data[4]) : {};
        sect_data = JSON.parse(test_data[3]);
        $('#section_details').data('language_supported', JSON.parse(test_data[5]));
        // Update Test Details
        $('#test_details input[name="test_name"]').val(test_data[0]);                    // update test_Name Input
        $('input[name="duration"]').val(Math.floor(test_data[2] / 60));                  // update test_duration
        $('#test_details').fadeTo(500, 1);

        // Update Test Section Details
        createTestSectionCards(qdata, sect_data, custom_features);
    });
}

function removeNewSection() {
    $('.sec_details_card:last').remove();
    if (parseInt($('.sec_details').data('previous_section_count')) == $('.sec_details_card').length) {
        $('#section_details').removeData('new_sections_added');
        $('#remove_section_btn').hide();
    }
}

function addSection() {
    let form_handle = $('form');
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        // For scrolling to the element which is showing error.
        let firstInvalidElement = Array.from(form_handle[0].elements).find((element) => !element.checkValidity());
        $('html, body').animate({
            scrollTop: $(firstInvalidElement).focus().offset().top - 100
          }, 500);
        return;
    }
    let new_index = $('.new_section_card').length ? $('.new_section_card').length+1 : 1;
    let supported_languages = $('#section_details').data('language_supported');
    function generateHtmlInput() {
        let input_html  = '';
        supported_languages.forEach(lang_code => {
            input_html += `
            <div class="form-group row section_name">
                <label class="col-md-3 col-form-label">Section Name (${LANG_MAP[lang_code]}) <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <input class="form-control" type="text" name="sec_name_new_${lang_code}_${new_index}" placeholder="Enter Name" required="">
                </div>
            </div>`;
        });
        return input_html;
    }
    let html = `<div class="callout callout-info b-t-1 b-r-1 b-b-1 sec_details_card new_section_card">
    <br>
    ${generateHtmlInput()}
    <div class="form-group row max_optional_question_toggle_container" ${$('#optional_que_in_sec').prop('checked') ? '' : 'style="display:none;"'}>
        <label class="col-md-3 col-form-label">Allow Optional Questions <sup class="optional">optional</sup></label>
        <div class="col-md-9">
            <div class="input-group">
                <input type="checkbox" class="pull-left-md" id="toggle_optional_que_in_sec_${new_index}" name="toggle_optional_que_in_sec_${new_index}" onclick="toggleOptionalQuestionsInSection('${new_index}', true)" value="1" disabled>
            </div>
            <div class="text-left text-muted small">Setting a maximum number of optional questions is not allowed because the test section currently contains no questions.</div>
        </div>
    </div>
    <div class="form-group row max_optional_question_input_container" style="display:none;">
        <label class="col-md-3 col-form-label">Maximum Allowed Optional Questions <sup class="red">*</sup></label>
        <div class="col-md-9">
            <div class="input-group">
                <input type="number" class="form-control" id="mx_que_attempt_new_${new_index}" name="mx_que_attempt_new_${new_index}" min="1" step="1">
            </div>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-3 col-form-label">Disable Shuffling <sup class="optional">optional</sup></label>
        <div class="col-md-9">
            <input class="pull-left-md" type="checkbox" name="disable_shuffling_new_${new_index}" value="1">
        </div>
    </div>
    <div class="form-group row" style="display: none">
        <label class="col-md-3 col-form-label" for="non_compulsory_${new_index}">Mark as Non-Compulsory <sup class="optional">optional</sup></label>
        <div class="col-md-9">
            <input class="pull-left-md" type="checkbox" id="non_compulsory_${new_index}" name="non_compulsory_${new_index}" value="1">
        </div>
    </div>
    <div class="form-group row sec_timing" style="display: none">
        <label class="col-md-3 col-form-label">Section Time</label>
        <div class="col-md-9">
            <input class="form-control" type="number" name="sec_time_new_${new_index}" min="0" max="180" placeholder="Maximum time in minutes" value="">
            <div class="text-muted small" style="text-align:left">Section time in minutes.</div>
        </div>
    </div>
     <div class="form-group row">
        <label class="col-md-3 col-form-label">Positive Marks Per Question <sup class="red">*</sup></label>
        <div class="col-md-9">
            <select class="form-control question_marks" type="text" id="max_marks_new_${new_index}" name="max_marks_new_${new_index}" placeholder="Please enter positive marks per question" multiple="true" required></select>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-3 col-form-label">Negative Marks Per Question <sup class="red">*</sup></label>
        <div class="col-md-9">
        <select class="form-control question_marks" type="text" id="neg_marks_new_${new_index}" name="neg_marks_new_${new_index}" placeholder="Please enter negative marks per question" multiple="true" required></select>
        </div>
    </div>
    <div class="form-group row" style="display: none;">
        <label class="col-md-3 col-form-label">Select Maximum Optional Questions <sup class="red">*</sup></label>
        <div class="col-md-9">
            <input class="form-control" type="number" name="optional_que_in_sec_new${new_index}" placeholder="Enter Number" min="1">
        </div>
    </div>`
    $(`#section_details .sec_details`).append(html);
    initializeQueMarksSelect2(new_index, true);
    if (!$('#section_details').data('new_sections_added')) {
        $('#section_details').data('new_sections_added', true);
    }
    if(!$('#remove_section_btn:visible').length) {
        $('#remove_section_btn').show();
    }
    if ($('input[name="enable_optional_sec"]').prop("checked")) {
        $(`#non_compulsory_${new_index}`).parent().parent().show();
    }
}

function createTestSectionCards(qdata, sect_data, custom_features) {
    $('#enable_opt_sec').data('section_count', qdata.sec_details.length);
    function getInputTextBox(input_name, text_visible, text_placeholder, value) {
        return `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">${text_visible} <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <input class="form-control" type="text" name="${input_name}" placeholder="${text_placeholder}" value="${scapeSequence(value)}" required>
                </div>
            </div>`;
    }

    var sec_details = qdata.sec_details;
    $.each(sec_details, function(_, node) {
        var html = "";
        // All languages section name
        var input_name = "", text_visible = "", text_placeholder = "";
        $.each(node.sec_name, function(key, sec_name) {
            text_visible = `Section Name (${LANG_MAP[key]})`;
            input_name = `sec_name_${key}_${node.sec_id}`;
            text_placeholder = `Enter name`;
            html +=  getInputTextBox(input_name, text_visible, text_placeholder, sec_name);
        });        
        let max_questions_attempted = sect_data[node.sec_id].mx_que_attempt ? sect_data[node.sec_id].mx_que_attempt : 0;
        html += `
            <div class="form-group row max_optional_question_toggle_container" ${qdata.optional_que_in_sec ? '' : 'style="display:none;"'}>
                <label class="col-md-3 col-form-label">Allow Optional Questions <sup class="optional">optional</sup></label>
                <div class="col-md-9">
                    <div class="input-group">
                        <input type="checkbox" class="pull-left-md" id="toggle_optional_que_in_sec_${node.sec_id}" name="toggle_optional_que_in_sec_${node.sec_id}" onclick="toggleOptionalQuestionsInSection('${node.sec_id}')" value="1" ${max_questions_attempted !== 0 ? 'Checked' : ''} ${(sect_data[node.sec_id].slug_pos.length > 1 || sect_data[node.sec_id].slug_neg.length > 1) ? 'disabled' : ''}>
                    </div>
                    ${(sect_data[node.sec_id].slug_pos.length > 1 || sect_data[node.sec_id].slug_neg.length > 1) ? '<div class="text-left text-muted small">Enabling optional questions is not permitted because the test already includes questions with varying marks.</div>' : ''}
                </div>
            </div>
            <div class="form-group row max_optional_question_input_container" ${!qdata.optional_que_in_sec || (max_questions_attempted === 0) ? 'style="display:none;"' : ''}>
                <label class="col-md-3 col-form-label">Maximum Allowed Optional Questions <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <div class="input-group">
                        <input type="number" class="form-control" id="mx_que_attempt_${node.sec_id}" name="mx_que_attempt_${node.sec_id}" min="1" step="1" ${max_questions_attempted !== 0 ? `value="${max_questions_attempted}" required` : ''}>
                    </div>
                </div>
            </div>`;

        // Shuffling
        var checked = node.shuffling ? '': 'checked';
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Disable Shuffling <sup class="optional">optional</sup></label>
                <div class="col-md-9">
                    <input class="pull-left-md" type="checkbox" name="disable_shuffling_${node.sec_id}" value="1" ${checked}>
                </div>
            </div>`;
        let checked_non_comp = node.non_comp ? 'checked' : '';
        html += `
            <div class="form-group row" style="display: none">
                <label class="col-md-3 col-form-label">Mark as Non-Compulsory <sup class="optional">optional</sup></label>
                <div class="col-md-9">
                    <input class="pull-left-md" type="checkbox" id="non_compulsory_${node.sec_id}" name="non_compulsory_${node.sec_id}" value="1" ${checked_non_comp}>
                </div>
            </div>`

        // Section time (optional)
        html += `
            <div class="form-group row sec_timing" style="display: none">
                <label class="col-md-3 col-form-label">Section Time</label>
                <div class="col-md-9">
                    <input class="form-control" type="number" name="sec_time_${node.sec_id}" min="0" max="180" placeholder="Maximum time in minutes" value="${(node.sec_time / 60) || 0}">
                    <div class="text-muted small" style="text-align:left">Section time in minutes.</div>
                </div>
            </div>`;

        let pos_marks_option_html = '';
        $.each(sect_data[node.sec_id].slug_pos, function (index, pos_mark) { 
            pos_marks_option_html += `<option value="${pos_mark}" selected>${pos_mark}</option>`;
        });
        let neg_marks_option_html = '';
        $.each(sect_data[node.sec_id].slug_neg, function (index, neg_mark) { 
            neg_marks_option_html += `<option value="${neg_mark}" selected>${neg_mark}</option>`;
        });
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Positive Marks Per Question <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <select class="form-control question_marks" type="text" id="max_marks_${node.sec_id}" name="max_marks_${node.sec_id}" placeholder="Please enter positive marks per question" multiple="true" required>
                        ${pos_marks_option_html}
                    </select>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Negative Marks Per Question <sup class="red">*</sup></label>
                <div class="col-md-9">
                <select class="form-control question_marks" type="text" id="neg_marks_${node.sec_id}" name="neg_marks_${node.sec_id}" placeholder="Please enter negative marks per question" multiple="true" required>
                    ${neg_marks_option_html}
                </select>
                </div>
            </div>`;

        html = `
            <div class="callout callout-info b-t-1 b-r-1 b-b-1 sec_details_card">
                <br />
                ${html}
                <input style="display: none" name="sec_id" value="${node.sec_id}">
            </div>`;
        $(`#section_details .sec_details`).append(html);
        $('.sec_details').data('previous_section_count', qdata.sec_details.length)
        initializeQueMarksSelect2(node.sec_id);
    });
    
    if(qdata.disable_partial_marking) {
        // Check if partial marking is enabled
        $('input[name="disable_partial_marking"]').prop('checked', true);
    }

    if(qdata.all_que_mandatory) {
        // Check if all que mandatory is enabled
        $('input[name="all_que_mandatory"]').prop('checked', true);
        $('input[name="optional_que_in_sec"]').prop('checked', false);
        $('#optional_que_in_section').hide()
    }

    if(qdata.optional_que_in_sec) {
        // Check if optional question in section is enabled then disable all que mandetory
        $('input[name="optional_que_in_sec"]').prop('checked', true);
        $('input[name="all_que_mandatory"]').prop('checked', false);
        $('#all_que_mandatory_sec').hide();
    }

    if(qdata.sec_timing) {
        // Trigger onclick event to show section timing for each section
        $('input[name="enable_sec_timing"]').trigger('click');
        // Initialize the added tooltips`
        $('[data-toggle="tooltip"]').tooltip();
    }

    if(qdata.optional_sec) {
        // Check if optional section in enabled then show min and max non compulsory
        $('input[name="enable_optional_sec"]').prop('checked', true);
        $('#min_non_comp_sec, #max_non_comp_sec').show();
        $("label:contains('Mark as Non-Compulsory')").closest(".form-group.row").show()
    }

    if(qdata.mn_non_comp){
        // Show the Minimum Optional Sections To Attempt
        $('#min_non_comp').val(qdata.mn_non_comp);
    }

    if(qdata.mx_non_comp){
        // Show the Minimum Optional Sections To Attempt
        $('#max_non_comp').val(qdata.mx_non_comp);
    }

    if(custom_features.show_calculator) {
        // Check if show calculator is enabled
        $('input[name="show_calculator"]').prop('checked', true);
    }

    if(custom_features.show_custom_instruction) {
        // Check if show custom instruction is enabled
        $('input[name="show_custom_instruction"]').prop('checked', true);
    }

    // Unhide section card
    $('#section_details').fadeTo(500, 1);
}

function initializeQueMarksSelect2(section_id, is_new_section=null) {
    let options = {               // Initialize Select2
        tags: true,
        tokenSeparators: [','],
        language: {
            noResults: function() {
                return "Enter positive decimal numbers only.";
            }
        },
    }    
    if ($(`#toggle_optional_que_in_sec_${section_id}`).prop("checked")) {        
        $(`#max_marks_${section_id}, #neg_marks_${section_id}`).removeAttr("multiple");
    } else {
        options['multiple'] = true;
    }
    $(`#max_marks_${is_new_section === true ? 'new_' : ''}${section_id}, #neg_marks_${is_new_section === true ? 'new_' : ''}${section_id}`).select2(options);
    $(document).on('keypress', '.select2-search__field', function(event) {
        $(this).val($(this).val().replace(/[^\.0-9].+/, ""));
        if((event.which < 48 || event.which > 57) && event.which != 46) {
            generateAlert(false, "Please enter positive decimal number only.");
            event.preventDefault();
        }
    });
}

function updateTaxonomyLevel(l5_id) {
    let url = `/wl_admin/content/edit_test_properties?action=get_taxonomy_exam_name&l5_id=${l5_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            var data = resp.result.data;
            $.each(data, function(idx, node) {
                var option_html = `<option value="${node[0]}" selected>${node[1]}</option>`;
                $(`#L${idx}`).html(option_html);
            })
            $('.card_taxonomy').fadeTo(500, 1);
        }
    });
}

function submitCheck() {
    let form_handle = $('form');
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        // For scrolling to the element which is showing error.
        let firstInvalidElement = Array.from(form_handle[0].elements).find((element) => !element.checkValidity());
        $('html, body').animate({
            scrollTop: $(firstInvalidElement).focus().offset().top - 100
          }, 500);
        return;
    }

    let mn_non_comp = $('input[name="min_non_comp"]').val();
    let mx_non_comp = $('input[name="max_non_comp"]').val();
    let total_sections = $('.sec_details_card').length;
    let non_compulsory_section_count = $("label:contains('Mark as Non-Compulsory')").closest(".form-group.row").find("input[type='checkbox']:checked").length;
    
    if(mn_non_comp > total_sections) {
        generateAlert(false, "Minimum non compulsory sections can not exceed total sections");
        $('#mn_non_comp').focus();
        return;
    }
    if(mx_non_comp > total_sections) {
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
    if (non_compulsory_section_count > mx_non_comp) {
        generateAlert(false, `You have to add maximum ${mx_non_comp} section${mx_non_comp>1?'s':''} as non compulsory`);
        return;
    }

    let old_marks_deleted = false;
    let max_optional_ques_count_exceed_than_que_count_sections = [];
    $.each(sect_data, function (sec_id, sec_detail) { 
        let old_slug_pos = sec_detail.slug_pos.map(Number);
        let old_slug_neg = sec_detail.slug_neg.map(Number);
        let new_slug_pos = $(`#toggle_optional_que_in_sec_${sec_id}`).prop('checked') ? [Number($(`select[name="max_marks_${sec_id}"]`).val())] : $(`select[name="max_marks_${sec_id}"]`).val().map(Number);
        let new_slug_neg = $(`#toggle_optional_que_in_sec_${sec_id}`).prop('checked') ? [Number($(`select[name="neg_marks_${sec_id}"]`).val())] : $(`select[name="neg_marks_${sec_id}"]`).val().map(Number);
        if (old_slug_neg.filter(n => !new_slug_neg.includes(n)).length || old_slug_pos.filter(n => !new_slug_pos.includes(n)).length) {
            old_marks_deleted = true;
        }
        let mx_que_attempt = $(`input[name=mx_que_attempt_${sec_id}]`).val();
        let total_sec_questions = sec_detail.q_count;
        if (mx_que_attempt && mx_que_attempt > total_sec_questions) {
            max_optional_ques_count_exceed_than_que_count_sections.push(sec_id);
        }
    });
    if (old_marks_deleted) {
        generateAlert(false, 'You can not delete the old marks');
        return;
    }
    if (max_optional_ques_count_exceed_than_que_count_sections.length !== 0) {
        let sections = "";
        $.each(max_optional_ques_count_exceed_than_que_count_sections, (index, section_id) => {
            sections += `\n${index + 1}. ` + $(`input[name="sec_name_1_${section_id}"]`).val();
        })
        alert(`Maximum optional questions count cannot be greater that the available questions count in the sections. \nThe sections are : ${sections}`);
        return;
    }

    let duration = $('input[name="duration"]').val();
    if ($('input[name="enable_sec_timing"]').prop("checked")) {
        // Update test duration by "total_section_time" if "sectional_timing" is enabled
        let total_sec_time = 0;
        $('.sec_timing').each(function () {
            let el = $(this).find('input');
            let sec_time = $(el).val();
            total_sec_time += parseInt(sec_time);
            $(el).val(sec_time * 60);   // converting in second
        });
        $('input[name="duration"]').val(total_sec_time * 60);
    }
    else {
        $('input[name="duration"]').val(duration * 60);
    }

    let url = '/wl_admin/content/edit_test_properties?action=edit_test_properties';
    let formData = new FormData($('form')[0]);
    let l5_id = $('#L5').val();
    formData.append('l5_id', l5_id);
    if ($('.new_section_card').length) {
        formData.append('new_sections_count', $('.new_section_card').length);
    }
    $('input[name="duration"]').val(duration);
    $('.sec_timing').each(function () {
        let el = $(this).find('input');
        $(el).val($(el).val() / 60);   // converting in minute
    });

    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            if(resp.status) {
                generateAlert(true, "Succesfully Updated");
                window.location.reload();
            } else {
                generateAlert(false, resp.msg);
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        }
    });
}

// ################################### UTILITY FUNCTIONS ##############################################

function invalidTestHandle() {
    $('#card_no_data').fadeIn(500);
}

function getUrlArgument(arg) {
    var vars = {};
    window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}

function toggleOptionalSection() {
    $('#min_non_comp, #max_non_comp').parent().parent().toggle(600, function() {});
    $('#min_non_comp, #max_non_comp').val('');
    if ($('input[name="enable_optional_sec"]').prop("checked")) {
        $("label:contains('Mark as Non-Compulsory')").closest(".form-group.row").show()
    } else {
        $("label:contains('Mark as Non-Compulsory')").closest(".form-group.row").find("input[type='checkbox']:checked").prop("checked", false);
        $("label:contains('Mark as Non-Compulsory')").closest(".form-group.row").hide()
    }
 }

function toggleOptionalQuestion() {
    $('#all_que_mandatory').parent().parent().toggle(600, function () {});
    $('#all_que_mandatory').prop('checked', false);
    if ($('#optional_que_in_sec').prop("checked")) {
        $('.max_optional_question_toggle_container').find('input').prop('checked', false);
        $('.max_optional_question_toggle_container').show();
    } else {
        $('.max_optional_question_toggle_container, .max_optional_question_input_container').hide();
        $(`.question_marks`).prop('required', false);
        $(`.question_marks`).select2('destroy').select2({         // Initialize Select2
            tags: true,
            multiple: true,
            language: {
                noResults: function(){
                    return "Enter positive decimal numbers only.";
                }
            },
        });
        $(`.max_optional_question_input_container input`).removeAttr('required').val("");
    }
}

function toggleOptionalQuestionsInSection(sec_id, is_new_section=false) {
    if ($(`input[name=toggle_optional_que_in_sec_${sec_id}]`).prop("checked")){
        let slug_pos_count = $(`select[name="max_marks_${sec_id}"]`).val();
        let slug_neg_count = $(`select[name="neg_marks_${sec_id}"]`).val();
        if ((slug_pos_count && slug_pos_count.length > 1) || (slug_neg_count && slug_neg_count.length > 1)) {
            $(`input[name=toggle_optional_que_in_sec_${sec_id}]`).prop("checked", false);
            return alert('Enabling optional questions is not permitted because the test already includes questions with varying marks.');
        }
        $(`input[name=mx_que_attempt_${is_new_section === true ? 'new_' : ''}${sec_id}]`).prop('required', true);                
        $(`#max_marks_${is_new_section === true ? 'new_' : ''}${sec_id}, #neg_marks_${is_new_section === true ? 'new_' : ''}${sec_id}`).removeAttr("multiple");              // Here we remove the "multiple" attribute, because we are not managing the multi marking in optional question marking feature
        $(`#max_marks_${is_new_section === true ? 'new_' : ''}${sec_id}, #neg_marks_${is_new_section === true ? 'new_' : ''}${sec_id}`).select2('destroy').select2({         // Initialize Select2
            tags: true,
            language: {
                noResults: function(){
                    return "Enter positive decimal numbers only.";
                }
            },
        });
    } else {
        $(`#max_marks_${is_new_section === true ? 'new_' : ''}${sec_id}, #neg_marks_${is_new_section === true ? 'new_' : ''}${sec_id}`).select2('destroy').select2({         // Initialize Select2
            tags: true,
            multiple: true,
            language: {
                noResults: function(){
                    return "Enter positive decimal numbers only.";
                }
            },
        });
        $(`input[name=mx_que_attempt_${is_new_section === true ? 'new_' : ''}${sec_id}]`).removeAttr('required').val("");
        $(`#max_marks_${is_new_section === true ? 'new_' : ''}${sec_id}, #neg_marks_${is_new_section === true ? 'new_' : ''}${sec_id}`).attr("multiple");
    }
    $(`input[name=mx_que_attempt_${is_new_section === true ? 'new_' : ''}${sec_id}]`).parent().parent().parent().toggle(600, function () {});    
}

function toggleQueMandatory() {
    $('#optional_que_in_sec').parent().parent().toggle(600, function () {});
    $('#optional_que_in_sec').prop('checked', false);
    $('.max_optional_question_toggle_container, .max_optional_question_input_container').hide();
}

function toggleTestDuration(value) {
    $('input[name="duration"]').parent().parent().toggle(600, function () {
        // For form check to complete, its import to put a defalt value
        $('input[name="duration"]').val(0);
    });

    $('.sec_timing').each(function() {
        var el = $(this).find('input');
        if(!el.val()) {
            el.val(0);      // For form check to complete, its important to put a default value if section timing is hidden
        }
    });
    $('.sec_timing').toggle(600);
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

// ####################################################################################################