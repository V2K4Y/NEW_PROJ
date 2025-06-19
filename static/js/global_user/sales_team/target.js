"use strict;"

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC * 60;
const CONST_HOUR = CONST_MIN * 60;
const CONST_DAY = CONST_HOUR * 24;
const CONST_MONTH = CONST_DAY * 30;


window.onload = init;


function init() {
    generateSalesTeamTable();
    $('#date').prop('max', `${new Date().toISOString().split('T')[0]}`);
}


function generateSalesTeamTable() {
    let url = '/api/v1/global_user/sales_team/target?action=get_all_sales_representatives';
    $.get(url, function (resp) {
        if (resp.status) {
            let json_data = resp['result']['data'];
            let html = '';
            let option_html = "";
            if (json_data.length) {
                $.each(json_data, function (idx, node) {
                    let last_target_html = '';
                    if(node[4]) {
                        last_target_html = `
                            <div>&#8377; ${round2DecimalPlaces(node[5])}</div>
                            <div class="small text-muted">${localDatetimeString(node[4], {year: 'numeric', month: 'short'})}</div>`;
                    } else {
                        last_target_html = `<div class="small text-muted">-- not set --</div>`;
                    }
                    html += `
                        <tr id="user_id_${node[0]}">
                            <td>${idx + 1}</td>
                            <td>${node[1]}</td>
                            <td>
                                ${node[2]}<br>
                                ${node[6]}
                            </td>
                            <td style="min-width: 8em;">
                                <div>${localDatetimeString(node[3])}</div>
                                <div class="small text-muted">${getTimeDifferenceFromCurrentTime(node[3])}</div>
                            </td>
                            <td class="col_5_last_target">${last_target_html}</td>
                            <td>
                                <button class="btn btn-sm btn-primary" onclick='generateRepresentativeTargetsCard(this, ${node[0]}, "${node[1]}", "${node[3]}")'>
                                All Months Target
                                </button>
                            </td>
                        </tr>`;
                    option_html += `<option value="${node[0]}">${node[1]}</option>`;
                });
                html = `
                    <div class="table-responsive text-center">
                        <table class="table table-bordered table-hover mb-0">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Name</th>
                                    <th>Contact Details
                                        <div class="small text-muted">(Phone
                                            <br> Email)
                                        </div>
                                    </th>
                                    <th>Joining Date</th>
                                    <th>
                                        <div>Latest Month Target</div>
                                        <div class="small text-muted">Exclusive of GST</div>
                                    </th>
                                    <th>Target Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${html}
                            </tbody>
                        </table>
                    </div>`;
                
                document.getElementById('remove_user').innerHTML = option_html;
                document.getElementById('transfer_to_user').innerHTML = option_html;
            } else {
                html = `
                    <div class="text-center" style="display: none;">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No sales team memebrs added</div>
                    </div>`;
            }
            $('#card_team_members .card-body').html(html);
            $('#card_team_members').fadeIn();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Something went wrong");
    });
}


function generateRepresentativeTargetsCard(btn_node, user_id, user_name, date_of_joining) {
    // Disable the button
    $(btn_node).prop("disabled", true);

    let url = '/api/v1/global_user/sales_team/target?action=get_representative_sales_target_data_by_id';
    let request_ds = { 'representative_id': user_id };
    $.get(url, request_ds, function (resp) {
        if (resp.status) {
            let json_data = resp['result']['data'];
            let already_set_targets_month_wise_ist_ds = {};
            $.each(json_data, function (_, node) {
                let key = moment(getStandardDate(node[0])).utcOffset("+0530").format("MMMM YYYY");
                already_set_targets_month_wise_ist_ds[key] = node[1];
            });
            let date_ranges_array_ist_from_joining = getISTMonthBandsFromGivenDateToCurrentDate(date_of_joining);
            let table_html = '';
            $.each(date_ranges_array_ist_from_joining, function (idx, month_start_ist) {
                let target_amount = "", month_start_ist_string = month_start_ist.format("MMMM YYYY");
                if (month_start_ist_string in already_set_targets_month_wise_ist_ds) {
                    target_amount = already_set_targets_month_wise_ist_ds[month_start_ist_string];
                }
                let action_cell_html = `
                    <button type="button" class="btn btn-sm btn-primary edit_set_target_button" onclick="showMonthTargetUpdateInterface(this)" style="min-width: 8em;">${target_amount === "" ? "Set Target" : "Update Target"}</button>
                    <form style="display: none;">
                        <input type="number" value="${target_amount}" name="month_target_value" style="vertical-align: middle;" required>
                        <button type="button" class="btn btn-sm btn-primary" onclick="updateRepresentativeTarget(this)" style="vertical-align: middle;">
                            <i class="fa fa-save"></i> Save
                        </button>
                        <div class="small text-muted">Please type value exclusive of GST</div>
                        <input type="text" name="hidden_data_field" value="${btoa(JSON.stringify([user_id, month_start_ist.format()]))}" style="display: none;">
                        <!-- Hidden submit field for form validity check -->
                        <input type="submit" style="display: none;">
                    </form>`;
                table_html += `
                    <tr>
                        <td>${idx + 1}</td>
                        <td>${month_start_ist_string}</td>
                        <td>${target_amount === "" ? '<div class="small text-muted">-- not set --</div>' : "&#8377; " + round2DecimalPlaces(target_amount)}</td>
                        <td>${action_cell_html}</td>
                    </tr>`;
            });
            $('#container_member_sales_target .card-header strong').html(`${user_name}'s Target`);
            $('#container_member_sales_target tbody').html(table_html);
            $('#card_team_members').fadeOut(400, function () {
                // Show the new table
                $('#container_member_sales_target').fadeIn();
                // Enable the button
                $(btn_node).prop("disabled", false);
            });
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Something went wrong");
    });
}


function showMonthTargetUpdateInterface(edit_set_target_button, reverse=false) {
    if(!reverse) {
        $(edit_set_target_button).fadeOut(400, function () {
            $(edit_set_target_button).parent().find('form').fadeIn();
        });
    } else {
        $(edit_set_target_button).parent().find('form').fadeOut(400, function () {
            $(edit_set_target_button).fadeIn();
        });
    }
}


function updateRepresentativeTarget(submit_btn_node) {
    function getRequestDS(form_node) {
        let month_target_value = form_node.find("input[name='month_target_value']").val();
        let hidden_data_field = JSON.parse(atob(form_node.find("input[name='hidden_data_field']").val()));
        let date_day_ist_array = [], month_start_date_ist = moment(hidden_data_field[1]);
        let month_end_date_ist_format = month_start_date_ist.clone().add(1, 'month').subtract('1', 'day').format();
        let month_temp_date_ist = month_start_date_ist;
        while (true) {
            date_day_ist_array.push(month_temp_date_ist.format('YYYY-MM-DD') + ' 00:00:00 +0530')
            if (month_temp_date_ist.format() == month_end_date_ist_format) {
                break
            }
            month_temp_date_ist = month_temp_date_ist.add(1, 'day');
        }
        return {
            'user_id': hidden_data_field[0],
            'month_target_value': month_target_value,
            'date_day_ist_array': JSON.stringify(date_day_ist_array),
        };
    }
    let form_node = $(submit_btn_node).parent();
    if (!form_node[0].checkValidity()) {
        form_node.find(":submit").click();
        return;
    }
    $(submit_btn_node).attr('disabled', true);
    let url = '/api/v1/global_user/sales_team/target?action=save_representative_target_data';
    let request_ds = getRequestDS(form_node);
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            // Hide the edit button interface
            let edit_set_target_button = $(submit_btn_node).parents('td').find('.edit_set_target_button');
            showMonthTargetUpdateInterface(edit_set_target_button, true);
            // Enable the disabled button
            $(submit_btn_node).attr('disabled', false);
            // Update the existing target value shown in current table
            $(submit_btn_node).parents('tr').find('td:eq(2)').html(`&#8377; ${request_ds['month_target_value']}`);
            // If this is for the latest month of the current person or it is the only target updated for the current user in which case it would be reflected in the main table, then it should be updated there also.
            let first_non_empty_updated = true, clicked_button_idx = parseInt($(submit_btn_node).parents('tr').find('td:eq(0)').text())-1;
            $(submit_btn_node).parents('tbody').find('tr td:nth-child(3)').each(function(idx_row, node) {
                if(node.textContent != "-- not set --" && idx_row < clicked_button_idx) {
                    first_non_empty_updated = false;
                }
            });
            if(first_non_empty_updated) {
                let html = `
                    <div>&#8377; ${request_ds['month_target_value']}</div>
                    <div class="small text-muted">${$(submit_btn_node).parents('tr').find('td:eq(1)').text()}</div>`;
                $(`#user_id_${request_ds['user_id']} .col_5_last_target`).html(html);
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Something went wrong");
    });
}

function backToSalesTeamPage() {
    $('#container_member_sales_target').fadeOut(400, function () {
        $('#card_team_members').fadeIn();
    });
}

function createGlobalUser(reset_existing_phone=false) {
    let form_node = $('#id_create_new_global_user form');
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    $(`form button`).prop('disabled', true);
    let url = `/api/v1/global_user/sales_team/target?action=create_new_global_user`;
    let data = $(`form`).serialize();
    // Used to add reset ecisting phone number key if confirm with user
    data += reset_existing_phone === true ? '&reset_existing_phone=true' : '';
    $.post(url, data).done(function (response) {
        if (response.status) {
            let data = response.result.data;            
            if (!reset_existing_phone && data != 1) {
                $('#id_create_new_global_user #create_new_user_button').text('Proceed').attr('onclick', 'createGlobalUser(true)');
                $('#id_create_new_global_user #reset_phone_number_element').html(`
                    <div class="table-responsive text-center">
                        <table class="table table-bordered table-hover mb-0">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Phone Number</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>${data.user_name}</td>
                                    <td>${data.user_email}</td>
                                    <td>${data.user_phone}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>    
                    <ul class="mt-2">
                        <li class="small text-muted">The phone number is already associated with another user. Details of that user are provided above.</li>
                        <li class="small text-muted">Proceed to reset the phone number from the existing user and creating a new user with it.</li>
                    </ul>
                `).show();
            } else {
                alert('Global User Created. Login Credentials Sent via Mail');
                location.reload();  
            }
        } else {
            alert(response.msg);
        }
    }).fail(function (error) {
        alert('Something went wrong! Please try again later.');
    }).always(function () {
        $(`form button`).prop('disabled', false);
    });
}

function validatePhoneNumber(e) {
    // On any key press    
    if (!(48 <= e.keyCode && e.keyCode <= 57) || $('#phone').val().length > 9) {
        e.preventDefault();
        return;
    }
}

function resetExistingPhoneNumber() {
    // On any change in phone number, reset the changes to show the details of existing phone number.
    $('#id_create_new_global_user #create_new_user_button').text('Create Global User').attr('onclick', 'createGlobalUser()');
    $('#id_create_new_global_user #reset_phone_number_element').html('').hide();
}

// ####################################### UTILS ###########################################


function getISTMonthBandsFromGivenDateToCurrentDate(joining_date) {
    // Get IST start of month
    let curr_month_start_ist = moment().utcOffset("+05300").startOf('month');
    // Joining data IST start of month
    let joining_date_month_start_ist = moment(joining_date).utcOffset("+05300").startOf('month');
    if (curr_month_start_ist < joining_date_month_start_ist) {
        // Extra precautionary check to prevent infinite loop going in below "while" construct
        return null;
    }

    let temp_date_data = null, date_ranges_array_ist = [joining_date_month_start_ist];
    while (true) {
        if (date_ranges_array_ist[date_ranges_array_ist.length - 1].format() == curr_month_start_ist.format()) {
            break
        }
        temp_date_data = date_ranges_array_ist[date_ranges_array_ist.length - 1].clone().add(1, "month");
        date_ranges_array_ist.push(temp_date_data);
    }
    return date_ranges_array_ist.reverse();
}

function round2DecimalPlaces(x) { 
    return Number(Math.round(x+'e2')+'e-2'); 
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}

function localDatetimeString(date, options=null) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    if(options === null) {
        options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    }
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    date = getStandardDate(date);
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var unit_val = 0;
    if (difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's' : ''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's' : ''} ago`;
    }
}

function transferAllClients(button) {
    let form_node = $('#remove_global_user form');
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    $(button).prop('disabled', true);
    let url = `/api/v1/global_user/sales_team/target?action=remove_global_user`;
    let data = $('#remove_global_user form').serialize();
    $.post(url, data).done(function (response) {
        if (response.status) {
            alert('The global user is removed and the clients have been sucessfully transferred.');
            location.reload();
        } else {
            alert(response.msg);
        }
    }).fail(function (error) {
        alert('Something went wrong! Please try again later.');
    }).always(function () {
        $(button).prop('disabled', false);
    });
}

$('#id_create_new_global_user').on('hidden.bs.modal', function () {
    $('#id_create_new_global_user form')[0].reset();
    // On close modal, reset the changes to show the details of existing phone number.
    $('#id_create_new_global_user #create_new_user_button').text('Create Global User').attr('onclick', 'createGlobalUser()');
    $('#id_create_new_global_user #reset_phone_number_element').html('').hide();
});
// #########################################################################################