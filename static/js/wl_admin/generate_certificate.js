let FIELDS = [];
let CURRENT_FIELD = null;
let IS_DRAWING = false;
let CURRENT_RECT = null;
const CANVAS = document.getElementById('certificate_canvas');
const CTX = CANVAS.getContext('2d');
const TEMPLATE_IMAGE = new Image();
TEMPLATE_IMAGE.crossOrigin = "anonymous";
loadCertificate()

TEMPLATE_IMAGE.onload = function () {
    CTX.drawImage(TEMPLATE_IMAGE, 0, 0, CANVAS.width, CANVAS.height);
};

function getScaleFactor() {
    return {
        x: CANVAS.clientWidth / CANVAS.width,
        y: CANVAS.clientHeight / CANVAS.height
    };
}

CANVAS.addEventListener('mousedown', function (event) {
    const scale_factor = getScaleFactor();
    const rect = CANVAS.getBoundingClientRect();
    const x = (event.clientX - rect.left) / scale_factor.x;
    const y = (event.clientY - rect.top) / scale_factor.y;
    CURRENT_FIELD = {
        start: { x, y },
        end: null,
        text: '',
        font: 'Arial',
        font_size: 30
    };
    IS_DRAWING = true;
});

CANVAS.addEventListener('mousemove', function (event) {
    function drawReactangleWhileCursorMove() {
        if (CURRENT_RECT && CURRENT_FIELD && CURRENT_FIELD.start) {
            const startX = CURRENT_FIELD.start.x;
            const startY = CURRENT_FIELD.start.y;
            const endX = CURRENT_RECT.x;
            const endY = CURRENT_RECT.y;
            CTX.strokeStyle = '#0000FF';
            CTX.lineWidth = 2;
            CTX.strokeRect(startX, startY, endX - startX, endY - startY);
        }
    }
    if (IS_DRAWING) {
        const scale_factor = getScaleFactor();
        const rect = CANVAS.getBoundingClientRect();
        const x = (event.clientX - rect.left) / scale_factor.x;
        const y = (event.clientY - rect.top) / scale_factor.y;
        CURRENT_RECT = { x, y };
        drawAll()
        drawReactangleWhileCursorMove();
    }
});

CANVAS.addEventListener('mouseup', function (event) {
    if (IS_DRAWING) {
        const scale_factor = getScaleFactor();
        const rect = CANVAS.getBoundingClientRect();
        const x = (event.clientX - rect.left) / scale_factor.x;
        const y = (event.clientY - rect.top) / scale_factor.y;
        if($('#certificate_name_form').css('display') === 'none') {
            $('#certificate_name_form').show();
        }
        CURRENT_FIELD.end = { x, y };
        if (!(CURRENT_FIELD.end.x === CURRENT_FIELD.start.x && CURRENT_FIELD.end.y === CURRENT_FIELD.start.y)) {
            FIELDS.push(CURRENT_FIELD);
            addFieldInput(CURRENT_FIELD, FIELDS.length - 1);
            if ($('.form-design').css('display') === 'none') {
                $('.form-design').show();
            }
            window.scroll({
                top: document.body.scrollHeight,
                left: 0,
                behavior: 'smooth'
            });
            showHideSaveButton()
        }
        drawAll(); 
        IS_DRAWING = false;
        CURRENT_FIELD = null;
    }
});

function showHideSaveButton(params) {
    if ($('#save_structure_btn').css('display') === 'none') {
        $('#save_structure_btn, #bottom_help_text').show();
    }
    if ($('#download_btn').css('display') !== 'none') {
        $('#download_btn').hide();
    }
}

// Event listener for image upload input
document.getElementById('upload_image').addEventListener('change', handleImageUpload);

