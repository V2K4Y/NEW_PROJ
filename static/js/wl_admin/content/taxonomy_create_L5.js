// ###################################
SEC_COUNT = 0
LANG_MAP = {}
window.onload = init();
// ###################################

function init() {
    updateL0("L4");
    $('.card_001').fadeIn(500);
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
    document.getElementById('lang_supported').innerHTML = html;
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
                    <label class="col-md-4 col-form-label" ${type == 'checkbox' ? 'for="' + input_name + '"' : ''}>${text_visible}</label>
                    <div class="col-md-8">
                        ${elem}
                        ${text_label ? `<div class="text-muted small" style="text-align:left">${text_label}</div>`: ''}
                    </div>
                </div>
                `;
        }
        var selected_languages = getSelectLanguages();
        // Incrementally ask for all languages section name
        var html = "";
        var input_name = ""; var text_visible = ""; var text_placeholder = "";
        for (var idx_lang = 0; idx_lang < selected_languages.length; ++idx_lang) {
            input_name = `sect_name_${SEC_COUNT}_${selected_languages[idx_lang]}`;
            text_visible = `Section Name (${LANG_MAP[selected_languages[idx_lang]]})`;
            text_placeholder = "Enter name";
            html += getInputBox(input_name, text_visible, text_placeholder);
        }

        // +ve marks
        html += `
            <div class="form-group row">
                <label class="col-md-4 col-form-label">Positive Marks</label>
                <div class="col-md-8">
                    <div class="input-group">
                        <select class="form-control question_marks" multiple="true" name="mark_pos_${SEC_COUNT}" required>
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Marks for correct answer. You can enter multiple values here. Multiple marks can be created by entering the marks and then pressing enter key. Positive marks provided here will later be shown in the Question Edit / Insert interface.</div>
                </div>
            </div>`;

        // -ve marks
        html += `
            <div class="form-group row">
                <label class="col-md-4 col-form-label">Negative Marks</label>
                <div class="col-md-8">
                    <div class="input-group">
                        <select class="form-control question_marks" multiple="true" name="mark_neg_${SEC_COUNT}" required>
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Marks deducted for wrong answer. You can enter multiple values here. Multiple marks can be created by entering the marks and then pressing enter key. Negative marks provided here will later be shown in the Question Edit / Insert interface.</div>
                </div>
            </div>`;

            // Section time (optional)
        if ($('#enable_sec_timing').prop("checked")) {
            text_placeholder = "Maximum time in minutes";
            input_name = `sec_time_${SEC_COUNT}`;
            text_visible = `Section time`;
            html += getInputBox(input_name, text_visible, text_placeholder, type = "number");
        }

        var l3_question_tags_html = '';
        $.ajax({
            url: '/wl_admin/content/add_test',
            dataType: 'json',
            async: false,
            data: {
                action: 'get_l3_question_tags',
                l3_id: $('#L3').val(),
            },
        })
        .done(function(resp) {
            if(resp.status) {
                $.each(resp.result.data, function(index, tags) {
                    l3_question_tags_html += `<option selected value="${tags}">${tags}</option>`;
                });
            }
        })
        
        html += `
            <div class="form-group row">
                <label class="col-md-4 col-form-label">Question Tags</label>
                <div class="col-md-8">
                    <div class="input-group">
                        <select class="form-control question_tags" multiple="true" name="sect_topic_${SEC_COUNT}" disabled>
                        ${l3_question_tags_html}
                        </select>
                    </div>
                    <div class="text-muted small" style="text-align:left">Add or Delete question tags. Question tags are markers that can be associated with a question. Tags provided here will later be shown in the Question Edit / Insert interface for tagging.</div>
                </div>
            </div>`;

        // shuffling
        input_name = `disable_shuffling_${SEC_COUNT}`;
        text_visible = `Disable Shuffling`;
        html += getInputBox(input_name, text_visible, '', 'checkbox');
        if ($('#enable_optional_sec').prop("checked")) {
            // Mark as non-compulsory
            input_name = `non_compulsory_${SEC_COUNT}`;
            text_visible = `Mark as Non-Compulsory`;
            html += getInputBox(input_name, text_visible, '', 'checkbox');
        }

        $('.test_detail').append(html);         // Append html
        initializeSelect2();
    } else {
        alert("Max allowed section is 10");
    }
    SEC_COUNT += 1;
}

function initializeSelect2() {
    $('.question_tags').select2({
        tags: true,
        tokenSeparators: [','],
        multiple:true,
        language: {
            noResults: function(){
                return "Create question Tags";
            }
        },
    });


    $('.question_marks').select2({               // Initialize Select2
        tags: true,
        tokenSeparators: [','],
        multiple:true,
        language: {
            noResults: function(){
                return "Enter positive decimal numbers only.";
            }
        },
    });

    $(document).on('keypress', '.select2-search__field', function () {
        if($(this).closest('.input-group').find('select').hasClass('question_marks')) {
            // Allow only integer and period.
            $(this).val($(this).val().replace(/[^\.0-9].+/, ""));
            if((event.which < 48 || event.which > 57) && event.which != 46) {
                generateAlert(false, "Please enter positive decimal number only.");
                event.preventDefault();
            }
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

function submitCheck() {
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