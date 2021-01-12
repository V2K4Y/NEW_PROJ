"use strict";

window.onload = init;

function init() {
    populateStatusFilters();
    initializeDateRangePicker();
    getOrdersData();
}

function getOrdersData(page_id = 1) {
    let request_ds = {};
    let from_date = null, to_date = null;
    let status_filter = $('#status_filter').val();
    // Get date range from daterangepicker element.
    if($('#date_filter').val() !== '') {
        let date_range = $('#date_filter').data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    if(status_filter){
        request_ds['status_filter'] = status_filter;
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    request_ds['page'] = page_id;

    let url = `/wl_admin/orders?action=get_orders_data`;
    $.getJSON(url, request_ds, function (resp) {
        let order_data = resp.result.data;
        let html_table = "", html_footer = "";
        if (order_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(order_data['paged_results'], page_id);
            // Update pagination numbers with correct URLs
            let no_of_pages = order_data['page_count'];
            if (no_of_pages > 1) {
                let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                $.each(pages_with_pagination, function(_, data) {
                    if(isNaN(data)) {
                        html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                    } else {
                        html_footer += `
                            <li onclick="getOrdersData(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                <a class="page-link">${data}</a>
                            </li>`;
                    }
                });
                html_footer = `
                    <nav aria-label="..." style="float:right;">
                        <ul class="pagination flex-wrap">
                            ${html_footer}
                        </ul>
                    </nav>`;
            }
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Activity</div>
                </div>`;
        }
        $('#table_data').html(html_table);
        $('#main_card .card-footer').html(html_footer);
        $('[data-toggle="tooltip"]').tooltip();
    });
}

function generateTableHTML(filter_data, page_id) {
    let html = ``;
    $.each(filter_data, function (index, data) {
        let optional_html = ``;
        let button_html = ``;
        // Don't show submit button if all orders are marked completed in node.
        if((data[5] !== null && !data[7]) || (data[6] !== null && !data[8])) {
            button_html = `
                <input type="text" name="txn_id" value="${data[0]}" style="display:none">
                <button class="btn btn-sm btn-primary" type="button" name="update_button" onclick="updateStatus(this);">
                    <i class="fa fa-dot-circle-o"></i> Submit
                </button>`;
        } else {
            button_html = `
                <button class="btn btn-sm btn-success" type="button" disabled><i class="icon-check"></i> Completed</button>`;
        }
        if(data[5]) {
            optional_html += `
            <td>
                <div style="display: inline-table">${data[5]}</div>
                <div style="display: inline-table">
                    <button class="btn btn-square btn-block" type="button" data-toggle="tooltip" data-original-title="Click to show shipping details" style="background-color:transparent;" onclick="showShippingDetails('${encodeDataToString(data[9])}');">
                        <i class="icon-notebook"></i>
                    </button>
                </div>
            </td>
            <td>
                <input type="checkbox" name="order_status_book" ${data[7] ? 'value="1" checked disabled' : 'value="0"'}>`;
        } else {
            optional_html += '<td class=text-muted>--not applicable--</td> <td class=text-muted>--not applicable--';
        }
        optional_html += data[10] !== null ? `<div class="small text-muted">Date Processed: ${localDatetimeString(data[10])}</div></td>` : `</td>`;
        optional_html += data[6] !== null ? `<td><div>${data[6]}</div></td> <td><input type="checkbox" name="order_status_pi" ${data[8] ? 'value="1" checked disabled' : 'value="0"'}>`:'<td class=text-muted>--not applicable--</td> <td class=text-muted>--not applicable--';
        optional_html += data[11] !== null ? `<div class="small text-muted">Date Processed: ${localDatetimeString(data[11])}</div></td>` : `</td>`;

        html += `
            <tr>
                <td>${index + 1 + (page_id -1) * 50}</td>
                <td>${data[1]}</td>
                <td>${data[2]}</td>
                <td>${data[3]}</td>
                <td>${localDatetimeString(data[4])}</td>
                ${optional_html}
                <td>${button_html}</td>
            </tr>`;
    });
    html = `
        <div class="col-12 table-responsive">
            <table class="table table-bordered animated fadeIn" style="text-align:center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Email</th>
                        <th>Order Date</th>
                        <th>Book</th>
                        <th>Book Shipped</th>
                        <th>PI Package</th>
                        <th>PI Scheduled</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}

function updateStatus(btn) {
    let tr_handle = $(btn).parent().parent();
    let update_data = {};
    let order_complete = true;
    let val_changed = false;
    $.each(tr_handle.find('input[type=checkbox]'), function(_, ele) {
        let input_name = ele.name;
        if(tr_handle.find(`input[name=${input_name}]`).prop('checked') && tr_handle.find(`input[name=${input_name}]`).val() == 0) {
            update_data[input_name] = true;
            val_changed = true;
        } else if (tr_handle.find(`input[name=${input_name}]`).val() == 0) {
            order_complete = false;
        }
    });
    if(!val_changed) {
        generateAlert(false, "No order status was changed to update. Please check order status box to change status!");
        return;
    }
    if(!confirm("Want to submit ?")) {
        return false;
    }
    let txn_id = tr_handle.find("input[name=txn_id]").val();
    update_data['txn_id'] = txn_id;
    let url = `/wl_admin/orders?action=save_orders_data`;
    $.post(url, update_data).done(function(response) {
        if(response.status) {
            generateAlert(true, "Succesfully Updated!");
            updateCheckboxVal(tr_handle);
            if (order_complete) {
                updateButtonElement(tr_handle.find('button[name=update_button]'));
            }
        } else {
            generateAlert(false, response.msg);
        }
    }).fail(function(err) {
        generateAlert(false, "Server side error!");
    });
}

function clearDateFilter() {
    $('#date_filter').val('');
}

function showShippingDetails(data) {
    data = JSON.parse(decodeStringToObject(data));
    let optional_html = ``;
    let details = {
        'Name': data.shipping_info.name,
        'Email': data.shipping_info.email,
        'Phone': data.shipping_info.phone,
        'Alternate Phone': data.shipping_info.alternate_phone,
        'Address': data.shipping_info.address,
        'City': data.shipping_info.city,
        'State': data.shipping_info.state,
        'Pincode': data.shipping_info.pincode,
        'Landmark': data.shipping_info.landmark
    };
    $.each(details, function(name, value) {
        optional_html += `<div class="row mb-2">
                             <div class="col-4">
                                 <strong>${name} : </strong>
                             </div>
                             <div class="col">
                                 ${value}
                             </div>
                         </div>`;
    });
    let html = `
            <div class="modal-header">
                <h5 class="modal-title">Shipment Details</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="container" style="text-align:left;">
                    ${optional_html}
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-dismiss="modal">Close</button>
            </div>`;
    $('#shipment_details .modal-content').html(html);
    $('#shipment_details').modal();
}

// ################################### UTILITY FUNCTIONS ##############################################

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
        startDate: moment().subtract(29, 'days'),
        endDate: moment(),
        ranges: {
           'Today': [moment(), moment()],
           'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
           'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
           'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
           'Last 7 days': [moment().subtract(6, 'days'), moment()],
           'Last 30 days': [moment().subtract(29, 'days'), moment()],
           'This Month': [moment().startOf('month'), moment().endOf('month')],
           'This Year': [moment().startOf('year'), moment().endOf('year')],
        },
        opens: 'right',                     // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        },
        linkedCalendars: false              // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });
}

function updateDatedaterangepickerValue(days=null) {
    // update daterange in daterangepicker
    if(days === null) {
        days = 29;                          // Set default date range
    }
    let start_date = moment().subtract(days, 'days');
    let end_date = moment();
    $("#date_filter").data('daterangepicker').setStartDate(start_date);
    $("#date_filter").data('daterangepicker').setEndDate(end_date);
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    return date;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    let diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . . ');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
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

function populateStatusFilters() {
    let html = `
        <option value="">All</option>
        <option value="complete">Completed</option>
        <option value="pending">Pending</option>
        `;
    $('#status_filter').html(html);
    $('#status_filter')[0].selectedIndex = 0;
}

function resetFilters() {
    // Reset search fields
    updateDatedaterangepickerValue();
    $('#status_filter')[0].selectedIndex = 0;
    getOrdersData();
}

function updateCheckboxVal(tr_ele) {
    $.each(tr_ele.find('input[type="checkbox"]'), function(_, ele) {
        let input_name = ele.name;
        if(tr_ele.find(`input[name=${input_name}]`).prop('checked')) {
            tr_ele.find(`input[name=${input_name}]`).val(1);
            tr_ele.find(`input[name=${input_name}]`).attr('disabled', true);
        }
    })
}

function updateButtonElement(btn) {
    btn.addClass('btn-success');
    btn.removeClass('btn-primary');
    btn.html('<i class="icon-check"></i> Completed');
    btn.prop('disabled', true);
}

function encodeDataToString(custom_object) {
    let json_str = JSON.stringify(custom_object);
    // We need to escape the UTF-8 sequences as "btoa" only deals with ASCII
    return btoa(unescape(encodeURIComponent(json_str)));
}

function decodeStringToObject(str) {
    let json_str = decodeURIComponent(escape(atob(str)));
    return JSON.parse(json_str);
}

// ####################################################################################################
