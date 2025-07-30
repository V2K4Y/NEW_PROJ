// This letiables holds the data from table `eg_notifications` with notification ID as the key.
// Later it becomes useful to obtain informations like shortcodes available for currently active notifications
let NOTIFICATIONS = {};
let SHORT_CODES;
let NOTIFICATION_MSG_ID;
let NOTIFICATION_MAIN_ID;

// Holding the references to Quill Editors
let QUILL_EDITOR_REFS = {
    subject: null,
    message: null
}

window.onload = init();

function init() {
    if(!WHITELABEL_PRIVILEDGE_CLIENT) {
        $("#add_msg").hide();
        $("#ext_msg").show();
        notification_init();
    }
    else {
        admin_init();
    }
}
// Below definitions will allow giving friendly names to the shortcodes for advanced editors like Unlayer Editor
SHORTCODES_FRIENDLY_NAME =  {
    // Audience shortcodes
    "user_name": "User Name",
    "user_phone": "User Phone",
    "user_email": "User Email",
    "company_name": "Company Name",
    "company_email": "Company Email",
    "company_logo_header_url": "Company Header URL",
    "company_website_url": "Company Website URL",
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
    "user_password": "User Password",               // "user_password" is the unhashed password that is accessible only ones during user creation
    "user_otp": "User OTP",
    "signup_datetime": "Signup Datetime",
    "pack_name": "Package Name",
    "pack_validity": "Package Validity Days",
    "pack_description": "Package Description",
    "pack_curr_price": "Package Current Price",
    "pack_orig_price": "Package Original Price",
    "pack_final_amount_paid": "Package Final Amount",
    "pack_client_earning": "Client Earning",
    "l5_test_count": "Tests Count in Package",
    "product_type": "Product Type",
    "purchase_datetime": "Purchase Datetime",
    "payment_gateway_type": "Payment Gateway",
    "local_transaction_id": "Local Transaction ID",
    "payment_gateway_transaction_id": "Payment Gateway Transaction ID",
    "test_comp_exam_name": "Test Name",
    "test_comp_datetime": "Test Submit Datetime",
    "test_comp_marks_scored": "Test Marks Scored",
    "test_comp_full_marks": "Test Full Marks",
    "test_comp_time_taken": "Test Time Taken",
    "company_exams_count": "Exams Count",
    "company_tests_count": "Tests Count",
    "generic_mail_subject": "Generic Mail Subject",
    "generic_mail_body": "Generic Mail Body"
}

// Holds the exported HTML obtaned from page 2. This is send to server via POST request and also re-used and rendered on page 3 for user viewing.
let EXPORTED_HTML_DESIGNS = {
    html_subject: null,                 // Raw HTML of email subject
    html_message: null,                 // Raw HTML of email meessage
    json_design: null                   // Many editors prefer saving design over raw HTML. This letiables comes handy in those cases.
}