// Function to handle image upload
function handleImageUpload(e) {
    $('#ajax_loader').show();
    $('#templates_section').hide();
    const file = e.target.files[0];
    const reader = new FileReader();

    reader.onload = function (event) {
        TEMPLATE_IMAGE.onload = function () {
            CANVAS.width = TEMPLATE_IMAGE.width;
            CANVAS.height = TEMPLATE_IMAGE.height;
            CTX.drawImage(TEMPLATE_IMAGE, 0, 0);
        };
        TEMPLATE_IMAGE.src = event.target.result;
        FIELDS = [];
        let inputs = document.querySelectorAll('input');
        let selects = document.getElementsByTagName('select');
        // Loop through each input element and remove the event listener
        for (let i = 0; i < inputs.length; i++) {
            inputs[i].removeEventListener('input', function (event) {
                drawAll();
                document.getElementById('download_btn').style.display = 'block';
            });
        }
        for (let i = 0; i < selects.length; i++) {
            selects[i].removeEventListener('change', function (event) {
                drawAll();
                document.getElementById('download_btn').style.display = 'block';
            });
        }
        $('#back_btn').show();
        if ($('#certificate_canvas').css('pointers-event') === 'none') {
            $('#certificate_canvas').css('pointers-event', 'default');
        }
        $('.form-design').hide();
        if ($('#field_inputs').children().length > 0) {
            $('#field_inputs').html($('#header'));
        }
        if ($('#download_btn').css('display') !== 'none') {
            $('#download_btn').hide();
        }
        if ($('#bottom_help_text').css('display') !== 'none') {
            $('#bottom_help_text').hide();
        }
        $('#certficate_reference_button').parent().hide();
        $('#save_structure_btn').html('<i class="fa fa-save" aria-hidden="true"></i> Save Certificate').addClass('btn-primary').hide();
        $('#save_structure_btn').attr('onclick', 'saveFieldStructure()');
        $('#certificate_canvas_area').show();
        $("#delete_certificate_icon").hide();
        $('[name="certificate_name"]').val('').prop('disabled', false);
        $('#certificate_name_edit_icon').hide();
        $('[name="certificate_name"]').parent().parent().find('label').text("Enter Certificate Name");
        if($('#certificate_name_form').css('display') !== 'none') {
            $('#certificate_name_form').hide();
        }
        $('#certificate_editing_or_generating_section').show();
        $('#ajax_loader').hide();
    };

    reader.readAsDataURL(file);
}

function addFieldInput(field, index) {
    function addFontOptions(selectElement) {
        const fonts = [
            'Arial', 'Verdana', 'Helvetica', 'Tahoma', 'Trebuchet MS', 'Times New Roman',
            'Georgia', 'Garamond', 'Courier New', 'Brush Script MT',
            // Add more fonts if needed
        ];
        fonts.forEach(font => { 
            const option = document.createElement('option');
            option.value = font;
            option.textContent = font;
            selectElement.appendChild(option);
        });
    }
    
    function deleteField(index) {
        function updateFieldInputs() {
            const container = document.getElementById('field_inputs');
            let header = document.getElementById('header')
            container.innerHTML = ''
            container.append(header);
            FIELDS.forEach((field, index) => {
                addFieldInput(field, index);
            });
        }
        FIELDS.splice(index, 1);
        $(`#field-${index} a`).tooltip('dispose');
        document.getElementById(`field-${index}`).remove();
        drawReactangleSavedTextFields();
        updateFieldInputs();
        $('[data-toggle="tooltip"]').tooltip();
        if ($('.field-input').length === 1) {
            $('#save_structure_btn, #bottom_help_text').hide();
            $('.form-design').hide();
        }
        if ($('.field-input').length !== 1 && $('#save_structure_btn').css('display') === 'none') {
            $('#save_structure_btn, #bottom_help_text').show();
        }
        if ($('#download_btn').css('display') !== 'none') {
            $('#download_btn').hide();
        }
        if($('.field-input').length == 1) {
            $('#certificate_name_form').hide();
        }
        drawAll();
    }
    const container = document.getElementById('field_inputs');
    const field_div = document.createElement('div');
    field_div.classList.add('field-input', 'form-group', 'row', 'justify-content-center');
    field_div.id = `field-${index}`;

    const label = document.createElement('label');
    label.classList.add('col-md-2', 'col-form-label', 'font-weight-bold');
    label.style.alignContent = 'center';
    let additional_text = ["(Name)", "(Rank)"]
    label.innerHTML = `Field ${index + 1}${additional_text[index] || ""}:`
    field_div.appendChild(label);

    const text_input = document.createElement('input');
    text_input.type = 'text';
    text_input.value = field.text;
    text_input.placeholder = 'Text';
    text_input.setAttribute("required", true)
    text_input.classList.add('form-control', 'col-sm-2', 'm-1');
    text_input.addEventListener('input', function () {
        field.text = text_input.value;
        drawAll();
        if ($('#save_structure_btn').css('display') === 'none') {
            document.getElementById('download_btn').style.display = 'block';
        }
        
    });
    field_div.appendChild(text_input);

    const font_select = document.createElement('select');
    font_select.addEventListener('change', function () {
        field.font = font_select.value;
        drawAll();
        showHideSaveButton();
    });
    font_select.classList.add('form-control', 'col-sm-1', 'm-1');
    addFontOptions(font_select);
    font_select.value = field.font;
    field_div.appendChild(font_select);

    const font_size_input = document.createElement('input');
    font_size_input.type = 'number';
    font_size_input.value = field.font_size;
    font_size_input.placeholder = 'Font Size';
    font_size_input.setAttribute("min", 10);
    font_size_input.addEventListener('input', function () {
        field.font_size = parseInt(font_size_input.value);
        drawAll();
        showHideSaveButton();
    });
    font_size_input.classList.add('form-control', 'col-sm-1', 'm-1');
    font_size_input.setAttribute("required", true)
    field_div.appendChild(font_size_input);

    const anchor_tag = document.createElement('a');
    anchor_tag.addEventListener('click', function () {
        deleteField(index);
    });
    anchor_tag.classList.add('m-2');
    anchor_tag.innerHTML = '<i class="fa fa-trash" style="font-size:20px; color:#f32120; cursor:pointer;"></i>'
    anchor_tag.setAttribute('data-toggle', 'tooltip');
    anchor_tag.setAttribute('data-original-title', 'Click to delete field');
    field_div.appendChild(anchor_tag);
    container.appendChild(field_div);
}

