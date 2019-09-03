"use strict";

// #########################################
// Constants used by function 'getTimeDifferenceFromCurrentTime()' for time beautification 
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

// #########################################
// Below 2 global variables are from coming from separate API calls hence not kept into same variable.
var PURCHASABLE_COUPON_GROUP_DETAILS = {};    // Details include 'various exams covered', 'validity', 'level_applicable'
var PURCHASABLE_COUPON_GROUP_PRICE = {};      // This will hold the price per coupon for the end user - {'coupon_group_id': 'price_per_coupon'}

var LINE_CHART_DATASETS = {                                     // Dataset to store API data for coupon_usage line-chart
    'coupon_usage': {},
    'available_coupon': {},
};
var LINE_CHART_INSTANCE = null;                                 // Holds the chart.js refernce for line chart

window.onload = init();

function init() {
    initializePurchasableCouponGroupsDetails();                 // Initialize the data in global variable
    drawCouponUsageGraph();
    getCouponStatus();
    loadPurchasableCouponGroups();

    // Generate alert if timestamp is in the argument and time gap is less than 5 seconds. That can only happen after a successfull payment.
    var tst = getUrlArgument("tst");
    if(tst && (Date.now() - parseInt(tst)) <= 5000 ) {
        generateAlert(true, "Coupons purchased successfully !");
    }
}

function drawCouponUsageGraph() {
    function getDaysGapBetweenDate(from_date, to_date) {
        from_date = new Date(from_date);
        to_date = new Date(to_date);
        return Math.ceil((to_date.getTime() - from_date.getTime()) / (1000 * 3600 * 24));
    }

    function aggregateDataByDate(filter_data, dataset, unit) {
        // Function to make coupon usage dataset according to unit
        // Based on the unit passed it aggregates the value for that period, for meaningful data plotting
        // value is coupon for coupon usage dataset
        var prev_value = 0;
        var prev_date = undefined, current_date=undefined;
        $.each(filter_data, function (_, data) {
            current_date = moment(data[0]).startOf(unit).format('YYYY-MM-DD');
            if(prev_date != current_date) {
                if(prev_date != undefined) {
                    dataset['data'].push(prev_value);
                    dataset['date'].push(prev_date);
                }
                prev_date = current_date;
                prev_value = 0;
            }
            prev_value += data[1];     // aggregate date of same year/month/day.
        });
        dataset['data'].push(prev_value);
        dataset['date'].push(prev_date);
    }

    var url = "/api/v1/wl_admin/ajax_coupons?action=get_coupon_usage_graph_data";
    $.get(url, function(resp) {
        var api_response = resp.result.data;
        if(api_response.length) {
            // dataset is sorted in reverse chronological order.
            var to_date = api_response[0][0];
            var from_date = api_response[api_response.length - 1][0];
            // Get days gap between initial & final transaction to decide the unit of x-axis
            var max_days_gap  = getDaysGapBetweenDate(from_date, to_date);
            var unit = null, date_format =null;

            if(max_days_gap > 365) {
                // Graph will be draw according to year;
                date_format = 'YYYY';
                unit = 'year';
            } else if(max_days_gap > 31) {
                // Graph will be draw according to month
                date_format = 'MMM YYYY';
                unit = 'month';
            } else {
                // Graph will be draw according to day.
                date_format = 'MMM D';
                unit = 'day';
            }

            var coupon_usage = {
                'data': [],
                'date': [],
            };
            aggregateDataByDate(api_response, coupon_usage, unit);
            // Getting data for available coupon for each date of coupon usage
            url = `/api/v1/wl_admin/ajax_coupons?action=get_available_coupon`;
            $.post(url, JSON.stringify(coupon_usage['date']), function(resp) {
                if(resp.status) {
                    var available_coupon = {
                        'data': resp.result.data.available_coupon,
                    };
                    LINE_CHART_DATASETS = {
                        'coupon_usage': coupon_usage,
                        'available_coupon': available_coupon,
                    };
                    drawCouponUsageLineChart(unit, date_format);
                }
            });
        } else {
            $("#coupon_usage_graph").fadeTo(500, 1);
            $("#coupon_usage_graph .canvasAreaWrapper").hide();         // Hide canvass
            $("#coupon_usage_graph .no_data").fadeIn();                 // Show no-data message
        }
    });
}

