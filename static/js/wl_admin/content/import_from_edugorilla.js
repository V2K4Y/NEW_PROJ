/*
    This is not a piece of code, but a piece of magic.
    Let it embrace your life, and you will feel the joy of love again.
                                            - 21 Nov 2018 (commit id: ca21ac871624305558cbd427c534e2619015215e)
*/

"use strict";
window.onload = updateNextCard(-1, null);
var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
var STORE_AGE = 4;       // In seconds

function btnAction(obj) {
    /*
    If the btn is already active, no need to call below. This saves un-necessary API call.
    Only in 1 case this has to be differentitated, when the all are active with triggered switch. In such cases,
    we can enter the below block after checking the state of activate_all switch.
    Hence switch in same card level should always be deactivated in general by single button click.
    */
    var curr_level = parseInt($(obj).attr('id').split('_')[0][1]);
    var activate_switch = $(`#L${curr_level} div:eq(2) div input`);
    if (!$(obj).hasClass("active") || activate_switch.prop('checked')) {
        console.log("level:", curr_level);
        // Remove active from all
        $(`#L${curr_level}`).find('button').each(function (_, node) {
            $(node).removeClass("active");
        });
        // Activate current
        $(obj).addClass("active");
        // General deactivation of switch
        activate_switch.prop('checked', false);
        // Update the next card
        var id = $(obj).attr('id').split('_')[1];
        updateNextCard(curr_level, id);
    }
    // Show submit only after a button action or activate all (submit is hidden in general)
    $('#mySubmit').show();
}

function updateNextCard(caller_level, id) {
    if (id == null) {
        // This happens only for the first call
        var url = "/wl_admin/content/import_from_edugorilla?action=get_exam_names";
    } else {
        var url = `/wl_admin/content/import_from_edugorilla?action=get_exam_names&L${caller_level}_id=` + id;
    }
    var curr_level = caller_level + 1;
    $.getJSON(url, function (json_data) {
        // Update card buttons
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += getBtnElement(curr_level, node);
        });
        $(`#L${curr_level} div:eq(1)`).html(temp);
        // Show the overall card
        $(`#L${curr_level}`).parent().show();
        // Add activate button
        $(`#L${curr_level} div:eq(2)`).html(getSwitchElement());
        if (id != null) {
            // Activate all buttons as general propoerty except first call
            $(`#L${curr_level} div:eq(2) input`).click();
            // Chain clean next cards
            chainClean(curr_level);
        }
    });
}

function getBtnElement(level, node) {
    return `
        <button class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L${level}_${node[0]}" onclick="btnAction(this)">
            ${node[1]}
        </button>`;
}

function getSwitchElement() {
    return `
        <div class="row" style="margin-top: 6px;">
            <div class="col-6 col-sm-6 col-md-6 text-right">
                <b>Activate all</b>
            </div>
            <div class="col-6 col-sm-6 col-md-6 text-left">
                <label class="switch switch-label switch-pill switch-primary">
                    <input class="switch-input" type="checkbox" onclick="activateSwitchAction(this);">
                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                </label>
            </div>
        </div>
        `;
}

function activateSwitchAction(obj) {
    var buttons = $(obj).parent().parent().parent().parent().parent().find('div.card-body').find('button');
    if ($(obj).prop('checked')) {
        // Activate all for current
        $(buttons).each(function (_, node) {
            $(node).addClass("active");
        });
        // Clean all cards at next level & explictly tell chainClean() not to uncheck the switch
        var curr_level = parseInt($(buttons[0]).parent().parent().attr('id').split('_')[0][1]);
        chainClean(curr_level, true);
    } else {
        $(buttons).each(function (_, node) {
            $(node).removeClass("active");
        });
    }
    // Show submit only after a button action or activate all (submit is hidden in general)
    $('#mySubmit').show();
}

