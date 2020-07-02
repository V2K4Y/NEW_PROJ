"use strict";

var L5_DATA = [];
let NAME_SEPARATOR = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `; 

window.onload = init()

function init() {
    updateL0("L4");
    updateCard1();
}

function updateCard1() {
    $('#card_1').fadeIn();
}

function generateTableHTML(l5_data) {
    var html = "";
    $.each(l5_data, function (idx, data) {
        L5_DATA[data[0]] = [data[2], data[2]];
        html += `
            <tr>
                <td><input type="checkbox" id="l5_${data[0]}" name="l5_${data[0]}" value="${data[0]}" ${data[2] ? 'checked' : ''} onchange="changeInOpenTest(this)"></td>
                <td><small>${data[3]}${NAME_SEPARATOR}</small>${data[1]}</td>
            </tr>`;
    });
    html = `
        <div class="col-12 table-responsive">
            <table class="table table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>Actions</th>
                        <th>Test Name</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}

function showL5Tests(){
    let L3_id = $("#L3").val();
    if (!L3_id) return;
    L5_DATA = {};
    var url = `/wl_admin/classroom_assist/add_open_tests?action=get_l5&L3_id=${L3_id}`;
    $.getJSON(url, function(data) {
        var data = data.result.data;
        var html = generateTableHTML(data);
        $("#open_test_table").html(html); 
        $('#card_2').fadeIn();
    });
}

function changeInOpenTest(e) {
    $('#test_footer button').fadeIn();
    let l5_id = $(e).val();
    L5_DATA[l5_id][1] = $(e).prop('checked');
}

function updateOpenTest() {
    if (!confirm("Want to submit?")) return;
    let add_l5_ids = [], remove_l5_ids = [];
    for (const [key, value] of Object.entries(L5_DATA)) {
        if (value[0] == value[1]) continue;
        if (value[1]) {
            add_l5_ids.push(key);
        }
        else {
            remove_l5_ids.push(key);
        }
    }
    if (add_l5_ids.length == 0 && remove_l5_ids.length == 0) {
        generateAlert(false, "You haven't changed anything!");
        return;
    }

    var data = {
        'add_l5_ids': add_l5_ids,
        'remove_l5_ids': remove_l5_ids
    }
    var url = '/wl_admin/classroom_assist/add_open_tests?action=update_l5_ids';
    $.post(url, JSON.stringify(data)).done(function(resp) {
        if(resp.status) {
            generateAlert(true, 'Success!');
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        alert("Something went wrong");
    });
}

// ####################### UTILITY FUNCTIONS ##################################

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
    $(".egAlertTop").fadeIn(700).delay(6000).fadeOut();
}