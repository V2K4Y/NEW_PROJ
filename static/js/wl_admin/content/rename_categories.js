"use strict";
window.onload = init;

let SELECTED_LEVEL = "L0";

function init() {
    if(WHITELABEL_PRIVILEDGE_CLIENT) {
        $('.remove_btn_for_priv_client').remove();
    }
}

function renameLevel(){
    let form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        $('button[type="submit"]').click();
        return;
    }
    let url = "/wl_admin/content/rename_categories";
    let rename_level_id = $(`#${SELECTED_LEVEL}`).val();
    let new_name = $('#level_new_name').val().trim();
    if(new_name === $(`#${SELECTED_LEVEL} :selected`).text().trim()) {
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
            window.setTimeout(updateL0, 2000);
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(error) {
        generateAlert(false, "Server side error!");
    });
}

function showLevelName() {
    // Function logic responsible to fill name of selected level.
    $('#level_new_name').val($(`#${SELECTED_LEVEL} :selected`).text().trim());
}

function ToggleLevel(element){
    // This function shows levels according to the selection made by user
    // For e.g this will hide L4 dropdown in L3 is selected to rename
    $("#rename_item, #footer_buttons").show();
    $("#rename_button").hide();
    updateL0();
    SELECTED_LEVEL = element.value;
    let level_name_map = {
        'L0': 'Level 0',
        'L1': 'Level 1',
        'L2': 'Level 2',
        'L3': 'Level 3',
        'L4': 'Level 4',
        'L5': 'Level 5'
    };
    $('#label_text').text(level_name_map[SELECTED_LEVEL]);
    $('#rename_item .btn-group').hide();
    $('#rename_item .btn-group select').prop('required', false);
    if (SELECTED_LEVEL === 'L0'){
        $("#hidden_card_l0").show();
        $("#hidden_card_l0 select").prop('required', true);
    }
    else if (SELECTED_LEVEL === 'L1'){
        $("#hidden_card_l0, #hidden_card_l1").show();
        $("#hidden_card_l0 select, #hidden_card_l1 select").prop('required', true);
    }
    else if (SELECTED_LEVEL === 'L2'){
        $("#hidden_card_l0, #hidden_card_l1, #hidden_card_l2").show();
        $("#hidden_card_l0 select, #hidden_card_l1 select, #hidden_card_l2 select").prop('required', true);
    }
    else if (SELECTED_LEVEL === 'L3') {
        $("#hidden_card_l0, #hidden_card_l1, #hidden_card_l2, #hidden_card_l3").show();
        $("#hidden_card_l0 select, #hidden_card_l1 select, #hidden_card_l2 select, #hidden_card_l3 select").prop('required', true);
    }
    else if (SELECTED_LEVEL === 'L4') {
        $("#hidden_card_l0, #hidden_card_l1, #hidden_card_l2, #hidden_card_l3, #hidden_card_l4").show();
        $('#hidden_card_l0 select, #hidden_card_l1 select, #hidden_card_l2 select, #hidden_card_l3 select, #hidden_card_l4 select').prop('required', true);
    }
    else if (SELECTED_LEVEL === 'L5') {
        $('#rename_item .btn-group').show();
        $('#rename_item .btn-group select').prop('required', true);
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

function populateL5(next_level) {
    if (SELECTED_LEVEL === 'L4') {
        showLevelName();
    } else {
        let url = `/wl_admin/content/rename_categories?action=populate_l5_test&level_id=${$(`#L4`).val()}`;
        $.get(url, function (response) {
            let data = response.result.data;
            let options = "";
            for (let idx = 0; idx < data.length; ++idx) {
                child = data[idx];
                options += `<option value="${child[0]}"> ${child[1]}</option>`;
            }
            $(`#${next_level}`).html(options);
            showLevelName();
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