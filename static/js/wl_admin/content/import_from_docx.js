let LANG_MAP = {};
let SECTION_COUNT = 0;
let MAX_FILE_SIZE = 0;

let docx_url_maps = {
    "1": "static/demo-files/docx/sample-file-docx(English).docx",
    "2": "static/demo-files/docx/sample-file-docx(Hindi).docx",
    "3": "static/demo-files/docx/sample-file-docx(Bilingual).docx",
    "4": "static/demo-files/docx/sample-file-docx(Telugu).docx",
    "5": "static/demo-files/docx/sample-file-docx(Sanskrit).docx",
    "6": "static/demo-files/docx/sample-file-docx(Bangla).docx",
    "7": "static/demo-files/docx/sample-file-docx(Marathi).docx",
    "8": "static/demo-files/docx/sample-file-docx(Gujarati).docx",
    "9": "static/demo-files/docx/sample-file-docx(Kannada).docx",
    "10": "static/demo-files/docx/sample-file-docx(Odia).docx",
    "11": "static/demo-files/docx/sample-file-docx(Malyalam).docx",
    "12": "static/demo-files/docx/sample-file-docx(Tamil).docx",
    "13": "static/demo-files/docx/sample-file-docx(Urdu).docx",
    "14": "static/demo-files/docx/sample-file-docx(Espanol).docx",
    "15": "static/demo-files/docx/sample-file-docx(Arabic).docx",
    "16": "static/demo-files/docx/sample-file-docx(Punjabi).docx"
};

let csv_url_maps = {
    "1": "static/demo-files/csv/sample-file-csv(English).csv",
    "2": "static/demo-files/csv/sample-file-csv(Hindi).csv",
    "3": "static/demo-files/csv/sample-file-csv(Bilingual).csv",
    "4": "static/demo-files/csv/sample-file-csv(Telugu).csv",
    "5": "static/demo-files/csv/sample-file-csv(Sanskrit).csv",
    "6": "static/demo-files/csv/sample-file-csv(Bangla).csv",
    "7": "static/demo-files/csv/sample-file-csv(Marathi).csv",
    "8": "static/demo-files/csv/sample-file-csv(Gujarati).csv",
    "9": "static/demo-files/csv/sample-file-csv(Kannada).csv",
    "10": "static/demo-files/csv/sample-file-csv(Odia).csv",
    "11": "static/demo-files/csv/sample-file-csv(Malyalam).csv",
    "12": "static/demo-files/csv/sample-file-csv(Tamil).csv",
    "13": "static/demo-files/csv/sample-file-csv(Urdu).csv",
    "14": "static/demo-files/csv/sample-file-csv(Espanol).csv",
    "15": "static/demo-files/csv/sample-file-csv(Arabic).csv",
    "16": "static/demo-files/csv/sample-file-csv(Punjabi).csv"
};

window.onload = init;

function init() {
    initializeSelect2($(`select[name=positive_marks_1], select[name=negative_marks_1]`));
    updateL0("L4");
    $('.card_001').fadeIn(500);
    updateLanguage();
    getImportStatus();
}

function updateLanguage() {
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        // For International clients, show only international languages as an option.
        let international_currency = getCurrencySymbol() === '₹'? false : true;
        for(var key in json_data) {
            if (!international_currency || (international_currency & checkInternationalLanguages(json_data[key]['lang_code']))) {
                LANG_MAP[key] = json_data[key]['fullname'];
            }
        }
        // Initialize the select options with supported languages. Later it is to be obtained through API call.
        let html = "";
        for (let key in LANG_MAP) {
            html += `<option value="${key}">${LANG_MAP[key]}</option>`;
        }
        $(`#lang_supported`).html(html);
        $(`#lang_supported`).select2({
            'placeholder': 'Select language'
        });
    });
}