function drawReactangleSavedTextFields() {
    CTX.clearRect(0, 0, CANVAS.width, CANVAS.height);
    CTX.drawImage(TEMPLATE_IMAGE, 0, 0, CANVAS.width, CANVAS.height);

    FIELDS.forEach(field => {
        if (field.start && field.end) {
            const startX = field.start.x;
            const startY = field.start.y;
            const endX = field.end.x;
            const endY = field.end.y;

            CTX.strokeStyle = '#FF0000';
            CTX.lineWidth = 2;
            CTX.strokeRect(startX, startY, endX - startX, endY - startY);
        }
    });
}


function drawTextLiveEditing() {
    function getLines(CTX, text, max_width) {
        const words = text.split(' ');
        let lines = [];
        let line = '';
    
        for (let i = 0; i < words.length; i++) {
            const testLine = line + words[i] + ' ';
            const metrics = CTX.measureText(testLine);
            const test_width = metrics.width;
            if (test_width > max_width && i > 0) {
                lines.push(line);
                line = words[i] + ' ';
            } else {
                line = testLine;
            }
        }
        lines.push(line);
        return lines;
    }
    function wrapText(text, x, y, max_width, max_height, font, font_size) {
        CTX.textAlign = "center";
        CTX.textBaseline = "middle";
        font_size = parseInt(font_size);
        CTX.font = `${font_size}px ${font}`;
    
        // Reduce the font size until the text fits within the max width and height
        while (font_size > 10) { // Minimum font size to avoid infinite loop
            const lines = getLines(CTX, text, max_width);
            if (lines.length * font_size <= max_height) {
                break;
            }
            font_size--;
            CTX.font = `${font_size}px ${font}`;
        }
    
        const lines = getLines(CTX, text, max_width);
        const total_height = lines.length * font_size;
        const startY = y - total_height / 2 + font_size / 2;
        for (let i = 0; i < lines.length; i++) {
            CTX.fillText(lines[i], x, startY + i * font_size);
        }
    }
    FIELDS.forEach(field => {
        if (field.start && field.end) {
            const centerX = (field.start.x + field.end.x) / 2;
            const centerY = (field.start.y + field.end.y) / 2;
            const box_height = field.end.y - field.start.y;
            const box_width = field.end.x - field.start.x;
            wrapText(field.text, centerX, centerY, box_width, box_height, field.font, field.font_size);
        }
    });
}

