"use strict";
window.onload = init;

let SELECTED_LEVEL = "L0";

function init() {
    if(WHITELABEL_PRIVILEDGE_CLIENT) {
        $('.remove_btn_for_priv_client').remove();
    }
}

function updateLevel(){
    let formData = new FormData($('#edit_category_form')[0]);
    let form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        $('button[type="submit"]').click();
        return;
    }
    let url = "/wl_admin/content/edit_categories";
    let new_name = $('#level_new_name').val().trim();
    let level_thumbnail = $('input[name="level_thumbnail"]').val();
    if(level_thumbnail === '' && new_name === $(`#${SELECTED_LEVEL} :selected`).text().trim()) {
        generateAlert(false, "New name same as old name, please change name to update!");
        return;
    } else if(!new_name) {
        generateAlert(false, "New name cannot be blank!");
        return;
    }
    formData.append('selected_level', SELECTED_LEVEL);
    formData.append('rename_level_id', $(`#${SELECTED_LEVEL}`).val());
    formData.append('new_name', new_name);
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (data) {
            if(data.code === 200){
                generateAlert(true, data.msg);
                window.setTimeout(updateL0, 2000);
            } else {
                generateAlert(false, data.msg);
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Server side error!");
        }
    });
}

function showLevelName() {
    // Function logic responsible to fill name of selected level.
    $('#level_new_name').val($(`#${SELECTED_LEVEL} :selected`).text().trim());
    $('input[name="level_thumbnail"]').val('');
    $('#level_thumbnail').hide();
    if (['L0', 'L2'].includes(SELECTED_LEVEL)) {
        $('#add_image_option').show();
    }
}

function ToggleLevel(element){
    // This function shows levels according to the selection made by user
    // For e.g this will hide L4 dropdown in L3 is selected to rename
    $("#edit_item, #footer_buttons").show();
    $("#edit_button").hide();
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
    $('.label_text').text(level_name_map[SELECTED_LEVEL]);
    $('#edit_item .btn-group').hide();
    $('#edit_item .btn-group select').prop('required', false);
    $('#add_image_option').hide();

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
        $('#edit_item .btn-group').show();
        $('#edit_item .btn-group select').prop('required', true);
    }
    showLevelName();
}

function populateLevel(next_level) {
    // This function is used to get L3's and L4's which are created by current wl_client only.
    // If we use the taxonomy_update function that is used for L0, L1 and L2 then all the L3 and L4 which are either created by Edugorilla or current wl_client will be visible.

    let curr_level = next_level === 'L3' ? 'L2' : 'L3';
    let url = `/wl_admin/content/edit_categories?action=populate_l3_l4&level=${next_level}&level_id=${$(`#${curr_level}`).val()}`;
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
        let url = `/wl_admin/content/edit_categories?action=populate_l5_test&level_id=${$(`#L4`).val()}`;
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
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

$('form').on('submit', function(e) {
    // Make filter form enter button to prevent default submit and choose get
    e.preventDefault();
    updateLevel();              // Call the custom submit function
});

$('#L0, #L1, #L2').on('taxonomy_dropdown_updated', function (event) {
    $('#L3').html('');
    if(SELECTED_LEVEL === 'L4'){
        $('#L4').html('');
    }
    showLevelName();
});

function buttonBackClick() {
    $("#edit_item, #footer_buttons").hide();
    $('#add_image_option, #edit_button').show();
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function showAddedImage(input) {
    let URL = window.URL || window.webkitURL;
    let file;
    if (file = input.files[0]) {
        let reader = new FileReader();
        reader.onload = function(e) {
            let image = new Image();
            image.src = reader.result;
            image.onload = function() {
                if (image.width != 56 && image.height != 56) {
                    generateAlert(false, "Image dimension should be: 56 x 56");
                    $(input).val('');
                    $('#level_thumbnail img').attr('src', '');
                    return;
                }
            };
            $('#level_thumbnail img').attr('src', e.target.result);
            $('#level_thumbnail').show();
            imageChangeHandlerImageFileChoosen(input);
        };
        reader.readAsDataURL(file);
    }
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $('#news_thumbnail').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});