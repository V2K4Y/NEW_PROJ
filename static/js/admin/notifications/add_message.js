var NOTIFICATIONS = {};

QUILL_EDITOR_REFS = {
    subject: null,
    message: null
}

window.onload = init();
function init() {
    var url = `/admin/notification?action=api_get_notifications`;
    $.getJSON(url, function(resp) {
        updateEventDropdown(resp.result.data);
        // Control can come here in 2 cases. During ADD / EDIT
        // When its getting edited, there will be an action parameter msg_id=${primary_key}
        if(msg_id = isGettingEdited()) {
            // CASE EDIT
            url = `/admin/notification?action=api_get_msg_by_id&msg_id=${msg_id}`;
            $.getJSON(url, function(resp) {
                data = resp.result.data;
                var select_html = `<option value=${data['notification_id']} selected></option>`;    // Option name doesn't matters as the ID will be used internally.
                $('#notification_input_j4 button:eq(0)').attr("onclick", "gotoPageAllMessages()");  // Change back button onclick to take back the user from where it came
                $('#notification_choose_j2 select').html(select_html);                              // Select the correct notification ID for notificationChooseNext() to work properly
                notificationChooseNext();
                // Inject content into Quill
                setQuillHTML(QUILL_EDITOR_REFS.subject, data['subject']);                           // Update subject
                setQuillHTML(QUILL_EDITOR_REFS.message, data['message']);                           // Update message
            });
        } else {
            // CASE ADD
            $('#notification_choose').fadeIn();
        }
    });
}

function updateEventDropdown(data) {
    var html = "";
    var added_event = new Set();
    $.each(data, function(_, temp) {
        // Prepare HTML element
        if(!added_event.has(temp[1])) {
            html += `<option value=${temp[1]}>${temp[1]}</option>`;
            added_event.add(temp[1]);
        }
        // Prepare global dictionary for later use
        NOTIFICATIONS[temp[0]] = {
            'event_name': temp[1],
            'audience_name': temp[2],
            'allowed_shortcodes': JSON.parse(temp[3]),
            'description': temp[4],
            'enabled': temp[5]
        };
    });
    $('#notification_choose select').html(html);
    $('#notification_choose select')[0].selectedIndex = -1;
}

function eventChooseAtion() {
    var choosen_event = $('#notification_choose_j1 select').find(":selected").val();
    var html = "";
    var added_audience = new Set();
    $.each(NOTIFICATIONS, function(notification_id, temp) {
        if(!added_audience.has(temp['audience_name']) && temp['event_name'] == choosen_event) {
            // For notification which are not enabled, make them unselectable
            html += `<option value=${notification_id} ${!temp['enabled'] ? 'disabled':''}>${temp['audience_name']}</option>`;
            added_audience.add(temp[2]);
        }
    });
    $('#notification_choose_j2 select').html(html);                 // Update choose audience dropdown
    $('#notification_choose_j2 select')[0].selectedIndex = -1;      // Make selection blank
    $('#notification_choose_j2').fadeIn();                          // Show choose audience area
    $('#notification_choose_j3').fadeOut();                         // Hide allowed keywords & description
    $('#notification_choose_j4').fadeOut();                         // Hide "next" button
}

function audienceChooseAction() {
    $('#notification_choose_j3').fadeIn();
    // Should be updated after un-hiding, as aut-height adjust won't work
    updateNotificationInfo('#notification_choose_j3');
    $('#notification_choose_j4').fadeIn();
}

function notificationChooseNext() {
    // Initialize Quill
    initializeQuill();
    // Get next page ready
    $('#notification_choose').fadeOut(function() {
        $('#notification_input').fadeIn();
        updateNotificationInfo('#notification_input_j1');
    });
}