function admin_init() {
    let url = `/admin/notification?action=api_get_notifications`;
    $.getJSON(url, function(resp) {
        updateEventDropdown(resp.result.data);
        // Control can come here in 2 cases. During ADD / EDIT
        // When its getting edited, there will be an action parameter msg_id=${primary_key}
        if(msg_id = isGettingEdited()) {
            // CASE EDIT
            url = `/admin/notification?action=api_get_msg_by_id&msg_id=${msg_id}`;
            $.getJSON(url, function(resp) {
                data = resp.result.data;
                let select_html = `<option value=${data['notification_id']} selected></option>`;    // Option name doesn't matters as the ID will be used internally.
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
    let html = "";
    let added_event = new Set();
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
    let choosen_event = $('#notification_choose_j1 select').find(":selected").val();
    let html = "";
    let added_audience = new Set();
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
    });
}

function previewNotification() {
    if(!QUILL_EDITOR_REFS.subject.getText().trim()) {
        // Proceed only if both fields are filled completely
        generateAlert(false, "Subject / Message empty !");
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
            let replace_short_code = `<button>var &rArr; ${match[2]}</button>`;
            if(!WHITELABEL_PRIVILEDGE_CLIENT) {
                if (!JSON.parse(SHORT_CODES).includes(match[2])) {
                    // If the key doesn't match the allowed ones, don't replace with our short_code
                    replace_short_code = match[0];
                }
            }
            else{
                if(!NOTIFICATIONS[notification_id]['allowed_shortcodes'].includes(match[2])) {
                    // If the key doesn't match the allowed ones, don't replace with our short_code
                    replace_short_code = match[0];
                }
            }
            let updated_string   = original_string.slice(0, match['index']) + replace_short_code;
            let end_pos = match['index']+match[0].length;
            let remaining_string = original_string.slice(end_pos);
            return [updated_string, remaining_string];
        }
        // ######################################################
        let regex = /({{(\w+)}})/;
        let notification_id = getNotificationId();
        let parsed_content = "";
        // ######################################################
        while(true) {
            let curr_match = regex.exec(message_content);
            if(!curr_match) {
                // Can happen that remainig part of the string has no regex. Hence without below, it would get chopped off.
                parsed_content += message_content;
                break;
            }
            let result = replaceRegex(curr_match, message_content);
            parsed_content += result[0];        // Take the replaced string
            message_content = result[1];        // Parse the remaining part of the string
        }
        return parsed_content;
    }

    // Export subject HTML of Quill Editor
    let html_subject = QUILL_EDITOR_REFS.subject.root.innerHTML;
    // Export message HTML & design from Unlayer Editor
    unlayer.exportHtml(function(data) {
        // Get unlayer design json & html
        let json_design = data.design;
        let html_message = dynamicImageGlitchFix(data.html);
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
    let data = {
        'html_subject': EXPORTED_HTML_DESIGNS.html_subject,
        'html_message': EXPORTED_HTML_DESIGNS.html_message,
        'json_design': EXPORTED_HTML_DESIGNS.json_design,
        "notification_id": NOTIFICATION_MAIN_ID
    };
    let url;
    if(!WHITELABEL_PRIVILEDGE_CLIENT) {
        url = "/wl_admin/customize_website/customize_web_pages?action=api_email_msg_edit";
    }
    else{
        url = "/admin/notification?action=";
        if(msg_id = isGettingEdited()) {
            url += 'msg_edit';
            data['msg_id'] = msg_id;
        } else {
            url += 'msg_add';
            data['notification_id'] = getNotificationId();
        }
    }
    $.post(url, JSON.stringify(data)).done(function() {
        if(!WHITELABEL_PRIVILEDGE_CLIENT) {
            window.location = '/wl_admin/customize_website/customize_web_pages?action=render_email_template';
        }
        else{ 
            window.location = '/admin/notification?action=msg_existing';
        }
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
    let reverse_shortcode_friendly_mapping = {}         // Holds mapping from friendly name to shortcode. This will be useful to insert short_code.
    
    function getDropdownNames() {
        // Returns the friendly shortcode names to be inserted in toolbar. Also prepares the dictionary `reverse_shortcode_friendly_mapping`
        let allowed_shortcodes;
        if(!WHITELABEL_PRIVILEDGE_CLIENT) {
            allowed_shortcodes = JSON.parse(SHORT_CODES);
        }
        else{
            allowed_shortcodes = NOTIFICATIONS[getNotificationId()]['allowed_shortcodes'];
        }
        let dropdown_names = [];
        $.each(allowed_shortcodes, function(_, value) {
            dropdown_names.push(SHORTCODES_FRIENDLY_NAME[value]);                           // Update array that will be passed to editor
            reverse_shortcode_friendly_mapping[SHORTCODES_FRIENDLY_NAME[value]] = value;    // Update reverse mapping that will also be useful
        })
        return dropdown_names;
    }

    // Prepare toolbar options
    let toolbarOptions = [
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
                        let value = `{{${reverse_shortcode_friendly_mapping[name]}}}`;
                        navigator.clipboard.writeText(value).then(() => {
                            generateAlert(true, `Copied to clipboard!`)
                        }).catch(err => {
                            generateAlert(false, "Something went wrong." );
                        });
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
    $('.ql-personalize .ql-picker-label').html('Short Codes' + $('.ql-personalize .ql-picker-label').html());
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
        let merge_tags = [], allowed_shortcodes;
        if(!WHITELABEL_PRIVILEDGE_CLIENT) {
            allowed_shortcodes = JSON.parse(SHORT_CODES);
        }
        else{
            allowed_shortcodes = NOTIFICATIONS[getNotificationId()]['allowed_shortcodes'];
        }
        $.each(allowed_shortcodes, function(_, value) {
            merge_tags.push({name: SHORTCODES_FRIENDLY_NAME[value], value: `{{${value}}}`})
        })
        return merge_tags;
    }
    let init_config = {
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
    // TEMP: visually blur/hide iframe bottom (branding usually appears there)
    const iframeContainer = document.getElementById('unlayer_editor_message');
    iframeContainer.style.overflow = 'hidden';
    iframeContainer.style.height = '750px'; // trim height to hide bottom branding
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
    let reg = /<img([\w\W]+\{\{company_logo_header_url\}\}[\w\W]+?)>/gm                             // regex to match the known shortcode of header url img tag
    let replacer = `<img align="center" src="{{company_logo_header_url}}" style="max-width: 100%;"` // replace with known versatile html
    return html.replace(reg, replacer);
}

function getNotificationId() {
    // Function to get currently choosen notification ID
    return $('#notification_choose_j2 select').find(":selected").val();
}

function isGettingEdited() {
    // Function to tell whether notification is getting created or edited
    if(location.href.includes("msg_id=")) {
        let msg_id = /msg_id=(\d+)/i.exec(location.href)[1];
        return msg_id;
    } else {
        return false;
    }
}

function gotoPageAllMessages() {
    // Goback should take them to all messages page
    if(!WHITELABEL_PRIVILEDGE_CLIENT) {
        window.location = '/wl_admin/customize_website/customize_web_pages?action=render_email_template';
    }
    else{ 
        window.location = '/admin/notification?action=msg_existing';
    }
}

function notification_init() {
    let url = '/wl_admin/customize_website/customize_web_pages?action=api_get_existing_messages';
    $.getJSON(url, function (resp) {
        if (!resp.result || !resp.result.data) {
            console.error("Invalid response format. Missing result.data");
            return;
        }
        $('#customize_homepage').parent().parent().parent().parent().parent().addClass('open');
        $(`#render_email_template`).addClass('active');
        let message_template_data = parseJSONResponseIntoMessageGroups(resp);
        renderMessage(message_template_data);  // Render singles
        if (!$('#existing_messages').html().trim()) {
            let html = `No message exists. `
            $('#existing_messages').html(html);
        }
        $('#existing_messages').fadeIn();
    });
}


function parseJSONResponseIntoMessageGroups(resp) {
    // When JSON response is received, this creates a group of messages that are single
    let groups = {};
    $.each(resp.result.data, function (_, node) {
        let hash = node[1] + node[2];
        if (hash in groups) { 
            groups[hash].push(node); 
        } else { 
            groups[hash] = [node]; 
        }
    });
    let grp_single = []
    $.each(groups, function (_, grp) {
         grp_single.push(grp[0]);
        
    })
    return grp_single;
}

function renderMessage(grp_single) {
    // Showing Mesages Template
    let html = "";
    $.each(grp_single, function (idx, node) {
        try {
            html += `
            <tr>
                <td>${idx + 1}</td>
                <td>${JSON.parse(node[9])[1]}</td>
                <td>${JSON.parse(node[9])[0]}</td>
                <td>${node[3]}</td>
                <td>${showFormattedDate(node[4])}</td>
                <td style="white-space: nowrap">
                    <button type="button" class="btn btn-success" data-toggle = "tooltip" data-placement = "top" title = "Edit Email Template" onClick='editMsg(${node[0]}, ${JSON.stringify(node[8])}, ${node[6]})'><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-pencil-square" viewBox="0 0 16 16">
                    <path d="M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z"/>
                    <path fill-rule="evenodd" d="M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z"/>
                    </svg></button>
                
                    <button type="button" class="btn btn-primary" data-toggle = "tooltip" data-placement = "top" title = "Mail Check" onclick="testMsg(${node[0]})"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-envelope-arrow-up-fill" viewBox="0 0 16 16">
                    <path d="M.05 3.555A2 2 0 0 1 2 2h12a2 2 0 0 1 1.95 1.555L8 8.414zM0 4.697v7.104l5.803-3.558zm.192 8.159 6.57-4.027L8 9.586l1.239-.757.367.225A4.49 4.49 0 0 0 8 12.5c0 .526.09 1.03.256 1.5H2a2 2 0 0 1-1.808-1.144M16 4.697v4.974A4.5 4.5 0 0 0 12.5 8a4.5 4.5 0 0 0-1.965.45l-.338-.207z"/>
                <path d="M12.5 16a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7m.354-5.354 1.25 1.25a.5.5 0 0 1-.708.708L13 12.207V14a.5.5 0 0 1-1 0v-1.717l-.28.305a.5.5 0 0 1-.737-.676l1.149-1.25a.5.5 0 0 1 .722-.016"/>
                </svg></button>
                </td>
                <td><input type="checkbox" name="${node[1] +" "+ node[2]}" onclick="enableMsg(${node[0]}, this)" ${node[5] === true ? "checked" : ""} ${node[5] === null ? "checked disabled" : ""}></td>
            </tr>`;
        }
        catch (error) {
            // Handle any error
            console.log("error while rendering message: ", error);
        }
    });
    if (html) {
        html = `
            <table border="1"  style="width: 96%;  margin-top:2%;margin-left:2%;margin-bottom:2%">
                <tr style="background-color: #f2f4f7; pading:20px 10px">
                    <th style="text-align: center; width: 3.5%;padding:20px 10px">#</th>
                    <th style="text-align: center; width: 15%;padding:20px 10px">Event</th>
                    <th style="text-align: center; width: 30%;padding:20px 10px">Description</th>
                    <th style="text-align: center; width: 24%;padding:20px 10px">Subject</th>
                    <th style="text-align: center; width: 15%;padding:20px 10px">Last Updated Date</th>
                    <th style="text-align: center; width: 8%;padding:20px 10px">Action</th>
                    <th style="text-align: center; width: 2.5%padding:20px 10px;">Enabled</th>
                </tr>
                ${html}
            </table>`;
        $('#existing_messages').append(html);
    }
}

function showFormattedDate(date) {
    let options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour12: true, hour: 'numeric', minute: 'numeric' };
    return new Date(date + " UTC").toLocaleDateString("en-US", options);
}

// Email Template test for client
function testMsg(msg_id) {
    if (confirm("Are you sure ?")) {
        let url = `/wl_admin/customize_website/customize_web_pages?action=api_test_msg_by_id&msg_id=${msg_id}`;
        $.post(url, function() {
            generateAlert(true, "Mail has been sent successfully to your registered email address !");
        });
    }
}

function enableMsg(msg_id, checkbox) {
    let isChecked = checkbox.checked;
    let actionText = isChecked ? "enable" : "disable";
    let confirm_message = "Once disabled, the default template will be sent to your users."

    let message_visiblity = "";
    if (isChecked) {
        message_visiblity = `&enable_condition=${isChecked}`;
        confirm_message = "Once enabled, the template you modified will be sent to your users."
    }

    if (confirm(`Are you sure you want to ${actionText} this message?\n${confirm_message}`)) {
        let url = `/wl_admin/customize_website/customize_web_pages?action=api_enable_msg_by_id&msg_id=${msg_id}${message_visiblity}`;
        $.post(url).done((response) => {
            if (response.status) {
                generateAlert(true, `Your template has been ${actionText}d.`);
            } else {
                generateAlert(false, "Something went wrong.");
            }
        }).fail(() => {
            generateAlert(false, "Something went wrong.");
        });
    } else {
        // Revert to previous state
        checkbox.checked = !isChecked;
    }
}

function editMsg(msg_id, short_code, notification_id) {
    //global letiable set
    SHORT_CODES = short_code
    NOTIFICATION_MAIN_ID = notification_id
    NOTIFICATION_MSG_ID = msg_id

    $("#add_msg").show();
    $("#ext_msg").hide();
    url = `/wl_admin/customize_website/customize_web_pages?action=api_get_msg_by_id&msg_id=${msg_id}`;
    $.getJSON(url, function (resp) {
        let data = resp.result.data;
        let select_html = `<option value=${data['notification_id']} selected></option>`;    // Option name doesn't matters as the ID will be used internally.
        $('#notification_input_j4 button:eq(0)').attr("onclick", "gotoPageAllMessages()");  // Change back button onclick to take back the user from where it came
        $('#notification_choose_j2 select').html(select_html);                              // Select the correct notification ID for notificationChooseNext() to work properly
        // Send json design so that it can be passed to `initializeUnlayerEditor()`
        $(".restore_data").append(`
        <button class="btn btn-danger" style="float: inline-end; margin:1vw" type="button" onclick="deleteMsg(${msg_id})">Restore Data</button>`)
        notificationChooseNext(data['json_design']);
        // Inject content into Quill subject
        setQuillHTML(QUILL_EDITOR_REFS.subject, data['subject']);
    });
}

function deleteMsg(msg_id) {
    if (confirm("Are you sure ?")) {
        let url = `/wl_admin/customize_website/customize_web_pages?action=api_del_msg_by_id&msg_id=${msg_id}`;
        $.post(url).done((response) => {
            if (response.status) {
                location.reload(); 
            } else {
                generateAlert(false, "Something went wrong.");
            }
        }).fail(() => {
            generateAlert(false, "Something went wrong.");
        });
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
// ##################################################################################