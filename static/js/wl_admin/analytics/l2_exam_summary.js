"use strict";
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

let FRESHDESK_TICKET_STATUS_GRAPH = null;           // Holds instance of freshdesk ticket status bar graph
let EXAM_RATING_GRAPH = null;                       // Holds instance of exam rating line graph
let TRANSACTION_GRAPH = null;                       // Holds instance of Revenue Status Graph
let APP_RATING_GRAPH = null;                        // Holds instance of App Rating Line Graph
let LANG_MAP ={};

window.onload = init();

function init() {
    var url = '/static/json/languages_map.json';
    $.getJSON(url, function(json_data) {
        $.each(json_data, function(key, value) {
            LANG_MAP[key] = value['fullname'];
        });
    });
    modeSelector();
}

function isTestsFeedbackMode() {
    // In this function we check in which mode of the page is loaded and accordingly hide some elements from the page
    let urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('mode') === 'tests_feedback' ?  true :  false;
}

function updateExamSummaryElements() {
    if (!isTestsFeedbackMode()) {
        updateL2ExamSummary();
    }
    updateUserReviews();
}

function modeSelector() {
    if (isTestsFeedbackMode()) {
        $('#l2_exam_date_filter').parent().parent().fadeTo(400, 1);
        $('.remove_for_tests_feedback').remove();
        $('#users_test_feedback').addClass('active');
        $('select[name="l2_exam_dropdown"]').parent().parent().addClass('exam_name_input');
        initializeDateRangePicker(updateUserReviews);
    }
    else{
        $('#test_feedback_date').remove();
        initializeDateRangePicker(updateL2ExamSummary);
    }
    initializeSelect2(updateExamSummaryElements); 
    updateFieldByURLArgument();
}

function updateUserReviews(page_id=1) {
    function generateRequestDS() {
        let request_ds = {
            'l2_id': $('select[name="l2_exam_dropdown"]').val(),
            'page': page_id        
        };
        if (isTestsFeedbackMode()) {
            let from_date = null, to_date = null;       // empty should always be null
            if($("#l2_exam_date_filter").val() != '') {
                let date_range = $("#l2_exam_date_filter").data('daterangepicker');
                from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
                to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
            }
            request_ds['from_date'] = from_date;
            request_ds['to_date'] = to_date;
        }
        return request_ds;
    }

    function getNiceUserName(user_name) {
        user_name = user_name.split('_').join(' ');
        user_name = user_name.replace(/\w\S*/g, function(txt) {
            // Capitalize first letter of each word separated by space
            return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
        });
        return user_name
    }

    function generateUserReviewHTML(filter_data) {
        let html = "";
        
        $.each(filter_data, function(idx, node) {
            let rating = "";
            let difficulty_id_and_emoji_mapping = {
                0 : ["-", ""],
                1 : ["😃", "Easy"],
                2 : ["😟", "Medium"],
                3 : ["😰", "Hard"]
            };

            for(let i = 0; i < 5; i++) {
                rating += (i < node[7] ? '<span class="fa fa-star star-checked"></span>' : '<span class="fa fa-star"></span>');
            }

            html += `
                <div class="col-sm-12 col-md-12">
                    <div class="card">
                        <div class="card-body p-3 d-flex align-items-center">
                            <div class="bg-info p-3 text-center rounded" style="margin: 0 2em 0 1em; width: 4em;">
                                <h5 class="mb-0"><span><strong>${node[0].trim()[0].toUpperCase()}</strong></span></h5>
                            </div>
                            <div>
                                <div style="font-weight: bold;">
                                    ${node[3]} <i class="icons cui-chevron-right"></i> ${node[4]} <i class="icons cui-chevron-right"></i> ${node[5]}
                                </div>
                                <div>
                                    <span class="mr-2" style="display:inline-block;">${rating}</span>
                                    <span class="border-left pl-2" title=${difficulty_id_and_emoji_mapping[node[6]][1]}>${difficulty_id_and_emoji_mapping[node[6]][0]}</span>
                                </div>
                                <div class="mb-1">
                                    ${node[1]}
                                </div>
                                <div class="text-muted small">
                                    <span style="margin-right: 0.5em"><i class="fa fa-user" aria-hidden="true"></i> ${getNiceUserName(node[0])}</span>
                                    <span class="display-block-sm"><i class="fa fa-clock-o" aria-hidden="true"></i> ${getTimeDifferenceFromCurrentTime(node[2])} ago</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>`;
        });
        return html;
    }

    var form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    let url = `/wl_admin/analytics/exam_summary?action=get_user_reviews`;
    let request_ds = generateRequestDS();
    $.get(url, request_ds, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let user_review_html = "", pagination_html = "";
            if(json_data['count'] > 0) {
                user_review_html = generateUserReviewHTML(json_data['data']);
                let no_of_pages = Math.ceil(json_data['count'] / json_data['max_rows_per_page']);
                if(no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
                    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            pagination_html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            pagination_html += `
                                <li onclick="updateUserReviews(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    pagination_html = `
                        <div class="row justify-content-center">
                            <nav aria-label="..." style="float:right;">
                                <ul class="pagination">
                                    ${pagination_html}
                                </ul>
                            </nav>
                        </div>`;
                }
            } else {
                user_review_html = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No Reviews</div>
                    </div>`;
            }

            $('#user_reviews').html(user_review_html);
            $('#card_user_reviews .card-footer').html(pagination_html);
            $('#card_user_reviews').fadeTo(400, 1);
        }
    });
}
//######################################## FETCH LANGUAGE FROM languages_map.json ####################
//Check whether that section id  exists or not
function isExists(data,id){
    for ( var i=0; i < data.length; i++) {
        if (data[i].id == id)
            return i;
        }
    return -1;
}

