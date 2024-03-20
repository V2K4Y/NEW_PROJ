"use strict";

window.onload = init;

function init() {
    initializeDateRangePicker();
    $('.nav-link.active').removeClass('active');
    $('#trasaction_settlement_tab').addClass('active');
}

function initializeDateRangePicker() {
    let url = '/api/v1/global_user/wl_client_analytics/settlement?action=get_fiscal_calendar_month_data';
    $.get(url, function(response) {
        if(response.status) {
            let apple_fiscal_calendar_data = response.result.data;
            apple_fiscal_calendar_data.reverse().forEach(function (date_range) {
                let option_text = '';
                let from_and_to_date = `${localDatetimeString(date_range[0]).replace(/, \d+:\d+ [APM]{2}$/, '')} - ${localDatetimeString(date_range[1]).replace(/, \d+:\d+ [APM]{2}$/, '')} `;
                let status_symbol_for_apple_payemnt = date_range[2] ?  ' \u00A0 🍎 🗸' : '';
                let status_symbol_for_settle_for_clients = date_range.length === 4 ? date_range[3] == 0 ? ' ⇢ \u00A0🏢 🗸'  : date_range[3] > 0 ?  ` ⇢ \u00A0🏢 (${date_range[3]})` : '' :'';
                option_text = from_and_to_date.concat("  ",status_symbol_for_apple_payemnt, " ", status_symbol_for_settle_for_clients);
                let option = new Option(option_text , JSON.stringify(date_range));
                $('#date_filter').append(option);
            });
            $('#date_filter').val('');
        }
    });
}

function applyFilters() {
    $('#date_filter').blur();
    let next_date_range_element = $('#date_filter').find(":selected").next();
    let apple_payment_settled_status = '';
    if (next_date_range_element.length) {
        apple_payment_settled_status = checkLastApplePaymentStatus(next_date_range_element);
    }
    if (apple_payment_settled_status === false) {
        $('#date_filter').val('');
        $('#update_settlement_button').hide();
        $('#table_data').hide();
        generateAlert(false, 'Please settle previous date transactions');
        return false;
    }
    setSettlementTableData($('#date_filter').val());
}

function resetFilters() {
    let date_filter = $('#date_filter');
    date_filter.prop('selectedIndex', 0);
    setSettlementTableData(date_filter.val());
}

function setSettlementTableData(date_range, callback) {
    let load_animation_node = $('.container-fluid');
    toggleLoadAnimation(load_animation_node, 'on');
    let request_ds = {
        'date_range' : date_range
    };
    let url = '/api/v1/global_user/wl_client_analytics/settlement?action=get_settlement_table_data_for_fiscal_month';
    $.post(url, request_ds, function(response) {
        if(response.status) {
            $('#update_settlement_button').hide();
            if (Object.keys(response.result.data).length) {
                $('.no_data').hide();
                let table_data = generateTableHTML(response.result.data);
                if(table_data){
                    $('#table_data').html(table_data).show();
                    if (typeof callback === 'function') {
                        callback();
                    }
                } else {
                    $('#table_data').hide();
                }
            }
        } else {
            generateAlert(false, 'Something went wrong');
        }
    }).always(() => {
        toggleLoadAnimation(load_animation_node, 'off');
    });
}

function updateSettlement(settlement_type, client_id=null) {
    let transaction_id = '';
    let utr = '';
    let amount_received = 0;
    if (settlement_type === 0) {
        transaction_id = askForTransactionId();
        if (!transaction_id) {
            return false;
        }
        amount_received = askForAmount();
        if (!amount_received) {
            return false;
        }
    } else {
        utr = askForUtrNo();
        if (!utr) {
            return false;
        }
    }

    let load_animation_node = $('.container-fluid');
    toggleLoadAnimation(load_animation_node, 'on');

    let request_ds = {
        'date_range': $('#date_filter').val(),
        'settlement_type': settlement_type,
        ...(client_id && { 'client_id': client_id }),
        ...(transaction_id && { 'transaction_id': transaction_id }),
        ...(amount_received && { 'amount_received': amount_received }),
        ...(utr && { 'utr': utr })
    };
    let url = '/api/v1/global_user/wl_client_analytics/settlement?action=ios_payment_settlement_from_apple_to_eg_to_wl_client';
    $.post(url, request_ds, function(response) {
        if(response.status) {
            let status = parseInt(response.result.data.status)
            if (status === 3) {
                generateAlert(false, 'Amount received from Apple is less than client earning.');
                return false;
            } else if (status === 1) {
                generateAlert(true, 'Payement Settled for EduGorilla.');
                $('#update_settlement_button').hide();
                setSettlementTableData($('#date_filter').val(), function () {
                    $('#table_data').show();
                    $('#date_filter').find(":selected").text(`${$('#date_filter').find(":selected").text()} \u00A0 🍎 🗸 \u00A0 ⇢ \u00A0 🏢 (${$('.settle_for_client_button').length})`);
                });
            } else if (status === 2) {
                generateAlert(true, 'Payement Settled Successfully.');
                $(`#upadte_settlement_button_${client_id}`).remove();
                let date_range = $('#date_filter').val().split(',');
                let date_range_text = `${localDatetimeString(date_range[0]).replace(/, \d+:\d+ [APM]{2}$/, '')} - ${localDatetimeString(date_range[1]).replace(/, \d+:\d+ [APM]{2}$/, '')}`
                let settle_for_client_status =  $('.settle_for_client_button').length == 0 ? ' \u00A0 ⇢ \u00A0 🏢 🗸' : ` \u00A0 ⇢ \u00A0 🏢 (${$('.settle_for_client_button').length})`;
                $('#date_filter').find(":selected").text(`${date_range_text} \u00A0 🍎 🗸 ${settle_for_client_status}`);
                $(`#upadte_settlement_container_${client_id}`).html('<button class="btn btn-success" style="cursor: no-drop;">Payment Settled</button>');
            }
        } else {
            generateAlert(false, 'Something went wrong');
        }
    }).always(() => {
        toggleLoadAnimation(load_animation_node, 'off');
    });
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = {day: 'numeric', month: 'short', year: 'numeric'};
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}

