(function(){
    "use strict";
    window.onload = init();

    function init() {
        getPaymentDetails();
    }

    function getPaymentDetails() {
        var url = "/api/v1/wl_admin/ajax_payment_activity";
        $.getJSON(url, function (json_data) {
            if (json_data.length) {
                var html = "";
                $.each(json_data, function (index, data) {
                    html += `
                        <tr>
                            <td>${index+1}</td>
                            <td>${data[0]}</td>
                            <td>${data[1]}</td>
                            <td>${data[2]}</td>
                            <td>${data[3]}</td>
                            <td>${data[4]}</td>
                            <td>${nonDevReadableDateTime(data[5])}</td>
                            <td>${(data[6] != null) ? '<i class="cui-circle-check text-success text-center h4"></i>' : ''}</td>
                        </tr>
                    `;
                });
                html = `
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Name</th>
                            <th scope="col">Phone</th>
                            <th scope="col">Email</th>
                            <th scope="col">Amount</th>
                            <th scope="col">TXNID</th>
                            <th scope="col">Date</th>
                            <th scope="col">Coupon Used</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody`;
                $('table').html(html);
            } else {
                $('table').parent().html('<b class="text-center text-danger">No activity</b>');
            }
        });
    }

    function nonDevReadableDateTime(data) {
        var ts = new Date(data);
        return ts.toLocaleString();
    }
})(jQuery) 