//Restructuring JSON Data for the Language Table 
function restructureJson(res){
    let temp=[];
    let i;
    for (i in res){
        let flag=isExists(temp,res[i][0])
        if (flag== -1){
        temp.push({
                'id' : res[i][0],
                'name':res[i][1],
                'lang':[res[i][2]],
                'count':[res[i][3]],
                'qc':[res[i][4]],
            });
        }

        else{
            
            temp[flag].lang.push(res[i][2]);
            temp[flag].count.push(res[i][3]);
            temp[flag].qc.push(res[i][4]);
        }
    }
    return temp;
}
//###################################### FETCH LANGUAGE FROM LANG_MAP #####################
function fetch_lang(lang) {
    let l="";
    $.each(JSON.parse(lang),function(_,k){
        l+=LANG_MAP[k]+", ";
    });
    return l;
};
//########################################  EXAM TABLE DATA  #########################################
async function updateExamLanguageTable(dataset, qc_last_updated){
    let html = "";
    let lang_data;
    let node;
    let index = 0;
    let last_updated_html = '';

    for (node in dataset){
        let nested_data="";
        for(let ll=0; ll<dataset[node].lang.length; ll++) {
            lang_data = fetch_lang(dataset[node].lang[ll]);
            nested_data+=`
                <td style="vertical-align: middle;">${lang_data.substring(0, lang_data.length-2)}</td>
                <td style="vertical-align: middle;">${dataset[node].count[ll]}</td>
                <td style="vertical-align: middle;">${(round2DecimalPlaces(dataset[node].qc[ll]/dataset[node].count[ll]))}%</td>
            `;
        }
        html += `
            <tr>
                <td rowspan="${dataset[node].lang.length}"style="vertical-align: middle;">${index+1}</td>
                <td rowspan="${dataset[node].lang.length}"style="vertical-align: middle;">${dataset[node].name}</td>
                ${nested_data}
            </tr>`;
        index=index+1;
    }

    if (qc_last_updated) {
        last_updated_html = `<div><small>(Last Updated: ${getTimeDifferenceFromCurrentTime(qc_last_updated)} ago)</small></div>`;
    }

    html = `
        <div class="col-12">
            <div class="table-responsive">
                <table class="table table-bordered animated fadeIn text-center" >
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Section</th>
                            <th>Language </th>
                            <th>Count</th>
                            <th>
                                <div>QC Completed</div>
                                ${last_updated_html}
                            </th>
                        </tr>
                    </thead>
                    <tbody>${html}</tbody>
                </table>
            </div>
        </div>`;
        $('#l2_exam_card .card-body').html(html);// Update table
        $('#l2_exam_card').fadeTo(500, 1);       //Update Card
}


