"use strict"

var statusArr = ["Pending", "Despatched", "Confirmed" , "Canceled"];
var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;

window.onload = init();

function init() {
    getOfflinePaymentDetails();
}

function getOfflinePaymentDetails(){
    var url = "/api/v1/wl_admin/ajax_payment_offline_activity";
    $.getJSON(url, function (response) {
        var html = "";
        var json_data = response.result.data;
        $.each(json_data, function(index, data){
            html += `
                <tr>
                    <td>${index + 1}</td>
                    <td>${data[1]}</td>
                    <td>${data[2]}</td>
                    <td class="${(data[3]==0?'text-warning':(data[3]==1?'text-primary':(data[3]==2?'text-success':'text-danger')))}">${statusArr[data[3]]}</td>
                    <td>
                        <div>${nonDevReadableDateTime(data[4])}</div>
                        <div class="small text-muted">${getTimeDifference(data[4])}</div>
                    </td>
                    <td><button class="btn btn-primary btn-sm" type="button" onclick="getFullDetails(${data[0]}, ${data[3]})" data-toggle="modal" data-target=".order-modal-lg">Click Here</button></td>
                </tr>
            `;
        });
        $('#payment_offline_table').html(html);
        $('#card_transactions_table').fadeIn(500);
    });
}

function nonDevReadableDateTime(date) {
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return new Date(date).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    var difference_ms = (new Date()).getTime() - (new Date(date + " UTC")).getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
    }
}

function getFullDetails(payment_id, status) {
    if(payment_id) {
        var url = "/api/v1/wl_admin/ajax_payment_offline_activity?id=" + payment_id;
        $.getJSON(url, function (response) {
            var html = '';
            var json_data = response.result.data;
            var cod_data = JSON.parse(json_data[6]);
            html += `
                <div class="row">
                    <div class="col-md-12">
                        <div class="callout b-t-1 b-r-1 b-b-1">
                            <small class="text-muted">User Details</small><br>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Name:</label>
                                <label class="col-md-10 col-form-label"><b>${json_data[0]}</b></label>
                            </div>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Email:</label>
                                <label class="col-md-10 col-form-label"><b>${json_data[1]}</b></label>
                            </div>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Mobile:</label>
                                <label class="col-md-10 col-form-label"><b>${json_data[2]}</b></label>
                            </div>
                        </div>

                        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                            <small class="text-muted">Package Details</small><br>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Package Name:</label>
                                <label class="col-md-4 col-form-label"><b>${json_data[3]}</b></label>
                                <label class="col-md-2 col-form-label">Package Price:</label>
                                <label class="col-md-4 col-form-label"><b>₹${json_data[4]}</b></label>
                            </div>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Package Validity:</label>
                                <label class="col-md-4 col-form-label"><b>${json_data[5]} Days</b></label>
                                <label class="col-md-2 col-form-label">Coupon Code:</label>
                                <label class="col-md-4 col-form-label"><b>${json_data[7]}</b></label>
                            </div>
                        </div>

                        <div class="callout callout-primary b-t-1 b-r-1 b-b-1">
                            <small class="text-muted">COD Details</small><br>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Name:</label>
                                <label class="col-md-4 col-form-label"><b>${cod_data.name}</b></label>
                                <label class="col-md-2 col-form-label">Email:</label>
                                <label class="col-md-4 col-form-label"><b>${cod_data.email}</b></label>
                            </div>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Mobile:</label>
                                <label class="col-md-4 col-form-label"><b>${cod_data.phone}</b></label>
                                <label class="col-md-2 col-form-label">Address:</label>
                                <label class="col-md-4 col-form-label"><b>${cod_data.address}</b></label>
                            </div>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">City:</label>
                                <label class="col-md-4 col-form-label"><b>${cod_data.city}</b></label>
                                <label class="col-md-2 col-form-label">State:</label>
                                <label class="col-md-4 col-form-label"><b>${cod_data.state}</b></label>
                            </div>
                            <div class="form-group row">
                                <label class="col-md-2 col-form-label">Pincode:</label>
                                <label class="col-md-4 col-form-label"><b>${cod_data.pincode}</b></label>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            var footer_html = '';
            if (status < 2) {
                footer_html = `
                    <div class="col-md-6">
                        <button type="button" class="btn ${status==0?'btn-primary':'btn-success'} float-right" onclick="updateOrder(${payment_id}, ${status+1})">${status==0?'Despatch Order':(status==1?'Confirm Order':'')}</button>
                    </div>
                    <div class="col-md-6">
                        <button type="button" class="btn btn-danger" onclick="updateOrder(${payment_id}, 3)">Cancel Order</button>
                    </div>
                `;
            }
            $("#order_details").html(html);
            $(".button_footer").html(footer_html);
        });
    }
}
function updateOrder(id, status) {
    $.ajax({
        url: '/api/v1/wl_admin/ajax_payment_offline_activity',
        type: 'post',
        data: JSON.stringify({'id': parseInt(id), 'status': parseInt(status)}),
        headers: {
            "Content-Type": 'application/json'
        },
        success: function (data) {
            if(data.result.data == 1) {
                generateAlert(true, 'Success');
                getOfflinePaymentDetails();
                getFullDetails(id, status);
            }
        }
    });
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