function chainClean(curr_level, triggered_by_activate_action = false) {
    // Add complete mark in previous
    $(`#L${curr_level - 1} div:eq(0) span:eq(0)`).html('<i class="nav-icon cui-task"></i>&nbsp;&nbsp;');
    // Add star mark in current
    $(`#L${curr_level} div:eq(0) span:eq(0)`).html(`<i class="nav-icon cui-star"></i>&nbsp;&nbsp;`);
    // Clean all cards after curr_level
    for (var idx = curr_level + 1; idx <= 4; idx++) {
        $(`#L${idx} div:eq(1)`).html('');
        $(`#L${idx} div:eq(2)`).html('');
        $(`#L${idx} div:eq(0) span:eq(0)`).html('');
        $(`#L${idx}`).parent().hide();
    }
    /*
    Cases:
        1. In normal cases, chainCLean() would be called by single button click. Hence it should always check for unchecking the activate all switch
           Because if it was activated by activateSwitchAction(), then any click on a single button of same card should deactivate it.
           Hence it should do the following:
                > Activate the switch of next indicating that all are selected, if no-one disturbs it

        2. However chainCLean() can also be triggered by activateSwitchAction(), where the expected behavious should be:
                > Uncheck the default triggered active switch of next card (otherwise the submit test will fail)
                > Remove active from any button in next card (otherwise the submit test will fail)
    */
    if (triggered_by_activate_action) {
        $(`#L${curr_level + 1} div:eq(2) div input`).prop('checked', false);
        $(`#L${curr_level + 1} div:eq(1)`).find('button').each(function (_, node) {
            $(node).removeClass("active");
        });
    } else {
        $(`#L${curr_level + 1} div:eq(2) div input`).click();
    }
}

function verifySelectionsConfirmSubmit() {
    /*
    If (the submit was triggered after checking any of the "Activate all",):
        send the id of the previous activated card.
    Else:
        send the id of last activated card
    Note: These have to be done only after checks to prevent unknown corner cases, reason why "check_count" & "check_stat" is used
    */
    function getActiveButtonIndex(buttons) {
        var local_count = 0;
        var local_idx = null;
        var name = null;
        buttons.each(function (idx_btn, node) {
            if ($(node).hasClass('active')) {
                local_count += 1;
                local_idx = parseInt($(node).attr('id').split('_')[1]);
                name = $(node).text().trim();
            }
        });
        return [local_count, local_idx, name];
    }
    // Verifying Selections
    var data = { 'all_active_count': 0, 'check_stat': null, 'single_active_check_passed': true };
    var last_btn_name = null;
    for (var idx_card = 0; idx_card <= 4; idx_card++) {
        if ($(`#L${idx_card} div:eq(2) div input`).prop('checked')) {
            if (idx_card == 0) {
                data.check_stat = [-1, null];
            } else {
                // Get the id of the previous checked card
                var buttons = $(`#L${idx_card - 1} button`);
                var local_stat = getActiveButtonIndex(buttons);
                data.check_stat = [idx_card - 1, local_stat[1]];
                last_btn_name = local_stat[2];
            }
            data.all_active_count += 1;
        } else {
            var buttons = $(`#L${idx_card} button`);
            var local_stat = getActiveButtonIndex(buttons);
            if (local_stat[0] == 1) {
                data.check_stat = [idx_card, local_stat[1]];
                last_btn_name = local_stat[2];
            } else if (local_stat[1] > 1) {
                data.single_active_check_passed = false;
                break;
            }
        }
    }
    /*
    Based on above:
        1. if 'all_active_count' > 1            - wrong
        2. if 'single_active_check' == false    - wrong
    */
    console.log('>> data', data);
    if (data.all_active_count > 1 || !data.single_active_check_passed || !data.check_stat) {
        alert('Somethinhg went wrong.');
    } else {
        // Update the modal text
        if (data.check_stat[0] == -1) {
            $('#optional_yyzz').hide();
            $('#xxyy').html("all the EduGorilla hosted exams");
        } else {
            $('#optional_yyzz').show();
            $('#xxyy').html(last_btn_name);
        }
        // Dump the data locally
        $('#quantum_hypocrisy_in_parallel_universe').html(JSON.stringify(data));
        // Activate the modal
        $('#dangerModal').modal("show");
    }
}

function submitAction() {
    $("#importbtn").attr('disabled', true);
    $("#importbtn").css('cursor', 'not-allowed');
    var url = "/wl_admin/content/import_from_edugorilla";
    $.ajax({
        type: 'POST',
        url: url,
        data: $('#quantum_hypocrisy_in_parallel_universe').html(),
        contentType: 'application/json',
        dataType: 'json',
        success: function () {
            // Hide the modal
            $('#dangerModal').modal("hide");
            window.location = "/wl_admin";
            // Dump in session to be shown at next page
            sessionStorageDumpData("Successfully imported");
        },
        error: function (xhr, status, err) {
            alert('Somethinhg went wrong.');
        }
    });
}

function sessionStorageDumpData(msg) {
    var sess_json = JSON.stringify({
            'MSG': msg,
            'DUMP_TIME': (new Date()).getTime(),
            'STORE_AGE': STORE_AGE
        });
    sessionStorage.setItem(SESSION_STORE_KEY_NAME, sess_json);
}