function drawCouponUsageLineChart(unit, date_format) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    // Showing graph initially makes the graph animation visible
    $('#coupon_usage_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#coupon_usage_graph .no_data').hide();                  // Hide no-data message
    if (LINE_CHART_INSTANCE != null) {
        // To update the current graph, its important to destroy the original
        LINE_CHART_INSTANCE.destroy();
    }
    // Explicit height setting
    $('#coupon_usage_graph canvas').prop('height', 200);
    // Prepare chart
    LINE_CHART_INSTANCE = new Chart($('#coupon_usage_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: LINE_CHART_DATASETS.coupon_usage['date'],
            datasets: [
                {
                    "label": "Coupon Usage",
                    "data": LINE_CHART_DATASETS.coupon_usage['data'],
                    "fill": false,
                    "borderColor": "#ff6384",
                    'yAxisID': 'y-axis-1',
                }, 
                {
                    "label": "Available Coupons",
                    "data":  LINE_CHART_DATASETS.available_coupon['data'],
                    "fill": false,
                    "borderColor": "#36a2eb",
                    'yAxisID': 'y-axis-2',
                },
            ],
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: date_format,
                        unit: unit,
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0                          // We don't trust chart.js for this
                    }
                }],
                yAxes: [
                    {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        id: 'y-axis-1',
                        scaleLabel: {
                            display: true,
                            labelString: 'Coupon Usage',
                        }
                    },
                    {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        id: 'y-axis-2',
                        gridLines: {
                            drawOnChartArea: false,             // only want the grid lines for one axis to show up
                        },
                        scaleLabel: {
                            display: true,
                            labelString: 'Available Coupons',
                        }
                    }
                ],
            },
            tooltips: {
                mode: 'index',                                  // Show information of all datasets on hover
                intersect: false                                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            maintainAspectRatio: false,                         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    $("#coupon_usage_graph").fadeTo(500, 1);                    // Show Card
}

function getCouponStatus() {
    // Update card showing coupon allotment existing status
    var url = "/api/v1/wl_admin/ajax_coupons?action=get_coupon_status_data";
    $.get(url, function(resp) {
        var html = "";
        var data = resp.result.data;
        if(data.length) {
            $.each(data, function(_, row) {
                html += `
                    <tr id="cgid_${row[0]}">
                        <td>
                            <div style="display:inline-table">${row[1]}</div>
                            <div style="display: inline-table" data-toggle="tooltip" data-original-title="${ row[2] == row[3] ? 'No coupon alloted': 'Show alloted coupons' }">
                                <button class="btn btn-square btn-block btn-link popup-btn" type="button" data-toggle="modal" data-target=".modal" onclick="getAllotedCouponDetails(${row[0]})" ${row[2] == row[3]? 'disabled': ''}>
                                    <i class="fa fa-clone fa-flip-horizontal"></i>
                                </button>
                            </div>
                        </td>
                        <td>${(row[6] != null) ? row[6]: 'Not Applicable'}</td>
                        <td>${(row[5] != null) ? row[5]: 'Not Applicable'}</td>
                        <td>
                            <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="Special coupon group. Contact administrator for details">
                                <i class="fa fa-info-circle fa-lg"></i>
                            </button>
                        </td>
                        <td>${row[2]}</td>
                        <td>${row[3]}</td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>Coupon Group Name</th>
                            <th>Validity (days)</th>
                            <th>Level Applicable</th>
                            <th>Exams Covered</th>
                            <th>Total Issued</th>
                            <th>Currently Available</th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">No coupons purchased</div>
                </div>`;
        }
        $('#coupon_allotment_status .card-body').html(html);
        $('#coupon_allotment_status').fadeTo(500, 1);
        // Update tooltip hover data only if global variabl 'PURCHASABLE_COUPON_GROUP_DETAILS' is initialized.
        // This is written in this way because the update depends on the success of 2 API calls happening in "current function" & "initializePurchasableCouponGroupsDetails()".
        function updateToolTip() {
            var tooltip_data = "";
            $.each(PURCHASABLE_COUPON_GROUP_DETAILS, function(cgid, cg_detail) {
                tooltip_data = tooltipDataFromCoverageDS(cg_detail['coverage']);
                $(`#cgid_${cgid} button[data-toggle="tooltip"]`).attr('data-original-title', tooltip_data);
            });
            $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
        }
        if(Object.keys(PURCHASABLE_COUPON_GROUP_DETAILS).length) {
            updateToolTip();
        } else {
            // If the global data wasn't initialized at this point try again after 1 second
            setTimeout(updateToolTip, 1000);
        }
    });
}

function getAllotedCouponDetails(coupon_group_id, page_id=1) {
    var url = `/api/v1/wl_admin/ajax_coupons?action=get_alloted_coupon_data&coupon_group_id=${coupon_group_id}&page=${page_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            var json_data = resp.result.data;
            var html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
                $.each(json_data['paged_results'], function(idx, node) {
                    html_table += `
                        <tr>
                            <td>${idx + 1 + (page_id - 1) * 10}</td>
                            <td>${node[0]}</td>
                            <td>${node[2]}</td>
                            <td style="min-width: 8em;">
                                <div>${localDatetimeString(node[1])}</div>
                                <div class="small text-muted">${getTimeDifferenceFromCurrentTime(node[1])}</div>
                            </td>
                        </tr>`;
                });
                html_table = `
                    <table class="table table-responsive-sm table-bordered table-sm text-center">
                        <thead class="thead-light">
                            <tr>
                                <th>#</th>
                                <th>Coupon Code</th>
                                <th>User</th>
                                <th>Activation Date</th>
                            </tr>
                        </thead>
                        <tbody">
                            ${html_table}
                        </tbody>
                    </table>`;

                // Update pagination numbers with correct URLs
                $('.modal-body').removeClass('TScoupon_table');                                     // Remove fixed height from modal-body
                var no_of_pages = Math.ceil(json_data['count'] / 10);
                if(no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
                    var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            html_footer += `
                                <li onclick="getAllotedCouponDetails(${coupon_group_id}, ${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    html_footer = `
                        <nav aria-label="..." style="float:right;">
                            <ul class="pagination">
                                ${html_footer}
                            </ul>
                        </nav>`;
                    $('.modal-body').addClass('TScoupon_table');                                    // Make Pagination at same position across all pages
                }
            } else {
                html_table = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No Coupons</div>
                    </div>`;
            }
            $(".modal-body").html(html_table);
            $(".modal-footer").html(html_footer);
        }
    });
}

