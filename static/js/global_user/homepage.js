"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC * 60;
const CONST_HOUR = CONST_MIN * 60;
const CONST_DAY = CONST_HOUR * 24;
let DYNAMIC_CARDS_JSON = [];

window.onload = init();
function init() {
    update();
}

function update() {
    var url = "/api/v1/global_user/ajax_homepage?action=get_sales_data"
    $.getJSON(url, function (resp) {
        // Organize client meta by client id as key
        var clients_meta_reformed = {};
        $.each(resp.result.data.clients_meta, function (_, node) {
            if (!(node[0] in clients_meta_reformed)) {
                clients_meta_reformed[node[0]] = {};
            }
            clients_meta_reformed[node[0]][node[1]] = node[2];
        });
        // Update recent sales
        updateTopCardsTotalSalesGraph(clients_meta_reformed, resp.result.data.total_sales_dist, resp.result.data.dynamic_cards, resp.result.data.total_clients);
        updateRecentSales(clients_meta_reformed, resp.result.data.recent_sales);
    });
}

function updateTopCardsTotalSalesGraph(clients_meta_reformed, total_sales_dist, dynamic_cards, total_clients) {
    // Update top 2 cards and total sales pie chart
    var param_pie_chart = {
        name: [],
        sales_sum: [],
        bg_color: []
    }
    var param_cards = {
        client_count: total_clients,
        total_sales: 0
    }
    let others_sales_sum = 0;
    $.each(total_sales_dist, function (index, sales) {
        if (index < 50) {
            param_pie_chart.name.push(clients_meta_reformed[sales[0]].name_brand);
            param_pie_chart.sales_sum.push(parseFloat(sales[1]));
        } else {
            others_sales_sum += parseFloat(sales[1]);
        }
        param_cards.total_sales += parseFloat(sales[1]);  
    });

    // Adding "Other" category
    if (others_sales_sum > 0) {
        param_pie_chart.name.push('Others');
        param_pie_chart.sales_sum.push(others_sales_sum);
    }

    if (param_cards.total_sales !== 0) {
        new Chart($('#total_sales_dist canvas'), {
            type: 'pie',
            data: {
                datasets: [{
                    data: param_pie_chart.sales_sum,
                }],
                labels: param_pie_chart.name
            },
            options: {
                legend: {
                    display: false,
                },
                plugins: {
                    colorschemes: {
                        scheme: 'tableau.Classic10',
                    }
                }
            }
        });
    } else {
        $('#total_sales_dist .card-body').html(`
            <div class="text-center">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No sales in this duration</div>
            </div>`
        );
    }
    // If dynamic cards data is available, we update HTML from there, else we show the original cards.
    if (dynamic_cards) {
        let dynamic_cards_html = "";
        DYNAMIC_CARDS_JSON = JSON.parse(dynamic_cards);
        DYNAMIC_CARDS_JSON.map((data_ds) => {
            dynamic_cards_html += `
                <div class="col-md-2 col-6">
                    <div class="card text-white bg-primary">
                        <div class="card-body">
                            <div class="h1 text-muted text-right mb-2">
                                <i class="${data_ds[0]}"></i>
                            </div>
                            <div class="text-value">${parseFloat(data_ds[1]).toLocaleString("en-IN")}</div>
                            <small class="text-muted text-uppercase font-weight-bold">${data_ds[2]}</small>
                        </div>
                    </div>
                </div>`;
        });
        document.getElementById('first_row_analytics_cards').innerHTML = dynamic_cards_html;
    } else {
        $('#client_count').html(param_cards.client_count.toLocaleString("en-IN"));
        $('#total_sales').html(param_cards.total_sales.toLocaleString("en-IN"));
        $('#client_count').parents('.card').fadeTo(500, 1);
        $('#total_sales').parents('.card').fadeTo(500, 1);
    }
    $('#total_sales_dist').fadeTo(500, 1);
}

