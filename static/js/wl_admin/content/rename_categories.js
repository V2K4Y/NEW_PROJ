"use strict";

let SELECTED_LEVEL = "L3";

function renameLevel(){
    let form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        $('#form_submit').click();
        return;
    }
    let url = "/wl_admin/content/rename_categories";
    let rename_level_id = (SELECTED_LEVEL === "L0") ? $(`#L0_rename`).val() : $(`#${SELECTED_LEVEL}`).val();
    let new_name = $('#level_new_name').val().trim();
    let selected_level_id_tag = (SELECTED_LEVEL === "L0") ? 'L0_rename' : SELECTED_LEVEL;
    if(new_name === $(`#${selected_level_id_tag} :selected`).text().trim()) {
        generateAlert(false, "New name same as old name, please change name to update!");
        return;
    } else if(!new_name) {
        generateAlert(false, "New name cannot be blank!");
        return;
    }
    let data = {
        'selected_level': SELECTED_LEVEL,
        'rename_level_id': rename_level_id,
        'new_name': new_name
    };
    $.post(url, data).done(function(response) {
        if (response.status) {
            generateAlert(true, response.msg);
            window.setTimeout(updateDataOnSubmit, 2000);
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(error) {
        generateAlert(false, "Server side error!");
    });
}

function showLevelName() {
    // Function logic responsible to fill name of selected level.
    if (SELECTED_LEVEL == 'L0'){
        $('#level_new_name').val($(`#L0_rename :selected`).text().trim());
    } else{
        $('#level_new_name').val($(`#${SELECTED_LEVEL} :selected`).text().trim());
    }
}

function ToggleLevel(element){
    // This function shows levels according to the selection made by user
    // For e.g this will hide L4 dropdown in L3 is selected to rename
    $("#rename_item, #footer_buttons").show();
    $("#rename_button").hide();

    SELECTED_LEVEL = element.value;
    if (element.value === 'L0'){
        $("#only_for_L0").show();
        $("#l3_l4_form").hide();
        $('#label_text').text("Level 0");
        showLevel0();
    }
    else{
        $("#l3_l4_form").show();
        $("#only_for_L0").hide();
        updateL0();
    }
    if ( element.value === 'L3') {
        $('#label_text').text("Level 3");
        $("#hidden_card").hide();
        $("#hidden_card select").prop('required', false);
    }else if(element.value === 'L4') {
        $('#label_text').text("Level 4");
        $("#hidden_card").show();
        $("#hidden_card select").prop('required', true);
    }
    showLevelName();
}

function populateLevel(next_level) {
    // This function is used to get L3's and L4's which are created by current wl_client only.
    // If we use the taxonomy_update function that is used for L0, L1 and L2 then all the L3 and L4 which are either created by Edugorilla or current wl_client will be visible.

    let curr_level = next_level === 'L3' ? 'L2' : 'L3';
    let url = `/wl_admin/content/rename_categories?action=populate_l3_l4&level=${next_level}&level_id=${$(`#${curr_level}`).val()}`;
    $.get(url, function (response) {
        let data = response.result.data;
        let options = "";
        for (let idx = 0; idx < data.length; ++idx) {
            child = data[idx];
            options += `<option value="${child[0]}"> ${child[1]}</option>`;
        }
        $(`#${next_level}`).html(options);
        showLevelName();
        if(SELECTED_LEVEL === 'L4' && curr_level === 'L2') {
            populateLevel('L4');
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

$('form').on('submit', function(e) {
    // Make filter form enter button to prevent default submit and choose get
    e.preventDefault();
    renameLevel();              // Call the custom submit function
});

$('#L0, #L1, #L2').on('taxonomy_dropdown_updated', function (event) {
    $('#L3').html('');
    if(SELECTED_LEVEL === 'L4'){
        $('#L4').html('');
    }
    showLevelName();
});

function buttonBackClick() {
    $("#rename_item, #footer_buttons").hide();
    $("#rename_button").show();
}

function showLevel0() {
    // This function is used to get L)'s which are created by current wl_client only.
    // If we use the taxonomy_update function that is used for L0 which are either created by Edugorilla or current wl_client will be visible.
    $("#l3_l4_form").hide()
    let url = `/wl_admin/content/rename_categories?action=populate_l0`;
    $.get(url, function (response) {
        let data = response.result.data;
        let options = "";
        for (let idx = 0; idx < data.length; ++idx) {
            let child = data[idx];
            options += `<option value="${child[0]}"> ${child[1]}</option>`;
        }
        $(`#L0_rename`).html(options).trigger('change');
    });
}

function updateDataOnSubmit(){
    if (SELECTED_LEVEL === "L0"){
        showLevel0();
    } else {
        updateL0();
    }
}