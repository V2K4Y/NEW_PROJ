"use strict";

var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;

window.onload = init();
function init() {
    update();
}

function update() {
    var url = "/api/v1/global_user/ajax_homepage"
    $.getJSON(url, function(resp) {
        // Organize client meta by client id as key
        var clients_meta_reformed = {};
        $.each(resp.result.data.clients_meta, function(_, node) {
            if (!(node[0] in clients_meta_reformed)) {
                clients_meta_reformed[node[0]] = {};
            }
            clients_meta_reformed[node[0]][node[1]] = node[2];
        });
        // Update recent sales
        updateTopCardsTotalSalesGraph(clients_meta_reformed, resp.result.data.total_sales_dist);
        updateRecentSales(clients_meta_reformed, resp.result.data.recent_sales);
    });
}

function updateTopCardsTotalSalesGraph(clients_meta_reformed, total_sales_dist) {
    // Update top 2 cards and total sales pie chart
    var param_pie_chart = {
        name: [],
        sales_sum: [],
        bg_color: []
    }
    var param_cards = {
        client_count: 0,
        total_sales: 0
    }
    $.each(total_sales_dist, function(_, sales) {
        param_pie_chart.name.push(clients_meta_reformed[sales[0]].name_brand);
        param_pie_chart.sales_sum.push(parseFloat(sales[1]));
        param_pie_chart.bg_color.push(getRandomColorHex2());
        param_cards.client_count += 1;
        param_cards.total_sales += parseFloat(sales[1]);
    });
    var pieChart = new Chart($('#total_sales_dist canvas'), {
        type: 'pie',
        data: {
            datasets: [{
                data:param_pie_chart.sales_sum,
                backgroundColor: param_pie_chart.bg_color,
            }],
            labels: param_pie_chart.name
        },
        options: {
            legend: {
                display: false,
            },
        }
    });
    $('#client_count').html(param_cards.client_count);
    $('#total_sales').html(param_cards.total_sales);
    $('#top_cards').fadeIn(500);
    $('#total_sales_dist').fadeIn(500);
}

function updateRecentSales(clients_meta_reformed, recent_sales) {
    // Update raw date to standard Date to allow comparisons
    $.each(recent_sales, function(_, node) {
        node[1] = new Date(node[1] + " UTC");
    });
    recent_sales.sort(function(a, b) {
        if(a[1] < b[1]) return 1;
        if(a[1] > b[1]) return -1;
        return 0;
    });
    // Update table
    var html = "";
    if(recent_sales.length){
        $.each(recent_sales, function(_, node) {
            html += `
                <tr>
                    <td class="text-center">
                        <div class="avatar">
                        <img class="img-avatar" src="https://testseries.edugorilla.com/${clients_meta_reformed[node[0]].logo_header}" onerror="this.src='https://testseries.edugorilla.com/static/images/user_profile.png'">
                        </div>
                    </td>
                    <td>
                        <div>${clients_meta_reformed[node[0]].name_brand}</div>
                    </td>
                    <td>${node[2]}</td>
                    <td>${getTimeDifference(node[1])}</td>
                </tr>`;
        });
        html = `
            <table class="table table-responsive-sm table-hover table-outline mb-0 text-center">
                <thead class="thead-light">
                    <tr>
                        <th><i class="icon-people"></i></th>
                        <th>Client</th>
                        <th>Amount</th>
                        <th>Activity</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>`;
    } else {
        html = `
            <div class="text-center">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No sales in this duration</div>
            </div>`;
    }
    $('#recent_sales .card-body').html(html);
    $('#recent_sales').fadeIn(500);
}


//######## UTILITY FUNCTIONS #################################

function getTimeDifference(date) {
    var difference_ms = (new Date()).getTime() - date.getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    }
}

function getRandomColorHex2() {
    var hex = "0123456789ABCDEF",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += hex[Math.floor(Math.random() * 16)];
    }
    return color;
}

//############################################################