function previewNotification() {
    if(!$('#notification_input form')[0].checkValidity()) {
        // Proceed only if form is filled completely
        $('#notification_input form').find(':submit').click();
        return false;
    }
    function parseContent(message_content) {
        /*
            Below algo replaces the regex with the shortcodes.
            Only the keywords defined in notification's "allowed_shortcodes" will get replaced.

            While parsing the string, and if a match occurs with any of the notification id's allowed_shortcodes, it breaks the string in 2 parts arond that point.
            After processing this, the next match starts from the remaining part of the string.
            This prevents any infinite loop when the shortcode might be left with its pattern in-tact (as didn't match with the allowed_shortcodes), and getting fed back again in the loop.
        */
        function replaceRegex(match, original_string) {
            var replace_short_code = `<button>var &rArr; ${match[2]}</button>`;
            if(!NOTIFICATIONS[notification_id]['allowed_shortcodes'].includes(match[2])) {
                // If the key doesn't match the allowed ones, don't replace with our short_code
                replace_short_code = match[0];
            }
            var updated_string   = original_string.slice(0, match['index']) + replace_short_code;
            var end_pos = match['index']+match[0].length;
            var remaining_string = original_string.slice(end_pos);
            return [updated_string, remaining_string];
        }
        // ######################################################
        var regex = /({{(\w+)}})/;
        var notification_id = getNotificationId();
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
    var subject_content = parseContent(getQuillHTML(QUILL_EDITOR_REFS.subject));
    var message_content = parseContent(getQuillHTML(QUILL_EDITOR_REFS.message));
    $('#preview_input_j1').html(subject_content);
    $('#preview_input_j2').html(message_content);
    $('#notification_input').fadeOut(function() {
        $('#preview_input').fadeIn();
    });
}

function submitMessage() {
    var url = "/admin/notification?action=";
    data = {
        'subject': getQuillHTML(QUILL_EDITOR_REFS.subject),
        'message': getQuillHTML(QUILL_EDITOR_REFS.message)
    }
    if(msg_id = isGettingEdited()) {
        url += 'msg_edit';
        data['msg_id'] = msg_id;
    } else {
        url += 'msg_add';
        data['notification_id'] = getNotificationId();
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
    $('#notification_input').fadeOut(function() {
        $('#notification_choose').fadeIn();
    });
}
function goBackEditEvent() {
    $('#preview_input').fadeOut(function() {
        $('#notification_input').fadeIn();
    });
}
// ########################## UTILITIES #############################################

function initializeQuill() {
    var toolbarOptions = [
        ['bold', 'italic', 'underline', 'strike'],        // toggled buttons
        ['blockquote', 'code-block'],
        [{ 'list': 'ordered'}, { 'list': 'bullet' }],
        [{ 'script': 'sub'}, { 'script': 'super' }],      // superscript/subscript
        [{ 'indent': '-1'}, { 'indent': '+1' }],          // outdent/indent

        [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
        [{ 'color': [] }, { 'background': [] }],          // dropdown with defaults from theme
        [{ 'font': [] }],
        [{ 'align': [] }],

        ['clean']                                         // remove formatting button
      ];

    /*
    Force Quill to use inline styling
    https://github.com/quilljs/quill/blob/9a77567fe356d384074df7479c33ceac509d9351/quill.js#L57
    */
    Quill.register(Quill.import('attributors/style/align'), true);
    Quill.register(Quill.import('attributors/style/background'), true);
    Quill.register(Quill.import('attributors/style/color'), true);
    Quill.register(Quill.import('attributors/style/direction'), true);
    Quill.register(Quill.import('attributors/style/font'), true);
    Quill.register(Quill.import('attributors/style/size'), true);

    Quill.register(Quill.import('attributors/class/align'), true);
    Quill.register(Quill.import('attributors/class/background'), true);
    Quill.register(Quill.import('attributors/class/align'), true);
    Quill.register(Quill.import('attributors/class/align'), true);
    Quill.register(Quill.import('attributors/class/align'), true);
    Quill.register(Quill.import('attributors/class/align'), true);

    /*
    Force Quill to use inline styling of indent, not explicitly available
    https://github.com/quilljs/quill/issues/1274#issuecomment-303619625
    */
    const Parchment = Quill.import('parchment')
    class IndentAttributor extends Parchment.Attributor.Style {
        add (node, value) {
            if (value === 0) {
            this.remove(node)
            return true
            } else {
            return super.add(node, `${value}em`)
            }
        }
    }
    let IndentStyle = new IndentAttributor('indent', 'text-indent', {
        scope: Parchment.Scope.BLOCK,
        whitelist: ['1em', '2em', '3em', '4em', '5em', '6em', '7em', '8em', '9em']
    });
    Quill.register(IndentStyle, true);

    QUILL_EDITOR_REFS.subject = new Quill('#quill_editor_subject', {
        modules: {
            toolbar: toolbarOptions
        },
        theme: 'snow'
    });
    QUILL_EDITOR_REFS.message = new Quill('#quill_editor_message', {
        modules: {
            toolbar: toolbarOptions
        },
        theme: 'snow'
    });
}

function getQuillHTML(quill_editor) {
    // Returns the HTML version of text entered by user
    return quill_editor.root.innerHTML;
}

function setQuillHTML(quill_editor, html) {
    // Quill always takes Deltas while setting content or takes normal string in which case we loose the HTML structuring.
    // Below will allow to insert string represented by HTML into quill_editor
    quill_editor.clipboard.dangerouslyPasteHTML(html);
}

function updateNotificationInfo(location) {
    // Function to update notification description & allowed shortcodes textarea
    var notification_id = getNotificationId();
    var html = "";
    $.each(NOTIFICATIONS[notification_id]['allowed_shortcodes'], function(_, term) {
        html += `${term}\n`;
    });
    var textarea = `${location} textarea`;
    var description = `${location} .description`;
    $(textarea).html(html);                                         // Update short-codes allowed
    $(description).html(NOTIFICATIONS[notification_id]['description']); // Update Description
    $(textarea).autogrow({vertical: true, horizontal: true});
}

function getNotificationId() {
    // Function to get notification ID
    return $('#notification_choose_j2 select').find(":selected").val();
}

function isGettingEdited() {
    // Function to tell whether notification is getting created or edited
    if(location.href.includes("msg_id=")) {
        var msg_id = /msg_id=(\d+)/i.exec(location.href)[1];
        return msg_id;
    } else {
        return false;
    }
}

function gotoPageAllMessages() {
    // When user came to edit mesaage page, goback should take them to all messages page
    window.location = "/admin/notification?action=msg_existing";
}
// ##################################################################################