"use strict";

window.onload = init_onload();

function init_onload() {
    updateL0('L5_Section');
    $('.card_001').fadeIn(500);
}

// Get Dropdown Question Data
function getQuestions() {
    const L5_id = document.getElementById("L5").value;
    const L5_Section = document.getElementById("L5_Section").value;
    if (!L5_Section)
        return;
    var url = '/admin/updateAjaxL5_SectionQuestion?L5_id=' + L5_id + "&L5_Section=" + L5_Section;
    Ajax(url, 'q_no_dropdown')
}

function Ajax(url, id) {
    // No need to call if the ID is not present. It can happen when some other JS is trying to use it and not all ids are present.
    if(!document.getElementById(id)) {
        return;
    }
    var xmlhttp = new XMLHttpRequest();
    xmlhttp.onreadystatechange = function () {
        if (this.readyState == 4 && this.status == 200) {
            var myArr = JSON.parse(this.responseText);
            var options = "";
            if(myArr.length==0){
                generateAlert(false, "This Section Doesn't Contain Any Questions.")
                obj.selectedIndex = -1;
                return;
            }
            for (var idx = 0; idx < myArr.length; ++idx) {
                child = myArr[idx];
                options += `<option value="${child[0]}"> ${child[1]}</option>`;
            }
            obj = document.getElementById(id);
            obj.innerHTML = options;
            c_val = getCookies()["qs_" + id];
            if (c_val) {
                obj.value = c_val;
            } else {
                obj.selectedIndex = -1;
            }
           var event = new Event('taxonomy_dropdown_updated');
           obj.dispatchEvent(event);
        }
    }
    xmlhttp.open("GET", url, true);
    xmlhttp.send();
    return true;
}

//Deleting Question And Maintaining Continuity
function submitCheck() {
    var form_handle = $('form');
    if(submitConfirm()){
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
                    generateAlert(true, 'Question Deleted Successfully');
                    setTimeout(function(){
                        window.location.reload();
                    }, 2000);
                } else {
                    generateAlert(false, 'Something went wrong');
                }
            },
            error: function (xhr, status, err) {
                generateAlert(false, "Something went wrong");
            }
        });
    }
}
function submitConfirm() {
    L5_id = document.getElementById("L5").value;
    L5_Section = document.getElementById("L5_Section").value;
    return confirm('Do you really want to delete this question ?');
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

// Add event listener so that automatically updated "L5_Section" from cookie triggers change event
$('#L5_Section').on('taxonomy_dropdown_updated', function(event) {
    // This will make sure when the user randomly changes other level, the state of button and message changes
    $('#L5_Section').trigger('change');
});