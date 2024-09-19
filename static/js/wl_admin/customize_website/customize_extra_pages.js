"use strict";

window.onload = init;
let IFRAME_HEIGHT_ADJUSTER_INTERVAL = null;


function init() {
        // Update existing data
    let url = "/wl_admin/customize_website/customize_extra_pages?action=get_meta_values";
    $.get(url, function (resp) {
        if (resp.status) {
            updateCardData(resp, 'card_contact_us', 'contact_us');
            updateCardData(resp, 'card_about_us', 'about_us');
            updateCardData(resp, 'card_privacy_policy', 'privacy_policy');
            updateCardData(resp, 'card_terms_and_conditions', 'terms_and_conditions');
            updateCardData(resp, 'card_disclaimer', 'disclaimer');
            updateCardData(resp, 'card_refund_policy', 'refund_policy');
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        generateAlert(false, "Server side error");
    });
    $('[data-toggle="tooltip"]').tooltip();
    adjustIframeHeight('card_contact_us');
}
// Implement graperjs editor
const grapejsEditorContainers = document.querySelectorAll('.grapejs_editor');
let gJeditor;
grapejsEditorContainers.forEach(container => {
    const editorId = container.id;
    gJeditor = grapesjs.init({
        // Indicate where to init the editor. You can also pass an HTMLElement
        container: `#${editorId}`,
        // Get the content for the canvas directly from the element
        // As an alternative we could use: `components: '<h1>Hello World Component!</h1>'`,
        fromElement: true,
        // Size of the editor
        height: '100vh',
        width: 'auto',
        // Disable the storage manager for the moment
        storageManager: false,
        styleManager: {
            // These styles appendTo: '#style-manager-container'.
            sectors: [
                {
                    name: 'Dimension',
                    open: false,
                    buildProps: ['width', 'height', 'margin']
                },
                {
                    name: 'Typography',
                    open: false,
                    buildProps: ['font-size', 'font-weight', 'font-family', 'color', 'text-align', 'background', 'vertical-align']
                },
                {
                    name: 'Decorations',
                    open: false,
                    buildProps: ['background-color', 'border-radius', 'border', 'opacity'],
                },
                {
                    name: 'Flex',
                    open: false,
                    buildProps: ['display', 'flex-direction', 'justify-content', 'align-items', 'flex-grow'],
                }
            ]
        },
        plugins: ["gjs-blocks-basic", "grapesjs-custom-code"],
        pluginsOpts: {
            "gjs-blocks-basic": {
                category: 'Basic Components',
            },
            "grapesjs-custom-code": {
                category: 'Basic Components',
            }
        }
    });

    container.grapesEditor = gJeditor;
    gJeditor.Panels.getButton('views', 'open-blocks').set('active', true);
    gJeditor.Panels.addButton('options', {
        id: 'delete_button',
        className: 'fa fa-trash',
        command: function(gJeditor) {
            removeEditorComponents(gJeditor);
        },
        attributes: {
            'data-tooltip-pos': 'bottom',
            'data-tooltip': 'Remove All Components'
        },
        active: false
    });
    // Add undo/redo buttons
    gJeditor.Panels.addButton("options", [
        {
            id: "undo_button",
            className: "fa fa-undo icon-undo",
            command: function (editor, sender) {
                editor.UndoManager.undo(1);
                sender.set("active", 0);
            },
            attributes: {
                'data-tooltip-pos': 'bottom',
                'data-tooltip': 'Undo'
            },
        },
        {
            id: "redo_button",
            className: "fa fa-repeat icon-redo",
            command: function (editor, sender) {
                editor.UndoManager.redo(1);
                sender.set("active", 0);
            },
            attributes: {
                'data-tooltip-pos': 'bottom',
                'data-tooltip': 'Redo'
            },
        },
    ]);

    // Event listener for showing save button on updating components.
    gJeditor.on('component:update', (model) => {
        showHideSaveButton(true);
    });
    // Event for copy components
    gJeditor.on('component:clone', (model) => {
        showHideSaveButton(true);
    })
    // Event listener for showing save button on dragging the components onto the canvas.
    gJeditor.on('block:drag:stop', () => {
        showHideSaveButton(true);
    });
});

function removeEditorComponents(gJeditor) {
    showHideSaveButton(true);
    gJeditor.selectRemove(gJeditor.getSelected());
    gJeditor.setComponents([]);
}

function showHideSaveButton(show) {
    // Show - Hide save button
    $('#v2_ui_save_icon').css({'display': show ? '' : 'none'});
    if (show) {
        $('input[name="customization_template_id"]:not(:checked)').parent().attr('disabled', 'disabled').tooltip();
    } else {
        $('input[name="customization_template_id"]:not(:checked)').parent().removeAttr('disabled').tooltip('disable');
    }
}

function adjustIframeHeight(template_id) {
    let card_handle = $(`#${template_id}`);
    let grapejs_editor_data_html = card_handle.find('.grapejs_editor')[0].grapesEditor.getComponents();
    let active_editor_id = grapejs_editor_data_html.em.attrsOrig.id;
    const editor_iframe_node = document.querySelector(`#${active_editor_id} iframe`);
    if (IFRAME_HEIGHT_ADJUSTER_INTERVAL) {
        clearInterval(IFRAME_HEIGHT_ADJUSTER_INTERVAL);
        IFRAME_HEIGHT_ADJUSTER_INTERVAL = null;
    }
    IFRAME_HEIGHT_ADJUSTER_INTERVAL = setInterval(() => {
        const total_content_height = editor_iframe_node.contentWindow.document.body.offsetHeight + 40;
        document.querySelector(`#${active_editor_id} .gjs-editor`).style.minHeight = total_content_height + 'px';
        document.querySelector("main div.container-fluid").style.minHeight = total_content_height + $('#template_btn_grp').height() + $('.radio_btn_container').height() + 55 + 'px';
    }, 1000);
}

function toggleTemplate(event, templateId) {
    showHideSaveButton(false);
    // Remove active class from all tabs
    let tabs = document.getElementsByClassName("customizations_tab");
    for (let i = 0; i < tabs.length; i++) {
        let card_handle = $(`#${tabs[i].getAttribute('data-toggle')}`);
        let grapejs_editor_data_html = card_handle.find('.grapejs_editor')[0].grapesEditor.getComponents();
        let active_editor_id = grapejs_editor_data_html.em.attrsOrig.id;
        if (tabs[i].classList.contains("active")) {
            // Reset min height
            document.querySelector("main div.container-fluid").style.minHeight = 'initial';
            document.querySelector(`#${active_editor_id} .gjs-editor`).style.minHeight = 'initial';
        }
        tabs[i].classList.remove("active");
    }

    // Remove active class from all tab contents
    let contents = document.getElementsByClassName("tab_content");
    for (let i = 0; i < contents.length; i++) {
        contents[i].classList.remove("active");
    }
    let current_element = event.currentTarget;
    // Show the corresponding tab content
    let content = document.getElementById(templateId);
    content.classList.add("active");
    setTimeout(() => {
        current_element.classList.add("active")
    });
    adjustIframeHeight(templateId);
}

function toggleInputFields(type, card_id) {
    const html_input = document.getElementById(card_id).querySelector('.html_input');
    const url_input = document.getElementById(card_id).querySelector('.url_input');
    if (type === 'html') {
        html_input.classList.remove('hidden');
        url_input.classList.add('hidden');
    } else if (type === 'url') {
        html_input.classList.add('hidden');
        url_input.classList.remove('hidden');
        let url_input_element = url_input.getElementsByTagName('input')[0];
        url_input_element.focus();
        // Add an event listener for the change event
        url_input_element.addEventListener('input', function() {
            showHideSaveButton(true);
        });
    }
}

// Set the first tab as active by default
document.addEventListener("DOMContentLoaded", function() {
    document.getElementById("template_1_btn").classList.add("active");
    document.getElementById("card_contact_us").classList.add("active");
    document.getElementById('template_1_btn').querySelector('input').checked = true;
});

function submitForm() {
    let object_id = $('#template_btn_grp .btn.active').data().toggle;
    let page_type = object_id.substring(5);
    let card_handle = $(`#${object_id}`);
    let grapejs_editor_data_html = card_handle.find('.grapejs_editor')[0].grapesEditor.getComponents();
    let grapejs_editor_data_css = card_handle.find('.grapejs_editor')[0].grapesEditor.getCss();
    // Remove double quotes from the CSS string
    grapejs_editor_data_css = grapejs_editor_data_css.replace(/"/g, "");
    let data = {
        comps: grapejs_editor_data_html,
        style: grapejs_editor_data_css
    }
    data = JSON.stringify(data);
    let value_radio_button = card_handle.find('input[type="radio"]:checked').val();
    if (!value_radio_button) {
        alert(`Please select radio button value for ${page_type}!`)
        return;
    }
    let input_text_value = card_handle.find('input[type="text"]').val();
    if (data === '' && input_text_value === '') {
        alert(`No ${value_radio_button} data provided for ${page_type}!`);
        return;
    }
    if (value_radio_button === 'url') {
        input_text_value = input_text_value.replace(/<[^>]*>/g, '');
        if (!isURLValid(input_text_value)) {
            alert(`Invalid URL for ${page_type}!`);
            return;
        }
        data = input_text_value;
    }

    let url = "/wl_admin/customize_website/customize_extra_pages"
    let request_ds = {
        'page_type': page_type,
        'page_data': data,
        'radio_button_value': value_radio_button
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            generateAlert(true, "Updated successfully")
            showHideSaveButton(false);
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    })
}


/********************* UTILITY FUNCTIONS *************************/

function updateCardData(api_response, card_id, page_type) {
    /*
        • card_id - This argument is the holds the ID value of the card and is used to reference the card to update its elements
        • page_type - This argument is used to access the data inside "api_response". It represents the name of key in object.
    */
    if (page_type in api_response.result.data) {
        let data_handle = api_response.result.data[page_type]
        /*
        We are checking the URL in 2 ways:
            1. Either it should be an absolute match
            2. If the first one fails, then we match the presence of URL as well as hostname. This is for cases when an old URL might exist in absolute form and full relative match will fail.
        */
        if (data_handle['current_url'] == data_handle['official_rurl'] || (data_handle['current_url'].includes(data_handle['official_rurl']) && getHostFromURL(data_handle['current_url']) == location.hostname)) {
            let media_location_id = parseInt($('#client_id').text()) + 251994;
            let url = `/static/media/wl_client/${media_location_id}/custom_html_pages/${data_handle['current_url']}.json`;
            $.get(url, function(resp) {
                $(`#${card_id}`).find('.grapejs_editor')[0].grapesEditor.setComponents(resp.comps);
                $(`#${card_id}`).find('.grapejs_editor')[0].grapesEditor.setStyle(resp.style);
            }).fail(function() {
                let url = `/static/media/wl_client/${media_location_id}/custom_html_pages/${data_handle['current_url']}.html`;
                $.get(url, function(resp) {
                    $(`#${card_id}`).find('.grapejs_editor')[0].grapesEditor.setComponents(resp);
                }).fail(function() {
                    console.log("Something went wrong");
                });
                console.log("Something went wrong");
            });
            $(`#${card_id} input[type="radio"][value="html"]`).prop("checked",true).click();
        } else {
            $(`#${card_id} input[type="radio"][value="url"]`).prop("checked",true).click();
            $(`#${card_id} .url_input input`).val(data_handle['current_url']).click();
        }
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
    } else {
        $('.egAlertTop div').addClass('alert-danger');
    }
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function getHostFromURL(url) {
    try {
        return (new URL(url)).hostname
    }
    catch(err) {
        return "";
    }
}

function isURLValid(value) {
    return /^(?:(?:(?:https?|ftp):)?\/\/)(?:\S+(?::\S*)?@)?(?:(?!(?:10|127)(?:\.\d{1,3}){3})(?!(?:169\.254|192\.168)(?:\.\d{1,3}){2})(?!172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?:[1-9]\d?|1\d\d|2[01]\d|22[0-3])(?:\.(?:1?\d{1,2}|2[0-4]\d|25[0-5])){2}(?:\.(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-4]))|(?:(?:[a-z\u00a1-\uffff0-9]-*)*[a-z\u00a1-\uffff0-9]+)(?:\.(?:[a-z\u00a1-\uffff0-9]-*)*[a-z\u00a1-\uffff0-9]+)*(?:\.(?:[a-z\u00a1-\uffff]{2,})))(?::\d{2,5})?(?:[/?#]\S*)?$/i.test(value);
}