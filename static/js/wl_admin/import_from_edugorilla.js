/*
    This is not a piece of code, but a piece of magic.
    Let it embrace your life, and you will feel the joy of love again.
                                            - 21 Nov 2018 (commit id: ca21ac871624305558cbd427c534e2619015215e)
*/

"use strict";
window.onload = init();
function init() {
    chaninClean(-1);
    getL0();
}
// #####################################################
function getL0() {
    //chaninClean(-1);
    var url = "/api/v1/wl_admin/content_import_ajax";
    $.getJSON(url, function (json_data) {
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += `<button class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L0_${node[0]}" onclick="L0_action(this)">${node[1]}</button>`;
        });
        $('#L0 div:eq(1)').html(temp);
        activateAll('L0');
    });
}
function L0_action(obj) {
    // Remove active from all
    $('#L0').find('button').each(function (_, node) {
        $(node).removeClass("active");
    });
    // Activate current
    $(obj).addClass("active");
    // Load L1
    getL1($(obj).attr("id"));
}
// #####################################################
function getL1(L0_id) {
    L0_id = L0_id.split('_')[1];
    var url = "/api/v1/wl_admin/content_import_ajax?L0_id=" + L0_id;
    $.getJSON(url, function (json_data) {
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += `<button class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L1_${node[0]}" onclick="L1_action(this)">${node[1]}</button>`;
        });
        $('#L1 div:eq(1)').html(temp);
        activateAll('L1');
        chaninClean(0);
    });
}
function L1_action(obj) {
    // Remove active from all
    $('#L1').find('button').each(function (_, node) {
        $(node).removeClass("active");
    });
    // Activate current
    $(obj).addClass("active");
    // Load L2
    getL2($(obj).attr("id"));
}
// #####################################################
function getL2(L1_id) {
    L1_id = L1_id.split('_')[1];
    var url = "/api/v1/wl_admin/content_import_ajax?L1_id=" + L1_id;
    $.getJSON(url, function (json_data) {
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += `<button class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L2_${node[0]}" onclick="L2_action(this)">${node[1]}</button>`;
        });
        $('#L2 div:eq(1)').html(temp);
        activateAll('L2');
        chaninClean(1);
    });
}
function L2_action(obj) {
    // Remove active from all
    $('#L2').find('button').each(function (_, node) {
        $(node).removeClass("active");
    });
    // Activate current
    $(obj).addClass("active");
    // Load L3
    getL3($(obj).attr("id"));
}
// #####################################################
function getL3(L2_id) {
    L2_id = L2_id.split('_')[1];
    var url = "/api/v1/wl_admin/content_import_ajax?L2_id=" + L2_id;
    $.getJSON(url, function (json_data) {
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += `<button class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L3_${node[0]}" onclick="L3_action(this)">${node[1]}</button>`;
        });
        $('#L3 div:eq(1)').html(temp);
        activateAll('L3');
        chaninClean(2);
    });
}
function L3_action(obj) {
    // Remove active from all
    $('#L3').find('button').each(function (_, node) {
        $(node).removeClass("active");
    });
    // Activate current
    $(obj).addClass("active");
    // Load L4
    getL4($(obj).attr("id"));
}
// #####################################################
function getL4(L3_id) {
    L3_id = L3_id.split('_')[1];
    var url = "/api/v1/wl_admin/content_import_ajax?L3_id=" + L3_id;
    $.getJSON(url, function (json_data) {
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += `<button class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L4_${node[0]}" onclick="L4_action(this)">${node[1]}</button>`;
        });
        $('#L4 div:eq(1)').html(temp);
        activateAll('L4');
        chaninClean(3);
    });
}
function L4_action(obj) {
    // Remove active from all
    $('#L4').find('button').each(function (_, node) {
        $(node).removeClass("active");
    });
    // Activate current
    $(obj).addClass("active");
    chaninClean(4);
}
// #####################################################
function activateAll(id) {
    var btn = `
        <div class="row" style="margin-top: 6px;">
            <div class="col-6 col-sm-6 col-md-6 text-right">
                <b>Activate all</b>
            </div>
            <div class="col-6 col-sm-6 col-md-6 text-left">
                <label class="switch switch-label switch-pill switch-primary">
                    <input class="switch-input" type="checkbox" onclick="activateAction(this);">
                    <span class="switch-slider" data-checked="✓" data-unchecked="✕"></span>
                </label>
            </div>
        </div>
        `;
    $(`#${id} div:eq(2)`).html(btn);
}
function chaninClean(idx_start, triggered_by_activate_action = false) {
    // Add complete mark in current
    $(`#L${idx_start} div:eq(0) span:eq(0)`).html('<i class="nav-icon cui-task"></i>&nbsp;&nbsp;');
    // Add star mark in next
    $(`#L${idx_start+1} div:eq(0) span:eq(0)`).html(`<i class="nav-icon cui-star"></i>&nbsp;&nbsp;`);
    // Clean next of next ids after a change happens at current idx
    for (var idx = idx_start + 2; idx <= 4; idx++) {
        $(`#L${idx} div:eq(1)`).html('');
        $(`#L${idx} div:eq(2)`).html('');
        $(`#L${idx} div:eq(0) span:eq(0)`).html('');
        $(`#L${idx}`).parent().hide();
    }
    /*
    Cases:
        1. In normal cases, chainCLean() would be called by single button click. Hence it should always check for unchecking the activate all switch
           Because if it was activated by activateAction(), then any click on a single button of same card should deactivate it.
           Hence it should do the following:
                > Show the next in chain
                > Activate the switch of next indicating that all are selected, if no-one disturbs it
                > In general uncheck the activateAction() switch of current card

        2. However chainCLean() can also be triggered by activateAction(), where the expected behavious should be:
                > Hide all items in next card
                > Uncheck the default triggered active switch of next card (otherwise the submit test will fail)
                > Remove active from any button in next card (otherwise the submit test will fail)
    */
    if (triggered_by_activate_action) {
        $(`#L${idx_start+1} div:eq(2) div input`).prop('checked', false);
        $(`#L${idx_start + 1}`).parent().hide();
        $(`#L${idx_start+1} div:eq(1)`).find('button').each(function(_, node){
            $(node).removeClass("active");
        });
    } else {
        $(`#L${idx_start + 1}`).parent().show();
        $(`#L${idx_start+1} div:eq(2) div input`).click();
        $(`#L${idx_start} div:eq(2) div input`).prop('checked', false);
    }
}
function activateAction(obj) {
    var buttons = $(obj).parent().parent().parent().parent().parent().find('div.card-body').find('button');
    if ($(obj).prop('checked')) {
        // Activate all for current
        $(buttons).each(function (_, node) {
            $(node).addClass("active");
        });
        // Clean next html & explictly tell chainClean() not to uncheck the switch
        var id_index = parseInt($(buttons[0]).parent().parent().attr('id')[1]);
        chaninClean(id_index, true);
    } else {
        $(buttons).each(function (_, node) {
            $(node).removeClass("active");
        });
    }
}
// #####################################################
function submit() {
    /*
    If (the submit was triggered after checking any of the "Activate all",):
        send the id of the previous activated card.
    Else:
        send the id of last activated card
    Note: These have to be done only after checks, for unknown corner cases, reason why "check_count" & "check_stat" is used
    */
    function getActiveButtonIndex(buttons) {
        var local_count = 0;
        var local_idx = null;
        buttons.each(function (idx_btn, node) {
            if ($(node).hasClass('active')) {
                local_count += 1;
                local_idx = parseInt($(node).attr('id').split('_')[1]);
            }
        });
        return [local_count, local_idx];
    }
    var data = {'all_active_count': 0, 'check_stat': null, 'single_active_check_passed': true};
    for (var idx_card = 0; idx_card <= 4; idx_card++) {
        if ($(`#L${idx_card} div:eq(2) div input`).prop('checked')) {
            if (idx_card == 0) {
                data.check_stat = [-1, null];
            } else {
                // Get the id of the previous checked card
                var buttons = $(`#L${idx_card - 1} button`);
                var local_stat = getActiveButtonIndex(buttons);
                data.check_stat = [idx_card-1, local_stat[1]];
            }
            data.all_active_count += 1;
        } else {
            var buttons = $(`#L${idx_card} button`);
            var local_stat = getActiveButtonIndex(buttons);
            if (local_stat[0] == 1) {
                data.check_stat = [idx_card, local_stat[1]];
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
        var url = "/api/v1/wl_admin/content_import_ajax";
        $.ajax({
            type: 'POST',
            url: url,
            data: JSON.stringify(data),
            contentType: 'application/json',
            dataType: 'json',
            success: function () {
                window.location = "/wl_admin";
            },
            error: function (xhr, status, err) {
                alert('Somethinhg went wrong.');
            }
        });
    }
}