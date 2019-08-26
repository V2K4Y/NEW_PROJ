"use strict";

var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;

var GRAPH = {                                       // Store Instance of Transaction and Coupon Usage Graph.
    'tab_transaction': null,
    'tab_coupon_usage': null,
};
var PURCHASABLE_COUPON_GROUP_DETAILS = {};          // Details include 'various exams covered', 'validity', 'level_applicable'

window.onload = init();

function init() {
    initializePurchasableCouponGroupsDetails();     // This will update the global variable "PURCHASABLE_COUPON_GROUP_DETAILS" that will later show the exams covered
    getClientsDetails();
    $('[data-toggle="tooltip"]').tooltip();
}

function getClientsDetails() {
    var html = "";
    var url = "/api/v1/global_user/ajax_clients?action=all_clients_list";
    $.getJSON ( url, function(resp) {
        // Organize client meta by client id as key
        var clients_meta_reformed = {};
        $.each(resp.result.data.clients_meta, function(_, node) {
            if (!(node[0] in clients_meta_reformed)) {
                clients_meta_reformed[node[0]] = {};
            }
            clients_meta_reformed[node[0]][node[1]] = node[2];
        });
        // Clients are already sorted by date of joining
        $.each(resp.result.data.clients, function(index, node){
            html += `
                <tr>
                    <td>
                        <div class="avatar">
                            <img class="img-avatar" src="https://testseries.edugorilla.com/${clients_meta_reformed[node[0]].logo_header}" onerror="this.src='https://testseries.edugorilla.com/static/images/user_profile.png'">
                        </div>
                    </td>
                    <td>${clients_meta_reformed[node[0]].name_brand}</td>
                    <td>
                        <div>${showFormattedDate(node[1])}</div>
                        <div class="small text-muted">${getTimeDifference(node[1])}</div>
                    </td>
                    <td>
                        <input type="text" name="client_id" value="${node[0]}" style="display: none">
                        <button class="btn btn-sm btn-primary" type="button" data-toggle="modal" data-target="#clients_detail_modal" onclick="tabDetailsAction(${node[0]}, '${clients_meta_reformed[node[0]].name_brand}');">
                        <i class="fa fa-dot-circle-o"></i> Details</button>
                    </td>
                </tr>`;
        });
        html = `
            <table class="table table-responsive-sm table-hover table-outline mb-0 text-center">
                <thead class="thead-light">
                    <tr>
                        <th><i class="icon-people"></i></th>
                        <th>User</th>
                        <th>Joined Date</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        $("#client_table").html(html);
        $("#client_table").parent().parent().fadeIn();
    });
}

function tabDetailsAction(client_id, client_name) {
    // ###################################################
    // Make sure to reset to old state
    // Details Tab Reset (below can happen when user exits the modal without saving)
    $('#owner_details_submit_button').fadeOut();
    $('#owner_details_edit_icon').fadeTo(400,1).tooltip('enable');
    $('#bank_account_details_submit_button').fadeOut();
    $('#bank_account_details_edit_icon').fadeTo(400,1).tooltip('enable');
    // Coupons Allotted Tab Reset
    $('#tab_allotted_coupons').html('');
    // Coupons Group Prices Reset
    $('#tab_coupon_group_prices').html('');
    $('#coupon_group_price_submit_button').fadeOut();
    $('#coupon_group_price_edit_icon').fadeTo(400,1).tooltip('enable');
    // Transaction Graph Reset
    if (GRAPH['tab_transaction'] != null) {
        // Old graph should be removed on modal load to prevent user from seeing the old graph when it is clicked
        GRAPH['tab_transaction'].destroy();
    }
    if (GRAPH['tab_coupon_usage'] != null) {
        // Old graph should be removed on modal load to prevent user from seeing the old graph when it is clicked
        GRAPH['tab_coupon_usage'].destroy();
    }
    // ###################################################

    // Show modal
    $('#clients_detail_modal_label').html(client_name);
    $("#myTab li:first-child a").tab('show');
    // Get client id
    $('#tab_deatils').find(`input[name="client_id"]`).val(client_id)
    // Update remainig details
    var url = `/api/v1/global_user/ajax_clients?action=client_detail&client_id=${client_id}`;
    $.getJSON(url, function(resp) {
        var json_data = resp.result.data;
        function genFormHTML(fontawesome_class, form_name, form_key_name, form_key_value, form_type="text", textarea=false) {
            // This is areally awesome function
            var html_input = `<div class="col-md-9"><input class="form-control" type="${form_type}" name="${form_key_name}" value="${form_key_value}" disabled></div>`;
            var html_textarea = `<div class="col-md-9"><textarea class="form-control" id="client_id" name="${form_key_name}" disabled>${form_key_value}</textarea></div>`;
            var html_body = '';
            if(fontawesome_class) {
                html_body = `<i class="fa fa-${fontawesome_class} fa-lg"></i><div class="small text-muted">${form_name}</div>`;
            } else {
                html_body = `<div><b>${form_name}</b></div>`;
            }
            var html = `
            <div class="form-group row">
                <label class="col-md-3 col-form-label text-center">
                    ${html_body}
                </label>
                ${textarea ? html_textarea : html_input}
            </div>`;
            return html;
        }
        var website_details_html="", owner_details_html = "", account_details_html = "";
        /* Website Details */
        website_details_html += genFormHTML("bookmark", "Brand Name", "name_brand", json_data['name_brand']);
        website_details_html += genFormHTML("phone", "Contact Number", "contact_no", json_data['contact_no']);
        website_details_html += genFormHTML("envelope", "Email", "contact_email", json_data['contact_email']);
        /* Owner Details */
        // The name of form keys used below are also used at submit to pick up data.
        // If you make any change here, make sure they are reflected there as well.
        var owner_details = JSON.parse(json_data['json_owner_details']);
        owner_details_html += genFormHTML("user", "Name", "owner_name", owner_details['name']);
        owner_details_html += genFormHTML("phone", "Contact Number", "owner_number_0", owner_details['numbers'][0], "tel");
        owner_details_html += genFormHTML("phone", "Alternate Number", "owner_number_1", owner_details['numbers'][1], "tel");
        owner_details_html += genFormHTML("envelope", "Primary Email", "owner_email_0", owner_details['emails'][0], "email");
        owner_details_html += genFormHTML("envelope", "Secondary Email", "owner_email_1", owner_details['emails'][1], "email");
        owner_details_html += genFormHTML("address-card-o", "Address", "owner_address", owner_details['address'], null, true);
        owner_details_html += genFormHTML("birthday-cake", "Birthday", "owner_birthday", owner_details['birthday'], "date");
        /* Account Details */
        account_details_html += genFormHTML(null, "A/c Holder Name", "bank_ac_holder_name", json_data['bank_ac_holder_name']);
        account_details_html += genFormHTML(null, "A/c Number", "bank_ac_no", json_data['bank_ac_no']);
        account_details_html += genFormHTML(null, "IFSC Code", "bank_ifsc", json_data['bank_ifsc']);
        account_details_html += genFormHTML(null, "Bank Name", "bank_name", json_data['bank_name']);
        $('#website_details').html(website_details_html);
        $('#owner_details').html(owner_details_html);
        $('#bank_account_details').html(account_details_html);
    });
}

function tabAllottedCouponAction() {
    var url = `/api/v1/global_user/ajax_clients?action=allotted_coupon_detail&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        var html = "", data = response.result.data;
        if(data.length) {
            var html = "", exams_covered=null;
            $.each(data, function(_, row) {
                if(row[0] in PURCHASABLE_COUPON_GROUP_DETAILS) {
                    exams_covered = PURCHASABLE_COUPON_GROUP_DETAILS[row[0]]['coverage'].join(', ');
                } else {
                    // This may happen for some coupon groups to achieve a functionlity but are otherwise not purchasable
                    // Such group may cover all packages, hence no point of "validity" or "level_applicable".
                    exams_covered = '-';
                }
                html += `
                    <tr>
                        <td>${row[1]}</td>
                        <td>${row[6] != null ? row[6] : '<span class="small text-muted">not applicable</span>'}</td>
                        <td>${row[5] != null ? row[5] : '<span class="small text-muted">not applicable</span>'}</td>
                        <td>
                            <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${exams_covered}">
                                <i class="fa fa-info-circle fa-lg"></i>
                            </button>
                        </td>
                        <td>${row[2]}</td>
                        <td>${row[3] != null ? row[3] : 0}</td>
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
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Coupons Allotted</div>
                </div>`;
        }
        $('#tab_allotted_coupons').html(html);
        $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
    });
}

function tabCouponGroupPricesAction() {
    var url = `/api/v1/global_user/ajax_clients?action=coupon_group_prices&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        var html = "", data = response.result.data;
        if(data.length) {
            var html = "";
            $.each(data, function(_, row) {
                html += `
                    <tr>
                        <td>${row[1]}</td>
                        <td>${row[2]}</td>
                        <td>${row[3]}</td>
                        <td>
                            <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${PURCHASABLE_COUPON_GROUP_DETAILS[row[0]]['coverage'].join(', ')}">
                                <i class="fa fa-info-circle fa-lg"></i>
                            </button>
                        </td>
                        <td>
                            <input class="form-control" type="number" name="${row[0]}" value="${row[4]}" disabled>
                        </td>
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
                            <th>
                                <span>Price Per Coupon</span>
                                <button class="btn btn-square" id="coupon_group_price_edit_icon" type="button" data-toggle="tooltip" data-original-title="Click to edit coupon group prices" style="background-color: transparent;" onclick="couponGroupPriceEdit()">
                                    <i class="icon-pencil icons mb-1"></i>
                                </button>
                            </th>
                        </tr>
                    </thead>
                    <tbody">
                        ${html}
                    </tbody>
                </table>
                <div id="coupon_group_price_submit_button" style="display: none; text-align: center;">
                    <button class="btn btn-sm btn-primary" type="button" onclick="submitCouponGroupPriceEdit();">
                        <i class="fa fa-dot-circle-o"></i> Submit
                    </button>
                </div>`;
        } else {
            html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">Price is not set for any coupons. Client will not be able to purchase any coupon from the WL Admin Dashboard</div>
                </div>`;
        }
        $('#tab_coupon_group_prices').html(html);
        $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
    });
}

