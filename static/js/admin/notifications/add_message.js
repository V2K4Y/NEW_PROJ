// This variables holds the data from table `eg_notifications` with notification ID as the key.
// Later it becomes useful to obtain informations like shortcodes available for currently active notifications
var NOTIFICATIONS = {};

// Holding the references to Quill Editors
var QUILL_EDITOR_REFS = {
    subject: null,
    message: null
}

// Below definitions will allow giving friendly names to the shortcodes for advanced editors like Unlayer Editor
SHORTCODES_FRIENDLY_NAME =  {
    // Audience shortcodes
    "user_name": "User Name",
    "user_phone": "User Phone",
    "user_email": "User Email",
    "company_name": "Company Name",
    "company_logo_header_url": "Company Header URL",
    "company_facebook_url": "Company Facebook URL",
    "company_twitter_url": "Company Twitter URL",
    "company_youtube_url": "Company YouTube URL",
    "company_linkedin_url": "Company LinkedIn URL",
    "company_admin_name": "Company Admin Name",
    "company_admin_email": "Company Admin Email",
    "affiliate_name": "Affiliate Name",
    "affiliate_phone": "Affiliate Phone",
    "affiliate_email": "Affiliate Email",
    // Events shortcodes
    "signup_datetime": "Signup Datetime",
    "pack_name": "Package Name",
    "pack_validity": "Package Validity Days",
    "pack_description": "Package Description",
    "pack_curr_price": "Package Current Price",
    "pack_orig_price": "Package Original Price",
    "pack_final_amount_paid": "Package Final Amount",
    "l5_test_count": "Tests Count in Package",
    "purchase_datetime": "Purchase Datetime",
    "payment_gateway_type": "Payment Gateway",
    "local_transaction_id": "Local Transaction ID",
    "payment_gateway_transaction_id": "Payment Gateway Transaction ID",
    "test_comp_exam_name": "Test Name",
    "test_comp_datetime": "Test Submit Datetime",
    "test_comp_marks_scored": "Test Marks Scored",
    "test_comp_full_marks": "Test Full Marks",
    "test_comp_time_taken": "Test Time Taken"
}

