"use strict";

window.onload = init();

function init() {
    getPackagesData();
}

function getPackagesData() {
    var url = "/api/v1/wl_admin/ajax_packages?view";
    $.getJSON(url, function (json_data) {
        var parsed_data = [];
        if (json_data) {
            $.each(json_data, function (_, node) {
                if ($(`#${getAsciiSum(node[1])}`).length == 0) {
                    $(`.data_area`).append(getCardElement(node));
                }
                $(`#${getAsciiSum(node[1])} tbody`).append(getTableRow($(`#${getAsciiSum(node[1])} tbody tr`).length + 1, node));
            });
        }
    });
}

function getTableRow(idx, node) {
    /*
    Each input tag is wrapped inside "form" for explicitly triggering form validation
    If you happen to step on a more beautiful idea, and also start implementing it,
    you will gradually realize that the current implementaion was the most beautiful.
    */
    return `
    <tr>
        <td>${idx}.</td>
        <td>${node[2]}</td>
        <td>&#8377; ${node[3]}</td>
        <td>&#8377; ${node[4]}</td>
        <td style="min-width: 100px;">
            <form>
                <input class="form-control" type="number" name="pack_orig_price" min="${node[5]}" value="${node[3]}" step="0.01">
                <input type="submit" style="display: none">
            </form>
        </td>
        <td style="min-width: 100px;">
            <form>
                <input class="form-control" type="number" name="pack_curr_price" min="${node[5]}" value="${node[4]}" step="0.01">
                <input type="submit" style="display: none">
            </form>
        </td>
        <td style="text-align: center;">
            <input type="text" name="pack_id" value="${node[0]}" style="display: none">
            <button class="btn btn-sm btn-primary" type="button" onclick="updatePrice(this);">
            <i class="fa fa-dot-circle-o"></i> Submit</button>
        </td>
    </tr>`;
}

function updatePrice(obj) {
    // Form validation
    var tr_handle = $(obj).parent().parent();
    var form_valid = true;
    $.each(tr_handle.find('form'), function(_, form) {
        if(!form.checkValidity()) {
            console.log(">> Invalid form");
            $(form).find(':submit').click();
            form_valid = false;
            return false;
        }
    });
    var old_l0_orig_price = parseFloat(tr_handle.find("td:eq(2)").text().split(" ")[1]);
    var old_l0_curr_price = parseFloat(tr_handle.find("td:eq(3)").text().split(" ")[1]);
    var new_l0_orig_price = parseFloat(tr_handle.find("input[name=pack_orig_price]").val());
    var new_l0_curr_price = parseFloat(tr_handle.find("input[name=pack_curr_price]").val());
    if(new_l0_orig_price < new_l0_curr_price) {
        form_valid = false;
        generateAlert(false, "Original price cannot be less than current price");
        resetFormData(tr_handle);
    } else if ((new_l0_orig_price == old_l0_orig_price) && (new_l0_curr_price == old_l0_curr_price)) {
        generateAlert(false, "New data same as original");
        form_valid = false;
    }
    if(!form_valid) return false;

    // Submit form data
    var formData = new FormData();
    formData.append('pack_orig_price', new_l0_orig_price);
    formData.append('pack_curr_price', new_l0_curr_price);
    formData.append('pack_id', tr_handle.find("input[name=pack_id]").val());
    var url = "/api/v1/wl_admin/ajax_packages?update_price";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            // Generate Alert
            generateAlert(true, "Succesfully Updated");
            // Update the data in "tr" with what the user typed
            tr_handle.find("td:eq(2)").html(`&#8377; ${new_l0_orig_price}`);
            tr_handle.find("td:eq(3)").html(`&#8377; ${new_l0_curr_price}`);
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
            // Reset what the user typed with original from "tr"
            resetFormData(tr_handle);
        }
    });
}

function resetFormData(tr_handle) {
    tr_handle.find("input[name=pack_orig_price]").val(tr_handle.find("td:eq(2)").text().split(" ")[1]);
    tr_handle.find("input[name=pack_curr_price]").val(tr_handle.find("td:eq(3)").text().split(" ")[1]);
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
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function getCardElement(node) {
    return `
    <div class="col-12 animated fadeIn">
        <div class="card">
            <div class="card-header">
                <h5 class="mb-0">
                    <button class="btn btn-link">
                        <b>${node[1]} all tests bundle</b>
                    </button>
                </h5>
            </div>

            <div id="${getAsciiSum(node[1])}">
                <div class="card-body">
                    <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem; text-align: center;">
                        <thead>
                            <tr>
                                <th>Package No.</th>
                                <th>Validity (days)</th>
                                <th>Original Price</th>
                                <th>Current Price</th>
                                <th>New Original Price</th>
                                <th>New Current Price</th>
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

function getAsciiSum(x) {
    // This code is used to generate IDs in html tag from strings. Hence even string with invalid symbols can be used to generate safe IDS.
    var code=0;
    for(var i=0; i < x.length; ++i) {
        code += x.charCodeAt(i);
    }
    return code;
}