function tabClientRelationshipAction() {
    var url = `/api/v1/global_user/ajax_clients?action=revenue_relationship_details&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(resp) {
        var data = JSON.parse(resp.result.data);
        if (data['model_code'] == 1) {
            var html = "";
            // For each table
            $.each(data['model_breakdown'], function(pack_type, packs) {
                // For each pack type
                var temp = "";
                $.each(packs, function(duration, base_val) {
                    temp += `
                        <tr>
                            <td>${duration}</td>
                            <td>${base_val}</td>
                        </tr>`;
                });
                html += `
                    <table class="table table-responsive-sm table-hover table-bordered text-center animated fadeIn">
                        <thead class="thead-light">
                            <tr>
                                <th colspan="2">Package Type ${pack_type.split('_')[1]}<div class="small text-muted">Code: ${pack_type}</div></th>
                            </tr>
                        </thead>
                        <thead>
                            <tr>
                                <th>Days</th>
                                <th>Base Price</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${temp}
                        </tbody>
                    </table>`;
            });
            $('#tab_client_relationship').html(html);
        } else if(data['model_code'] == 2) {
            var html = `
                <form class="form-horizontal">
                    <div class="form-group row">
                        <label class="col-md-3 col-form-label">Revenue Share %</label>
                        <div class="col-md-9">
                            <input class="form-control" type="text" disabled="" placeholder=${data['model_breakdown']}>
                        </div>
                    </div>
                </form>`;
            $('#tab_client_relationship').html(html);
        }
    });
}

function tabGraphAction() {
    var tab_id = 'tab_transaction';
    $('#tab_transaction_empty').hide();         // Hide empty HTML message in general. Doing it after the API call make it persist in eye for few seconds
    var url = `/api/v1/global_user/ajax_clients?action=payment_details&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        var JSON_DATA = response.result.data;
        if(!JSON_DATA.length) {
            if (GRAPH[tab_id] != null) {
                // Destroy the graph
                GRAPH[tab_id].destroy();
            }
            // Hide the canvass
            $('#tab_transaction canvas').hide();
            // Show the empty HTML
            $('#tab_transaction_empty').fadeIn();
            return;
        }
        // dataset is sorted in reverse chronological order.
        var to_date = JSON_DATA[0][0];
        var from_date = JSON_DATA[JSON_DATA.length - 1][0];
        var sales_graph_ds = {
            'data': [],
            'date': [],
            'total': 0,
            }
        // ###############################################
        var date_format = null;
        var unit = null;
        // Get days gap between initial & final transaction to decide the unit of x-axis
        var no_of_days = getDaysGapBetweenDate(from_date, to_date);
        if(no_of_days > 365) {
            // Graph will be draw according to year;
            date_format = 'YYYY';
            unit = 'year';
        } else if(no_of_days > 31) {
            // Graph will be draw according to month
            date_format = 'MMM YYYY';
            unit = 'month';
        } else {
            // Graph will be draw according to day.
            date_format = 'MMM D';
            unit = 'day';
        }
        updateGraphDS(JSON_DATA, sales_graph_ds, unit);
        createGraph(sales_graph_ds, date_format, unit, tab_id);
    });
}