// Holds the exported HTML obtaned from page 2. This is send to server via POST request and also re-used and rendered on page 3 for user viewing.
var EXPORTED_HTML_DESIGNS = {
    html_subject: null,                 // Raw HTML of email subject
    html_message: null,                 // Raw HTML of email meessage
    json_design: null                   // Many editors prefer saving design over raw HTML. This variables comes handy in those cases.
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
                // Send json design so that it can be passed to `initializeUnlayerEditor()`
                notificationChooseNext(data['json_design']);
                // Inject content into Quill subject
                setQuillHTML(QUILL_EDITOR_REFS.subject, data['subject']);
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

function notificationChooseNext(json_design=null) {
    // Initialize Quill
    initializeQuillEditor();
    // Initialize unlayer editor
    initializeUnlayerEditor(json_design);
    // Get next page ready
    $('#notification_choose').fadeOut(function() {
        $('#notification_input').fadeIn();
        updateNotificationInfo('#notification_input_j1');
    });
}

function previewNotification() {
    if(!QUILL_EDITOR_REFS.subject.getText().trim()) {
        // Proceed only if both fields are filled completely
        alert("Subject / Message empty !");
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

    // Export subject HTML of Quill Editor
    var html_subject = QUILL_EDITOR_REFS.subject.root.innerHTML;
    // Export message HTML & design from Unlayer Editor
    unlayer.exportHtml(function(data) {
        // Get unlayer design json & html
        var json_design = data.design;
        var html_message = dynamicImageGlitchFix(data.html);
        // Save in global variable to be later re-used
        EXPORTED_HTML_DESIGNS.html_subject = html_subject;
        EXPORTED_HTML_DESIGNS.html_message = html_message;
        EXPORTED_HTML_DESIGNS.json_design = JSON.stringify(json_design);
        // Update and show the remaining part of page 3
        $('#preview_input_j1').html(parseContent(html_subject));
        $('#preview_input_j2').html(parseContent(html_message));
        $('#notification_input').fadeOut(function() {
            $('#preview_input').fadeIn();
        });
    });
}

function submitMessage() {
    data = {
        'html_subject': EXPORTED_HTML_DESIGNS.html_subject,
        'html_message': EXPORTED_HTML_DESIGNS.html_message,
        'json_design': EXPORTED_HTML_DESIGNS.json_design
    };
    var url = "/admin/notification?action=";
    if(msg_id = isGettingEdited()) {
        url += 'msg_edit';
        data['msg_id'] = msg_id;
    } else {
        url += 'msg_add';
        data['notification_id'] = getNotificationId();
    }
    $.post(url, JSON.stringify(data)).done(function() {
        window.location = '/admin/notification?action=msg_existing';
    }).fail(function() {
        alert('something went wrong');
    });
}

// ########################## GO BACK ACTIONS ######################################

function goBackchangeTemlate() {
    $('#notification_input').fadeOut(function() {
        $('#notification_choose').fadeIn();
        // Delete the Quill initialized editor (otherwise we will end up with 2 editors)
        $('.quill_container').html('<div id="quill_editor_subject"></div>');
        // Delete the Unlayer Editor (otherwise we will end up with 2 editors)
        $('#unlayer_editor_message').html('');
    });
}

function goBackEditEvent() {
    $('#preview_input').fadeOut(function() {
        $('#notification_input').fadeIn();
    });
}

// ########################## UTILITIES #############################################

function initializeQuillEditor() {
    var reverse_shortcode_friendly_mapping = {}         // Holds mapping from friendly name to shortcode. This will be useful to insert short_code.
    
    function getDropdownNames() {
        // Returns the friendly shortcode names to be inserted in toolbar. Also prepares the dictionary `reverse_shortcode_friendly_mapping`
        var allowed_shortcodes = NOTIFICATIONS[getNotificationId()]['allowed_shortcodes'];
        var dropdown_names = [];
        $.each(allowed_shortcodes, function(_, value) {
            dropdown_names.push(SHORTCODES_FRIENDLY_NAME[value]);                           // Update array that will be passed to editor
            reverse_shortcode_friendly_mapping[SHORTCODES_FRIENDLY_NAME[value]] = value;    // Update reverse mapping that will also be useful
        })
        return dropdown_names;
    }

    // Prepare toolbar options
    var toolbarOptions = [
        ['bold', 'italic', 'underline', 'strike'],        // toggled buttons
        [{ 'script': 'sub'}, { 'script': 'super' }],      // superscript/subscript
        [{ 'color': [] }, { 'background': [] }],          // dropdown with defaults from theme
        [{ 'font': [] }],
        [{'personalize': getDropdownNames()}]
    ];

    // Initialize Quill
    QUILL_EDITOR_REFS.subject = new Quill('#quill_editor_subject', {
        modules: {
            toolbar: {
                container: toolbarOptions,
                handlers: {
                    'personalize': function(name) {
                        // Handler for the personalize toolbar
                        const cursorPosition = this.quill.getSelection().index;
                        var value = `{{${reverse_shortcode_friendly_mapping[name]}}}`;
                        this.quill.insertText(cursorPosition, value);
                        this.quill.setSelection(cursorPosition + value.length);
                    }
                }
            }
        },
        theme: 'snow'
    });

    // Injext style into for the added toolbar
    $.each($('.ql-personalize .ql-picker-item'), function(_, node) {
        node.textContent = node.dataset.value;
    });
    $('.ql-personalize .ql-picker-label').html('Personalize' + $('.ql-personalize .ql-picker-label').html());
    // Little more styling for perfect alignment
    $('.ql-personalize .ql-picker-label').css({'padding-right': '18px', 'padding-top': '3px'});
    $('.ql-personalize .ql-picker-options').css({
        'max-height': '500px',
        'overflow': 'hidden auto',
        'text-align': 'left'
    });
}

function initializeUnlayerEditor(json_design=null) {
    function getUnlayerMergeTags() {
        var merge_tags = [];
        var allowed_shortcodes = NOTIFICATIONS[getNotificationId()]['allowed_shortcodes'];
        $.each(allowed_shortcodes, function(_, value) {
            merge_tags.push({name: SHORTCODES_FRIENDLY_NAME[value], value: `{{${value}}}`})
        })
        return merge_tags;
    }
    var init_config = {
        id: 'unlayer_editor_message',
        projectId: 2494,
        displayMode: 'email',
        mergeTags: getUnlayerMergeTags()
    };
    if(!json_design) {
        // If design json was not passed explicitly load the default template. This has pre-built elements so that user doesn't start from scratch.
        init_config['templateId'] = "6793";
    }
    // Initialize editor
    unlayer.init(init_config);
    if(json_design) {
        // Load json design after initialization, if design passed
        unlayer.loadDesign(JSON.parse(json_design));
    }
    // Adding event listeneer to resize iFrame after its contents are loaded.
    // As per the docs the container has a minimum width of 1024px and minimum height of 700px
    unlayer.addEventListener('design:loaded', function(data) {
        $('#unlayer_editor_message iframe').height("800px");
    });
}

function setQuillHTML(quill_editor, html) {
    // Quill always takes Deltas while setting content or takes normal string in which case we loose the HTML structuring.
    // Below will allow to insert string represented by HTML into quill_editor
    quill_editor.clipboard.dangerouslyPasteHTML(html);
}

function dynamicImageGlitchFix(html) {
    // The react framework of unlayer automatically attaches the dimension on the "img" tag at the time of editing
    // But because the real dimension of image will not be known as it would be dynamically picked by client's domain,
    // we need to remove the dimensions that was automatically set by unlayer and make it a generalized one
    var reg = /<img([\w\W]+\{\{company_logo_header_url\}\}[\w\W]+?)>/gm                             // regex to match the known shortcode of header url img tag
    var replacer = `<img align="center" src="{{company_logo_header_url}}" style="max-width: 100%;"` // replace with known versatile html
    return html.replace(reg, replacer);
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
    // Function to get currently choosen notification ID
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
    // When user came to edit message page, goback should take them to all messages page
    window.location = "/admin/notification?action=msg_existing";
}
// ##################################################################################