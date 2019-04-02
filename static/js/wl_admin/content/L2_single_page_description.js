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
}

function buttonBackClick() {
    $('#step_2').hide();
    $('.card_001').fadeIn(1000);
}

function hideAndSeek() {
    $('.card_001').hide();
    $('#step_2').fadeIn(1000);
    addField();
}

function submit() {
    if (!$('#form_1')[0].checkValidity()) {
        $('#form_1').find(':submit').click();
        return;
    } else if(FIELD_COUNT!=0) {
        $('#submitModal').modal('show');
    }
}

function formSubmit() {
    $('#form_1').find('input').prop("disabled", false);
    $('#form_1').find('textarea').prop("disabled", false);
    var formData = new FormData($('#form_1')[0] );
    formData.append('field_count', FIELD_COUNT);
    formData.append('L2_id', $('#L2').val());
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
            $('#submitModal').modal('hide');
            window.location.href = window.location;
            //generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            $('#submitModal').modal('hide');
            generateAlert(false, "Somethinhg went wrong");
        }
    });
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
                <small class="text-muted">Field ${FIELD_COUNT+1}</small><br>
                <div class="form-group row">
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
                        <div class="help-block text-muted">Edit Here or visit <a href="https://html-online.com/editor/">this site</a> and paste the HTML code here.</div>
                    </div>
                </div>
                <div class="form-group text-center">
                    <button class="delete_field btn btn-sm btn-outline-danger" type="button" onclick="deleteField(this);">Delete Field ${FIELD_COUNT+1}</button>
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

//###################################################

function deleteField(obj) {
    if($('#fields_card .callout').length > 1) {
        // Delete current
        $(obj).parent().parent().remove();
        // Update field number for remaining element in DOM and there id's and name of elements
        $('#fields_card .callout').each(function(idx, node) {
            $(node).find('small').html(`Field ${idx+1}`);                                               // Changing number in feild card
            $(node).find('.delete_field').html(`Delete Field ${idx+1}`);                                // Changing the number in the delete button
            $(node).find('.exam_sidebar_title').attr("id", `exam_sidebar_title_${idx+1}`);              // Changing the id with appropriate number
            $(node).find('.exam_sidebar_title').attr("name", `exam_sidebar_title_${idx+1}`);            // Changing the name with appropriate number
            $(node).find('.exam_title').attr("id", `exam_title_${idx+1}`);                              // Changing the id with appropriate number
            $(node).find('.exam_title').attr("name", `exam_title_${idx+1}`);                            // Changing the name with appropriate number
            $(node).find('.exam_desc').attr("id", `exam_desc_${idx+1}`);                                // Changing the id with appropriate number
            $(node).find('.exam_desc').attr("name", `exam_desc_${idx+1}`);                              // Changing the name with appropriate number
            init_trumbowyg([`#exam_desc_${idx+1}`]);                                                    // Calling trumbowyg for exam_desc with changed id
        });
        FIELD_COUNT--;
    } else {
        generateAlert(false, "Atleast 1 Field should be there !");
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