function tabCouponUsage() {
    var tab_id = 'tab_coupon_usage';
    $('#tab_coupon_usage_empty').hide();         // Hide empty HTML message in general. Doing it after the API call make it persist in eye for few seconds
    var url = `/api/v1/global_user/ajax_clients?action=coupon_usage&client_id=${getCurrentClientId()}`;
    $.getJSON(url, function(response) {
        var JSON_DATA = response.result.data;
        if(!JSON_DATA.coupon_usage.length) {
            if (GRAPH[tab_id] != null) {
                // Destroy the graph
                GRAPH[tab_id].destroy();
            }
            // Hide the canvass
            $('#tab_coupon_usage canvas').hide();
            // Show the empty HTML
            $('#tab_coupon_usage_empty').fadeIn();
            return;
        }
        // dataset is sorted in reverse chronological order.
        var to_date = JSON_DATA.coupon_usage[0][0];
        var from_date = JSON_DATA.coupon_usage[JSON_DATA.coupon_usage.length - 1][0];
        var coupon_usage_ds = {
            'data': [],
            'date': [],
            'total': 0,
            };
        // ###############################################
        var date_format = null;
        var unit = null;
        // Get days gap between initial & final transaction to decide the unit of x-axis
        var no_of_days = getDaysGapBetweenDate(from_date, to_date);
        if(no_of_days > 365) {
            // Graph will be draw according to year;
            date_format = 'YYYY';
            unit = 'year';
        } else if(no_of_days > 31) {
            // Graph will be draw according to month
            date_format = 'MMM YYYY';
            unit = 'month';
        } else {
            // Graph will be draw according to day.
            date_format = 'MMM D';
            unit = 'day';
        }

        updateGraphDS(JSON_DATA.coupon_usage, coupon_usage_ds, unit);
        var coupon_ds = {
            'coupon_usage_ds': coupon_usage_ds,
        };

        // Getting data for available coupon for each date of coupon usage
        url = `/api/v1/global_user/ajax_clients?action=available_coupon&client_id=${getCurrentClientId()}`;
        $.post(url, JSON.stringify(coupon_usage_ds['date']), function(resp) {
            if(resp.status) {
                var available_coupon_ds = {
                    'data': resp.result.data.available_coupon,
                };
                coupon_ds['available_coupon_ds'] = available_coupon_ds;
                createGraph(coupon_ds, date_format, unit, tab_id, false);
            }
        });
    });
}

