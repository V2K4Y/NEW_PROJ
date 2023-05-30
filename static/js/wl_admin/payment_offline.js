"use strict"

var statusArr = ["Pending", "Dispatched", "Confirmed" , "Canceled"];
var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;
let CURRENCY_SYMBOL = '₹';

window.onload = init();

function init() {
    $('body').on('website_feature_loaded', function() {
        let features_cookie = getCookie('website_features_status');
        if(features_cookie != null) {
            let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
            if ('currency_symbol' in features_cookie_data) {
                CURRENCY_SYMBOL = features_cookie_data['currency_symbol'];
            }
        }
    });
    getOfflinePaymentDetails();
}

function getOfflinePaymentDetails(){
    var url = "/wl_admin/payment_offline?action=get_offline_payment_details";
    $.getJSON(url, function (response) {
        var html = "";
        var json_data = response.result.data;
        $.each(json_data, function(index, data){
            html += `
                <tr>
                    <td class="align-middle">${index + 1}</td>
                    <td class="align-middle">${data[1]}</td>
                    <td class="align-middle">${CURRENCY_SYMBOL}${data[2]}</td>
                    <td class="align-middle">
                        <div>${nonDevReadableDateTime(data[4])}</div>
                        <div class="small text-muted">${getTimeDifference(data[4])}</div>
                    </td>
                    <td class="align-middle">
                        <span class="badge badge-${getColorCodeByStatus(data[3])}">${statusArr[data[3]]}</span>
                    </td>
                    <td class="align-middle">
                        <button class="btn btn-primary btn-sm" type="button" onclick="getFullDetails(${data[0]}, ${data[3]})" data-toggle="modal" data-target=".order-modal-lg">${data[3] < 2 ? 'Update Status' : 'Details'}</button>
                    </td>
                </tr>
            `;
        });
        if (html) {
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">TXNID</th>
                            <th scope="col">Amount</th>
                            <th scope="col">Date</th>
                            <th scope="col">Status</th>
                            <th scope="col">Order Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>
                `;
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No Activity
                    </div>
                </div>`;
        }
        $('#card_transactions_table .card-body').html(html);
        $('#card_transactions_table').fadeIn(500);
    });
}

function getFullDetails(payment_id, status) {
    if(payment_id) {
        var url = `/wl_admin/payment_offline?action=get_offline_payment_detail_by_id&id=${payment_id}`;
        $.getJSON(url, function (response) {
            var html = '';
            var json_data = response.result.data;
            var cod_data = JSON.parse(json_data[6]);
            let address = "";
            let package_detail = "";

            if (cod_data != null) {
                address = `
                    <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                        <small class="text-info">COD Details</small><br>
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
                    </div>`;
            }

            if(json_data[8] == null){
                package_detail = `
                    <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                        <small class="text-info">Package Details</small><br>
                        <div class="form-group row">
                            <label class="col-md-2 col-form-label">Package Name:</label>
                            <label class="col-md-4 col-form-label"><b>${json_data[3]}</b></label>
                            <label class="col-md-2 col-form-label">Package Price:</label>
                            <label class="col-md-4 col-form-label"><b>${CURRENCY_SYMBOL}${json_data[4]}</b></label>
                        </div>
                        <div class="form-group row">
                            <label class="col-md-2 col-form-label">Package Validity:</label>
                            <label class="col-md-4 col-form-label"><b>${json_data[5]} Days</b></label>
                            <label class="col-md-2 col-form-label">Coupon Code:</label>
                            <label class="col-md-4 col-form-label"><b>${json_data[7] || '-'}</b></label>
                        </div>
                    </div>`;

            } else {
                package_detail = `
                    <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                        <small class="text-info">Fee Details</small><br>
                        <div class="form-group row">
                            <label class="col-md-2 col-form-label">Fee Name:</label>
                            <label class="col-md-4 col-form-label"><b>${json_data[8]}</b></label>
                            <label class="col-md-2 col-form-label">Fee Price:</label>
                            <label class="col-md-4 col-form-label"><b>${CURRENCY_SYMBOL}${json_data[4]}</b></label>
                        </div>
                    </div>`;
            }

            html += `
                <div class="row">
                    <div class="col-md-12">
                        <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                            <small class="text-info">User Details</small><br>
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
                        ${package_detail}
                        ${address}
                    </div>
                </div>`;
            var footer_html = '';
            if (status < 2) {
                footer_html = `
                    <div class="col-md-6">
                        <button type="button" class="btn ${status==0?'btn-primary':'btn-success'} float-right" onclick="updateOrder(${payment_id}, ${status+1})">${status==0?'Order Dispatched':(status==1?'Activate Package':'')}</button>
                    </div>
                    <div class="col-md-6">
                        <button type="button" class="btn btn-danger" onclick="updateOrder(${payment_id}, 3)">Cancel Order</button>
                    </div>
                `;
            }
            $(".modal-body").html(html);
            $(".modal-footer").html(footer_html);
        });
    }
}

function updateOrder(id, status) {
    if(status == 1) {
        var confirm_message = "Are you sure the order is dispatched ?"
        if(!confirm(confirm_message)) {
            return
        }
    } else if(status == 2) {
        var confirm_message = "This will activate the package bought by the user. Are you sure payment is received ?"
        if(!confirm(confirm_message)) {
            return
        }
    } else if(status == 3) {
        var confirm_message = "This will cancel the order placed by the user. Are you sure ?"
        if(!confirm(confirm_message)) {
            return
        }
    } else {
        alert("Invalid status");
        return;
    }

    $.ajax({
        url: '/wl_admin/payment_offline',
        type: 'post',
        data: JSON.stringify({'id': parseInt(id), 'status': parseInt(status)}),
        headers: {
            "Content-Type": 'application/json'
        },
        success: function (data) {
            if(data.result.data == 1) {
                $('.modal').modal('hide');
                generateAlert(true, 'Success');
                getOfflinePaymentDetails();
                getFullDetails(id, status);
            } else {
                generateAlert(false, 'Something went wrong');
            }
        }
    });
}


//######## UTILITY FUNCTIONS #################################

function nonDevReadableDateTime(date) {
    date = getStandardDate(date);
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return new Date(date).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    date = getStandardDate(date);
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

function getColorCodeByStatus(status) {
    if(status == 0) {
        return 'warning';
    } else if(status == 1) {
        return 'primary';
    } else if(status == 2) {
        return 'success';
    } else if(status == 3) {
        return 'danger';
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

//############################################################