function generateTableHTML(data) {
    let index = 1;
    let html = '';
    let status_html = '';
    let display_update_settlement_button = false;
    $.each(data, function (client_id, data_list) {
        if(data_list[4] === 0) {
            display_update_settlement_button = true;
        }
        if (data_list[5] === '₹') {
            if (data_list[4] === 2) {
                status_html = `
                    <td>
                        <button class="btn btn-success" style="cursor: no-drop;">
                            Payment Settled
                        </button>
                    </td>`;
            } else {
                status_html = `
                    <td id="upadte_settlement_container_${client_id}">
                        <button id="upadte_settlement_button_${client_id}" class='settle_for_client_button btn btn-primary' onclick="updateSettlement(1, client=${client_id})"}>
                            Mark Payment Settled For Client
                        </button>
                    </td>`;
            }
        } else {
            status_html = `
                <td>
                    <button class="settle_for_client_button btn btn-danger" style="cursor: no-drop;" disabled>
                        NON-INR Currency is not allowed
                    </button>
                </td>`;
        }
        html += `
            <tr>
                <td>${index}</td>
                <td>${data_list[0]}</td>
                <td>${data_list[5]} ${data_list[1] == null ? 0.00 : data_list[1]}</td>
                <td>${data_list[5]} ${data_list[2] == null ? 0.00 : data_list[2]}</td>
                <td>${localDatetimeString(data_list[3][0]).replace(/, \d+:\d+ [APM]{2}$/, '')} - ${localDatetimeString(data_list[3][1]).replace(/, \d+:\d+ [APM]{2}$/, '')}</td>
                ${status_html}
            </tr>`;
        
        index += 1
    });
    if(display_update_settlement_button) {
        $('#update_settlement_button').show();
        return false;
    } else {
        html = `
            <div class="col-sm-12 col-md-12 col-lg-12 col-xl-12">
                <table class="table table-responsive-sm table-bordered" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Client</th>
                            <th>Total Transaction Amount</th>
                            <th>Total Client's Earning</th>
                            <th>Date Range</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
            </div>`;
        return html;
    }
}

function generateAlert(status, msg) {
    const alert_div = $(`.egAlertTop div`);
    alert_div.removeClass(`alert-success alert-danger`);
    alert_div.addClass(status ? `alert-success` : `alert-danger`);
    alert_div.find(`strong`).html(msg);
    $(`.egAlertTop`).fadeIn(1000).delay(2000).fadeOut();
}

$(document).ready(function () {
    $('#trasaction_settlement_tab').closest('.nav-dropdown-items').find('.active').removeClass('active').addClass('active');
});

function askForAmount() {
    let amount_charged = prompt("Please enter the amount received from Apple.");
    if (amount_charged === null) {
        return false;
    }
    amount_charged = amount_charged.trim();
    if (!amount_charged) {
        alert("Please enter the amount.");
        return askForAmount();
    } else if (isNaN(amount_charged) || parseFloat(amount_charged) <= 0) {
        alert("Please enter a valid amount.");
        return askForAmount();
    }
    return amount_charged;
}

function askForTransactionId() {
    let transaction_id = prompt("Please enter Apple transaction id.");
    if (transaction_id === null) {
        return false;
    }
    if (!transaction_id) {
        alert("Please enter transaction id.");
        return askForTransactionId();
    } else if (transaction_id.length !== 9 || /\s/.test(transaction_id) || !/^\d+$/.test(transaction_id)) {
        alert("Please enter a valid Apple transaction id.");
        return askForTransactionId();
    }
    return transaction_id;
}

function askForUtrNo() {
    let utr = prompt("Please enter UTR Number.");
    if (utr == null) {
        return false;
    }
    if (!utr) {
        alert("Please enter UTR Number.");
        return askForUtrNo();
    } else if (/\s/.test(utr) || /[-’/`~!#*$@_%+=.,^&(){}[\]|;:”<>?\\]/g.test(utr)) {
        alert("Please enter valid UTR Number.");
        return askForUtrNo();
    }
    return utr;
}

function toggleLoadAnimation(container_node, state) {
    /*  Add remove loading animation on the given "container_node" */
    let cn = $(container_node);
    if(state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function() {
                element.remove();
            });
        });
    } else if (state == 'on') {
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}

function checkLastApplePaymentStatus(next_date_range_element) {
    if (!next_date_range_element.length) {
        return;
    } 

    let next_date_range_value = next_date_range_element.val().split(',');
    if (!next_date_range_value[2]) {
        return checkLastApplePaymentStatus(next_date_range_element.next());
    }

    return next_date_range_element.text().includes('🍎 🗸');
}