function createGraph(dataset, date_format, unit, tab_id, transaction_graph = true) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    $(`#${tab_id} canvas`).fadeIn();      // Show canvas that could be in hidden state
    // Showing graph initially makes the graph animation visible
    if (GRAPH[tab_id] != null) {
        // To update the current graph, its important to destroy the original
        GRAPH[tab_id].destroy();
    }
    /*
    Also the width of graph has to be adjusted to prevent too much cluttering of points.
    And no need to explicitly set it when its smaller than screen resolution. This helps in 2 cases:
        1. Squeezing away the width when point are very low
        2. Prevents adding scrollbar when not required
    Regarding height we explicitly set it, to ensure a consistent look.
    */
    var datasets = [], labels = [], width = 0, y_axes;
    if(transaction_graph) {
        width = dataset['data'].length;
        labels = dataset['date'];
        datasets = [{
            "label": 'Transaction Amount',
            "data": dataset['data'],
            "fill" : false,
            "borderColor": "#36a2eb",
        }];
        y_axes = [];
    } else {
        width = dataset.coupon_usage_ds['data'].length;
        labels = dataset.coupon_usage_ds['date'];
        datasets =  [{
            "label": "Coupon Usage",
            "data": dataset.coupon_usage_ds['data'],
            "fill": false,
            "borderColor": "#ff6384",
            'yAxisID': 'y-axis-1',
        }, 
        {
            "label": "Available Coupons",
            "data":  dataset.available_coupon_ds['data'],
            "fill": false,
            "borderColor": "#36a2eb",
            'yAxisID': 'y-axis-2',
        }];
        y_axes = [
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
                    drawOnChartArea: false,     // only want the grid lines for one axis to show up
                },
                scaleLabel: {
                    display: true,
                    labelString: 'Available Coupons',
                }
            }
        ];
    }

    var points_area_constant = 10;
    var canvass_width = points_area_constant * width;
    var container_width = $(`#${tab_id}`).width();
    if (canvass_width > container_width) {
        $('.canvasAreaWrapper').css('width', canvass_width);
    } else {
        // This is also important when graph is re-drawn, so that original bigger width can be reduced
        $('.canvasAreaWrapper').css('width', container_width);
    }
    // Explicit height setting
    $('.canvasAreaWrapper canvas').prop('height', 300);
    // Prepare chart
    var myLineChart = new Chart($(`#${tab_id} canvas`), {
        responsive: true,
        type: 'line',
        data: {
            labels: labels,
            datasets: datasets,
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
                        maxRotation: 0          // We don't trust chart.js for this
                    }
                }],
                yAxes: y_axes,
            },
            tooltips: {
                mode: 'index',                  // Show information of all datasets on hover
                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                intersect: false
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    GRAPH[tab_id] = myLineChart;
}