document.getElementById('download_btn').addEventListener('click', function () {
    if(!$('#create_certificate')[0].checkValidity()) {
        $('#generate_certificate_hidden_btn').click();
        return false;
    }
    // Redraw the text only to remove the border lines
    CTX.clearRect(0, 0, CANVAS.width, CANVAS.height);
    CTX.drawImage(TEMPLATE_IMAGE, 0, 0, CANVAS.width, CANVAS.height);
    drawTextLiveEditing();
    const link = document.createElement('a');
    link.download = 'certificate.png';
    link.href = CANVAS.toDataURL('image/png');
    link.click();
});

function drawAll() {
    CTX.clearRect(0, 0, CANVAS.width, CANVAS.height);
    CTX.drawImage(TEMPLATE_IMAGE, 0, 0, CANVAS.width, CANVAS.height);
    drawReactangleSavedTextFields();
    drawTextLiveEditing();
}

function saveFieldStructure(update = false, certificate_image_path='', default_certificate=false) {
    $('#save_structure_btn').prop('disabled', true);
    $('[name="certificate_name"]').val($('[name="certificate_name"]').val().trim());
    if(!$('#certificate_name_form')[0].checkValidity()) {
        $('#certificate_name_form_btn').click();
        $('#save_structure_btn').prop('disabled', false);
        return false;
    }
    let form_data = new FormData();
    if (certificate_image_path) {
        form_data.append('certificate_path', certificate_image_path);
        form_data.append('default_certificate', true)
    } else {
        let file = $('#upload_image')[0].files[0];
        form_data.append('certificate_path', file);
    }
    form_data.append('certificate_name', $('[name="certificate_name"]').val());
    if (update && $('#save_structure_btn').data('certificate_id')) {
        form_data.append('certificate_id', $('#save_structure_btn').data('certificate_id')
    );
    }
    let temp_fields = FIELDS.map(element => ({ ...element }));
    temp_fields.forEach((element) => {
        if (element.text) {
            element.text = "";
        }
    });
    form_data.append('fields_structure', JSON.stringify(temp_fields));
    let url = '/wl_admin/certificate?action=save_certificate_field_structure';
    $.ajax({
        url: url,
        type: 'POST',
        data: form_data,
        processData: false,  // Prevent jQuery from automatically transforming the data into a query string
        contentType: false,  // Prevent jQuery from overriding the Content-Type header
        success: function(response) {
            if(response.status) {
                $('#download_btn, #back_btn').show();
                $('[name="certificate_name"]').prop('disabled', true);
                $('#certificate_name_edit_icon').show();
                if (!default_certificate) {
                    $('#delete_certificate_icon').show();
                }
                $('#save_structure_btn, #bottom_help_text').hide();
                if(!update) {
                    if (default_certificate) {
                        generateAlert(true, "Changes saved successfully in 'My Uploaded Certificates'");
                    } else {
                        generateAlert(true, "Saved Succesfully!");
                    }
                    $('#certificate_form input').val('');
                    let certificate_id = $('#save_structure_btn').data('certificate_id');
                    $('#save_structure_btn').data('certificate_id', certificate_id ? parseInt(certificate_id)+1 : 1)
                } else {
                    generateAlert(true, "Saved Succesfully!");
                }
                $('[data-toggle="tooltip"]').tooltip();
            }
        },

    }).always(() => {
        $('#save_structure_btn').prop('disabled', false);
    });
}

function enableCertificateNameInput() {
    $('[name="certificate_name"]').prop('disabled', false);
    $('#certificate_name_edit_icon').hide();
    $('#save_structure_btn').html('<i class="fa fa-pencil"></i> Update Certificate Changes').show();
    if ($('#download_btn').css('display') !== 'none') {
        $('#download_btn').hide();
    }
}

