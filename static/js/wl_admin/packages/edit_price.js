"use strict";
var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
var STORE_AGE = 4;       // In seconds

window.onload = init();

function init() {
    getPackagesData();
    sessionStorageDataCheckAndRestore();
}

function sessionStorageDataCheckAndRestore() {
    var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
    if (sessionStorage.getItem(SESSION_STORE_KEY_NAME)) {
        var sess_json = JSON.parse(sessionStorage.getItem(SESSION_STORE_KEY_NAME));
        var time_gap = (new Date().getTime() - sess_json.DUMP_TIME) / 1000;
        console.log('time gap:', time_gap);
        if (time_gap < sess_json.STORE_AGE) {
            $(".egAlertTop strong").html(sess_json.MSG);
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        }
        sessionStorage.removeItem(SESSION_STORE_KEY_NAME);
    }
}

function getPackagesData() {
    var url = "/api/v1/wl_admin/ajax_packages?view";
    $.getJSON(url, function (json_data) {
        var parsed_data = [];
        if (json_data) {
            $.each(json_data, function (_, node) {
                if ($(`#${node[1]}`).length == 0) {
                    $(`.data_area`).append(getCardElement(node));
                }
                $(`#${node[1]} tbody`).append(getTableRow($(`#${node[1]} tbody tr`).length + 1, node));
            });
        }
    });
}

function getTableRow(idx, node) {
    return `
    <tr id="${node[0]}">
        <td>${idx}.</td>
        <td>${node[5]}</td>
        <td>₹ ${node[3]}</td>
        <td>₹ ${node[4]}</td>
        <td style="min-width: 100px;">
            <input class="form-control" type="number" name="price" min="0" value="${node[4]}" step="0.01">
        </td>
        <td style="text-align: center;">
            <button class="btn btn-sm btn-primary" type="submit" onclick="updatePrice(this);">
            <i class="fa fa-dot-circle-o"></i> Submit</button>
        </td>
    </tr>`;
}

function getCardElement(node) {
    return `
    <div class="col-12 animated fadeIn">
        <div class="card">
            <div class="card-header">
                <h5 class="mb-0">
                    <button class="btn btn-link">
                        <b>${node[2]} all tests bundle</b>
                    </button>
                </h5>
            </div>

            <div id="${node[1]}">
                <div class="card-body">
                    <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                        <thead>
                            <tr>
                                <th>Package No.</th>
                                <th>Validity (days)</th>
                                <th>Original Price</th>
                                <th>Current Price</th>
                                <th>New Price</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
    `;
}

function updatePrice(obj) {
    var pack_id = $(obj).parent().parent().attr('id');
    var new_price = $(obj).parent().parent().find('input').val();
    if ($.isNumeric(pack_id) && $.isNumeric(new_price)) {
        var data = { 'pack_id': parseInt(pack_id), 'new_price': parseFloat(new_price) };
        console.log(pack_id, '-->', new_price);
        var url = "/api/v1/wl_admin/ajax_packages?update_price";
        $.ajax({
            type: 'POST',
            url: url,
            data: JSON.stringify(data),
            contentType: 'application/json',
            dataType: 'json',
            success: function (resp) {
                // Show the success notification
                $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
                // Remove class if remaining from previous attemp
                $(obj).parent().parent().find('input').removeClass("is-invalid");
                // Dump in session to be shown after page reload
                sessionStorageDumpData("Successfully Updated");
                window.location.reload();
            },
            error: function (xhr, status, err) {
                $('.alert').alert();
                alert('Somethinhg went wrong.');
            }
        });
    } else {
        $(obj).parent().parent().find('input').addClass("is-invalid");
    }
}

function sessionStorageDumpData(msg) {
    var sess_json = JSON.stringify({
            'MSG': msg,
            'DUMP_TIME': (new Date()).getTime(),
            'STORE_AGE': STORE_AGE
        });
    sessionStorage.setItem(SESSION_STORE_KEY_NAME, sess_json);
}