function loadPurchasableCouponGroups() {
    // Update the purchase card
    // Its not obtained from API call: initializePurchasableCouponGroupsDetails()
    // for maximum generalization and also the fact that its resposne needs no grouping.
    var url = "/api/v1/wl_admin/ajax_coupons?action=get_purchasable_coupon_groups_price"
    $.getJSON(url, function(resp) {
        var html = "";
        $.each(resp.result.data, function(idx, dt) {
            html += `<option value="${dt[0]}">${dt[1]} | ${dt[2]} days</option>`;
            PURCHASABLE_COUPON_GROUP_PRICE[dt[0]] = dt[3];
        });
        $('#coupon_group select').html(html);
        $('#coupon_group select').prop("selectedIndex", -1);
        $('#coupon_purchase').fadeTo(500, 1);
    });
}

function initializePurchasableCouponGroupsDetails() {
    // Get a general detail of by the coupongrpoups: 'coverage', 'validity', 'level_applicable'
    // Currently its not obtained with the API call: loadPurchasableCouponGroups()
    // for maximum generalization and also the fact this API calls result needs to group the data obtained by coupon-groups
    var url = "/api/v1/wl_admin/ajax_coupons?action=get_purchasable_coupon_groups_details"
    $.getJSON(url, function(resp) {
        // Update global variable for later re-use
        $.each(resp.result.data, function(_, cg) {
            // If id is not present create an array
            if(!(cg['id'] in PURCHASABLE_COUPON_GROUP_DETAILS)) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']] = {
                    'coverage': [],
                    'validity': cg['validity'],
                    'level_applicable': cg['level_applicable']
                }
            }
            // Either "exam_name" or "section_name" can be present, not both
            if(cg['exam_names']) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['exam_names']);
            } else if(cg['section_names']) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['section_names']);
            }
        });
    });
}

function couponQuantityOrGroupChange() {
    // Update the tabke that shows amount to be paid based on coupon group per price value
    var cg_id = $('#coupon_group select').val();
    var price_per_coupon = PURCHASABLE_COUPON_GROUP_PRICE[cg_id];
    var quantity = parseFloat($('#coupon_quantity input').val());
    var tooltip_data = tooltipDataFromCoverageDS(PURCHASABLE_COUPON_GROUP_DETAILS[cg_id]['coverage']);
    if(isNaN(quantity)) {
        $('#coupon_quantity input').val("1");
        quantity = 1;
    }
    var total_amount = price_per_coupon*quantity;
    var html = `
        <tr>
            <td>${PURCHASABLE_COUPON_GROUP_DETAILS[cg_id]['validity']}</td>
            <td>${PURCHASABLE_COUPON_GROUP_DETAILS[cg_id]['level_applicable']}</td>
            <td>
                <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${tooltip_data}">
                    <i class="fa fa-info-circle fa-lg"></i>
                </button>
            </td>
            <td>${price_per_coupon}</td>
            <td>${quantity}</td>
            <td>${total_amount}</td>
        </tr>`;
    $('#final_price tbody').html(html);
    $('#final_price').fadeIn();
    $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
}

