"use strict";

window.onload = init();

function init() {
    getStatus();
}

function getStatus() {
    var url = "/api/v1/coupon/status";
    $.get(url, function(json_data) {
        var html = "";
        if(json_data.length) {
            $.each(json_data, function(_, row) {
                var html_row = "";
                $.each(row, function(_, col) {
                    html_row += `<td>${col}</td>`;
                });
                html += `<tr>${html_row}</tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Coupon Group Name</th>
                            <th>Group Code</th>
                            <th>Used Coupons</th>
                            <th>Active Coupons</th>
                            <th>Total Coupons Issued</th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>
                `;
            $('table').html(html);
        } else {
            html = '<b class="text-center text-danger">No coupons alloted</b>';
        }
        $('.card-body').html(html);
    });
}