function getImportStatus(){
    // Send a ajax request and generate the all imports status.
    $.ajax({
        url: "/wl_admin/content/import_from_doc?action=get_import_list",
        dataType: "json"
    })
    .done(function(response) {
        MAX_FILE_SIZE = response.result.data['upload_max_file_size'];
        all_import_response = response.result.data['all_imports'];
        htmlRendor = '';
        if (all_import_response.length > 0) {
            for (var i = 0; i < all_import_response.length; i++) {
                id = all_import_response[i].id;
                import_id = all_import_response[i].import_id;
                import_type = all_import_response[i].import_type;
                import_status = all_import_response[i].import_status;
                import_test_name = all_import_response[i].test_name ? all_import_response[i].test_name : "-";
                import_date = localDatetimeString(all_import_response[i].import_date);
                msg = all_import_response[i].msg == "" ? "-" : all_import_response[i].msg;
                test_url = all_import_response[i].test_url;
                status_class = "warning";
                test_url_tag = test_url != undefined ? `<td style="min-width: 8em;"><a href="${test_url}" target="_blank">Open Test</a></td>` : "<td>-</td>";
                let delete_btn_for_failed_import = (import_status === 'Failed' || import_status === 'Pending') ? `<td style="min-width: 8em;"><button type="button" class="btn btn-danger" onclick=deleteFailedAndPendingImportTest(${import_id})><i class="fa fa-trash"></i></button></td>` : '<td style="min-width: 8em;">-</td>';
                if (import_status == 'Processing') {
                    status_class = "primary";
                }
                else if (import_status == 'Completed') {
                    status_class = "success";
                }
                else if (import_status == 'Failed') {
                    status_class = "danger";
                }
                // generate imports status on table.
                htmlRendor += `<tr>
                                    <td>${id}</td>
                                    <td><span class="badge badge-${status_class}">${import_status}</span></td>
                                    <td style="min-width: 8em;">${msg}</td>
                                    <td style="min-width: 8em;">${import_date}</td>
                                    <td style="min-width: 8em;">${import_test_name}</td>
                                    ${test_url_tag}
                                    ${delete_btn_for_failed_import}
                                </tr>`;
            }
            htmlRendor = `<table class="table table-responsive-sm table-bordered text-center" style="margin-bottom: -0.4rem;">
                            <thead>
                                <tr>
                                    <th>Import Id</th>
                                    <th>Import Status</th>
                                    <th>Message</th>
                                    <th>Import Date</th>
                                    <th>Test Name</th>
                                    <th>Test URL</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody id="import_data_body">
                            ${htmlRendor}
                            </tbody>
                        </table>`;
        }
        else{
            htmlRendor = `<div class="no_data text-center" style="">
                            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                            <div class="text-muted">No Import</div>
                        </div>`;
        }
        $("#import_status_container").html(htmlRendor); // Update table
    })
    .fail(function() {
        console.log("error");
    })  
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = formatDate(date);
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function formatDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    return (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
}

jQuery(document).ready(function($) {
    $("#import_from_doc_form").on('submit', function(event) {
        // Send a ajax request to upload a doc file to import
        event.preventDefault();
        let total_file_size = 0;
        $(".sec_details_card").each(function() {
            file_size = $(this).find("input[type='file']")[0].files[0].size / 1024;
            total_file_size += file_size;
        });
        if (total_file_size > MAX_FILE_SIZE) {
            generateAlert(false, `The combined size of all files must not exceed ${MAX_FILE_SIZE} KB! Please contact to customer support to upload larger files.`);
            return;
        }
        $("#lang_supported").prop("disabled", false);
        $("#source_file_type").prop("disabled", false);
        $("#base_api_url").val(`${location.origin}/`);
        let formData = new FormData($(this)[0]);
        let duration = formData.get('duration');
        formData.set('duration', duration * 60);
        formData.set('L4_name', $('[name="L4"]').find(":selected").text().trim());
        $.ajax({
            url: '/wl_admin/content/import_from_doc?action=submit_docx_or_csv_to_import',
            type: 'POST',
            data: formData,
            dataType: "json",
            async: false,
            cache: false,
            contentType: false,
            processData: false
        }).done(function(response) {
            if (response.status) {
                window.location.reload();
            }
            else {
                generateAlert(false, response.msg);
                $("#lang_supported").prop("disabled", true);
                $("#source_file_type").prop("disabled", true);
            }
        }).fail(function() {
            generateAlert(false, "Server Side Error!");
            $("#lang_supported").prop("disabled", true);
            $("#source_file_type").prop("disabled", true);
        });
    });
});

function addSectionInput() {
    if (!$(`#lang_supported`).val().length) {
        generateAlert(false, 'Please select a Supported Language!');
        return;
    }
    let selected_languages = $('#lang_supported').val();
    $("#lang_supported").prop("disabled", true);
    let source_file_type = $('#source_file_type').val();
    let section_name_html = '';
    let upload_option_html = '';

    let accept_file = '';
    let upload_type = '';
    let upload_label = '';

    for (let idx_lang = 0; idx_lang < selected_languages.length; ++idx_lang) {
        if (source_file_type == 'Docx') {
            accept_file = '.docx';
            upload_type = 'Docs';
            upload_label = `<sup class="red">*</sup><br/><a href="`+ docx_url_maps[selected_languages[idx_lang]] +`" download><span class="fa fa-download"></span> Download Sample File</a>`;
        } else {
            accept_file = '.csv';
            upload_type = 'CSV';
            upload_label = `<sup class="red">*</sup><br/><a href="`+ csv_url_maps[selected_languages[idx_lang]] +`" download><span class="fa fa-download"></span> Download Sample File</a>`;
        }
        section_name_html += `
            <div class="form-group row section_name">
                <label class="col-md-3 col-form-label">Section Name (${LANG_MAP[selected_languages[idx_lang]]}) <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <input class="form-control" type="text" name="section_name_${selected_languages[idx_lang]}" placeholder="Enter Name" required>
                </div>
            </div>`;

        upload_option_html += `
            <div class="form-group row file_upload">
                <label class="col-md-3 col-form-label">Upload Section ${upload_type} File (${LANG_MAP[selected_languages[idx_lang]]}) ${upload_label}</label>
                <div class="col-md-9">
                    <input class="form-control-file" type="file" name="upload_doc_file_${selected_languages[idx_lang]}" accept="${accept_file}" onchange="fileValidation(this, event);" style="width:auto; !important;" required>
                </div>
            </div>`;
    }
    SECTION_COUNT += 1;

    let html = `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1 sec_details_card">
            <br />
            ${section_name_html}
            <div class="form-group row positiveMarks">
                <label class="col-md-3 col-form-label">Section Positive Marks <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <select class="form-control question_marks" type="text" name="positive_marks_${SECTION_COUNT}" style="width:100% !important; height:100% !important" required></select>
                </div>
            </div>
            <div class="form-group row negativeMarks">
                <label class="col-md-3 col-form-label">Section Negative Marks <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <select class="form-control question_marks" type="text" name="negative_marks_${SECTION_COUNT}" style="width:100% !important; height:100% !important" required></select>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Allow Optional Questions <sup class="optional">optional</sup></label>
                <div class="col-md-9">
                    <div class="input-group">
                        <input type="checkbox" class="pull-left-md" id="toggle_optional_que_in_sec_${SECTION_COUNT}" name="toggle_optional_que_in_sec_${SECTION_COUNT}" onclick="toggleOptionalQuestionsInSection(${SECTION_COUNT})" value="1">
                    </div>
                </div>
            </div>
            <div class="form-group row" style="display: none;">
                <label class="col-md-3 col-form-label">Select Maximum Optional Questions <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <input class="form-control" type="number" name="optional_que_in_sec_${SECTION_COUNT}" placeholder="Enter Number" min="1">
                </div>
            </div>
        </div>`;
    $('.test_input_card').append(html);
    $('.sec_details_card:last').append(upload_option_html);
    $("#source_file_type").prop("disabled", true);
    $("#test_input_card_submit_button").prop("disabled", false);
    initializeSelect2($(`select[name=positive_marks_${SECTION_COUNT}], select[name=negative_marks_${SECTION_COUNT}]`));
    if(SECTION_COUNT > 0) {
        $('#remove_section_btn').show();
    }
}

$('#source_file_type').on('change', function () {
    if ($('#source_file_type').val() === 'Csv') {
        $('#question_image_insert_option').show();
    } else {
        $('#question_image_upload').hide();
        $('#question_image_insert_option').hide();
        $('#image_insert_option').prop('checked', false);
    }  
});

$('#image_insert_option').change(function () {
    $('#question_image_upload').toggle();
});

function fileValidation (element, event) {
    const file = $(element)[0].files;

    // Check if any file is selected
    if (file.length > 0) {
        const file_size = file.item(0).size / 1024;
        const file_extension = file.item(0).name.split('.').pop();
        let origin_source = $('#source_file_type').val();
        let extension = origin_source === 'Docx' && file_extension !== "docx" ? 'Docx' : origin_source == 'Csv' && file_extension != "csv" ? 'CSV' : '';
        if (extension) {
            generateAlert(false, `Invalid File. Please select a ${extension} File!`);
            $(element).val('');
            event.preventDefault();
            return;
        }
        if (file_size > MAX_FILE_SIZE) {
            generateAlert(false, "File size must be less than "+ MAX_FILE_SIZE +" KB!");
            $(element).val('');
            event.preventDefault();
            return;
        }
    }
}

function removeSectionInput() {
    SECTION_COUNT -= 1;
    $('.file_upload').remove('.sec_details_card:last');
    $('.sec_details_card:last').remove();
    if(SECTION_COUNT === 0) {
        $('#remove_section_btn').hide();
        $("#source_file_type").prop("disabled", false);
        $("#lang_supported").prop("disabled", false);
        $("#test_input_card_submit_button").prop("disabled", true);
    }
}

function initializeSelect2(element) {
    element.select2({               // Initialize Select2
        tags: true,
        tokenSeparators: [','],
        multiple: true,
        language: {
            noResults: function() {
                return "Enter positive decimal numbers only.";
            }
        },
    });
    $(document).on('keypress', '.select2-search__field', function(event) {
        $(this).val($(this).val().replace(/[^\.0-9].+/, ""));
        if((event.which < 48 || event.which > 57) && event.which != 46) {
            generateAlert(false, "Please enter positive decimal number only.");
            event.preventDefault();
        }
    });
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

function toggleInput(type, event, template_id) {
    const file_input = document.getElementById('question_image_container');
    const url_input = document.getElementById('url_image_container');
    if (type === 'file') {
        file_input.style.display = 'block';
        url_input.style.display = 'none';
    } else if (type === 'url') {
        file_input.style.display = 'none';
        url_input.style.display = 'block';
    }
}

function handlePasteUrl(event) {
    const pastedText = (event.clipboardData || window.clipboardData).getData('text');
    navigator.permissions.query({ name: 'clipboard-write' })
    .then(permissionStatus => {
        if (permissionStatus.state === 'granted') {
            let img_html = `<img class="img-responsive" style="margin-top:0.5%;" src='${pastedText}'/>`;
            navigator.clipboard.writeText(img_html);
            generateAlert(true, "Encoded image string copied! Please paste it into the required cell of CSV File.");
        } else {
            $(element).val('');
            generateAlert(false, 'Please give permssion to copy the text in clipboard from the browser')
        }
    })
}

function imageUploaded(element) {
    let file = $(element)[0].files;
    // Check if any file is selected
    if (file.length > 0) {
        let file_extension = file.item(0).name.split('.').pop();
        if(file_extension != "jpg" && file_extension != "png"){
            generateAlert(false, "Invalid File. Please select a JPG or PNG File!");
            $(element).val('');
            return false;
        }
        let URL = window.URL || window.webkitURL;
        let img = new Image();
        img.src = URL.createObjectURL(element.files[0]);
        img.onload = function () {
            if (img.width * img.height > 90000) {
                generateAlert(false, "Image resolution should be less than or equal to 300 X 300.");
                $(element).val('');
            } else {
                navigator.permissions.query({ name: 'clipboard-write' })
                .then(permissionStatus => {
                    if (permissionStatus.state === 'granted') {
                        let canvas = document.createElement('canvas');
                        canvas.width = img.width;
                        canvas.height = img.height;
                        // Draw the image on the canvas
                        canvas.getContext('2d').drawImage(img, 0, 0);
                        let base64String = canvas.toDataURL('image/jpeg', 0.8);
                        let img_html = `<img class="img-responsive" style="margin-top:0.5%;" src='${base64String}'/>`;
                        navigator.clipboard.writeText(img_html);
                        generateAlert(true, "Encoded image string copied! Please paste it into the required cell of CSV File.");
                    } else {
                        $(element).val('');
                        generateAlert(false, 'Please give permssion to copy the text in clipboard from the browser')
                    }
                })
                .catch(error => {
                    console.error('Error checking clipboard write permission:', error);
                });
            }
        }
    }
}

function deleteFailedAndPendingImportTest(import_id) {
    data = JSON.stringify({'import_id': import_id});
    $.ajax({
        url: '/wl_admin/content/import_from_doc?action=delete_failed_and_pending_import',
        type: 'POST',
        data: data,
        dataType: "json",
        async: false,
        cache: false,
        contentType: 'application/json',
        processData: false
    })
    .done(function(response) {
        if (response.status) {
            alert("Import Successful deleted!")
            window.location.reload();
        }
        else {
            generateAlert(false, response.msg);
        }
    }).fail(function() {
        console.log("error");
    }) 
}

function playTeaserVideo(which_video=null) {
    if (which_video == 'play_csv') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('Tutorial on how to create Test on your portal using CSV file');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/LDeLK8QokY4?si=10Uac3XU94WcCmb_');
    } else if (which_video == 'play_docx') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('Tutorial on how to create Test on your portal using Docx file');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/uCCPJslnliE?si=GEciwQ3b9KrVuwXa');
    }
    $('#teaser_modal').modal('show');
    $('#teaser_videos_modal').modal('hide');
}

function toggleOptionalQuestionsInSection(section_idx) {
    // Toggle the optional questions input field based on the checkbox value.
    $(`input[name=optional_que_in_sec_${section_idx}]`).val('').parent().parent().toggle();
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
    $('#teaser_videos_modal').modal('show');
});