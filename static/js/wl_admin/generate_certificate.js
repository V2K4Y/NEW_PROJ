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
        $('#save_structure_btn').html('<i class="fa fa-save" aria-hidden="true"></i> Save Certificate').addClass('btn-primary').removeClass('btn-warning').hide();
        $('#save_structure_btn').attr('onclick', 'saveFieldStructure()');
        $('#certificate_canvas_area').show();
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
        document.getElementById(`field-${index}`).remove();
        drawReactangleSavedTextFields();
        updateFieldInputs();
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
        drawAll()
    }
    const container = document.getElementById('field_inputs');
    const field_div = document.createElement('div');
    field_div.classList.add('field-input', 'form-group', 'row', 'justify-content-center');
    field_div.id = `field-${index}`;

    const label = document.createElement('label');
    label.classList.add('col-md-1', 'col-form-label', 'font-weight-bold');
    label.style.alignContent = 'center';
    label.innerHTML = `Field ${index + 1}:`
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

function saveFieldStructure(update = false) {
    $('#save_structure_btn').prop('disabled', true);
    let file = $('#upload_image')[0].files[0];
    let form_data = new FormData();
    form_data.append('certificate_path', file);
    let temp_fields = FIELDS.map(element => ({ ...element }));
    temp_fields.forEach((element) => {
        if (element.text) {
            element.text = "";
        }
    });
    form_data.append('fields_structure', JSON.stringify(temp_fields));
    let previous_certificate_image_path = $('#certificate_image_upload').data('previous_certificate_path')
    if (previous_certificate_image_path) {
        form_data.append('previous_certificate_path', previous_certificate_image_path);
    }
    let url = '/wl_admin/certificate?action=save_certificate_field_structure';
    $.ajax({
        url: url,
        type: 'POST',
        data: form_data,
        processData: false,  // Prevent jQuery from automatically transforming the data into a query string
        contentType: false,  // Prevent jQuery from overriding the Content-Type header
        success: function(response) {
            if(response.status) {
                generateAlert(true, "Saved Succesfully!");
                if(!update) {
                    setTimeout(() => {
                        window.location.reload();
                    }, 500);
                } else {
                    $('#save_structure_btn, #bottom_help_text').hide();
                    $('#download_btn').show();
                    drawAll();
                }
            }
        },

    }).always(() => {
        $('#save_structure_btn').prop('disabled', false);
    });
}

function loadCertificate() {
    $.get('/wl_admin/certificate?action=get_certificate_field_structure').then(function(resp) {
        if(resp) {
            let certificate_data = JSON.parse(resp.result.data);
            $('#certificate_image_upload').data('previous_certificate_path', certificate_data['certificate_image_path'])
            let imageUrl = `http://${location.host}${certificate_data['certificate_image_path']}`;
            TEMPLATE_IMAGE.crossOrigin = "anonymous";
            TEMPLATE_IMAGE.src = imageUrl; // Template image URL
            TEMPLATE_IMAGE.onload = function () {
                CANVAS.width = TEMPLATE_IMAGE.width;
                CANVAS.height = TEMPLATE_IMAGE.height;
                CTX.drawImage(TEMPLATE_IMAGE, 0, 0);
                $('#certificate_canvas_area').show();
                let input_fields_structure = JSON.parse(certificate_data.fields_structure);
                for(let i = 0; i < input_fields_structure.length; i++) {
                    FIELDS.push(input_fields_structure[i]);
                    addFieldInput(input_fields_structure[i], i);
                    $(`#field-${i} select`).val(input_fields_structure[i]['font'])
                    $('.form-design').show();
                }
                drawReactangleSavedTextFields();
            };
            $('#save_structure_btn').html('<i class="fa fa-pencil"></i> Update Certificate Changes').addClass('btn-warning').removeClass('btn-primary');
            $('#save_structure_btn').attr('onclick', 'saveFieldStructure(true)');
        } else {
            alert("Something went wrong! Please try again later!!");
        }
    });
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});