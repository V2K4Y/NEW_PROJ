"use strict";

window.onload = init();

function init() {
    // Generate alert if timestamp is in the argument and time gap is less than 5 seconds. That can only happen after a successfull payment.
    var tst = getUrlArgument("tst");
    if(tst && (Date.now() - parseInt(tst)) <= 5000 ) {
        if(!getUrlArgument("msg")) return;
        var msg = atob(getUrlArgument("msg"));
        generateAlert(true, msg, 10000);
    }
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
        generateAlert(true, "Successfully Updated");
        if($('table tbody tr:visible').length == 1) {
            noDataAction();
        } else {
            $(obj).parent().parent().fadeOut(500);
        }
    }).fail(function() {
        generateAlert(false, "You are not authorized to publish");
    });
}

function getUrlArgument(arg) {
    var vars = {};
    window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}

function generateAlert(status, msg, delay=2000) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(delay).fadeOut();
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