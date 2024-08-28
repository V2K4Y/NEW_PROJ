window.onload = init;

const CONST_SEC  = 1000,
      CONST_MIN  = CONST_SEC * 60,
      CONST_HOUR = CONST_MIN * 60,
      CONST_DAY  = CONST_HOUR * 24;

function init() {
    getClientsDetails();
}

function getClientsDetails(product_category = null) {
    let data = {
        'action': 'get_all_clients'
    };

    let brand_name = $('input[name="brand_name"]').val().trim();
    if (brand_name) {
        data['brand_name'] = brand_name;
    }
    if (product_category) {
        data['product_category'] = product_category;
    }

    $.get('/global_user/post_sales_automation_support', data).done(function (resp) {
        if (!resp.status) {
            generateAlert(false, 'Unable to fetch clients data.');
            return;
        }
        const resp_data = resp.result.data;

        let html = null;
        if (!Object.keys(resp_data.client_deals_data).length) {
            html = `<div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Clients</div>
                </div>`;
        } else {
            html = resp_data.client_deals_data.map(client => `
                <tr>
                    <td>${client.lead_squared_customer_id}</td>
                    <td>${resp_data.client_name_data[client.id]}</td>
                    <td>
                        ${
                            client.is_website_delivered
                            ? ``
                            : `<span class="badge badge-primary">Website Undelivered</span>`
                        }
                        ${
                            client.is_app_delivered
                            ? ``
                            : `<span class="badge badge-secondary">App Undelivered</span>`
                        }
                        ${
                            client.is_notes_delivered
                            ? ``
                            : `<span class="badge badge-light">Notes Undelivered</span>`
                        }
                        ${
                            resp_data.client_feature_data[client.id]
                            ? ``
                            : `<span class="badge badge-danger">T+2 Not Activated</span>`
                        }
                        ${
                            resp_data.app_created_data[client.id]
                            ? ``
                            : `<span class="badge badge-warning">App Not Created</span>`
                        }
                        ${
                            resp_data.live_class_license_data[client.id]
                            ? `<span class="badge badge-success">Live Class Expiry: ${getTimeDifference(resp_data.live_class_license_data[client.id])}</span>`
                            : ``
                        }
                        ${
                            resp_data.zero_transaction_client_portals.includes(client.id)
                            ? ``
                            : `<span class="badge badge-info">0 Transaction on Client Portal</span>`
                        }
                    </td>
                    <td>
                        <a href="/global_user/post_sales_automation?customer_id_post_submit=${client.lead_squared_customer_id}" target="_blank" class="btn btn-primary">Show Deliverables</a>
                    </td>
                    <td>${showFormattedDate(client.oldest_deal_date)}
                        <div class="small text-muted">${client.oldest_deal_date ? getTimeDifference(client.oldest_deal_date) : ""}</div>
                    </td>
                </tr>`).join('');

            html = `
                <table class="table table-responsive-sm table-hover table-outline text-center">
                    <thead class="thead-light">
                        <tr>
                            <th>Customer ID</th>
                            <th>Client Name</th>
                            <th>Status</th>
                            <th>Actions</th>
                            <th>Oldest Undelivered Deal Date</th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>`;
        }
        $('#clients_details').html(html);
    }).fail(function () {
        generateAlert(false, 'Unable to fetch clients data.');
    });
}

// ############################################## Utility Functions ##############################################

function generateAlert(status, msg) {
    const alertDiv = $('.egAlertTop div');
    alertDiv.removeClass('alert-success alert-danger').addClass(status ? 'alert-success' : 'alert-danger');
    alertDiv.find('strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function showFormattedDate(date, date_in_utc = true) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    if (date_in_utc) {
        date = getStandardDate(date);
    }
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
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

function getTimeDifference(date) {
    date = getStandardDate(date);
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    let unit_val = 0;
    if (Math.abs(difference_ms) < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${Math.abs(unit_val)} second${Math.abs(unit_val) > 1 ? 's' : ''} ${unit_val > 0 ? 'ago' : 'left'}`;
    } else if (Math.abs(difference_ms) < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${Math.abs(unit_val)} minute${Math.abs(unit_val) > 1 ? 's' : ''} ${unit_val > 0 ? 'ago' : 'left'}`;
    } else if (Math.abs(difference_ms) < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${Math.abs(unit_val)} hour${Math.abs(unit_val) > 1 ? 's' : ''} ${unit_val > 0 ? 'ago' : 'left'}`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${Math.abs(unit_val)} day${Math.abs(unit_val) > 1 ? 's' : ''} ${unit_val > 0 ? 'ago' : 'left'}`;
    }
}

// ############################################## Filter Functions ##############################################

function applyFilters() {
    const category = $('select[name="product_category"]').val();
    getClientsDetails(category);
}

function resetFilters() {
    $('input[name="brand_name"]').val('');
    $('select[name="product_category"]').val('').trigger('change');
    getClientsDetails();
}

$('form').on('keypress', function (e) {
    if (e.key === "Enter") {
        applyFilters();
        e.preventDefault();
        return false;
    }
});

// ################################################################################################################