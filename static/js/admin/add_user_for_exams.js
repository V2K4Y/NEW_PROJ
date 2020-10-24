let L1_DATA = [];
let L2_DATA = [];
let CURRENT_LAYOUT_ID = '';

window.onload = init();
function init() {
    let searchParams = new URLSearchParams(window.location.search);
    let id = searchParams.get('layout');
    CURRENT_LAYOUT_ID = id;
    showLayout(id);
}

function populateAllL1(l0_id) {
    $('.body .sm-btn').show();
    let url =  `/admin/add_exam_users?action=get_l1_data&l0_id=${l0_id}`;
    $.getJSON(url, function(response) {
        if (response.status) {
            let html = '';
            let data = response.result.data;
            L1_DATA = data;
            // Add table rows with l1 data
            $.each(data, function(_, value) {
                html += `
                <tr>
                    <td>${value[1]}</td>
                    <td>
                        <input type="text"><button type="button" class='exist_emails' id='${value[0]}' onclick="checkEmail(this.id);" style="margin-left: 5px;">Check Email</button>
                    </td>
                </tr>`;
            });
            let table_html = `
                <tr>
                    <th>L1 Exam Name</th>
                    <th>Email</th>
                </tr>
                ${html}
                `;
            $(`#${CURRENT_LAYOUT_ID} .user_table`).html(table_html);
            $(`#${CURRENT_LAYOUT_ID} .user_table`).show();
        }
    });
}

function populateAllL2(l1_id) {
    $('.body .sm-btn').show();
    let url =  `/admin/add_exam_users?action=get_l2_data&l1_id=${l1_id}`;
    $.getJSON(url, function(response) {
        if (response.status) {
            let html = '';
            let data = response.result.data;
            L2_DATA = data;
            // Add table rows with l2 data
            $.each(data, function(_, value) {
                html += `
                <tr>
                    <td>${value[1]}</td>
                    <td>
                        <input type="text"><button type="button" class='exist_emails' id='${value[0]}' onclick="checkEmail(this.id);" style="margin-left: 5px;">Check Email</button>
                    </td>
                </tr>`;
            });
            let table_html = `
                <tr>
                    <th>L2 Exam Name</th>
                    <th>Email</th>
                </tr>
                ${html}
                `;
            $(`#${CURRENT_LAYOUT_ID} .user_table`).html(table_html);
            $(`#${CURRENT_LAYOUT_ID} .user_table`).show();
        }
    });
}

function submitL1Users() {
    let l0_id = $('#L0').val();
    if (!l0_id) return generateAlert(false, 'Please select Level 0 first');
    // Prepare form data to submit
    let l1_user_data = [];
    $.each($('.exist_emails'), function(_, obj) {
        let id = obj.id;
        let l1_id = $('#' + id).attr('id');
        let user_id = $('#' + id).parent().attr('id');
        if (user_id && user_id !== '') l1_user_data.push([Number(l1_id), Number(user_id)]);
    });
    // Validation for all empty inputs
    if (l1_user_data.length == 0) return generateAlert(false, 'No One Valid User Email Found! Please add user Email');

    $('.body .sm-btn').prop('disabled', true);
    let url = `/admin/add_exam_users?action=update_l1_user&l1_user_data=${JSON.stringify(l1_user_data)}`;
    $.ajax({
        type: 'POST',
        url: url,
        contentType: false,
        success: function(response) {
            if (response.status) {
                generateAlert(true, 'User Assined for L1');
            }
            $('.body .sm-btn').prop('disabled', false);
        },
        error: function (xhr, status, err) {
            generateAlert(false, err);
            $('.body .sm-btn').prop('disabled', false);
        }
    });
}

function submitL2Users() {
    let l1_id = $('#L1').val();
    if (!l1_id) return generateAlert(false, 'Please select Level 1 section first');
    // Prepare form data to submit
    let l2_user_data = [];
    $.each($('.exist_emails'), function(_, obj) {
        let id = obj.id;
        let l2_id = $('#' + id).attr('id');
        let user_id = $('#' + id).parent().attr('id');
        if (user_id && user_id !== '') l2_user_data.push([Number(l2_id), Number(user_id)]);
    });
    // Validation for all empty inputs
    if (l2_user_data.length == 0) return generateAlert(false, 'No One Valid User Email Found! Please add user Email');

    $('.body .sm-btn').prop('disabled', true);
    let url = `/admin/add_exam_users?action=update_l2_user&l2_user_data=${JSON.stringify(l2_user_data)}`;
    $.ajax({
        type: 'POST',
        url: url,
        contentType: false,
        success: function(response) {
            if (response.status) {
                generateAlert(true, 'User Assined for L2');
            }
            $('.body .sm-btn').prop('disabled', false);
        },
        error: function (xhr, status, err) {
            generateAlert(false, err);
            $('.body .sm-btn').prop('disabled', false);
        }
    });
}

// Applying 'taxonomy_dropdown_updated' according to current layout by getting index from current_layout_id
$(`#L${CURRENT_LAYOUT_ID[1]}`).on('taxonomy_dropdown_updated', function (event) {
    let level_id = $(`#L${CURRENT_LAYOUT_ID[1] - 1} option:selected`).val();
    if(level_id) {
        if (CURRENT_LAYOUT_ID[1] == 1) populateAllL1(level_id);
        if (CURRENT_LAYOUT_ID[1] == 2) populateAllL2(level_id);
    }
})

// #######################################################################################
// Utility functions
// Assigning dynamic id to avoid id conflict for same ids in both layouts
function showLayout(id) {
    $('#button_div').hide();
    $('#' + id).show();
    if (id === 'l1_layout') {
        $(`#${id} select[name="L0"]`).attr('id', 'L0');
        $(`#${id} select[name="L1"]`).attr('id', 'L1');
    }
    if (id === 'l2_layout') {
        $(`#${id} select[name="L0"]`).attr('id', 'L0');
        $(`#${id} select[name="L1"]`).attr('id', 'L1');
        $(`#${id} select[name="L2"]`).attr('id', 'L2');
    }
    updateL0();
}

function generateAlert(status, msg) {
    if (status){
        $(".egAlertTop strong").css('color', '#4BB543');
    } else {
        $(".egAlertTop strong").css('color', '#FC100D');
    }
    $('.egAlertTop strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function checkEmail(id) {
    let email_str = $('#' + id).siblings("input").val().trim();
    let check_email = validateEmail(email_str);
    if (check_email) {
        let url = `/admin/add_exam_users?action=get_user_email&email=${email_str}`;
        $.getJSON(url, function(response) {
            if (response.status) {
                data = response.result.data;
                if (data.length) {
                    $('#' + id).parent().attr('id', data[0]);
                    $('#' + id).siblings("input").text(data[1]);
                    $('#' + id).siblings('input').css('color', 'green');
                }
                else {
                    $('#' + id).siblings('input').css('color', 'red');
                    $('#' + id).parent().attr('id', "");
                    generateAlert(false, 'Email Not Found');
                }
            }
        });
    } else {
        $('#' + id).siblings('input').css('color', 'red');
        $('#' + id).parent().attr('id', "");
        generateAlert(false, 'Invalid Email');
    }
}

// validate Email
function validateEmail(email) {
  const re = /^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
  return re.test(email);
}

function reset() {
    $('.body .sm-btn').hide();
    $(`#${CURRENT_LAYOUT_ID} .user_table`).hide();
    $(`#${CURRENT_LAYOUT_ID} .user_table`).children().remove();
}

// #######################################################################################
