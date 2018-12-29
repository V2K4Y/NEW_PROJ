(function(){
    "use strict";
    window.onload = init();

    function init() {
        getPaymentDetails();
    }

    function getPaymentDetails(date_data=null, amount_data=null) {
        var url = "/api/v1/wl_admin/ajax_payment_activity";
        if (date_data != null && amount_data != null) {
            var data = {
                "from_date": date_data.from_date,
                "to_date": date_data.to_date,
                "min_amount": amount_data.min_amount,
                "max_amount": amount_data.max_amount
            };
            var ajaxType = $.ajax({
                url: url,
                method: 'POST',
                data: JSON.stringify(data),
                headers: {
                    'Content-Type': 'application/json'
                }
            });
        }
        else {
            var ajaxType = $.ajax({url: url,method: 'GET',headers: {'Content-Type': 'application/json'}});
        }
        ajaxType.done(function (response) {
            var json_data = response;
            var total_amount = 0;
            var html = "";
            if(amount_data == null) {
                var min_amount = 0;
                var max_amount = 0;
            }
            else {
                var min_amount = amount_data.min_amount;
                var max_amount = amount_data.max_amount;
            }
            if(date_data == null) {
                var from_date = 0;
                var to_date = 0;
            }
            else {
                var from_date = stdDate(date_data.from_date);
                var to_date = stdDate(date_data.to_date);
            }
            if (json_data.length) {
                $.each(json_data, function (index, data) {
                    if(amount_data == null) {
                        max_amount = data[3] > max_amount ? data[3] : max_amount;
                    }
                    if(date_data == null) {
                        if(index == 0){
                            to_date = stdDate(new Date());
                        }
                        if(json_data.length == index+1) {
                            from_date = stdDate(data[5]);
                        }
                    }
                    total_amount += data[3];
                    html += `
                        <tr>
                            <td>${index+1}</td>
                            <td>${data[0]}</td>
                            <td>${data[1]}</td>
                            <td>${data[2]}</td>
                            <td>${data[3]}</td>
                            <td>${data[4]}</td>
                            <td>${nonDevReadableDateTime(data[5])}</td>
                        </tr>
                    `;
                });
                html = `
                    <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                        <thead class="thead-light">
                            <tr>
                                <th scope="col">#</th>
                                <th scope="col">Name</th>
                                <th scope="col">Phone</th>
                                <th scope="col">Email</th>
                                <th scope="col">Amount</th>
                                <th scope="col">TXNID</th>
                                <th scope="col">Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${html}
                        </tbody>
                    </table>`;
                $("#total_amount").html('&#8377; '+total_amount);
                $("#min_amount").val(min_amount);
                $("#max_amount").attr("min", min_amount);
                $("#max_amount").val(max_amount);
                $("#from_date").val(from_date);
                $("#from_date").attr('max', stdDate(new Date()));
                $("#to_date").val(to_date);
                $("#to_date").attr('min', from_date);
                $("#to_date").attr('max', stdDate(new Date()));
                $("#filter_row").show();
            } else {
                html = '<b class="text-center text-danger">No activity</b>';
            }
            $('#pricing_table').html(html);
        });
    }

    function nonDevReadableDateTime(data) {
        var ts = new Date(data);
        return ts.toLocaleString();
    }

    $("#resetBtn").click(function() {
        getPaymentDetails();
    });

    $("#applytBtn").click(function() {
        var rex = 0;
        var from_date = $("#from_date").val();
        var to_date = $("#to_date").val();
        var min_amount = $("#min_amount").val();
        var max_amount = $("#max_amount").val();

        if( (!from_date && !to_date) || (from_date && to_date) ){
            if( (!min_amount && !max_amount) || (min_amount && max_amount) ){
                if(from_date && to_date && min_amount && max_amount) {
                    rex = 1;
                }
            }
        }

        if(rex == 1) {
            var date_data = {
                "from_date": from_date + " 00:0:00",
                "to_date": to_date + " 23:59:59"
            };
            var amount_data = {
                "min_amount": min_amount,
                "max_amount": max_amount
            };
            getPaymentDetails(date_data, amount_data);
        }
        
    });

    function stdDate(date) {
        date = new Date(date);
        var localDate = date.getFullYear() + '-' + ("0" + (date.getMonth() + 1)).slice(-2) + '-' + ("0" + date.getDate()).slice(-2);
        console.log("--> "+localDate);
        return localDate;
    }
    $("#min_amount").change(function(){
        $("#max_amount").attr('min', $("#min_amount").val());
    });
    $("#from_date").change(function(){
        $("#to_date").attr('min', $("#from_date").val());
    });
})(jQuery) 