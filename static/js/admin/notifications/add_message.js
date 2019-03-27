/*
{
    '1': {
        'template_name': "Tempalte 1 (General Message)",
        'allowed_shortcodes': ['name', 'date']
    },
    '2': {
        'template_name': "Template 2 (Purchase Notification)",
        'allowed_shortcodes': ['name', 'date', 'package_name', 'purchase_date', 'orginal_amount', 'final_amount', 'package_validity']
    }
}
*/
var TEMPLATES = {};

window.onload = init();
function init() {
    var url = `/admin/notification?action=api_get_existing_templates`;
    $.getJSON(url, function(resp) {
        updateTemplateDropdown(resp.result.data);
        // Control can come here in 2 cases. During ADD / EDIT
        // When its getting edited, there will be an action parameter msg_id=${primary_key}
        if(msg_id = isGettingEdited()) {
            // CASE EDIT
            url = `/admin/notification?action=api_get_msgid&msg_id=${msg_id}`;
            $.getJSON(url, function(resp) {
                data = resp.result.data;
                $('#template_input_j4 button:eq(0)').remove();              // Remove go back button
                $('#template_choose select').val(data['template_id']);      // Select the correct template ID to effectively call templateChooseNext()
                $('#template_input_j2 input').val(data['subject']);         // Update subject
                $('#template_input_j3 textarea').val(data['message']);      // Update message
                templateChooseNext();
            });
        } else {
            // CASE ADD
            $('#template_choose').fadeIn();
        }
    });
}

function updateTemplateDropdown(data) {
    var html = "";
    $.each(data, function(_, temp) {
        // Prepare HTML element
        html += `<option value=${temp[0]}>${temp[2]}</option>`;
        // Prepare global dictionary for later use
        TEMPLATES[temp[0]] = {
            'allowed_shortcodes': JSON.parse(temp[1]),
            'template_name': temp[2]
        }
    });
    $('#template_choose select').html(html);
    $('#template_choose select')[0].selectedIndex = -1;
}

function templateChooseAtion() {
    $('#template_choose_j2').fadeIn();
    updateTextAreaWithTerms('#template_choose_j2 textarea');
    $('#template_choose_j3').fadeIn();
}

function templateChooseNext() {
    $('#template_choose').fadeOut(function() {
        $('#template_input').fadeIn();
        updateTextAreaWithTerms('#template_input_j1 textarea');
    });
}

function previewTemplate() {
    function parseContent(message_content) {
        /*
            Below algo replaces the regex with the shortcodes.
            Only the keywords defined in template id's "allowed_shortcodes" will get replaced.

            While parsing the string, and if a match occurs with any of the template id's allowed_shortcodes, it breaks the string in 2 parts arond that point.
            After processing this, the next match starts from the remaining part of the string.
            This prevents any infinite loop when the shortcode might be left with its pattern in-tact (as didn't match with the allowed allowed_shortcodes), and not getting fed back again in the loop.
        */
        function replaceRegex(match, original_string) {
            var replace_short_code = `<button>var &rArr; ${match[2]}</button>`;
            if(!TEMPLATES[template_id]['allowed_shortcodes'].includes(match[2])) {
                // If the key doesn't match the allowed ones, don't replace with our short_code
                replace_short_code = match[0];
            }
            var updated_string   = original_string.slice(0, match['index']) + replace_short_code;
            var end_pos = match['index']+match[0].length;
            var remaining_string = original_string.slice(end_pos)
            return [updated_string, remaining_string];
        }
        // ######################################################
        var regex = /({{(\w+)}})/i;
        var template_id = getChoosenTemplateId();
        var parsed_content = "";
        // ######################################################
        while(true) {
            var curr_match = regex.exec(message_content);
            if(!curr_match) {
                // Can happen that remainig part of the string has no regex. Hence without below, it would get chopped off.
                parsed_content += message_content;
                break;
            }
            var result = replaceRegex(curr_match, message_content);
            parsed_content += result[0];        // Take the replaced string
            message_content = result[1];        // Parse the remaining part of the string
        }
        return parsed_content;
    }
    var subject_content = parseContent($('#template_input_j2 input').val());
    var message_content = parseContent($('#template_input_j3 textarea').val());
    $('#preview_input_j1').html(subject_content);
    $('#preview_input_j2').html(message_content);
    $('#template_input').fadeOut(function() {
        $('#preview_input').fadeIn();
    });
}

function submitMessage() {
    var url = "/admin/notification?action=";
    data = {
        'subject': $('#template_input_j2 input').val(), 
        'message': $('#template_input_j3 textarea').val(),
    }
    if(msg_id = isGettingEdited()) {
        url += 'msg_edit';
        data['msg_id'] = msg_id;
    } else {
        url += 'msg_add';
        data['template_id'] = getChoosenTemplateId();
    }
    $.ajax({
        type: 'POST',
        url: url,
        data: data,
        success: function() {
            console.log('cool');
            window.location = '/admin/notification?action=msg_existing';
        },
        error: function() {
            alert('something went wrong');
        }
    });
}

// ########################## GO BACK ACTIONS ######################################
function goBackchangeTemlate() {
    $('#template_input').fadeOut(function() {
        $('#template_choose').fadeIn();
    });
}
function goBackEditTemplate() {
    $('#preview_input').fadeOut(function() {
        $('#template_input').fadeIn();
    });
}
// ########################## UTILITIES #############################################
function updateTextAreaWithTerms(location) {
    var template_id = getChoosenTemplateId();
    var html = "";
    $.each(TEMPLATES[template_id]['allowed_shortcodes'], function(_, term) {
        html += `${term}\n`;
    });
    $(location).html(html);
    // Adjust height of textarea
    $(location).height("5px");          // Helps to reset. Otherwise, height will just keep increasing.
    $(location).height($(location)[0].scrollHeight+"px");
}
function adjustTextAreaHeight(location) {
    $(location).height("5px");          // Helps to reset. Otherwise, height will just keep increasing.
    $(location).height($(location)[0].scrollHeight+"px");
}
function getChoosenTemplateId() {
    return $('#template_choose_j1 select').find(":selected").val();
}
function isGettingEdited() {
    if(location.href.includes("msg_id=")) {
        var msg_id = /msg_id=(\d+)/i.exec(location.href)[1];
        return msg_id;
    } else {
        return false;
    }
}
// ##################################################################################