function loadCertificate() {
    $.get('/api/v1/generic_handler?action=get_certificate_field_structure').then(function(resp) {
        if(resp.status) {
            let certificate_data = resp.result.data;
            let custom_certificate_count = 0;
            let default_certificate_html = '';
            let custom_certificate_html = `
                <div class="card m-3 p-0" style="max-width: 200px;">
                    <div class="card-body" style="cursor:pointer;align-content: center; text-align: center;" onclick="getCertificateImage()">
                        <i class="fa fa-plus" aria-hidden="true" style="font-size:70px; color:deepskyblue;"></i>
                        <p class="mb-0">Upload new certificate</p>
                    </div>
                </div>`;
            certificate_data.forEach(element => {
                if (!element['default_certificate']) {
                    custom_certificate_count += 1
                }
                let certificate_html = `
                    <div class="card m-3 p-0" style="width: 200px;">
                        <div class="card-body text-center" onclick='renderCertificate(${JSON.stringify(element)})' style="cursor:pointer;">
                            <h6 id="template_name" class="card-title mb-2">${element['certificate_name']}</h6>
                            <img src="http://${location.host}${element['default_certificate'] ? element['certificate_thumbnail_image_path'] : element['certificate_image_path']}" style="max-width:100%; max-height:107px;">
                        </div>
                    </div>`;
                
                if (element['default_certificate']) {
                    default_certificate_html += certificate_html;
                } else {
                    custom_certificate_html += certificate_html;
                }
            });
            if (custom_certificate_html) {
                $('#custom_certificates').html(custom_certificate_html);
            } else {
                $('#no_data_message').show();
            }
            $('#default_certificates').html(default_certificate_html);
            if (!$('#save_structure_btn').data('certificate_id')) {
                $('#save_structure_btn').data('certificate_id', custom_certificate_count+1);
            } else {
                $('#save_structure_btn').data('certificate_id', '');
            }
            $('[data-toggle="tooltip"]').tooltip();
            $('#save_structure_btn').attr('onclick', 'saveFieldStructure(true)');

            // Populating the options for template selection dropdown
            let template_options = `<option value="" selected disabled>Select Certificate Template</option>`;
            certificate_data.forEach((element, index) => {
                template_options += `
                    <option value="${index}">
                        ${element['certificate_name']}
                    </option>`;
            });
            $('select[name="certificate_template_select"]').html(template_options);
        }
    }).then(() => {
        // Make a api call to get the default certificate index
        $.get('/api/v1/generic_handler?action=get_certificate_template_index_for_tests')
            .then(resp => {
                if (!resp.status) return;

                const index = resp.result.data;
                const has_index = Boolean(index);

                $('input[name="certificate_generation_toggle"]')
                    .prop('checked', has_index)
                    .trigger('change');

                if (has_index) {
                    $('select[name="certificate_template_select"]').val(index);
                }
            });
    });
}

function getCertificateImage() {
    $('#upload_image').click();
}