function updateRecentSales(clients_meta_reformed, recent_sales) {
    // Update raw date to standard Date to allow comparisons
    $.each(recent_sales, function (_, node) {
        node[1] = new Date(node[1] + " UTC");
    });
    recent_sales.sort(function (a, b) {
        if (a[1] < b[1]) return 1;
        if (a[1] > b[1]) return -1;
        return 0;
    });
    // Update table
    var html = "";
    if (recent_sales.length) {
        $.each(recent_sales, function (_, node) {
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
    $('#recent_sales').fadeTo(500, 1);
}

function downloadCatalogue(previous_year = false) {
    let catalogue_file_name = previous_year ? 'previous_year_catalogue.csv' : 'all_exams_catalogue.csv';
    let catalog_data_type = 'all_exam'
    if (previous_year) {
        catalog_data_type = 'previous_year'
    }
    let url = 'static/json/exam_catalog.json';
    $.get(url, function (resp) {
        let data = resp[catalog_data_type];
        let csvColumnTitle = 'Level 0,Level 1,Level 2,Level 3,Test Count,Question Count\n';
        let csvData = csvColumnTitle;
        data.forEach(function (row) {
            csvData += `"${row[0]}","${row[1]}","${row[2]}",${row[3]},${row[4]},${row[5]}\n`;
        });

        // Check if the element is already in DOM
        if (!document.getElementById("csvHiddenLink")) {
            $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
        }
        let hiddenElement = document.getElementById("csvHiddenLink");
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvData);           // Add the string formated payment data into the href in encoded URI format
        hiddenElement.target = '_blank';
        hiddenElement.download = catalogue_file_name;                                       // File name
        hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV file
    });
}

// ######################## UTILITY FUNCTIONS #################################

function getTimeDifference(date) {
    var difference_ms = (new Date()).getTime() - date.getTime();
    var unit_val = 0;
    if (difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's' : ''} ago`;
    } else if (difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's' : ''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's' : ''} ago`;
    }
}

// ############################################################################


// #################### DYNAMIC CARDS FUNCTIONALITY ###########################

window.addEventListener('keydown', function (event) {
    if (event.ctrlKey && event.shiftKey && event.altKey && event.code === 'KeyE') {
        // Add if modal doesn't exist in body. Its not directly written in HTML, as its sensitive and wasn't intended to be accessible easily.
        let modal_id = "dynamic_cards_input_modal";
        if (!document.getElementById(modal_id)) {
            let form_input_html = "";
            for (let i=0; i<5; ++i) {
                let curr_data = ["", "", ""];
                if(i < DYNAMIC_CARDS_JSON.length) {
                    curr_data =  DYNAMIC_CARDS_JSON[i];
                }
                form_input_html += `
                    <div class="form-group row">
                        <label class="col-md-3 text-center">Card ${i+1}</label>
                        <div class="col-md-3"><input class="form-control" type="text" name="simple_icon_class_name" value="${curr_data[0]}"/></div>
                        <div class="col-md-3"><input class="form-control" type="number" name="metric_value" value="${curr_data[1]}" step="0.01"/></div>
                        <div class="col-md-3"><input class="form-control" type="text" name="metric_title" value="${curr_data[2]}"/></div>
                    </div>`;
            }
            form_input_html = `
                <div class="row">
                    <div class="modal fade" id="${modal_id}" tabindex="-1" aria-hidden="true">
                        <div class="modal-dialog">
                            <div class="modal-content">
                                <div class="modal-header">
                                    <h5 class="modal-title">Configure Dynamic Cards</h5>
                                    <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                                        <span aria-hidden="true">&times;</span>
                                        </button>
                                    </div>
                                <div class="modal-body" style="padding-right: 2em;">
                                    <div class="form-group row">
                                        <div class="col-md-3"></div>
                                        <div class="col-md-3" style="font-weight: bold;"><a href="/static/media/line-icons.html" target="_blank" style="text-decoration: underline;">Class Name</a></div>
                                        <div class="col-md-3" style="font-weight: bold;">Metric Value</div>
                                        <div class="col-md-3" style="font-weight: bold;">Metric Title</div>
                                    </div>
                                    ${form_input_html}
                                    <div class="text-center text-faded small"><b>Note:</b> If no cards are filled, the original 2 default cards will be shown</div>
                                </div>
                                <div class="modal-footer justify-content-center">
                                    <button type="button" class="btn btn-primary" onclick="dynamicFirstRowCardsFormSubmitHandler(this, '${modal_id}')">Submit</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>`;
            $(document.querySelector("main")).append(form_input_html);
        }
        $(`#${modal_id}`).modal();
    }
});

function dynamicFirstRowCardsFormSubmitHandler(btn_node, modal_id) {
    // Disable button to prevent multiple submissions
    $(btn_node).prop('disabled', true);
    // Prepare data
    let data = []
    $(`#${modal_id} input[name='simple_icon_class_name']`).each((_, node) => {
        data.push([node.value]);
    })
    $(`#${modal_id} input[name='metric_value']`).each((idx, node) => {
        data[idx].push(node.value);
    });
    $(`#${modal_id} input[name='metric_title']`).each((idx, node) => {
        data[idx].push(node.value);
    });
    // Remove those indexes which are not all filled
    let sanitized_data = [];
    for (let i=0; i<data.length; ++i) {
        if (data[i][0].trim() !== "" && data[i][1].trim() !== "" && data[i][2].trim() !== "") {
            sanitized_data.push(data[i])
        }
    }
    // Send to server
    let url = "/api/v1/global_user/ajax_homepage?action=get_sales_data";
    let request_ds = {
        'action': 'save_dynamic_cards_data',
        'data': JSON.stringify(sanitized_data)
    }
    $.get(url, request_ds, function (resp) {
        if (resp.status) {
            // Reloading is important so that updated data start to reflect as per natural flow and also the global variable "DYNAMIC_CARDS_JSON" will get updated.
            location.reload();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

// ############################################################################