// ####################################### UPDATE L2 EXAM GRAPHS #############################################
    /*
    This function is responsible for updating below mentioned UI elements:
        • User Count
        • Test Count 
        • Total Earnings
        • Transaction Count
        • Users Attempted Free Tests
        • Total Installs
        • AppStore Ratings
        • open Fresh Desk Tickets 
        • User Test Report  Rating Graph
        • Revenue  Graph
        • Average User Test Rating Card
        • User FreshDesk Ticket Status 
        • Update Freshdesk Ticket Table on Click 
        • Exam Language Table 
        • Exam Date Card
    */

function updateL2ExamSummary() {
    var form_handle = $('form');
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    function generateRequestDS() {
        let request_ds = {};
        let from_date = null, to_date = null;       // empty should always be null
        if($("#l2_exam_date_filter").val() != '') {
            var date_range = $("#l2_exam_date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        request_ds['l2_id'] = $('select[name="l2_exam_dropdown"]').val();
        return request_ds;
    }

    // Show loading animation in ticket status graph
    let load_ticket_status_animation_node = $('#card_ticket_status .canvasWrapper');
    toggleLoadAnimation(load_ticket_status_animation_node, 'on');

    // Show loading animation in exam rating graph
    let load_exam_rating_animation_node = $('#card_exam_rating .canvasWrapper');
    toggleLoadAnimation(load_exam_rating_animation_node, 'on');

    // Show loading animation in app rating line graph
    let load_app_rating_animation_node = $('#android_app_rating .canvasWrapper');
    toggleLoadAnimation(load_app_rating_animation_node, 'on');

    // Show loading animation in Revenue graph
    let load_revenue_animation_node = $('#card_transactions_graph .canvasWrapper');
    toggleLoadAnimation(load_revenue_animation_node , 'on');

    let url = `/wl_admin/analytics/exam_summary?action=get_l2_exam_data`;
    let request_ds = generateRequestDS();
    $.get(url, request_ds, function(resp) {
        if(resp.status) {
            let resp_data = resp.result.data;
            
            // Update Single Card Info
            $('#user_count').html(resp_data.user_count.toLocaleString("en-IN"));
            $('#test_count').html(resp_data.test_count.toLocaleString("en-IN"));
            $('#total_earnings').html(resp_data.total_earnings.toLocaleString("en-IN"));
            $('#total_free_test_attempted_user').html(resp_data.users_attempted_free_tests.toLocaleString("en-IN"));
            $('#open_freshdesk_tickets_count').html(resp_data.open_freshdesk_tickets.toLocaleString('en-IN'));
            $('#total_installs').html(resp_data.total_installs == null ? `<span class="small text-muted">App not mapped</span>`: resp_data.total_installs.toLocaleString("en-IN"));
            $('#total_uninstalls').html(resp_data.total_uninstalls == null ? `<span class="small text-muted">App not mapped</span>`: resp_data.total_uninstalls.toLocaleString("en-IN"));
            $('#total_app_crash').html(resp_data.total_app_crash == null ? `<span class="small text-muted">App not mapped</span>`: resp_data.total_app_crash.toLocaleString("en-IN"));
            $('#app_store_rating').html(resp_data.app_store_rating == null ? `<span class="small text-muted">App not mapped</span>`: resp_data.app_store_rating);
            $('#average_test_rating').html(resp_data.average_test_rating== null ? `<span class="small text-muted">Rating Not Available</span>` :round2DecimalPlaces(resp_data.average_test_rating));
            $("#recent_app_version").html(resp_data.app_version_no == null ? `<span class="small text-muted">App not mapped</span>`:resp_data.app_version_no);
            $("#exam_date").html(resp_data.exam_date.length== 0 ? `<div>Date Not Announced Yet.</div>`:`<div>Start Date : ${localDateString(resp_data.exam_date[0][0] )}</br>End Date : ${localDateString(resp_data.exam_date[0][1] )}</div>`);
            $("#exam_date_type").html(resp_data.exam_date.length== 0 ?"Exam Date":( resp_data.exam_date[0][2]==true ?"Exam Date (Tentative)": "Exam Date" ));
            $("#qc_complete").html((round2DecimalPlaces(resp_data.qc_completd/resp_data.test_count) + "%").toLocaleString("en-IN"))
            

            $("#recent_app_version").parents('.card').fadeTo(400, 1);
            $('#average_test_rating').parents('.card').fadeTo(400, 1);
            $('#total_app_crash').parents('.card').fadeTo(400, 1);
            $('#total_installs').parents('.card').fadeTo(400, 1);
            $('#total_uninstalls').parents('.card').fadeTo(400, 1);
            $('#user_count').parents('.card').fadeTo(400, 1);
            $('#total_free_test_attempted_user').parents('.card').fadeTo(400, 1);
            $('#total_earnings').parents('.card').fadeTo(400, 1);
            $('#app_store_rating').parents('.card').fadeTo(400, 1);
            $('#test_count').parents('.card').fadeTo(400, 1);
            $('#open_freshdesk_tickets_count').parents('.card').fadeTo(400, 1);
            $('#l2_exam_date_filter').parent().parent().fadeTo(400, 1);
            $("#exam_date_type").parents('.card').fadeTo(400, 1);
            $("#exam_date").parents('.card').fadeTo(400, 1);
            $("#qc_complete").parents('.card').fadeTo(400, 1);
            

            //Update Revenue Graph
            drawPaymentGraph(resp_data['revenue_data']);
            //Restructuring Data for Language Table
            let lang_table_data = restructureJson(resp_data['language_breakdown']);
            //Update language breakdown 
            updateExamLanguageTable(lang_table_data, resp_data['qc_last_updated']);
            //Update App Rating Graph
            updateAppRatingLineGraph(resp_data['app_rating_graph']);
            // Update freshdesk ticket status bar graph
            updateTicketStatusLineGraph(resp_data['ticket_status']);
            // Update exam rating line graph
            updateExamRatingLineGraph(resp_data['user_rating']);
        }
    });
}
// ####################################### EXAM RATING LINE GRAPH #############################################

function updateExamRatingLineGraph(dataset) {
    let exam_rating_line_graph_ds = [];
    let data = [], total_avg_rating = 0, total_user = 0;
    $.each(dataset['data'], function(_, node) {
        data.push({x: node[0], y: round2DecimalPlaces(node[1]), z: node[2]});
        total_avg_rating += node[1];
        total_user += node[2];
    });
    if(data.length) {
        exam_rating_line_graph_ds = [{
            'label': 'Exam Rating',
            'fill': false,
            'borderWidth': 2,
            'data': data,
        }];
        total_avg_rating = round2DecimalPlaces(total_avg_rating / data.length);
    }

    let unit = dataset['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);

    // Last update Date
    let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(dataset['last_update_date'])} ago)`;
    $('#card_exam_rating .data_last_fetch').html(message);

    let load_exam_rating_animation_node = $('#card_exam_rating .canvasWrapper');
    updateExamRatingLineGraphCanvas(exam_rating_line_graph_ds, date_format, unit, total_avg_rating, total_user, function() {
        toggleLoadAnimation(load_exam_rating_animation_node, 'off');
    });
}

function updateExamRatingLineGraphCanvas(exam_rating_line_graph_ds, date_format, unit, total_avg_rating, total_user, removeLoadingAnimationCallback) {
    if (EXAM_RATING_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        EXAM_RATING_GRAPH.destroy();
    }

    if(!exam_rating_line_graph_ds.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_exam_rating').fadeTo(400, 1);
        $('#card_exam_rating .canvasAreaWrapper').hide();
        $('#card_exam_rating .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_exam_rating .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_exam_rating .no_data').hide();                                // Hide no-data message
    $('#card_exam_rating .canvasAreaWrapper canvas').prop('height', 350);  // Explicit height setting
    $('#card_exam_rating').fadeTo(400, 1);

    // Prepare chart
    EXAM_RATING_GRAPH = new Chart($('#card_exam_rating canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: exam_rating_line_graph_ds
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
            },
            legend: {
                display: true,
                labels: {
                    filter: function(item, data) {
                        item['text'] = `${item['text']} (Average Rating: ${total_avg_rating} based on ${total_user} users)`;
                        return item;
                    }
                },
                onClick: function (evt) {
                    // Hide onlick event to hide line graph as there is only one line drawn there is no point of toggling its visibility
                    evt.stopPropagation();
                }
            },
            tooltips: {
                intersect: false,                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                callbacks: {
                    footer: function(tooltipItem, data) {
                        let idx = tooltipItem[0].index;
                        let dataset_index = tooltipItem[0].datasetIndex;
                        return [`Total Users: ${data.datasets[dataset_index].data[idx].z}`];
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}
//Payment Transaction Graph
function drawPaymentGraph(dataset) {
    // Aggregate DS
        var unit = dataset['date_unit'];
        let date_format = getDateFormatFromDateUnit(unit);
        var total_amount = 0, total_volume = 0;
        var sales_graph_ds = {
            'total_amount': 0,
            'total_volume': 0,
            'amount': [],
            'volume': [],
            'date': [],
        };
        // Update sales_graph_ds, this will be used by createGraph
        $.each(dataset['data'], function(_, data) {
            sales_graph_ds['date'].push(data[0]);
            sales_graph_ds['amount'].push(data[1]);
            sales_graph_ds['volume'].push(data[2]);
            total_amount += data[1];
            total_volume += data[2];
        });
        // Draw graph
        let load_revenue_animation_node = $('#card_transactions_graph .canvasWrapper');
        createGraph(sales_graph_ds, date_format, unit, function() {
            toggleLoadAnimation(load_revenue_animation_node, 'off');
        });
        $("#total_amount").html('&#8377;' + total_amount.toLocaleString("en-IN"));
        $("#total_volume").html(total_volume.toLocaleString("en-IN"));
};
function createGraph(sales_graph_ds, date_format, unit,removeLoadingAnimationCallback) {
    /* Really proud to say that, this graph has reached a magical status. One more occassion to share the grace. */
    $('#card_transactions_graph').fadeTo(400, 1);

    if (TRANSACTION_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        TRANSACTION_GRAPH.destroy();
    }

    if(!sales_graph_ds['date'].length) {
        // Handler No data case
        $('#card_transactions_graph .canvasAreaWrapper').hide();
        $('#card_transactions_graph .no_data').fadeIn();
        removeLoadingAnimationCallback();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#card_transactions_graph .canvasAreaWrapper').fadeIn();      // Show canvas
    $('#card_transactions_graph .no_data').hide();                  // Hide no-data message
    $('.canvasAreaWrapper canvas').prop('height', 350);             // Explicit height setting
    // Prepare chart
    TRANSACTION_GRAPH = new Chart($('#card_transactions_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            labels: sales_graph_ds['date'],
            datasets: [
                {
                    label: "Earnings",
                    data: sales_graph_ds['amount'],
                    fill: false,
                    yAxisID: 'y-axis-1'
                },
                {
                    label: "Number of Transactions",
                    data: sales_graph_ds['volume'],
                    fill: false,
                    yAxisID: 'y-axis-2'
                },
            ]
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
                            labelString: 'Earnings',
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
                            labelString: 'Number of Transactions',
                        }
                    }
                ],
            },
            tooltips: {
                mode: 'index',                  // Show information of all datasets on hover
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}
// ####################################### APP RATING LINE  GRAPH ###############################################

function updateAppRatingLineGraph(dataset) {
    let app_rating_graph_ds= [];
    let data = [];
    $.each(dataset['data'], function(_, node) {
        data.push({x: node[0], y: round2DecimalPlaces(node[1])});
    });
    if(data.length) {
        app_rating_graph_ds = [{
            'label': 'App Rating',
            'fill': false,
            'borderWidth': 2,
            'data': data,
        }];
        }

    let unit = dataset['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);

    // Last update Date
    let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(dataset['last_update_date'])} ago)`;
    $('#android_app_rating .data_last_fetch').html(message);

    let load_app_rating_animation_node = $('#android_app_rating .canvasWrapper');
    updateAppRatingLineGraphCanvas(app_rating_graph_ds, date_format, unit, function() {
        toggleLoadAnimation(load_app_rating_animation_node, 'off');
    });
}

function updateAppRatingLineGraphCanvas(app_rating_graph_ds, date_format, unit, removeLoadingAnimationCallback) {
    if (APP_RATING_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        APP_RATING_GRAPH.destroy();
    }

    if(!app_rating_graph_ds.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#android_app_rating ').fadeTo(400, 1);
        $('#android_app_rating  .canvasAreaWrapper').hide();
        $('#android_app_rating  .no_data').fadeIn();
        return;
    }

    // Showing graph initially makes the graph animation visible
    $('#android_app_rating  .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#android_app_rating  .no_data').hide();                                // Hide no-data message
    $('#android_app_rating  .canvasAreaWrapper canvas').prop('height', 350);  // Explicit height setting
    $('#android_app_rating ').fadeTo(400, 1);

    // Prepare chart
    APP_RATING_GRAPH = new Chart($('#android_app_rating canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: app_rating_graph_ds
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
            },
            legend: {
                //The chart legend displays data about the datasets that are appearing on the chart.
                display: true,
                labels: {
                    filter: function(item, data) {
                        item['text'] = `${item['text']} (Average Rating)`;
                        return item;
                    }
                },
                onClick: function (evt) {
                    // Hide onlick event to hide line graph as there is only one line drawn there is no point of toggling its visibility
                    evt.stopPropagation();
                }
            },
            tooltips: {
                intersect: false,                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback(); 
}
//###############################################################################################################

// ####################################### TICKET STATUS LINE GRAPH #############################################

function updateTicketStatusLineGraph(dataset) {
    let load_ticket_status_animation_node = $('#card_ticket_status .canvasWrapper');
    let ticket_status_graph_ds = [];

    if(dataset['data'].length) {
        ticket_status_graph_ds = [{
            'label': 'Open',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }, {
            'label': 'Closed',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }, {
            'label': 'Pending',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }, {
            'label': 'Resolved',
            'fill': false,
            'borderWidth': 2,
            'data': [],
            'total_ticket': 0,
        }];

        $.each(dataset['data'], function(dataset_index, data) {
            $.each(data.slice(1, 5), function(idx, value) {
                ticket_status_graph_ds[idx]['data'].push({'x': data[0], 'y': value});
                if(dataset_index == dataset['data'].length - 1) {
                    // Last dataset contains value for total_ticket
                    ticket_status_graph_ds[idx]['total_ticket'] = value;
                }
            });
        });
    }

    let unit = dataset['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);

    // Last update Date
    let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(dataset['last_update_date'])} ago)`;
    $('#card_ticket_status .data_last_fetch').html(message);
    updateTicketStatusLineGraphCanvas(ticket_status_graph_ds, date_format, unit, function() {
        toggleLoadAnimation(load_ticket_status_animation_node, 'off');
    });
}

function updateTicketStatusLineGraphCanvas(ticket_status_graph_ds, date_format, unit, removeLoadingAnimationCallback) {
    if (FRESHDESK_TICKET_STATUS_GRAPH != null) {
        // To update the current graph, its important to destroy the original
        FRESHDESK_TICKET_STATUS_GRAPH.destroy();
    }

    if(!ticket_status_graph_ds.length) {
        // Handler No data case
        removeLoadingAnimationCallback();
        $('#card_ticket_status').fadeTo(400, 1);
        $('#card_ticket_status .canvasAreaWrapper').hide();
        $('#card_ticket_status .no_data').fadeIn();
        return;
    }

    $('#card_ticket_status .no_data').hide();
    $('#card_ticket_status .canvasAreaWrapper').fadeIn();                    // Show canvas
    $('#card_ticket_status .canvasAreaWrapper canvas').prop('height', 350);  // Explicit height setting
    $('#card_ticket_status').fadeTo(400, 1);

    FRESHDESK_TICKET_STATUS_GRAPH = new Chart($('#card_ticket_status canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: ticket_status_graph_ds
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
            },
            tooltips: {
                intersect: false                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
            },
            legend: {
                display: true,
                labels: {
                    filter: function(item, data) {
                        let legend_weight = data.datasets[item.datasetIndex]['total_ticket'];
                        item['text'] = `${item['text']} (${legend_weight})`;
                        return item;
                    }
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
            plugins: {
                colorschemes: {
                    scheme: 'tableau.Classic10',
                }
            }
        }
    });
    removeLoadingAnimationCallback();
}
//##########################################################################################################
function localDateString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp (Date Only)
    var options = {  year: 'numeric', month: 'short', day: 'numeric'};
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}
//###########################################################################################################
function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp(Date and Time both)
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}
function getStandardDate(date) {
    date = (date.split('.')[0].replace(/\-/g, '/') + " UTC");
    return date;
}
// ##################################### Fresh Desk Ticket Details ########################################
$('#card_freshdesk').click(function(){
    freshDeskOpenTicketDetails();
});

function freshDeskOpenTicketDetails(page_id=1) {
    let l2_id = $('select[name="l2_exam_dropdown"]').val();
    let url = `/wl_admin/analytics/exam_summary?action=get_fdesk_data&l2_id=${l2_id}&page=${page_id}`;
    $.get(url,function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let fresh_desk_html = "", pagination_html = "";
            if(json_data['count'] > 0) {
                fresh_desk_html =getFreshdeskTicketDetails(json_data['data'],page_id);
                let no_of_pages = Math.ceil(json_data['count'] / json_data['max_rows_per_page']);
                if(no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
                    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            pagination_html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            pagination_html += `
                                <li onclick="freshDeskOpenTicketDetails(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    pagination_html = `
                        <div class="row justify-content-center">
                            <nav aria-label="...">
                                <ul class="pagination justify-content-center">
                                    ${pagination_html}
                                </ul>
                            </nav>
                        </div>`;
                }
            } 
            else {
                fresh_desk_html = '<center><h4 class="text-danger">No Data available</h4></center>';
            }
            $("#freshdesk_details").html(fresh_desk_html);
            $('#footer').html(pagination_html);
            $("#Freshdesk").modal("show");
        }
    });
}
//#########################################################################################################
function getFreshdeskTicketDetails(dataset,page_id) {
    let html = '';
    let f_link='https://edugorilla.freshdesk.com/a/tickets/';
    if(dataset.length) {
        $.each(dataset, function(index, data) {
            html += `
                <tr>
                    <td>${index + 1 + (page_id - 1) * 20}</td>
                    <td style="min-width: 8em;">
                        <div>${localDatetimeString(data[1])}</div>
                        <div class="small text-muted">${getTimeDifferenceFromCurrentTime(data[1])}</div>
                    </td>
                    <td>${data[2]}</td>
                    <td style="min-width: 16em;"><a href=${f_link.concat(data[0])} target="_blank">Click Here For Details</a></td>
                </tr>`;
        });
        html = `
            <table class="table table-bordered animated fadeIn text-center">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Date created </th>
                        <th>Question Error Type </th>
                        <th>Link</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>`;
    }
    return html;
};

// ############################################ SELECT2 UTIL ##############################################

function initializeSelect2(callback) {
    $('select[name="l2_exam_dropdown').select2({
        'theme': 'bootstrap',
        'placeholder': 'Search exam name',
        'ajax': {
            url: function(params) {
                let url = `/wl_admin/analytics/exam_summary?action=get_l2_exams&exam_name=${params.term}`
                return url;
            },
            dataType: 'json',                                                   // Select2 accept json format as response_ds
            delay: 250,                                                         // wait 250 milliseconds before triggering the request,
            processResults: function (resp) {
                let json_data = resp.result.data;
                let data = [];
                $.each(json_data, function(_, node) {
                    data.push({
                        'id': node[0],
                        'text': node[1]
                    });
                });
                return {
                  results: data
                };
            },
        },
        minimumInputLength: 3
    });
    
    $('select[name="l2_exam_dropdown').on('change', function() {
        callback();
    });
}


// ######################################### Date Range Util #################################################

function initializeDateRangePicker(callback) {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $(`#l2_exam_date_filter`).daterangepicker({
        startDate: moment().subtract(29, 'days'),
        endDate: moment(),
        ranges: {
           'Today': [moment(), moment()],
           'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
           'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
           'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
           'Last 7 days': [moment().subtract(6, 'days'), moment()],
           'Last 30 days': [moment().subtract(29, 'days'), moment()],
           'This Month': [moment().startOf('month'), moment().endOf('month')],
           'This Year': [moment().startOf('year'), moment().endOf('year')],
        },
        opens: 'right',                         // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",           // User friendly format to be used throughout
        },
        linkedCalendars: false                  // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });

    $(`#l2_exam_date_filter`).on('apply.daterangepicker', function() {
        callback();                // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
    });
}

function clearDateFilter(node) {
    let input_node = $(node).parent().find('input')
    input_node.val('');                         // Clear input value
    input_node.trigger('apply.daterangepicker');// Trigger event to update graph
}

// ################################################### UTILITY FUNCTION ####################################################


function toggleLoadAnimation(container_node, state) {
    /*  Add remove loading animation on the given "container_node" */
    let cn = $(container_node);
    if(state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function() {
                element.remove();
            });
        });
    } else if (state == 'on') {
        // Add loader (the classes used in the nodes below are explicitly defined in "analytics.css"). Later they would be moved to their separate file.
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}