function renderCertificate(certificate_data) {
    $('#templates_section').hide();
    $('#certificate_editing_or_generating_section').show();
    FIELDS = [];
    const container = document.getElementById('field_inputs');
    let header = document.getElementById('header')
    container.innerHTML = ''
    container.append(header);
    // certificate_data = JSON.parse(certificate_data)
    let imageUrl = `http://${location.host}${certificate_data['certificate_image_path']}`;
    TEMPLATE_IMAGE.crossOrigin = "anonymous";
    TEMPLATE_IMAGE.src = imageUrl; // Template image URL
    TEMPLATE_IMAGE.onload = function () {
        CANVAS.width = TEMPLATE_IMAGE.width;
        CANVAS.height = TEMPLATE_IMAGE.height;
        CTX.drawImage(TEMPLATE_IMAGE, 0, 0);
        $('#certificate_canvas_area').show();
        if (!certificate_data['default_certificate']) {
            $('#delete_certificate_icon').attr('onclick', `deleteCertificate(${certificate_data['certificate_id']})`).show();
            $('#certificate_name_edit_icon').show();
            $('#certficate_reference_button').parent().css('display', 'none');
            $('#save_structure_btn').data('certificate_id', certificate_data['certificate_id']).hide();
            $('#save_structure_btn').html('<i class="fa fa-pencil"></i> Update Certificate Changes').hide();
            $('#save_structure_btn').attr('onclick', `saveFieldStructure(true)`);
        } else {
            $('#delete_certificate_icon').hide();
            $('#save_structure_btn').html('<i class="fa fa-pencil"></i> Save Changes').hide();
            $('#save_structure_btn').attr('onclick', `saveFieldStructure(false, '${certificate_data['certificate_image_path']}', true)`);
            $('#certficate_reference_button').parent().css('display', 'contents');
            $('#certificate_name_form').show();
        }
        $('[name="certificate_name"]').val(certificate_data['certificate_name']).prop('disabled', true);
        $('[name="certificate_name"]').parent().parent().find('label').text("Certificate Name");
        if($('#bottom_help_text').css('display') !== 'none') {
            $('#bottom_help_text').hide();
        }
        if ($('#upload_image').val()) {
            $('#upload_image').val('');
        }
        let input_fields_structure = JSON.parse(certificate_data.fields_structure);
        for(let i = 0; i < input_fields_structure.length; i++) {
            if(certificate_data['default_certificate']) {
                input_fields_structure[i].text = certificate_data['prefill_text'][i];
            }
            FIELDS.push(input_fields_structure[i]);
            addFieldInput(input_fields_structure[i], i);
            $(`#field-${i} select`).val(input_fields_structure[i]['font']);
            $('.form-design').show();
        }
        $('[data-toggle="tooltip"], #certficate_reference_button').tooltip();
        $('#download_btn, #back_btn').show();
        drawReactangleSavedTextFields();
        drawTextLiveEditing();
        $('#certificate_reference_modal .modal-title').text(`${certificate_data['certificate_name']} Reference`)
        $('#certificate_reference_modal .modal-body').html(`<img src="http://${location.host}${certificate_data['certificate_thumbnail_image_path']}" width="100%">`)

    };
}

function deleteCertificate(id) {
    if (confirm('Are You Sure ?')) {
        let form_data = new FormData();
        form_data.append('certificate_id', id);
        let url = '/wl_admin/certificate?action=delete_certificate_data';
        $.ajax({
            url: url,
            type: 'POST',
            data: form_data,
            processData: false,  // Prevent jQuery from automatically transforming the data into a query string
            contentType: false,  // Prevent jQuery from overriding the Content-Type header
            success: function(response) {
                if(response.status) {
                    generateAlert(true, "Successfully Deleted");
                    goToTemplates();
                } else {
                    generateAlert(false, "Something went wrong");
                }
            },
        }).always(() => {
            $('#save_structure_btn').prop('disabled', false);
        });
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function goToTemplates() {
    $('#templates_section').show();
    $('#download_btn, #certificate_editing_or_generating_section, #back_btn, #certificate_name_edit_icon, #delete_certificate_icon, #save_structure_btn').hide();
    loadCertificate(true);
}

async function saveDefaultTemplateForCertGeneration(btn) {
    const form = $('#form_certificate_generation')[0];
    const toggle = $('input[name="certificate_generation_toggle"]');
    const select = $('select[name="certificate_template_select"]');

    // Quick validation
    if (!form.checkValidity()) {
        form.querySelector('[type="submit"]').click();
        return;
    }
    $(btn).prop('disabled', true);
    try {
        const form_data = new FormData();
        if (toggle.is(':checked')) {
            form_data.append('default_certificate_index', select.val());
        }

        const { status } = await $.ajax({
            url: '/wl_admin/certificate?action=post_default_certificate_template_for_tests',
            type: 'POST',
            data: form_data,
            processData: false,
            contentType: false
        });

        generateAlert(status, status ? ($('input[name="certificate_generation_toggle"]').is(':checked') ? `${select.find('option:selected').html()} applied in Classroom Assistant for certificate generation.` : "Saved successfully.") : "Something went wrong");
    } catch (err) {
        console.error(err);
        generateAlert(false, "Error saving template settings.");
    } finally {
        $(btn).prop('disabled', false);
    }
}

function showBtn() {
    $('button[name="save_template"]').prop('disabled', false);
}

function toggleCertificateGeneration(element) {
    let btn_initial = $('button[name="save_template"]').prop('disabled');
    $('button[name="save_template"]').prop('disabled', !btn_initial);
    const template_section = $('.template_selection');
    template_section.toggle(element.checked);
    $('select[name="certificate_template_select"]').prop('required', element.checked);
}


$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});