window.onload = init;

const CONST_SEC  = 1000,
      CONST_MIN  = CONST_SEC * 60,
      CONST_HOUR = CONST_MIN * 60,
      CONST_DAY  = CONST_HOUR * 24;

function init() {
    $.get('/global_user/post_sales_automation_support?action=get_all_clients').done(function (resp) {
        if (!resp.status) {
            generateAlert(false, 'Unable to fetch clients data.');
            return;
        }
        const resp_data = resp.result.data,
              html      = resp_data.map(client => `
                <tr>
                    <td>${client.client_name}</td>
                    <td>
                        <a href="/global_user/post_sales_automation?customer_id_post_submit=${client.lead_squared_customer_id}" target="_blank" class="btn btn-primary">Show Deliverables</a>
                    </td>
                    <td>${showFormattedDate(client.oldest_deal_date)}
                        <div class="small text-muted">${client.oldest_deal_date ? getTimeDifference(client.oldest_deal_date) : ""}</div>
                    </td>
                </tr>
            `).join('');
        $('#clients_table tbody').append(html);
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
// ################################################################################################################