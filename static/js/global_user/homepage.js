
window.onload=init();

function init() {
    get_Sales_graph();
}

function get_Sales_graph() {

    var url = "/api/v1/global_user/ajax_sales"

    $.getJSON(url, function(json_data) {
        var domain=[]
        var sales_sum=[]
        var bg_color=[]
        var client_count = 0;
        var total_sales = 0;
        $.each(json_data.client_dist, function(_, sales) {
            domain.push(sales[0]);
            sales_sum.push(parseFloat(sales[1]));
            client_count = client_count + 1;
            total_sales = total_sales + parseInt(sales[1]);
            bg_color.push(getRandomColorHex2())
        });

        var pieChart = new Chart($('#client_dist'), {
            type: 'pie',
            data: {
                datasets: [{
                    data:sales_sum,
                    backgroundColor: bg_color,
                }],
                labels: domain
            },
            options: {
                responsive: true,
                legend: {
                    display: false,
                },
                maintainAspectRatio: false
            }
        });

        console.log(client_count)
        $('#client_count').html(client_count);
        $('#total_sales').html(total_sales);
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