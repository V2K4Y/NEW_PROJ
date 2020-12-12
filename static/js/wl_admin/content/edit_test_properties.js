"use strict";
var LANG_MAP = {};              // Store language name mapped by language id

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
        var sect_data = JSON.parse(test_data[3]);
        var custom_features = test_data[4] ? JSON.parse(test_data[4]) : {};

        // Update Test Details
        $('#test_details input[name="test_name"]').val(test_data[0]);                    // update test_Name Input
        $('input[name="duration"]').val(test_data[2]);                                   // update test_duration
        $('#test_details').fadeTo(500, 1);

        // Update Test Section Details
        createTestSectionCards(qdata, sect_data, custom_features);
    });
}

function createTestSectionCards(qdata, sect_data, custom_features) {
    function getInputTextBox(input_name, text_visible, text_placeholder, value) {
        return `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">${text_visible}</label>
                <div class="col-md-9">
                    <input class="form-control" type="text" name="${input_name}" placeholder="${text_placeholder}" value="${value}" required>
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

        // Section Topic
        let option_html = "";
        if('sec_topic' in node) {
            $.each(node['sec_topic'], function(topic_id, topic) {
                // Append "tid" at the end of "topic_id" so that new topic can be distinguished from the existing topics
                option_html += `<option value="${topic_id}_tid" selected>${topic}</option>`;
            });
        }
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Question Tags</label>
                <div class="col-md-9">
                    <div class="input-group">
                        <select class="form-control question_topic_input" multiple="true" name="sec_topic_${node.sec_id}">
                            ${option_html}
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Add or Delete question tags. Question tags are markers that can be associated with a question. Tags provided here will later be shown in the Question Edit / Insert interface for tagging.</div>
                </div>
            </div>`;

        // Shuffling
        var checked = node.shuffling ? '': 'checked';
        html += `
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Disable Shuffling</label>
                <div class="col-md-9">
                    <input class="pull-left-md" type="checkbox" name="disable_shuffling_${node.sec_id}" value="1" ${checked}>
                </div>
            </div>`;

        // Section time (optional)
        html += `
            <div class="form-group row sec_timing" style="display: none">
                <label class="col-md-3 col-form-label">Section Time</label>
                <div class="col-md-9">
                    <input class="form-control" type="number" name="sec_time_${node.sec_id}" min="0" max="10800" placeholder="Maximum time in seconds" value="${node.sec_time || 0}" required>
                </div>
            </div>`;

        if('sec_questions' in node) {
            let max_marks = node.sec_questions[0].max_marks;
            let neg_marks = node.sec_questions[0].neg_marks;
            html += `
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Positive Marks Per Question</label>
                    <div class="col-md-9">
                        <input class="form-control" type="text" name="max_marks_${node.sec_id}" placeholder="Please enter positive marks per question" value="${max_marks}" required>
                    </div>
                </div>

                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Negative Marks Per Question</label>
                    <div class="col-md-9">
                        <input class="form-control" type="text" name="neg_marks_${node.sec_id}" placeholder="Please enter negative marks per question" value="${neg_marks}" required>
                    </div>
                </div>`;
        }

        html = `
            <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                <br />
                ${html}
                <input style="display: none" name="sec_id" value="${node.sec_id}">
            </div>`;
        $(`#section_details .sec_details`).append(html);
    });

    $('.question_topic_input').select2({
        tags: true,
        tokenSeparators: [','],
        multiple:true,
    });

    if(qdata.disable_partial_marking) {
        // Check if partial marking is enabled
        $('input[name="disable_partial_marking"]').prop('checked', true);
    }

    if(qdata.sec_timing) {
        // Trigger onclick event to show section timing for each section
        $('input[name="enable_sec_timing"]').trigger('click');
        // Initialize the added tooltips`
        $('[data-toggle="tooltip"]').tooltip();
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
    if ($('input[name="enable_sec_timing"]').prop("checked")) {
        // Update test duration by "total_section_time" if "sectional_timing" is enabled
        var total_sec_time = 0;
        $('.sec_timing').each(function() {
            var el = $(this).find('input');
            total_sec_time += parseInt($(el).val());
        });

        $('input[name="duration"]').val(total_sec_time);
    }

    var form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    var url = '/wl_admin/content/edit_test_properties?action=edit_test_properties';
    var formData = new FormData($('form')[0]);
    var l5_id = $('#L5').val();
    formData.append('l5_id', l5_id);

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