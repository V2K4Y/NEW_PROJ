var TEMPLATES = {};

window.onload = init();
function init() {
    var url = `/admin/notification?action=api_get_events`;
    $.getJSON(url, function(resp) {
        updateEventDropdown(resp.result.data);
        // Control can come here in 2 cases. During ADD / EDIT
        // When its getting edited, there will be an action parameter msg_id=${primary_key}
        if(msg_id = isGettingEdited()) {
            // CASE EDIT
            url = `/admin/notification?action=api_get_msgid&msg_id=${msg_id}`;
            $.getJSON(url, function(resp) {
                data = resp.result.data;
                $('#event_input_j4 button:eq(0)').remove();         // Remove go back button
                $('#event_choose select').val(data['event_id']);    // Select the correct event ID to effectively call eventChooseNext()
                $('#event_input_j2 input').val(data['subject']);    // Update subject
                $('#event_input_j3 textarea').val(data['message']); // Update message
                eventChooseNext();
            });
        } else {
            // CASE ADD
            $('#event_choose').fadeIn();
        }
    });
}

function updateEventDropdown(data) {
    var html = "";
    $.each(data, function(_, temp) {
        // Prepare HTML element
        html += `<option value=${temp[0]}>${temp[1]}</option>`;
        // Prepare global dictionary for later use
        TEMPLATES[temp[0]] = {
            'event_name': temp[1],
            'allowed_shortcodes': JSON.parse(temp[2]),
            'description': temp[3]
        }
    });
    $('#event_choose select').html(html);
    $('#event_choose select')[0].selectedIndex = -1;
}

function eventChooseAtion() {
    $('#event_choose_j2').fadeIn();
    updateEventInfo('#event_choose_j2');
    $('#event_choose_j3').fadeIn();
}

function eventChooseNext() {
    $('#event_choose').fadeOut(function() {
        $('#event_input').fadeIn();
        updateEventInfo('#event_input_j1');
    });
}

function previewEvent() {
    function parseContent(message_content) {
        /*
            Below algo replaces the regex with the shortcodes.
            Only the keywords defined in event id's "allowed_shortcodes" will get replaced.

            While parsing the string, and if a match occurs with any of the event id's allowed_shortcodes, it breaks the string in 2 parts arond that point.
            After processing this, the next match starts from the remaining part of the string.
            This prevents any infinite loop when the shortcode might be left with its pattern in-tact (as didn't match with the allowed allowed_shortcodes), and not getting fed back again in the loop.
        */
        function replaceRegex(match, original_string) {
            var replace_short_code = `<button>var &rArr; ${match[2]}</button>`;
            if(!TEMPLATES[event_id]['allowed_shortcodes'].includes(match[2])) {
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
        var event_id = getChoosenEventId();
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
    var subject_content = parseContent($('#event_input_j2 input').val());
    var message_content = parseContent($('#event_input_j3 textarea').val());
    $('#preview_input_j1').html(subject_content);
    $('#preview_input_j2').html(message_content);
    $('#event_input').fadeOut(function() {
        $('#preview_input').fadeIn();
    });
}

function submitMessage() {
    var url = "/admin/notification?action=";
    data = {
        'subject': $('#event_input_j2 input').val(), 
        'message': $('#event_input_j3 textarea').val(),
    }
    if(msg_id = isGettingEdited()) {
        url += 'msg_edit';
        data['msg_id'] = msg_id;
    } else {
        url += 'msg_add';
        data['event_id'] = getChoosenEventId();
    }
    $.ajax({
        type: 'POST',
        url: url,
        data: data,
        success: function() {
            window.location = '/admin/notification?action=msg_existing';
        },
        error: function() {
            alert('something went wrong');
        }
    });
}

// ########################## GO BACK ACTIONS ######################################
function goBackchangeTemlate() {
    $('#event_input').fadeOut(function() {
        $('#event_choose').fadeIn();
    });
}
function goBackEditEvent() {
    $('#preview_input').fadeOut(function() {
        $('#event_input').fadeIn();
    });
}
// ########################## UTILITIES #############################################
function updateEventInfo(location) {
    var event_id = getChoosenEventId();
    var html = "";
    $.each(TEMPLATES[event_id]['allowed_shortcodes'], function(_, term) {
        html += `${term}\n`;
    });
    var textarea = `${location} textarea`;
    var description = `${location} input`
    $(textarea).html(html);                                 // Update short-codes allowed
    $(description).val(TEMPLATES[event_id]['description']); // Update Description
    // Adjust width of description (mostly will be a 1 liner, thats why not concerned with height)
    $(description).attr('size', $(description).val().length);
    // Adjust height of textarea (height is the concern as shortcodes are vertically listed)
    $(textarea).height("5px");                              // Helps to reset. Otherwise, height will just keep increasing.
    $(textarea).height($(textarea)[0].scrollHeight+"px");
}
function adjustTextAreaHeight(location) {
    $(location).height("5px");          // Helps to reset. Otherwise, height will keep increasing.
    $(location).height($(location)[0].scrollHeight+"px");
}
function getChoosenEventId() {
    return $('#event_choose_j1 select').find(":selected").val();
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