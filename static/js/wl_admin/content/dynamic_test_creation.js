"use strict";

var BUCKET_L5_QDATA_MAP = {};           // GLobal variable to hold the QDATA of L5 slected in the bucket
var L5_SELECTION_DS = {};               // GLobal Varibale to capture the selection made for each L5

window.onload = init();

function init() {
    updateL0("L4");
}

function showSelectedL5OverviewPage() {
    $("#step_select_l5_from_taxonomy").fadeOut(400, function() {
        // Get all the selected L5 ids
        var selected_l5_ids = Array.from($('#selected_l5_bucket_card .card-body button').map(function(_, node) { return parseInt(node.value) }));
        var url = '/wl_admin/content/dynamic_test_creation?action=get_l5_data';
        $.post(url, JSON.stringify(selected_l5_ids), function(resp) {
            BUCKET_L5_QDATA_MAP = resp.result.data;
            var html = '';
            $.each(BUCKET_L5_QDATA_MAP, function(l5_id, qdata) {
                var json_data = JSON.parse(qdata);
                $.each(json_data['sec_details'], function(idx_sec, sec) {
                    var sec_name = Object.values(sec['sec_name'])[0];
                    var row_html = "";
                    if(idx_sec == 0) {
                        row_html += `<td class="align-middle" rowspan="${json_data['sec_details'].length}">${json_data['test_name']}</td>`;
                    }
                    row_html += `
                        <td>${sec_name}</td>
                        <td>${sec['sec_questions'].length}</td>
                        <td>0</td>
                        <td>
                            <button class="btn btn-sm btn-warning animated fadeIn mt-1" type="button" onclick="showQuestions(${l5_id}, ${sec['sec_id']})">Select / Remove Questions</button>
                        </td>`;
                    html += `<tr>${row_html}</tr>`;
                });
            });
            html = `
                <table class="table table-smtable-responsive-sm table-bordered text-center mb-0">
                    <thead class="thead-light">
                        <tr>
                            <th>Exams</th>
                            <th>Sections</th>
                            <th>Total Question</th>
                            <th>Selected Question</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
            $('#step_selected_l5_overview .card-body').html(html);
            $('#step_selected_l5_overview').fadeIn();
        });
    });
}

// ########################## EVENT LISTENERS #################################

$('#L5')[0].addEventListener('taxonomy_dropdown_updated', function() {
    $('#new_taxonomy_l5_ui_to_select').fadeIn();
    var html = "";
    $("#L5 option").each(function()
    {
        var vl = $(this).val();
        var nm = $(this).text();
        html +=
            `<label class="btn btn-light" style="margin-bottom: 0; margin: 1px;">
                <input type="checkbox" name="${nm}" value="${vl}" id="${vl}_ids" onchange="addL5ToBucket(this)" style="vertical-align: middle;">
                <span style="vertical-align: middle;"> ${nm}</span>
            </label>`;
    });
    $('#new_taxonomy_l5_ui_to_select').html(html);
});


// ####################### UTILITY FUNCTIONS ##################################

function addL5ToBucket(obj) {
    // this add exams button in selected exams card
    var html = `
        <button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${obj.value}" ">
            <span style="vertical-align: middle;">${obj.name}</span>
            <i class="mt-1 nav-icon cui-circle-x" onclick="removeL5FromBucket(this)" style="vertical-align: middle;"></i>
        </button>`;
    $('#selected_l5_bucket_card').fadeIn(500);
    $('#selected_l5_bucket_card .card-body').append(html);
    $(obj).parent().fadeOut(500);
    $(obj).prop('checked', false);
}

function removeL5FromBucket(obj) {
    $(`input#btn_ids[value="${$(obj).parent().val()}"]`).remove();                                  // Removes L5 from bucket on clicking on cross button
    $(`#new_taxonomy_l5_ui_to_select input[value="${$(obj).parent().val()}"]`).parent().fadeIn();   // Show the L5 in the new taxonomy style
    $(obj).parent().remove();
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
    $(".egAlertTop").fadeIn(700).delay(6000).fadeOut();
}