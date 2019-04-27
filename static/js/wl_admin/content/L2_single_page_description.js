"user strict";
//###################
// This counter is used to count the number of current fields in the L2_Single_page_description
FIELD_COUNT = 0
//###################
window.onload = init();

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L2");
    $('#step_1').fadeIn(500);
    fillL2SingleDesc();
}

function fillL2SingleDesc() {
    // Fill Existing L2 Single Description Page if exists otherwise show suitable message.
    var html = "";
    var url = "/api/v1/wl_admin/ajax_L2_single_page_description?action=get_l2_single_desc";
    $.getJSON(url, function (resp) {
        if (resp.result.data.length) {
            $.each(resp.result.data, function (idx, dt) {
                html += `
                        <tr>
                            <td class="align-middle">${idx + 1}</td>
                            <td class="align-middle">${dt[1]}</td>
                            <td class="align-middle">
                                <button class="btn btn-sm btn-primary animated fadeIn" type="button" id="openL2Button" value="${dt[0]}" onclick="openL2Desc(this.value)" data-toggle="modal" data-target=".order-modal-lg">
                                    Show
                                </button>
                                <button class="btn btn-sm btn-warning animated fadeIn" type="button" id="editL2Button" value="${dt[0]}" onclick="editL2Desc(this.value)">
                                    Edit
                                </button>
                            </td>
                        </tr>
                        `;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">L2 Name</th>
                            <th class="align-middle">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No Exam Info exists.
                    </div>
                </div>`;
        }
        $('#existing_l2_single_desc').html(html);
    });
}

function openL2Desc(obj) {
    // Show the JSON data in formatted way for particular L2.
    $('#sidebar_tab').html('');
    $('#body_tab').html('');
    $.ajax({
        type: 'GET',
        url: obj,
        processData: false,
        contentType: false,
        cache: false,
        success: function (json_data) {
            $.each(json_data, function(idx, dt) {
                addBodyToShow(dt['sidebar_title'], dt['card_title'], dt['card_desc']);
            });
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}

function editL2Desc(obj) {
    // Edit the JSON data in formatted way for particular L2.
    $('.card_001').hide();
    $('#card_3').hide();
    $('#step_2').fadeIn(1000);
    // Setting the value for L2_id for edit case.
    var dt = obj.split('/');
    $('#L2_id').val(dt[dt.length-1].split('.')[0]);
    $.ajax({
        type: 'GET',
        url: obj,
        processData: false,
        contentType: false,
        cache: false,
        success: function (json_data) {
            $.each(json_data, function(idx, dt) {
                // Add field
                addFieldHtml();
                // Add data to that particular field
                $(`#exam_sidebar_title_${FIELD_COUNT + 1}`).val(dt['sidebar_title']);
                $(`#exam_title_${FIELD_COUNT + 1}`).val(dt['card_title']);
                $(`#exam_desc_${FIELD_COUNT + 1}`).trumbowyg('html', dt['card_desc']);
                $(`#delete_field_${FIELD_COUNT + 1}`).html(`Delete ${dt['sidebar_title']}`);
                FIELD_COUNT = FIELD_COUNT + 1;
            });
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}

function formSubmit() {
    var formData = new FormData($('#form_1')[0]);
    formData.append('field_count', FIELD_COUNT);
    formData.append('L2_id', $('#L2_id').val());
    var url = "/api/v1/wl_admin/ajax_L2_single_page_description";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            // Generate Alert
            window.location.href = window.location;
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
    $('#submitModal').modal('hide');
}

function addField() {
    // This function is used to add fields as required by the user
    if(FIELD_COUNT<10) {
        // General existing form checks
        if (!$('#form_1')[0].checkValidity()) {
            $('#form_1').find(':submit').click();
            return;
        }
        var html = 
            `
            <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                <div class="form-group row mt-2">
                    <label class="col-md-3 col-form-label">Side-bar Title :</label>
                    <div class="col-md-9">
                        <input class="form-control exam_sidebar_title" type="text" name="exam_sidebar_title_${FIELD_COUNT+1}" id="exam_sidebar_title_${FIELD_COUNT+1}" required>
                    </div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Title :</label>
                    <div class="col-md-9">
                        <input class="form-control exam_title" type="text" name="exam_title_${FIELD_COUNT+1}" id="exam_title_${FIELD_COUNT+1}" required>
                    </div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 col-form-label">Description :</label>
                    <div class="col-md-9">
                        <textarea class="exam_desc" id="exam_desc_${FIELD_COUNT+1}" name="exam_desc_${FIELD_COUNT+1}" required>
                        </textarea>
                        <div class="help-block text-muted">You can visit this <a href="https://html-online.com/editor/" target="_blank">site</a> for more editing features. Then paste the code HTML back here.</div>
                    </div>
                </div>
                <div class="form-group text-center">
                    <button class="delete_field btn btn-sm btn-outline-danger" type="button" onclick="deleteField(this);">Delete</button>
                </div>
            </div>
        `;
        $('#fields_card').append(html);
        init_trumbowyg([`#exam_desc_${FIELD_COUNT+1}`]);
        FIELD_COUNT = FIELD_COUNT + 1;
    } else if(FIELD_COUNT >= 10) {
        // Only Maximum of 10 fields are allowed
        generateAlert(false, "Maximum 10 Fields allowed.");
    }
}

function deleteField(obj) {
    // This function is used to delete a particular field.
    if ($('#fields_card .callout').length > 1) {
        // Delete current
        $(obj).parent().parent().remove();
        // Update field number for remaining element in DOM and there id's and name of elements
        $('#fields_card .callout').each(function(idx, node) {
            $(node).find('small').html(`Field ${idx+1}`);                                               // Changing number in feild card
            $(node).find('.exam_sidebar_title').attr("id", `exam_sidebar_title_${idx+1}`);              // Changing the id with appropriate number
            $(node).find('.exam_sidebar_title').attr("name", `exam_sidebar_title_${idx+1}`);            // Changing the name with appropriate number
            $(node).find('.exam_title').attr("id", `exam_title_${idx+1}`);                              // Changing the id with appropriate number
            $(node).find('.exam_title').attr("name", `exam_title_${idx+1}`);                            // Changing the name with appropriate number
            $(node).find('.exam_desc').attr("id", `exam_desc_${idx+1}`);                                // Changing the id with appropriate number
            $(node).find('.exam_desc').attr("name", `exam_desc_${idx+1}`);                              // Changing the name with appropriate number
            init_trumbowyg([`#exam_desc_${idx+1}`]);                                                    // Calling trumbowyg for exam_desc with changed id
        });
        FIELD_COUNT = FIELD_COUNT - 1;
    } else {
        generateAlert(false, "Atleast 1 Field should be there !");
    }
}

//###################################################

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

function addBodyToShow(sidebar_title, card_title, card_Desc) {
    // Used as the skeleton for showing the JSON data.
    var html_sidebar =
        `
        <div>
            ${sidebar_title}
        </div>`;
    var html_card =
        `
        <div style="color: #ef3f3f;">
            <h3>${card_title}</h3>
        </div>
        <div>
            ${card_Desc}
        </div>`;
        $('#sidebar_tab').append(html_sidebar);
        $('#body_tab').append(html_card);
}

function addFieldHtml() {
    // Add field to the fields card
    var html =
    `
        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">Side-bar Title :</label>
                <div class="col-md-9">
                    <input class="form-control exam_sidebar_title" type="text" name="exam_sidebar_title_${FIELD_COUNT + 1}" id="exam_sidebar_title_${FIELD_COUNT + 1}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Title :</label>
                <div class="col-md-9">
                    <input class="form-control exam_title" type="text" name="exam_title_${FIELD_COUNT + 1}" id="exam_title_${FIELD_COUNT + 1}" required>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label">Description :</label>
                <div class="col-md-9">
                    <textarea class="exam_desc" id="exam_desc_${FIELD_COUNT + 1}" name="exam_desc_${FIELD_COUNT + 1}" required>
                    </textarea>
                    <div class="help-block text-muted">Edit Here or visit <a href="https://html-online.com/editor/">this site</a> and paste the HTML code here.</div>
                </div>
            </div>
            <div class="form-group text-center">
                <button class="delete_field btn btn-sm btn-outline-danger" type="button" id="delete_field_${FIELD_COUNT + 1}" onclick="deleteField(this);"></button>
            </div>
        </div>
    `;
    $('#fields_card').append(html);
    init_trumbowyg([`#exam_desc_${FIELD_COUNT + 1}`]);
}

function buttonBackClick() {
    $('#fields_card').html('');
    FIELD_COUNT = 0;
    $('#step_2').hide();
    $('.card_001').fadeIn(1000);
    $('#card_3').fadeIn(1000);

}

function hideAndSeek() {
    var form_valid = true;
    $.each($('#step_1').find('form'), function(_, form) {
        if(!form.checkValidity()) {
            $(form).find(':submit').click();
            form_valid = false;
            generateAlert(false, "Required fields missing");
            return false;
        }
    });
    if(form_valid) {
        var L2_id = $('#L2').val();
        var dt = ($('#editL2Button').val()).split("/");
        var hosttable_prefix = dt[dt.length-2];
        var edit_button = $(`#editL2Button[value='/static/json/L2Single/${hosttable_prefix}/${L2_id}.json']`);
        if( !edit_button ) {
            $('.card_001').hide();
            $('#card_3').hide();
            $('#step_2').fadeIn(1000);
            $('#L2_id').val($('#L2').val());
            addField();
        } else {
            $('#submitModal .modal-title').html('L2 Single Description Page Already Exists, Do you want to Edit?');
            $('#btnSubmit').html('Edit');
            $('#btnSubmit').attr('onclick', `editAlreadyExist('/static/json/L2Single/${hosttable_prefix}/${L2_id}.json')`);
            $('#submitModal').modal('show');
        }
    }
}

function editAlreadyExist(obj) {
    var edit_button = $(`#editL2Button[value='${obj}']`);
    edit_button.click();
    $('#submitModal').modal('hide');
}

$("#submitModal").on("hidden.bs.modal", function () {
    $('#submitModal .modal-title').html('Do you really want to submit the created L2Single Description Info?');
    $('#btnSubmit').html('Submit');
    $('#btnSubmit').attr('onclick', `formSubmit()`);
});

function submit() {
    // form check while submiting
    if (!$('#form_1')[0].checkValidity()) {
        $('#form_1').find(':submit').click();
        return;
    } else if(FIELD_COUNT!=0) {
        $('#submitModal').modal('show');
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