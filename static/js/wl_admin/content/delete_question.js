"use strict";

window.onload = init_onload();

function init_onload() {
    updateL0('L5_Section');
    $('.card_001').fadeIn(500);
}

//Get Dropdown Question Data
function getQuestions() {
    L5_id = document.getElementById("L5").value;
    L5_Section = document.getElementById("L5_Section").value;
    if (!L5_Section)
        return;
    var url = '/admin/updateAjaxL5_SectionQuestion?L5_id=' + L5_id + "&L5_Section=" + L5_Section;
    ajax(url, 'q_no_dropdown', false)
}

//Deleting Question And Maintaining Continuity
function submitCheck() {
    var form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }
    var url = '/wl_admin/content/delete_question?action=deleteQuestion';
    var formData = new FormData($('form')[0]);
    var l5_id = $('#L5').val();
    formData.append('l5_id', l5_id);
    var q_id = $('#q_no_dropdown').val();
    formData.append('qid', q_id);
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            if(resp.status) {
                generateAlert(true, resp.msg);
            } else {
                generateAlert(false, 'Something went wrong');
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        }
    });
}

// Generate Alert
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
// ####################################################################################################