function paymentHandler() {
    // Update back-end server to initiate pre-payment phase and obtain the 
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }

    // Check if it qualifies for zero payment or razorpay
    var quantity = $('#coupon_quantity input').val();
    if(isNaN(quantity)) {
        $('#coupon_quantity input').val("1");
        quantity = 1;
    }

    var url = '/api/v1/wl_admin/ajax_coupons?action=payment_handler';
    var coupongroup_id = $('#coupon_group select').val();

    var formData = {
        'quantity': quantity,
        'coupongroup_id': coupongroup_id,
        'gateway_type': 'razor'                 // As documented in api.py as well, even for zero payment gateway should be razor
    }

    var price_per_coupon = PURCHASABLE_COUPON_GROUP_PRICE[coupongroup_id];
    var total_amount = price_per_coupon*quantity;
    if(total_amount == 0) {
        zeroPayHandler(url, formData);
    } else if(total_amount > 0) {
        razorPayHandler(url, formData);
    } else {
        alert("Wrong amount calculation");
    }
}

function zeroPayHandler(url, formData) {
    $.post(url, formData).done(function(resp) {
        if (resp.status) {
            var url = '/api/v1/wl_admin/ajax_coupons?action=payment_success&type=zeropay';
            var formData = {
                'gateway_txnid': resp.result.data.txnid
            };
            $.post(url, formData).done(function(resp) {
                if(resp.status) {
                    successfullPaymentRedirect();
                } else {
                    alert(resp.msg);
                }
            }).fail(function() {
                alert("Error in zeropay post-payment request");
            });
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Error in zeropay pre-payment request");
    });
}

function razorPayHandler(url, formData) {
    $("#signupLoadingPayment").show();
    $.post(url, formData).done(function(resp) {
        if(resp.status) {
            $("#signupLoadingPayment").hide();
            var data = resp.result.data;
            var options = {
                'key': data.key,
                'amount': data.amount,
                'name': data.name,
                'description': data.description,
                'order_id': data.order_id,
                'prefill': {
                    'name': data.prefil.name,
                    'email': data.prefil.email,
                    'contact': data.prefil.phone
                },
                'handler': razorpay_response
            }
            var rzp1 = new Razorpay(options);
            rzp1.open();
        } else {
            alert("Error in razorpay pre-payment response");
        }
    }).fail(function() {
        alert("Error in razorpay pre-payment request");
    })
}

function razorpay_response(result) {
    // Update backend with details received, to get it verified with razorpay server, and complete the transaction
    var url = '/api/v1/wl_admin/ajax_coupons?action=payment_success';
    var formData = {
        'order_id': result.razorpay_order_id,
        'payment_id': result.razorpay_payment_id,
        'signature': result.razorpay_signature
    }
    $.post(url, formData).done(function(resp) {
        if(resp.status) {
            successfullPaymentRedirect();
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Error in razorpay post-payment request");
    });
}

function successfullPaymentRedirect() {
    /*
    This function appends a timestamp before redirecting to the same page.
    Hence the init function will use that timestamp to show a success message if the time gap is less than a threshold.
    */
    // Extract current url without any query string and forward slash
    var target_url = window.location.href.split('?')[0].replace(/\/$/, "");
    // Append current timestamp
    target_url += `?tst=${Date.now()}`;
    // Redirect to this page. And at page load, if the timestamp value is less than 5 seconds then it will show a success message.
    window.location.href = target_url;
}

// #######################################################################################


function tooltipDataFromCoverageDS(coverage) {
    // User to generate tooltip data from the coverage_ds created in function "initializePurchasableCouponGroupsDetails()"
    // If multiple packages are covered, then we create description with "either" otherwise "all"
    var description = "";
    if(coverage.length > 1) {
        // These are coupon groups which cover multiple packages, but only 1  can be activated at a time
        // Also its assumed here that each suck package unlocks only 1 exam at same level, which is why we are writing "arr[0]"
        // E.g. Non-Prestigious
        description += "Any 1 of ";
        coverage = coverage.map(function(arr) { return arr[0]; });
    } else if (coverage.length == 1) {
        coverage = coverage[0];         // Reduce array dimension, as its nested inside array of size 1.
        if(coverage.length > 1) {
            // These are coupon groups having single package but unlock multiple exams at same level.
            // E.g. Mega Package
            description += "All ";
        }
    }
    description += coverage.join(', ');
    return description;
}


function getUrlArgument(arg) {
    var vars = {};
    window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    function genMessage(unit) {
        var handle = combination_pairs[unit]; var unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            var remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
    }
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . . ');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}