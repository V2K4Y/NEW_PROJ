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
    
    $('#mn_non_com_sctn').removeAttr('required');
    $('#mx_non_com_sctn').removeAttr('required');
    // General existing form checks
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    if ($('#enable_optional_sec').prop("checked")){
        $('#mn_non_com_sctn').prop('required',true);
        $('#mx_non_com_sctn').prop('required',true);
    }
    // First section click actions
    if (SEC_COUNT == 0) {
        $('#infoModal').modal("show");                  // Show instructions in modal
        $('#lang_supported').attr("disabled", true);    // Disable further language selection
        $('#enable_sec_timing').attr("disabled", true);        // Disable sectional timing toggle
        $('#enable_optional_sec').attr("disabled", true);
        $('.card_003').show();                          // Unhide section card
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
                if ( input_name===`non_compulsory_`+SEC_COUNT ) {
                    elem = `<input class="pull-left-md" type="checkbox" id="${input_name}" name="${input_name}" value="1">`;
                } else {
                    elem = `<input class="pull-left-md" type="checkbox" id="${input_name}" name="${input_name}" value="1">`;
                }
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
        text_placeholder = "Multiple values should be comma separated";
        input_name = `mark_pos_${SEC_COUNT}`;
        text_visible = `+ve Mark variations (per question)`;
        html += getInputBox(input_name, text_visible, text_placeholder);
        // -ve marks
        text_placeholder = "Multiple values should be comma separated";
        input_name = `mark_neg_${SEC_COUNT}`;
        text_visible = `-ve Mark variations (per question)`;
        html += getInputBox(input_name, text_visible, text_placeholder);
        // Section time (optional)
        if ($('#enable_sec_timing').prop("checked")) {
            text_placeholder = "Maximum time in seconds";
            input_name = `sec_time_${SEC_COUNT}`;
            text_visible = `Section time`;
            html += getInputBox(input_name, text_visible, text_placeholder, type = "number");
        }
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
        // append html
        html = `<div class="form-group row" id="sec_detail_${SEC_COUNT}" style="padding-top: 0.5rem; border: 1px dashed;">${html}</div>`;
        $('.test_detail').append(html);
        
} else {
    alert("Max allowed section is 10");
}
SEC_COUNT += 1;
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
    $('#mn_non_com_sctn').parent().parent().toggle(duration = 600, complete = function () {
    });
    $('#mx_non_com_sctn').parent().parent().toggle(duration = 600, complete = function () {
    });
}

jQuery(function ($) {
    /*
    Tasks to complete before form submit:
        1. Certain input tags like select are not submitted when "disabled"
           Enable them before submit
        2. When sectional timing is enabled, total duration gets hidden and holds a dummy value.
           Summation of individual sectional time, needs to be totalled into "duration"
    */
    $('form').bind('submit', function () {
        // TASK 1
        $(this).find(':input').prop('disabled', false);
        // TASK 2
        if ($('#enable_sec_timing').prop("checked")) {
            var total_time = 0;
            for (var i = 0; i < SEC_COUNT; ++i) {
                total_time += parseInt($(`#sec_time_${i}`).val());
            }
            $('#duration').val(total_time);
        }
    });
});

function formSubmit() {
    $('#myForm').submit();
}

function submitCheck() {
    if ( !$('form')[0].checkValidity() ) {
        $("form input[type='submit']").click();
        $('html, body').animate({scrollTop: '0px'}, 500);
    } else {
        $('#submitModal').modal("show");
    }
}