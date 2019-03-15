"use strict";

window.onload = init();

function init() {
    getPendingData();
}

function getPendingData() {
    var url = "/api/v1/wl_admin/ajax_content_publish_pending";
    $.getJSON(url, function (json_data) {
        if (json_data.length == 0) {
            noDataAction();
        } else {
            var html = "";
            var loc = "";
            var separator = `&nbsp;<i class="icons cui-chevron-right"></i>&nbsp;`;
            $.each(json_data, function(_, node) {
                loc = `${node[1]} ${separator} ${node[2]} ${separator} ${node[3]} ${separator} ${node[4]} ${separator} ${node[5]}`;
                html += `<tr><td>${loc}</td><td>${node[6]}</td><td>${getActionButtons(node[0])}</td></tr>`;
            });
            $('table tbody').html(html); 
        }
        $('.data_area').fadeIn();
    });
}

function getActionButtons(l5_id) {
    return `
    <button class="btn btn-sm btn-warning" type="button" id="ren_${l5_id}" onclick="render(this)">Render</button>
    <button class="btn btn-sm btn-success" type="button" id="pub_${l5_id}" onclick="publish(this)">Publish</button>
    `;
}

function render(obj) {
    var id = $(obj).attr('id').split('_')[1];
    var url = `/testapp/${id}?render=test_mode`;
    window.open(url, '_blank');
}

function publish(obj) {
    var id = $(obj).attr('id').split('_')[1];
    var url = "/api/v1/wl_admin/ajax_content_publish_pending"
    $.post(url, {'l5_id': id}).done(function() {
        alertUpdate(1, "Successfully Updated");
        if($('table tbody tr:visible').length == 1) {
            noDataAction();
        } else {
            $(obj).parent().parent().fadeOut(500);
        }
    }).fail(function() {
        alertUpdate(0, "You are not authorized to publish");
    });
}

function alertUpdate(status, msg) {
    // Remove existing classes
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    // Update class
    if(status == 1) {
        $('.egAlertTop div').addClass('alert-success');
    } else {
        $('.egAlertTop div').addClass('alert-danger');
    }
    // Update message
    $('.egAlertTop strong').html(msg);
    // Alert
    $(".egAlertTop").fadeIn(500).delay(2000).fadeOut();
}

function noDataAction() {
    var html = `
        <div>
            <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
        </div>
        <div>
            All tests published.
        </div>`;
    $('.card-body').html(html);
}