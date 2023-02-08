"use strict";

window.onload = init;

function init() {
    // Activate sidebar option
    $('#erp_li').addClass('open');
    $('#erp_fee_structure').addClass('active');
    // Enable the loading animation
    toggleERPLoader("on");
    // Update classes dropdown that will be needed to create new fee structure
    updateClassesDropdownForCreatingNewFess();
    // Load the existing created fees
    loadExistingFeesData(() => {
        // The below API can take the longest time, hence we are hiding the loader, in that.
        toggleERPLoader("off");
    });
}

function updateClassesDropdownForCreatingNewFess() {
    let request_ds = {
        'action': 'get_paid_classes_details'
    }
    let url = "/wl_admin/erp";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            const { min_price, data } = resp.result.data;
            if (data.length > 0) {
                // Update select dropdown
                let html = "";
                for (let class_ds of data) {
                    html += `<option value="${class_ds[0]}">${class_ds[1]}</option>`
                }
                $('#card_new_fees select[name="class_id"]').html(html)[0].selectedIndex = -1;
                // Update the minimum value that can be set for the fees
                $('#card_new_fees input[name="curr_price"]').attr("min", min_price);
            } else {
                alert("Fee creation not allowed, as you have not created any non-free class.")
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function loadExistingFeesData(success_callback) {
    function generateTableHTML(currency, data) {
        // Sort data by id so that the latest created product is at the top
        data = data.sort((a, b) => b.id - a.id);
        // Generate HTML
        let html = "";
        for (let idx = 0; idx < data.length; idx++) {
            html += `
                <tr>
                    <td>${idx + 1}</td>
                    <td>${data[idx]['fee_name']}</td>
                    <td>${currency} ${data[idx]['_regular_price']}</td>
                    <td>${data[idx]['_related_class'].join(", ")}</td>
                </tr>`;
        }
        html = `
            <div class="col-12 table-responsive">
                <table class="table table-bordered animated fadeIn text-center mb-0">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Fee Name</th>
                            <th>Price</th>
                            <th>Class Applicable</th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
            </div>`;
        return html;
    }
    let request_ds = {
        'action': 'load_existing_fees_data'
    }
    let url = "/wl_admin/erp";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            const { currency, fees_insight_data } = resp.result.data;
            if (Object.values(fees_insight_data).length) {
                $('#card_existing_fees .card-body').html(generateTableHTML(currency, Object.values(fees_insight_data)))
            } else {
                $('#card_existing_fees .card-body').html(getNoDataHTML("No fees created"));
            }
            if (resp.result.user.level === 6) {
                $("#fee_form_card").remove();
            } else {
                $("#fee_form_card").show();
            }
            success_callback ? success_callback() : "";
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function submitNewFeeDetails(btn_node) {
    // Check form validity
    let form_node = $(`#card_new_fees form`);
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    // Disable the button to prevent repeated API calls
    $(btn_node).prop("disabled", true);

    // Submit data to server
    let url = "/wl_admin/erp";
    let request_ds = {
        action: 'create_new_fee',
        fee_name: form_node.find("input[name='fee_name']").val().trim(),
        class_id: parseInt(form_node.find("select[name='class_id'] option:selected").val()),
        curr_price: parseFloat(form_node.find("input[name='curr_price']").val())
    }
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            generateAlert(true, 'Fee structure created');
            // Update the existing fees table so that the newly created entry gets reflected
            loadExistingFeesData();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    }).always(function () {
        // Enable the button after API call
        $(btn_node).prop("disabled", false);
    });
}

// ################################### UTILITY FUNCTIONS ##############################################

function getNoDataHTML(message) {
    let html = `
        <div class="text-center">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">${message}</div>
        </div>`;
    return html;
}

function toggleERPLoader(state) {
    if (state === "on") {
        $('#first_view_body').hide();                               // Hide the marked view area
        $('.wpsp-preLoading').height($("main").height()).fadeIn();  // Make height of initial loader same as container and make it visible.
    } else if (state === "off") {
        $('.wpsp-preLoading').hide();       // Hide the loader
        $('#first_view_body').fadeIn();     // Show the marked view area
    }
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

// ####################################################################################################