"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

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
        $('#last_updated_date').html(`(Last updated ${getTimeDifferenceFromCurrentTime(order_data.last_updated_date)} ago)`);
        $('#table_data').html(html_table);
        $('#main_card .card-footer').html(html_footer);
        $('[data-toggle="tooltip"]').tooltip();
    });
}

function generateTableHTML(filter_data, page_id) {
    let book_order_status_mapping = {
        "0": "Order Processed",
        "1": "Invoice Sent",
        "2": "Book Printed",
        "3": "Book Picked",
        "4": "Book Shipped",
        "5": "Book Delivered",
        'ship_by_date': "Expected Ship By"
    };
    let html = ``;
    $.each(filter_data, function (index, data) {
        // Sample filter data array : [payment_transactions_table_id, customer name, phone number, email, order_date, book_name, l2_name_for_pi, order_status_book, order_status_pi, extra_order_data, order_status_book_history, book_id, pi_session_count, txnid, gateway_txnid]
        let orders_html = ``;
        let button_html = ``;
        let pi_sessions_html = ``;
        let book_html = ``;
        let book_processed_dates_html = ``;
        let extra_order_data = JSON.parse(data[9]);
        if(extra_order_data === null ) { 
            extra_order_data = {};
        }
        let order_status_book_history = JSON.parse(data[10]);
        let pi_session_info = 'pi_session_info' in extra_order_data ? extra_order_data['pi_session_info'] : {};
        // Generate book_processed_dates_html as per book_order_status_mapping if we recieve date
        if(order_status_book_history) {
            $.each(book_order_status_mapping, function (status, text) {
                if(status in order_status_book_history) {
                    book_processed_dates_html += `
                        <tr class="small text-muted">
                            <th>${text}:</th>
                            <td>${localDatetimeString(order_status_book_history[status])}</td>
                        </tr>`;
                }
            });
            book_processed_dates_html = `<table class="table-borderless book_processed_dates">${book_processed_dates_html}</table>`;
        }
        // Don't show submit button if all orders are marked completed in node.
        if((data[5] !== null && data[7] === null) || (data[6] !== null && !data[8])) {
            button_html = `
                <input type="text" name="gateway_txnid" value="${data[0]}" style="display:none">
                <button class="btn btn-sm btn-primary" type="button" name="update_button" disabled style="background-color: #FC5603; border-color: #FC5603; color: #ffffff;">
                    <i class="fa fa-clock-o"></i><strong> Pending</strong>
                </button>`;
        } else {
            button_html = `
                <button class="btn btn-sm btn-success" type="button" disabled><i class="icon-check"></i> Completed</button>`;
        }
        // If we get pi_session_count we add html to pi scheduled column according to the data.
        if (data[12]) {
            for (let i = 1; i <= data[12]; i++) {
                if (i in pi_session_info) {
                    pi_sessions_html += `
                        <div>
                            <label for="${data[0]}_${i}">Session ${i} &nbsp;&nbsp;&nbsp;</label>
                            <button id="${data[0]}_${i}" class="btn btn-square "  type="button" style="background-color:transparent;" onclick="addPIdetails('${data[6]}', '${encodeDataToString(pi_session_info)}', '${i}',  ${data[0]}, ${page_id}, ${data[12]});">                      
                                <i class="fa fa-check-circle-o" aria-hidden="true" style="color : #1C9C0C; font-size: 20px;"></i>
                            </button>
                        </div>`;
                } else {
                    pi_sessions_html += `
                        <div >
                            <label for="${data[0]}_${i}">Session ${i} &nbsp;&nbsp;&nbsp;</label>
                            <button id="${data[0]}_${i}" class="btn btn-square"  type="button" style="background-color:transparent;" onclick="addPIdetails('${data[6]}', '${encodeDataToString(pi_session_info)}', '${i}', ${data[0]}, ${page_id}, ${data[12]});">
                                <i class="fa fa-check-circle-o" aria-hidden="true" style="color : #676666; font-size: 20px;"></i>
                            </button>
                        </div>`;
                }
            }
        }
        pi_sessions_html = `<td>${pi_sessions_html}</td>`;
        // We add html to book_html if we get book name from database.
        if(data[5]) {
            book_html = `
                <td ${!extra_order_data.shipping_info ? `style="background-color:#ed5249; color:#FFF;"` : ''}>
                    <div style="display: inline-table">${data[5]}</div>
                    <div style="display: inline-table">
                        <button class="btn btn-square btn-block" type="button" data-toggle="tooltip" data-original-title="Click to show shipping details" style="background-color:transparent;" onclick="showShippingDetails('${encodeDataToString(data[5])}', '${data[11]}', '${encodeDataToString(extra_order_data)}', '${data[14]}', '${page_id}');">
                            <i class="icon-notebook"${!extra_order_data.shipping_info ? `style="color:#FFF;"` : ''}></i>
                        </button>
                    </div>
                </td>
                <td style="padding: 5px;">
                    ${book_processed_dates_html}
                </td>`;
        } else {
            book_html = `<td class=text-muted>--not applicable--</td> <td class=text-muted>--not applicable--</td>`;
        }
        orders_html += book_html;
        orders_html += data[6] !== null ? `<td><div>${data[6]}</div><div class="small text-muted">Session Count: ${data[12]}</div></td> ${pi_sessions_html}` : '<td class=text-muted>--not applicable--</td> <td class=text-muted>--not applicable--</td>';
        
        html += `
            <tr>
                <td>${index + 1 + (page_id -1) * 50}</td>
                <td>${data[1]}</td>
                <td>${data[2]}</td>
                <td>${data[3]}</td>
                <td>
                    <div>${data[13]}</div>
                    <div class="small text-muted">${localDatetimeString(data[4])}</div>
                </td>
                ${orders_html}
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
                        <th>TXNID</th>
                        <th>Book</th>
                        <th>Book Order Processed</th>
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

function clearDateFilter() {
    $('#date_filter').val('');
}

function showShippingDetails(book_name, book_id, shipping_data, gateway_txnid, PAGE_ID) {
    book_name = decodeStringToObject(book_name);
    shipping_data = decodeStringToObject(shipping_data);
    let form_elements_html = ``;
    let details = {
        'Customer Name': ['', 'text', 'name'],
        'Email':         ['', 'email', 'email'],
        'Phone':         ['', 'number', 'phone'],
        'Alternate Phone': ['', 'number', 'alternate_phone'],
        'Address':       ['', 'text', 'address'],
        'City':          ['', 'text', 'city'],
        'State':          ['', 'text', 'state'],
        'Pincode':       ['', 'number', 'pincode'],
        'Landmark':      ['', 'text', 'landmark']
    };
    if(shipping_data.shipping_info) {
        details['Customer Name'][0] = shipping_data.shipping_info.name;
        details['Email'][0] = shipping_data.shipping_info.email;
        details['Phone'][0] = shipping_data.shipping_info.phone;
        details['Alternate Phone'][0] = shipping_data.shipping_info.alternate_phone;
        details['Address'][0] = shipping_data.shipping_info.address;
        details['City'][0] = shipping_data.shipping_info.city;
        details['State'][0] = shipping_data.shipping_info.state;
        details['Pincode'][0] = shipping_data.shipping_info.pincode;
        details['Landmark'][0] = shipping_data.shipping_info.landmark;
    };
    form_elements_html += `
            <div class="row mb-2">
                <div class="col-4">
                    <strong>Book ID : </strong>
                </div>
                <div class="col">
                    <input class="form-control" value="${book_id}" readonly />
                </div>
            </div>
            <div class="row mb-2">
                <div class="col-4">
                    <strong>Book Name : </strong>
                </div>
                <div class="col">
                    <input class="form-control" value="${book_name}" readonly />
                </div>
            </div>`;
    let shiping_data_keys = [];
    $.each(details, function(name, value) {
        form_elements_html += `
            <div class="row mb-2">
                <div class="col-4">
                    <strong>${name} : </strong>
                    </div>
                    <div class="col">
                    <input name="${value[2]}" type="${value[1]}" class="form-control shipping-input" value="${value[0]}" ${shipping_data.shipping_info ? 'readonly' : ''} required />
                </div>
            </div>`;
        shiping_data_keys.push(value[2]);
    });           
    let submit_btn_html = '';
    if (!shipping_data.shipping_info) {
        submit_btn_html = `<button type="submit" onclick="updateShippingDetails('${gateway_txnid}', '${encodeDataToString(shiping_data_keys)}', '${PAGE_ID}')" class="btn btn-primary" aria-label="Close">Submit</button>`;
    };
    let html = `
        <div class="modal-header">
            <h5 class="modal-title">Shipment Details</h5>
            <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                <span aria-hidden="true">&times;</span>
            </button>
        </div>
        <div class="modal-body">
            <div class="container" style="text-align:left;">
                <form>
                    ${form_elements_html}
                    <input type="submit" style="display: none;">
                <form>
            </div>
        </div>
        <div class="modal-footer">
            ${submit_btn_html}
            <button type="button" class="btn btn-secondary" data-dismiss="modal">Close</button>
        </div>`;
    $('#shipment_details .modal-content').html(html);
    $('#shipment_details').modal();
}

function updateShippingDetails(gateway_txnid, encoded_details_string, PAGE_ID) {
    let form_handle = $('.shipping-input').parent().parent().parent();

    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return ;
    }

    let shipping_data_keys = decodeStringToObject(encoded_details_string);
    let update_data = {
        'shipping_info': {},
        'gateway_txnid' : gateway_txnid
    };
    let shipping_info = {};
    for(let i = 0; i < shipping_data_keys.length; i++) {
        shipping_info[shipping_data_keys[i]] = $(".form-control")[i+4].value;
    }
    update_data['shipping_info'] = JSON.stringify(shipping_info);

    let url = `/api/v1/generic_handler?action=save_book_shipping_info`;
    $.post(url, update_data).done(function(response){
        if(response.status) {
            generateAlert(true, "Succesfully Updated!");
            getOrdersData(PAGE_ID);
        }
        else{
            generateAlert(false, response.msg);
        }
    });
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
    date = (date.split('.')[0].replace(/\-/g, '/') + " UTC");
    return date;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function UTCtolocalDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = (date + " UTC");
    let date_options = { year: 'numeric', month: '2-digit', day: '2-digit' };
    let time_option = { hour: 'numeric', minute: 'numeric', hour12: false };
    let date_str = (new Date(date)).toLocaleDateString("indian", date_options).split('/');
    let datetime = []
    datetime.push([date_str[2], date_str[0], date_str[1]].join('-'))
    datetime.push((new Date(date)).toLocaleTimeString("indian", time_option))
    return datetime;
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

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    date = new Date(date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let difference_ms = (new Date()).getTime() - date.getTime();
    let combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
    }

    function genMessage(unit) {
        let handle = combination_pairs[unit]; let unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            let remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
}

function addPIdetails(data, pi_session_info, session_id, payment_table_id, PAGE_ID, pi_session_count){
    pi_session_info = decodeStringToObject(pi_session_info);

    let input_html = ``;
    let details = {
        'Session Start Date': ['', 'date', 'booking_date'],
        'Session Start Time': ['', 'time', 'booking_date'],
        'Session Link': ['', 'url', 'booking_link'],
        "Teacher's Name": ['', 'text', 'name'],
        "Teacher's Email": ['', 'email', 'email']
    };

    if(pi_session_info[session_id]) {
        details['Session Start Date'][0] = UTCtolocalDatetimeString(pi_session_info[session_id]['booking_date'])[0];
        details['Session Start Time'][0] = UTCtolocalDatetimeString(pi_session_info[session_id]['booking_date'])[1];
        details['Session Link'][0] = pi_session_info[session_id]['booking_link'];
        details["Teacher's Name"][0] = pi_session_info[session_id]['name'];
        details["Teacher's Email"][0] = pi_session_info[session_id]['email'];
    }

    let pi_data_keys = [];
    $.each(details, function(name, value) {
        input_html += `
                <div class="row mb-2">
                    <div class="col-md-5">
                        <strong>${name} : </strong>
                    </div>
                    <div class="col-md-7">                                
                        <input name="${value[2]}" type="${value[1]}" class="form-control pi-details" value="${value[0]}" ${pi_session_info[session_id] ? 'readonly' : ''} required>
                    </div>
                </div>`;
        pi_data_keys.push(value[2]);
    });

    let submit_btn_html = '';
    // to show the submit button only if the PI Session details is not available 
    if (!pi_session_info[session_id]) {
        submit_btn_html = `<button type="button" class="btn btn-primary" onclick="piDetailsSubmit('${encodeDataToString(pi_data_keys)}', '${payment_table_id}', '${session_id}', '${PAGE_ID}', '${pi_session_count}');">Submit</button>`
    }

    let html = `
            <div class="modal-header">
                <h5 class="modal-title">PI Session Details</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="container" style="text-align:left;">
                    <div class="row mb-2">
                        <div class="col-md-5">
                            <strong>Package Name : </strong>
                        </div>
                        <div class="col-md-7">
                            <input class="form-control" value="${data}" readonly>
                        </div>
                    </div>
                    <div class="row mb-2">
                        <div class="col-md-5">
                            <strong>Seesion Name : </strong>
                        </div>
                        <div class="col-md-7">
                            <input class="form-control" value="${session_id}" readonly>
                        </div>
                    </div>
                    <form>
                        ${input_html}
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
            <div class="modal-footer">
                ${submit_btn_html}
                <button type="button" class="btn btn-secondary" id="close_model" data-dismiss="modal">Close</button>
            </div>`;
    $('#addPIdetails .modal-content').html(html);
    $('#addPIdetails').modal();
}

function piDetailsSubmit(pi_data_keys, payment_transactions_table_id, session_id, PAGE_ID, pi_session_count) {
    let form_handle = $('.pi-details').parent().parent().parent();
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return ;
    }

    pi_data_keys = decodeStringToObject(pi_data_keys);

    let update_pi_data = {
        'pi_session_info': {},
        'pi_session_count': pi_session_count,
        'payment_transactions_table_id' : payment_transactions_table_id,
        "session_id" : session_id
    };

    update_pi_data['pi_session_info'][pi_data_keys[0]] = $(".pi-details")[0].value + " " + $(".pi-details")[1].value;

    for(let i = 2; i < pi_data_keys.length; i++) {
        update_pi_data['pi_session_info'][pi_data_keys[i]] = $(".pi-details")[i].value;
    }

    let url = `/wl_admin/orders?action=update_pi_session_data`;
    $.post(url, JSON.stringify(update_pi_data)).done(function(response){
        if(response.status) {
            $("#close_model").trigger("click");
            generateAlert(true, "Succesfully Updated!");
            getOrdersData(PAGE_ID);
        }
        else{
            generateAlert(false, response.msg);
        }
    });
}





// ####################################################################################################
