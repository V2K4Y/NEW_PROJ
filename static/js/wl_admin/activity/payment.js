"use strict";

var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;

window.onload = init();
var JSON_DATA, FILTER_DATA;
var TRANSACTION_GRAPH = null;

function init() {
    getPaymentDetails();
}

function getPaymentDetails(date_data = null, amount_data = null) {
    var url = "/api/v1/wl_admin/ajax_payment_activity";
    if (date_data != null && amount_data != null) {
        // Default at page load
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
            headers: { 'Content-Type': 'application/json' }
        });
    } else {
        // When user explicitly chooses a filter
        var ajaxType = $.ajax({
            url: url,
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });
    }
    ajaxType.done(function (response) {
        // ###### INITIAL DEFAULT VALUES ################
        var min_amount = (amount_data == null) ? 0 : amount_data.min_amount;
        var max_amount = (amount_data == null) ? 0 : amount_data.max_amount;
        var from_date = (date_data == null) ? 0 : stdDate(date_data.from_date);
        var to_date = (date_data == null) ? 0 : stdDate(date_data.to_date);
        // ##############################################
        JSON_DATA = response.result.data;
        var total_amount = 0;
        var sales_graph_ds = { 'amount': [], 'date': [], 'xAxisDate': [] }
        if (JSON_DATA.length) {
            $.each(JSON_DATA, function (index, data) {
                max_amount = data[3] > max_amount ? data[3] : max_amount;
                if (date_data == null) {
                    if (index == 0) {
                        to_date = stdDate(new Date());
                    }
                    if (JSON_DATA.length == index + 1) {
                        from_date = stdDate(data[5]);
                    }
                }
                total_amount += data[3];
                sales_graph_ds['amount'].push(data[3]);
                sales_graph_ds['date'].push(data[5]);
                sales_graph_ds['xAxisDate'].push(new Date(data[5]).toLocaleDateString());
            });
            // Below variables are independant of the filter used in table heading. Hence updated only at API call
            $("#total_amount").html('&#8377; ' + total_amount);
            $("#min_amount").val(min_amount);
            $("#max_amount").val(max_amount);
            $("#from_date").val(from_date);
            $("#to_date").val(to_date);
            createTable(JSON_DATA);
            createGraph(sales_graph_ds);
        } else {
            if (TRANSACTION_GRAPH != null) {
                TRANSACTION_GRAPH.destroy();
                $('#transactions_graph').fadeOut(500);
            }
            var html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No Activity
                    </div>
                </div>`;
            $('#card_transactions_table table').html(html);
        }
        $('#card_transactions_table').fadeIn(500);
    });
}

$("#applytBtn").click(function () {
    // Click event for apply button
    var from_date = $("#from_date").val();
    var to_date = $("#to_date").val();
    var min_amount = $("#min_amount").val();
    var max_amount = $("#max_amount").val();
    if (from_date && to_date && min_amount && max_amount) {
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

function openOneFilter(filterID) {
    $(`#${filterID}`).toggle();
    $(`#${filterID}_span`).toggle();
    $(`#${filterID}_icon`).toggleClass('fa-filter');
    $(`#${filterID}_icon`).toggleClass('fa-close');
    $(`#${filterID}_data`).val("");
    if ($(`#${filterID}_icon`).hasClass('fa-filter')) {
        jsFilter();
    }
}

function jsFilter() {
    var table_search_heading = {
        'name': $("#name_filter_data").val(),
        'phone': $("#phone_filter_data").val(),
        'email': $("#email_filter_data").val(),
        'txnid': $("#txnid_filter_data").val()
    }
    var table_row_data = {
        'name': table_search_heading.name.length > 0 ? [] : JSON_DATA,
        'phone': table_search_heading.phone.length > 0 ? [] : JSON_DATA,
        'email': table_search_heading.email.length > 0 ? [] : JSON_DATA,
        'txnid': table_search_heading.txnid.length > 0 ? [] : JSON_DATA
    }

    if (table_search_heading.name.length > 0 || table_search_heading.phone.length > 0 || table_search_heading.email.length > 0 || table_search_heading.txnid.length > 0) {
        $.each(JSON_DATA, function (_, data) {
            if (table_search_heading.name) {
                if (data[0].toLowerCase().search(table_search_heading.name.toLowerCase()) > -1) {
                    table_row_data.name.push(data);
                }
            }
            if (table_search_heading.phone) {
                if (data[1].toLowerCase().search(table_search_heading.phone.toLowerCase()) > -1) {
                    table_row_data.phone.push(data);
                }
            }
            if (table_search_heading.email) {
                if (data[2].toLowerCase().search(table_search_heading.email.toLowerCase()) > -1) {
                    table_row_data.email.push(data);
                }
            }
            if (table_search_heading.txnid) {
                if (data[4].toLowerCase().search(table_search_heading.txnid.toLowerCase()) > -1) {
                    table_row_data.txnid.push(data);
                }
            }
        });
        FILTER_DATA = intersection(table_row_data.name, table_row_data.phone);
        FILTER_DATA = intersection(FILTER_DATA, table_row_data.email);
        FILTER_DATA = intersection(FILTER_DATA, table_row_data.txnid);
    }
    else {
        FILTER_DATA = JSON_DATA;
    }
    createTable(FILTER_DATA);
}

function createTable(FILTER_DATA) {
    var html = "";
    $.each(FILTER_DATA, function (index, da) {
        html += `
            <tr>
                <td class="align-middle">${index + 1}</td>
                <td class="align-middle">${da[0]}</td>
                <td class="align-middle">${da[1]}</td>
                <td class="align-middle">${da[2]}</td>
                <td class="align-middle">${da[6]}</td>
                <td class="align-middle">${da[3]}</td>
                <td class="align-middle">${da[4]}</td>
                <td class="align-middle">
                    <div>${nonDevReadableDateTime(da[5])}</div>
                    <div class="small text-muted">${getTimeDifference(da[5])}</div>
                </td>
            </tr>`;
    });
    $('#card_transactions_table table tbody').html(html);
}

function createGraph(sales_graph_ds) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */

    // Showing graph initially makes the graph animation visible
    $('#transactions_graph').fadeIn(500);
    if (TRANSACTION_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH.destroy();
    }
    /*
    Also the width of graph has to be adjusted to prevent too much cluttering of points.
    And no need to explicitly set it when its smaller than screen resolution. This helps in 2 cases:
        1. Squeezing away the width when point are very low
        2. Prevents adding scrollbar when not required
    Regarding height we explicitly set it, to ensure a consistent look.
    */
    var points_area_constant = 10;
    var canvass_width = points_area_constant*sales_graph_ds['amount'].length;
    var container_width = $('#transactions_graph .card-body').width();
    if (canvass_width > container_width) {
        $('.canvasAreaWrapper').css('width', canvass_width);
    } else {
        // This is also important when graph is re-drawn, so that original bigger width can be reduced
        $('.canvasAreaWrapper').css('width', container_width);
    }
    // Explicit height setting
    $('.canvasAreaWrapper canvas').prop('height', 200);
    // Prepare chart
    var myLineChart = new Chart($('#transactions_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [{
                "label": "Transaction amount",
                "data": sales_graph_ds['amount'],
                "fill": false,
                "borderColor": "rgb(75, 192, 192)",
                //"lineTension": 1,
                //cubicInterpolationMode: 'default',
                //"showLine": false
            }]
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: 'll h:mm a'
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                intersect: false
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    TRANSACTION_GRAPH = myLineChart;
}

$("#resetBtn").click(function () {
    // Click event for reset button
    getPaymentDetails();
    $("#search_name").val("");
});

//######## UTILITY FUNCTIONS #################################

function stdDate(date) {
    date = new Date(date);
    var localDate = date.getFullYear() + '-' + ("0" + (date.getMonth() + 1)).slice(-2) + '-' + ("0" + date.getDate()).slice(-2);
    return localDate;
}

function nonDevReadableDateTime(date) {
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date + " UTC")).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    var difference_ms = (new Date()).getTime() - (new Date(date + " UTC")).getTime();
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
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
    }
}

function intersection(arr1, arr2) {
    return arr1.filter(function (v) { return arr2.indexOf(v) >= 0; })
}

// Safety precautions for values
$("#min_amount").change(function () {
    $("#max_amount").attr('min', $("#min_amount").val());
});
$("#from_date").change(function () {
    $("#to_date").attr('min', $("#from_date").val());
});

//############################################################