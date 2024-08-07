window.onload = init;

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

// ################################################################################################################