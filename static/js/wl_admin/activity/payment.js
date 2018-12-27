(function(){
    "use strict";
    window.onload = init();

    function init() {
        getPaymentDetails();
    }

    function getPaymentDetails() {
        var url = "/api/v1/wl_admin/ajax_payment_activity";
        $.getJSON(url, function (json_data) {
            var html = '';
            if (json_data) {
                html = `
                <table class="table table-responsive-xl table-bordered">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Name</th>
                            <th scope="col">Phone</th>
                            <th scope="col">Email</th>
                            <th scope="col">Amount</th>
                            <th scope="col">TXNID</th>
                            <th scope="col">Date</th>
                            <th scope="col">Coupon</th>
                        </tr>
                    </thead>
                    <tbody>`;
                $.each(json_data, function (index, data) {
                    var temp = `
                        <tr>
                            <td>`+ (index+1) +`</td>
                            <td>`+ data[0] +`</td>
                            <td>`+ data[1] +`</td>
                            <td>`+ data[2] +`</td>
                            <td>`+ data[3] +`</td>
                            <td>`+ data[4] +`</td>
                            <td>`+ nonDevReadableDateTime(data[5]) +`</td>
                    `;
                    temp += (data[6] != null) ? '<td class="text-success text-center h4"><i class="cui-circle-check"></i></td>' : '<td></td>';
                    temp += '</tr>';
                    html += temp;
                });
                html += `
                    </tbody>
                </table>`;
            }
            else {
                html += '<b class="text-center text-danger">No details available</b>';
            }
            $('#payment_activity_table').html(html);
        });
    }

    function nonDevReadableDateTime(data) {
        var ts = new Date(data);
        return ts.toLocaleString();
    }
})(jQuery) 