function round2DecimalPlaces(x) { 
    return Number(Math.round(x+'e2')+'e-2'); 
}

function getTimeDifferenceFromCurrentTime(date) {
    let convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");

    date = convertToTimestamp(date);
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    var difference_ms = (new Date()).getTime() - date.getTime();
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

function updateDatedaterangepickerValue(days=null) {
    // update daterange in daterangepicker
    if(days == null) {
        days = 29;                          // Set default date range
    }
    var start_date = moment().subtract(days, 'days');
    var end_date = moment();
    $("#l2_exam_date_filter").data('daterangepicker').setStartDate(start_date);
    $("#l2_exam_date_filter").data('daterangepicker').setEndDate(end_date);
}

function updateFieldByURLArgument() {
    let days = getUrlArgument('days');
    let exam_name = getUrlArgument('exam_name');
    if(!days && !exam_name) {
        return;
    }

    updateDatedaterangepickerValue(days);           // Update date range from days

    let url = `/wl_admin/analytics/exam_summary?action=get_l2_exams&exam_name=${exam_name}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            if(!json_data.length || json_data.length > 1) {
                // If there are multiple exams selected or there is no exam then show message for choosing exam name from the dropdown
                setTimeout(function(){
                    $('#progressModal').modal("show");
                }, 680);

            } else {
                // Show stats for the selected exam name
                let option_html = "";
                $.each(json_data, function(_, node) {
                    option_html += `<option value="${node[0]}" selected>${node[1]}</option>`;
                });
                $('select[name="l2_exam_dropdown"]').html(option_html);
                $('select[name="l2_exam_dropdown"]').trigger('change');
            }
        }
    })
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