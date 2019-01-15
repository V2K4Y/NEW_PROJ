    "use strict";
    window.onload = init();
    var json_data, filter_data;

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
            json_data = response;
            var total_amount = 0;
            var html = "";
            var sales_graph_ds = { 'amount': [], 'date': [], 'xAxisDate':[] }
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
                    sales_graph_ds['amount'].push(data[3]);
                    sales_graph_ds['date'].push(data[5]);
                    console.log(data[5]);
                    sales_graph_ds['xAxisDate'].push(new Date(data[5]).toLocaleDateString());
                    ;
                });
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
            onchange(sales_graph_ds);
        });
    }

    function nonDevReadableDateTime(data) {
        var ts = new Date(data);
        return ts.toLocaleString();
    }

    $("#resetBtn").click(function() {
        getPaymentDetails();
        $("#search_name").val("");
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
        return localDate;
    }
    $("#min_amount").change(function(){
        $("#max_amount").attr('min', $("#min_amount").val());
    });
    $("#from_date").change(function(){
        $("#to_date").attr('min', $("#from_date").val());
    });
    function openOneFilter (filterID) {
        $(`#${filterID}`).toggle();
        $(`#${filterID}_span`).toggle();
        $(`#${filterID}_icon`).toggleClass('fa-filter');
        $(`#${filterID}_icon`).toggleClass('fa-close');
        $(`#${filterID}_data`).val("");
        if($(`#${filterID}_icon`).hasClass('fa-filter')) {
            jsFilter();
        }
    }
    function jsFilter () {
        var nameData = $("#name_filter_data").val();
        var phoneData = $("#phone_filter_data").val();
        var emailData = $("#email_filter_data").val();
        var txnidData = $("#txnid_filter_data").val();

        var name_data = [];
        var phone_data = [];
        var email_data = [];
        var txnid_data = [];
        var i = 0;
        if(nameData.length > 0 || phoneData.length > 0 || emailData.length > 0 || txnidData.length > 0) {
            $.each(json_data, function(_, data){
                if(nameData) {
                    if(data[0].toLowerCase().search(nameData.toLowerCase()) > -1){
                        name_data.push(data);
                    }
                }
                else {
                    name_data = json_data;
                }

                if(phoneData) {
                    if(data[1].toLowerCase().search(phoneData.toLowerCase()) > -1){
                        phone_data.push(data);
                    }
                }
                else {
                    phone_data = json_data;
                }

                if(emailData) {
                    if(data[2].toLowerCase().search(emailData.toLowerCase()) > -1){
                        email_data.push(data);
                    }
                }
                else {
                    email_data = json_data;
                }

                if(txnidData) {
                    if(data[4].toLowerCase().search(txnidData.toLowerCase()) > -1){
                        txnid_data.push(data);
                    }
                }
                else {
                    txnid_data = json_data;
                }
            });
            filter_data = common(name_data, phone_data);
            filter_data = common(filter_data, email_data);
            filter_data = common(filter_data, txnid_data);
        }
        else {
            filter_data = json_data;
        }
        //onchange(filter_data['amount'],filter_data['date'])
        createTable(filter_data);
    }

    function common(arr1, arr2) {
        var newArr = [];
        newArr = arr1.filter(function(v){ return arr2.indexOf(v) >= 0;})
        newArr.concat(arr2.filter(function(v){ return newArr.indexOf(v) >= 0;}));
        return newArr;
    }

    function createTable (filter_data) {
        var html = "";
        $.each(filter_data, function(index, da) {
            html += `
                <tr>
                    <td>${index+1}</td>
                    <td>${da[0]}</td>
                    <td>${da[1]}</td>
                    <td>${da[2]}</td>
                    <td>${da[3]}</td>
                    <td>${da[4]}</td>
                    <td>${nonDevReadableDateTime(da[5])}</td>
                </tr>
            `;
        });
        $('#pricing_table').html(html);
    }

    
    function onchange(sales_graph_ds) {
        $('#transactions').show();
        
        var amount = sales_graph_ds['amount'];
        var date = sales_graph_ds['date'];
        var xAxisVal = sales_graph_ds['xAxisDate'];
        var myLineChart = new Chart($('#transactions_graph'), {
            type: 'line',
            "data": { 
                "labels": date, 
                "datasets": [{ 
                    "data": amount , 
                    "fill": false, 
                    "borderColor": "rgb(75, 192, 192)", 
                    "lineTension": 0,
                    }] 
                },
            
            "options": {
                scales: {
                    yAxes: [{
                        ticks: {
                            beginAtZero:true
                        }
                    }]
                }
            }
                
            });

    }

    
function getRandomColorHex2() {
    var hex = "0123456789ABCDEF",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += hex[Math.floor(Math.random() * 16)];
    }
    return color;
}