function updateGraphDS(JSON_DATA, dataset, unit) {
    // Function to update sales graph dataset and coupon usage dataset according to unit
    // Based on the unit passed it aggregates the value for that period, for meaningful data plotting
    // value is amount for sales graph and coupon for coupon usage dataset
    function unitFunctionMap(unit, date) {
        return moment(date).startOf(unit).format('YYYY-MM-DD');
    }
    var prev_value = 0;
    var prev_date = undefined, current_date=undefined;
    $.each(JSON_DATA, function (_, data) {
        current_date = unitFunctionMap(unit, data[0]);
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

function ownerDetailsEdit() {
    // Remove diabled
    $('#owner_details').find('input').removeAttr('disabled');
    $('#owner_details').find('textarea').removeAttr('disabled');
    // Fade out the pencil icon (hiding would shake elements. hence fading out
    // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
    $('#owner_details_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
    // Add submit button
    $('#owner_details_submit_button').fadeIn();
}

function bankAccountDetailsEdit() {
    // Remove diabled
    $('#bank_account_details').find('input').removeAttr('disabled');
    // Fade out the pencil icon (hiding would shake elements. hence fading out
    // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
    $('#bank_account_details_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
    // Add submit button
    $('#bank_account_details_submit_button').fadeIn();
}

function couponGroupPriceEdit() {
    // Remove diabled
    $('#tab_coupon_group_prices').find('input').removeAttr('disabled');
    // Fade out the pencil icon (hiding would shake elements. hence fading out
    // Also we diable the tooltip because even though the icon is visible, hovering in that area will show tooltip
    $('#coupon_group_price_edit_icon').fadeTo(400, 0).tooltip('hide').tooltip('disable');
    // Add submit button
    $('#coupon_group_price_submit_button').fadeIn();
}

function submitOwnerDetails() {
    // Check form validity
    var form_handle = $('#owner_details').parent();
    if(!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return false;
    }
    // The names used for form keys were also written in update function.
    // If you make any change here, make sure they are reflected there as well.
    var data = {
        'name': $('#owner_details').find('[name="owner_name"]').val(),
        'numbers': [
            $('#owner_details').find('[name="owner_number_0"]').val(),
            $('#owner_details').find('[name="owner_number_1"]').val(),
        ],
        'emails': [
            $('#owner_details').find('[name="owner_email_0"]').val(),
            $('#owner_details').find('[name="owner_email_1"]').val(),
        ],
        'address': $('#owner_details').find('[name="owner_address"]').val(),
        'birthday': $('#owner_details').find('[name="owner_birthday"]').val()
    };
    var url = `/api/v1/global_user/ajax_clients?action=owner_detail_submit&client_id=${getCurrentClientId()}`;
    $.post(url, JSON.stringify(data), function(resp) {
        if(resp.status) {
            // Disable the input form fields
            $('#owner_details').find('input').attr('disabled', true);
            $('#owner_details').find('textarea').attr('disabled', true);
            // Fade in the pencil icon
            $('#owner_details_edit_icon').fadeTo(400, 1).tooltip('enable');
            // Hide the submit button
            $('#owner_details_submit_button').fadeOut();
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    })
}

function submitBankAccountDetails() {
    var data = {};
    $.each($('#bank_account_details input'), function(_, node) {
        data[node.name] = node.value;
    });
    var url = `/api/v1/global_user/ajax_clients?action=bank_account_details_submit&client_id=${getCurrentClientId()}`;
    $.post(url, JSON.stringify(data), function(resp) {
        if(resp.status) {
            // Disable the input form fields
            $('#bank_account_details').find('input').attr('disabled', true);
            // Fade in the pencil icon
            $('#bank_account_details_edit_icon').fadeTo(400, 1).tooltip('enable');
            // Hide the submit button
            $('#bank_account_details_submit_button').fadeOut();
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    })
}

function submitCouponGroupPriceEdit() {
    var data = {};
    $.each($('#tab_coupon_group_prices input'), function(_, node) {
        data[node.name] = parseFloat(node.value);
    });
    var url = `/api/v1/global_user/ajax_clients?action=coupon_group_prices_submit&client_id=${getCurrentClientId()}`;
    $.post(url, JSON.stringify(data), function(resp) {
        if(resp.status) {
            // Disable the input form fields
            $('#tab_coupon_group_prices').find('input').attr('disabled', true);
            // Fade in the pencil icon
            $('#coupon_group_price_edit_icon').fadeTo(400, 1).tooltip('enable');
            // Hide the submit button
            $('#coupon_group_price_submit_button').fadeOut();
            // Show notification
            generateAlert(true, "Updated Successfully !");
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    })
}


//######## UTILITY FUNCTIONS #################################

function initializePurchasableCouponGroupsDetails() {
    // Get a general detail of by the coupongrpoups: 'coverage', 'validity', 'level_applicable'
    // Currently its not obtained with the API call: loadPurchasableCouponGroups()
    // for maximum generalization and also the fact this API calls result needs to group the data obtained by coupon-groups
    var url = "/api/v1/global_user/ajax_clients?action=get_purchasable_coupon_groups_details";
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
            if(cg['exam_name']) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['exam_name']);
            } else {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['section_name']);
            }
        });
    });
}

function getDaysGapBetweenDate(from_date, to_date) {
    from_date = new Date(from_date);
    to_date = new Date(to_date);
    return Math.ceil((to_date.getTime() - from_date.getTime()) / (1000 * 3600 * 24));
}

function getCurrentClientId() {
    return $('#tab_deatils input[name="client_id"]').val();
}

function showFormattedDate(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('+')[0].split('.')[0].replace(/\-/g, ' ') + " UTC");

    var options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('+')[0].split('.')[0].replace(/\-/g, ' ') + " UTC");
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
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

//############################################################