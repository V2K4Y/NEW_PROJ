const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var PIE_CHART_CLICK_STATE_LABEL = {                             // Store recently clicked label of signup/payment distribution graph
    'signup_distribution': {},
    'payment_distribution': {},
    'all_products_device_distribution': {}
};
var PIE_CHART_DATASETS = {                                      // Dataset to store API data for signup and payment pie-chart
    'signup_distribution': {},
    'payment_distribution': {},
    'all_products_device_distribution': {},
    'current_days': 0
};
var CARD_ID_URL_MAP = {                                         // Map card_id to url where, on click event on graph, it will be redirected
    'payment_distribution': '/wl_admin/analytics/payment',
    'signup_distribution': '/wl_admin/analytics/signups',
    'all_products_device_distribution': '/wl_admin/analytics/signups',
};
var QC_BAR_CHART_DATASET = {};
var MULTI_LINE_CHART_DS = {};                                   // Dataset to store API data for l2 exam analytics
var MULTI_LINE_CHART_INSTANCE = null;                           // Holds the chart.js refernce for bar chart

var MAX_BAR_CHART_PER_PAGE = 20;                                // Number of bar chart on single page of signup-payment bar-chart
var BAR_CHART_DATASETS = [];                                    // Dataset to store API data for signup-payment bar-chart
var BAR_CHART_INSTANCE = null;                                  // Holds the chart.js refernce for bar chart

let USER_GRAPH_INSTANCE = null;
let PAYMENT_GRAPH_INSTANCE = null;
let GRAPH_INSTANCES_OBJ = {
    'user_graph' : USER_GRAPH_INSTANCE,
    'payment_graph' : PAYMENT_GRAPH_INSTANCE
}
var UNKNOWN_DEVICE = 'unknown_device';
var UNKNOWN_ANDROID = 'unknown_android';

$('body').on('website_feature_loaded', function() {
    init();
});

function init() {
    var default_days = 7;
    updateNoActivityHTML();                                     // Update the no data HTML case
    updateDaysDropdown();                                       // Update the select dropdown values
    $(".time_interval").val(`${default_days}`);                 // Choose defalut value on all
    updateHomepageElements(default_days);                       // draw pie chart for various distribution
    sessionStorageDataCheckAndRestore();                        // store and restore session (Outdated concept. has to be removed with timestamp in URL)
    initWLAdminContentExports();
    $(window).scrollTop(0);
}

function getCookies() {
    return JSON.parse(getCookie("website_features_status"));
}

function updateHomepageData(currency_symbol, days, resp_data = null) {
    // Update card stats
    if (resp_data) {
        localStorage.setItem("homepage_initial_data", JSON.stringify({
            "date_created": new Date(),
            "lifetime": 180,     // Set life span as 3 hours in minutes.
            "value": resp_data
        }));
    } else {
        resp_data = JSON.parse(localStorage.getItem("homepage_initial_data")).value;
        let signup_payment_data = JSON.parse(localStorage.getItem("homepage_signup_and_payment_distribution_data")).value;
        if (signup_payment_data) {
            dataForPieChart(signup_payment_data, days, 'signup_and_payment_distribution');
        }
        let device_exam_data = JSON.parse(localStorage.getItem("homepage_product_and_exam_distribution_data")).value;
        if (device_exam_data) {
            dataForPieChart(device_exam_data, days, 'all_products_device_distribution');
        }
    }
    let features_cookie_value =  getCookies();
    loadGraphCharts(resp_data);                                                       // graph-Chart
    updateNotificationCard(resp_data)
    $('#user_count').html(resp_data.user_count.toLocaleString("en-IN"));              // Single-card
    $('#user_count').parents('.card').fadeTo(400, 1);                                 // Show user_count card
    let total_earning = resp_data.total_earnings;
    if (total_earning >= 10000000) {
        total_earning = ((total_earning / 10000000) % 1 === 0 ? (total_earning / 10000000).toFixed(0) : (total_earning / 10000000).toFixed(2)) + " Cr";
    } else if (total_earning >= 100000 && total_earning < 10000000) {
        total_earning = ((total_earning / 100000) % 1 === 0 ? (total_earning / 100000).toFixed(0) : (total_earning / 100000).toFixed(2)) + " L";
    }

    $('#total_earnings').html(`${currency_symbol} ${total_earning.toLocaleString("en-IN")}`);      // Single-card
    $('#total_earnings').parents('.card').fadeTo(400, 1);                                                     // Show total_earnings card
    if (resp_data.exam_count > 0) {
        $('#exam_count').html(resp_data.exam_count.toLocaleString("en-IN"));          // Single-card
        $('#exam_count').parents('.card').fadeTo(400, 1);                             // Show Exam count card
    }
    if (features_cookie_value['ft_allow_video_course'] && resp_data.video_courses_count > 0) {
        $('#video_courses').find('.text-value').html(resp_data.video_courses_count.toLocaleString("en-IN"));                 // Single-card
        $('#video_courses').fadeTo(400,1);                                                                                   // Show video_courses card
    } else {
        $('#video_courses').remove();
    }
    if (features_cookie_value['ft_allow_live_classes'] && resp_data.live_class_courses_count > 0) {
        $('#live_class_courses').find('.text-value').html(resp_data.live_class_courses_count.toLocaleString("en-IN"));       // Single-card
        $('#live_class_courses').fadeTo(400,1);                                                                              // Show live_class_courses card
    } else {
        $('#live_class_courses').remove();
    }
    if (features_cookie_value['ft_allow_e_library'] && resp_data.ebook_courses_count > 0) {
        $('#e_library').find('.text-value').html(resp_data.ebook_courses_count.toLocaleString("en-IN"));                     // Single-card
        $('#e_library').fadeTo(400,1);                                                                                       // Show e_library card
    } else {
        $('#e_library').remove();
    }
    if (WHITELABEL_PRIVILEDGE_CLIENT && resp_data.total_books_count > 0) {
        $('#total_books').find('.text-value').html(resp_data.total_books_count.toLocaleString("en-IN"));                     // Single-card
        $('#total_books').fadeTo(400,1);                                                                                     // Show total_books card
    } else {
        $('#total_books').remove();                                                                                          // Remove total_books card
    }
    if (WHITELABEL_PRIVILEDGE_CLIENT && resp_data.total_pi_count > 0) {
        $('#total_pi').find('.text-value').html(resp_data.total_pi_count.toLocaleString("en-IN"));                           // Single-card
        $('#total_pi').fadeTo(400,1);                                                                                        // Show total_pi card
    } else {
        $('#total_pi').remove();                                                                                             // Remove total_pi card
    }
    if (resp_data.sub_admin_count && resp_data.sub_admin_count > 0) {
        $('#sub_admin_count .text-value').html(`${resp_data.remaining_sub_admin_count > 0 ? resp_data.remaining_sub_admin_count : 0} / ${resp_data.sub_admin_count}`);     // Single-card
        $('#sub_admin_count').fadeTo(400,1);                                                                                 // Show sub admin count card
    } else {
        $('#sub_admin_count').remove();                                                                                      // Remove sub admin count card
    }
    if (resp_data.ft_allow_affiliated_dashboard && resp_data.ft_allow_affiliated_dashboard > 0) {
        $('#affiliated_dashboard_count .text-value').html(`${resp_data.remaining_allotment > 0 ? resp_data.remaining_allotment : 0} / ${resp_data.ft_allow_affiliated_dashboard}`);     // Single-card
        $('#affiliated_dashboard_count').fadeTo(400,1);                                                                                 // Show affiliated dashboard count card
    } else {
        $('#affiliated_dashboard_count').remove();                                                                                      // Remove affiliated dashboard count card
    }
}

function updateHomepageElements(days) {
    let currency_symbol = '₹';
    let payment_graph_type = $('select[name="payment_graph_type"]').val();
    // Update all the homepage elemts at ones
    let features_cookie_value =  getCookies();
    if (features_cookie_value && 'currency_symbol' in features_cookie_value) {
        currency_symbol  = features_cookie_value['currency_symbol'];
    }
    let courses_cookie_value = (({ft_allow_e_library, ft_allow_live_classes, ft_allow_video_course}) => ({ft_allow_e_library, ft_allow_live_classes, ft_allow_video_course}))(features_cookie_value );
    let product_option_html = `
        ${courses_cookie_value.ft_allow_live_classes ? '<option value="free_live_class_attend_distribution">Live Class</option>' : ''}
        ${courses_cookie_value.ft_allow_video_course ? '<option value="free_video_play_distribution">Video Courses</option>' : ''}
        ${courses_cookie_value.ft_allow_e_library ? '<option value="free_ebook_reading_distribution">E-Library</option>' : ''}
        '<option value="free_tests_attempted_distribution">Test Series</option>'
        `;
    $('#prdouct_list').html(product_option_html);
    let ft_allow_erp = features_cookie_value && 'ft_allow_erp' in features_cookie_value && features_cookie_value['ft_allow_erp'];
    let payment_product_option_html = `
        <option value="0">All Products</option>
        ${courses_cookie_value.ft_allow_live_classes ? '<option value="4">Live Class Courses</option>' : ""}
        ${courses_cookie_value.ft_allow_video_course ? '<option value="2">Video Courses</option>' : ""}
        ${courses_cookie_value.ft_allow_e_library ? '<option value="3">E-Library</option>' : ""}
        <option value="1">Test Series</option>
        ${WHITELABEL_PRIVILEDGE_CLIENT ? '<option value="5">Personal Interview</option>' : ""}
        ${WHITELABEL_PRIVILEDGE_CLIENT ? '<option value="6">Books</option>' : ""}
        ${ft_allow_erp ? '<option value="7">ERP</option>' : ""}
        `;
    $('#payment_graph_product_category').html(payment_product_option_html);
    // Here we are checking if the local storage key is expired or not. If it is expired then we are calling the API to get the data.
    // If it is not expired then we are getting the data from the local storage.
    if (!getLocalStorageKeyExpireStatus('homepage_initial_data') && !getLocalStorageKeyExpireStatus('homepage_signup_and_payment_distribution_data') && !getLocalStorageKeyExpireStatus('homepage_product_and_exam_distribution_data')) {
        updateHomepageData(currency_symbol, days);
    } else {
        getFirstLoadData(days);
    }
}

function getFirstLoadData(days) {
    let currency_symbol = '₹';
    let features_cookie_value =  getCookies();
    if (features_cookie_value && 'currency_symbol' in features_cookie_value) {
        currency_symbol  = features_cookie_value['currency_symbol'];
    }
    let courses_cookie_value = (({ft_allow_e_library, ft_allow_live_classes, ft_allow_video_course}) => ({ft_allow_e_library, ft_allow_live_classes, ft_allow_video_course}))(features_cookie_value );
    let url = `/wl_admin?action=get_first_load_data&days=${days}&allowed_courses=${JSON.stringify(courses_cookie_value)}${getLocalStorageKeyExpireStatus('content_announcement_list') ? '&announcement=content' : ''}&sub_action=get_product_wise_graph_data`;
    $.get(url, function (resp) {
        updateHomepageData(currency_symbol, days, resp.result.data);
        getScrollData(days);
    });
}

function getScrollData(days) {
    // Function to check if the card is in the viewport (even partially)
    const isInViewport = (element) => {
        const rect = element.getBoundingClientRect();
        // This condition checks if any part of the card is inside the viewport
        return rect.top < (window.innerHeight || document.documentElement.clientHeight) && rect.bottom > 0 && rect.left < (window.innerWidth || document.documentElement.clientWidth) && rect.right > 0;
    };
    let signup_and_payment_distribution_api_called = false;
    let product_exam_distribution_api_called = false;
    // Function to check all cards on scroll
    const checkCardsInViewport = () => {
        const cards = document.querySelectorAll('.card');
        cards.forEach(card => {
            if (isInViewport(card)) {
                if (card.id === 'signup_distribution' && !signup_and_payment_distribution_api_called) {
                    let payment_graph_type = $('select[name="payment_graph_type"]').val();
                    let url =  `/wl_admin?action=signup_and_payment_distribution&days=${days}&payment_graph_type=${payment_graph_type}`;
                    let card_list = ['signup_distribution','payment_distribution'];
                    signup_and_payment_distribution_api_called = true;
                    fetchAndRenderPieChart(url, days, 'signup_and_payment_distribution', 'homepage_signup_and_payment_distribution_data', card_list, signup_and_payment_distribution_api_called);
                } else if (card.id === 'all_products_device_distribution' && !product_exam_distribution_api_called) {
                    let url =  `/wl_admin?action=product_exam_distribution&days=${days}`;
                    let card_list = ['all_products_device_distribution','exam_distribution'];
                    product_exam_distribution_api_called = true;
                    fetchAndRenderPieChart(url, days, 'all_products_device_distribution', 'homepage_product_and_exam_distribution_data', card_list, product_exam_distribution_api_called);
                }
            }
        });
    };
    window.addEventListener('scroll',checkCardsInViewport);
}

function fetchAndRenderPieChart(url, days, chart_id, local_storage_key, card_list, flag_var) {
    Pace.ignore(function () {
        card_list.forEach((card)=>{
            toggleLoadAnimation($(`#${card} .canvasWrapper`), 'on');
        });
        $.get(url, function (resp) {
            let resp_data = resp.result.data;
            if (resp_data) {
                dataForPieChart(resp_data, days, chart_id);
                localStorage.setItem(local_storage_key, JSON.stringify({
                    "date_created": new Date(),
                    "lifetime": 180, // 3 hours in minutes
                    "value": resp_data
                }));
                card_list.forEach((card) => {
                    toggleLoadAnimation($(`#${card} .canvasWrapper`), 'off');
                });
            }
        }).fail(function () {
            flag_var = false;
            console.error("API call failed");
        });
    });
}

function dataForPieChart(resp_data, days, type=null) {
    // Prepare dataset for bar-chart, line-chart & pie-charts
    QC_BAR_CHART_DATASET = resp_data['user_passed_qc'];
    updateGlobalPieChartDataset(resp_data, days);
    // Update all homepage elements
    if (type === 'signup_and_payment_distribution') {
        directDrawPieChart('signup_distribution');                                        // Pie-Chart
        directDrawPieChart('payment_distribution');                                       // Pie-Chart
    }
    if (type === 'all_products_device_distribution') {
        directDrawPieChart('exam_distribution');                                          // Pie-Chart
        directDrawPieChart('all_products_device_distribution');                           // Pie-Chart
    };
    Pace.ignore(function() {
        consumedCouponProgressBarData();
    });
}

function getDateFromInterval(interval) {
    function getRequestRequiredDateFieldsFromInterval(moment_date_string) {
        let temp = moment_date_string.replace("T", " ");
        temp = formatDateTimeString(temp);
        return temp.substring(0, temp.length-3) + temp.substring(temp.length-2);
    }
    const from = moment().subtract(2*interval-1, 'days').format();
    const to = moment().format();
    return {
        'from_date': getRequestRequiredDateFieldsFromInterval(from),
        'to_date': getRequestRequiredDateFieldsFromInterval(to)
    }
}

function formatDateTimeString(date_string) {
        const sign = date_string.charAt(19);
        if (sign === '+' || sign === '-') {
            return date_string.substring(0, 19) + ` ${sign}` + date_string.substring(20);
        }
    return date_string;
}

function getLabels(interval, dataset_date=null, dataset_date_interval_gap=null) {
    if (['7', '15', '30'].includes(interval) && !dataset_date_interval_gap) {
        const date_intervals_for_x_axis = {
            '7' : 1,
            '15' : 3,
            '30' : 5,
        }
        const from_date = new Date(moment().subtract(interval - 1, 'days').format());
        const to_date = new Date( moment().format());
        const dates_list = [];
        while (from_date <= to_date) {
            dates_list.push((new Date(from_date)).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }));
            from_date.setDate(from_date.getDate() + date_intervals_for_x_axis[interval]);
        }
        return dates_list;
    }

    dataset_date = new Date(dataset_date)
    if (dataset_date_interval_gap) {
        dataset_date.setDate(dataset_date.getDate() + parseInt(interval));
    }
    let fomatted_date = dataset_date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    return fomatted_date;
}

// USER GRAPH CHART
function setUserGraphChart(interval, graph_id){
    toggleLoadAnimation($(`#${graph_id} .canvasWrapper`), 'on');
    let url = '/wl_admin/analytics/signups?action=get_graph_data';
    let graph_request_ds_obj = {
            'show_overall_graph': true,
            ...getDateFromInterval(parseInt(interval)),
           'date_unit': 'days'
    }
    if (getLocalStorageKeyExpireStatus(`graph_data_${interval}`)) {
        $.post(url, graph_request_ds_obj, function(response) {
            var json_data = response.result.data.data;
            localStorage.setItem(`graph_data_${interval}`, JSON.stringify({
                "date_created": new Date(),
                "lifetime": 180,     // Set life span as 3 hours in minutes.
                "value": json_data
            }));
            updateGraphCharts(interval, graph_id, json_data);
        });
    } else {
        let graph_data = JSON.parse(localStorage.getItem(`graph_data_${interval}`)).value;
        updateGraphCharts(interval, graph_id, graph_data);
    }
}

function updateGraphCharts(interval, graph_id, response_data) {
    $(`#${graph_id} .canvasAreaWrapper`).fadeIn();
    $(`#${graph_id} canvas`).prop({'height': '350px', 'width':'100%'});
    if (graph_id == 'payment_graph') {
        response_data = preparePaymentData(response_data);
    }
    const cutoff_date = new Date(moment().subtract(parseInt(interval), 'days').format());
    let cutoff_index = response_data.findIndex(function(ds) {
        return (new Date(getStandardDate(ds[0]))) >= cutoff_date
    });
    const preceding_dataset = response_data.slice(0, cutoff_index);
    const current_dataset = response_data.slice(cutoff_index);
    if (preceding_dataset.length) {
        preceding_dataset.forEach(element => {element.push(getLabels(interval, dataset_date = element[0], dataset_date_interval_gap = true)); element[0] = getLabels(null, dataset_date = element[0])});
    }

    if (current_dataset.length) {
        current_dataset.map(element => element[0] = getLabels(null, dataset_date = element[0]))
    }
        let datasets_array = [preceding_dataset, current_dataset];
    let labels = getLabels(interval);
    prepareGraphChart(labels, datasets_array, interval, graph_id);
    let preceding_value = 0;
    let current_value = 0;
    preceding_dataset.forEach((element) => {
        preceding_value += element[1];
    });
    current_dataset.forEach((element) => {
        current_value += element[1];
    });
    let diff = current_value - preceding_value;
    current_value = current_value.toLocaleString("en-IN");
    let currency_symbol = ''
    if (graph_id == 'payment_graph') {
        currency_symbol = '₹';
        let features_cookie_value =  getCookies();
        if (features_cookie_value && 'currency_symbol' in features_cookie_value) {
            currency_symbol  = features_cookie_value['currency_symbol'];
        }
    }
    let difference_holder_ids = {
        'user_graph' : 'user_difference',
        'payment_graph' : 'payment_difference'
    };
    if (diff !== 0) {
        if (preceding_value > 0) {
            let difference_html =  `<span style="color : ${diff > 0 ? 'green' : 'red'};"> (${diff > 0 ? '+' : ''}${((diff/preceding_value)*100).toFixed(2)}% ${diff > 0 ? '<i class="fa fa-arrow-up"></i>' : '<i class="fa fa-arrow-down"></i>'})</span>`;
            $(`#${difference_holder_ids[graph_id]}`).html(`${currency_symbol ? currency_symbol : ''}${current_value} <span style="font-size:10px">${difference_html}</span>`);
        } else if (preceding_value === 0) {
            $(`#${difference_holder_ids[graph_id]}`).html(`${currency_symbol ? currency_symbol : ''} ${current_value} <span style="color:green; font-size:10px">(- <i class="fa fa-arrow-up"></i>)</span>`);
        }
    } else {
        $(`#${difference_holder_ids[graph_id]}`).html(`${currency_symbol ? currency_symbol : ''} ${current_value} <span style="font-size:10px">(0%)</span>`);
    }
    toggleLoadAnimation($(`#${graph_id} .canvasWrapper`), 'off');
    // Update the max-height of the Recent Update card to match the height of the Dashboards element, but apply this change only for web screens.
    let viewportWidth = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;
    if (viewportWidth > 768) {
        updateNotificationHeight();
    }
}

function prepareGraphChart(labels, datasets_array, interval, graph_id) {
        if (GRAPH_INSTANCES_OBJ[graph_id]) {
        GRAPH_INSTANCES_OBJ[graph_id].destroy();
    }

    let chart_line_border_color = {
        'user_graph' : 'rgb(54, 162, 235)',
        'payment_graph' : 'rgb(0, 102, 102)',
    }

    GRAPH_INSTANCES_OBJ[graph_id] = new Chart($(`#${graph_id} canvas`), {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
            {
              label: `Last ${interval} days`,
              data: datasets_array[1].map(element => ({'x' : element[0], 'y' : element[1]})),
              fill: false,
              borderWidth : 2,
              borderColor: chart_line_border_color[graph_id],
            },
            {
              label: 'Preceding Period',
              data: datasets_array[0].map(element => ({'x' : element[2], 'y' : element[1]})),
              fill: false,
              borderWidth : 2,
              borderColor: chart_line_border_color[graph_id],
              borderDash: [5,5],
            }
          ]
      },
      options : {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: 'MMM D',
                        unit: 'day',
                    },
                    ticks: {
                       autoSkip: true,
                       autoSkipPadding: 90,
                       maxRotation: 0
                   }
                 }],
            },
            tooltips : {
                callbacks: {
                    title : function (context) {
                        context.forEach(element => {
                            if (element.datasetIndex == 1) {
                                element.xLabel = datasets_array[0][element.index][0]
                                element['current_label'] = datasets_array[0][element.index][2]
                            }
                        })
                        return context[0].datasetIndex == 1 ?  `${context[0].xLabel} vs ${context[0].current_label}` : `${context[0].xLabel}`;
                    },
                    label : function (context) {
                        let label = '';
                        if (graph_id == 'payment_graph') {
                            label = `Total amount: ${context.yLabel}`;
                        } else {
                             label = `Total no. of users: ${context.yLabel}`;
                        }
                        return label;
                    }
                },
            }
        }
    });
}

function toggleLoadAnimation(container_node, state) {
    /*  Add remove loading animation on the given "container_node" */
    let cn = $(container_node);
    if (state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function () {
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

function loadGraphCharts(response_data) {
    let graph_ids_array = ['payment_graph', 'user_graph'];
    graph_ids_array.forEach(graph_id => {
        toggleLoadAnimation($(`#${graph_id} .canvasWrapper`), 'on');
        if (graph_id == 'payment_graph') {
            updateGraphCharts('7', graph_id, response_data.product_wise_sales_data.data);
        } else if (graph_id == 'user_graph') {
            setUserGraphChart('7', graph_id);
        }
    });
}

function setPaymentChart(graph_id) {
    toggleLoadAnimation($(`#${graph_id} .canvasWrapper`), 'on');
    let interval = $('#payment_graph_time_interval').val();
    interval =  interval ? interval : '7';
    var url = `/wl_admin?action=get_first_load_data&sub_action=get_product_wise_graph_data&days=${interval}`;
    $.get(url, function(response) {
        var response_data = response.result.data;
        let product_wise_sales_data = response_data.product_wise_sales_data
        if (Object.keys(product_wise_sales_data.data).length !== 0) {
            updateGraphCharts(interval, graph_id, product_wise_sales_data.data);
        } else {
            toggleLoadAnimation($(`#${graph_id} .canvasWrapper`), 'off');
        }
    });
}

function preparePaymentData(product_wise_sales_data) {
    let product = $('#payment_graph_product_category').val();
    product = product ? product : '0';
    let new_data_set = []
    product_wise_sales_data.forEach(element => {
        let total_amount = 0;
        if (product === '0') {
            total_amount += element[1] + element[4] + element[5] + element[6] + element[2] + element[3] + element[7];
        } else if (product === '1') {
            total_amount += element[1];
        } else if (product === '2') {
            total_amount +=  element[4];
        } else if (product === '3') {
            total_amount += element[5];
        } else if (product === '4') {
            total_amount += element[6];
        } else if (product === '5') {
            total_amount += element[2];
        } else if (product === '6') {
            total_amount += element[3];
        } else if (product === '7') {
            total_amount += element[7];
        }
        new_data_set.push([element[0], total_amount]);
    });
    return new_data_set;
}

//############################################## L2 USER TEST ATTEMPTED LINE CHART #################################################

function updateGlobalLineChartDataset(api_response) {
    function pushDataInMultiLineDataset(index, data, label, total_value) {
        if(!data.length) return;
        MULTI_LINE_CHART_DS['data'][index].push({
            label: getNiceName(label),
            data: data,
            fill: false,
            borderWidth: 2,
            pointRadius: 2,
            pointHoverRadius: 2,
            total_value: total_value,
        });
    }

    function createDatasetOfUniqueLabels(dataset) {
        // Dataset may contain L2 exams of same name but they belongs to different L1 exam. That's why it gets necessary to make
        // each L2 exam name unique by appending L1 exam name next to it enclosed in brackets, for e.g., L2_exam (L1_exam)
        var label_cnt_ds = {};
        $.each(dataset, function(_, node) {
            if(!(node[1] in label_cnt_ds)) {
                label_cnt_ds[node[1]] = [];
            }
            if($.inArray(node[0], label_cnt_ds[node[1]]) == -1) {
                // Know how many L1 exam are there for the same L2 exam name
                label_cnt_ds[node[1]].push(node[0]);
            }
        });
        // Create a dataset for unique label of structure, similar to [ [new_unique_label, date, count] ]
        var unique_label_dataset = [];
        $.each(dataset, function(_, node) {
            var new_label = node[1];
            if(label_cnt_ds[node[1]].length > 1) {
                // If there is more than one L1 exam for a specific L2 exam then add L1 exam name next to L2 exam name
                new_label += ` (${node[0]})`;
            }
            unique_label_dataset.push([new_label, node[2], node[3]]);
        });
        return unique_label_dataset;
    }

    // process data of api_response to replace duplicate L2 exam by unique name
    api_response['data']['data'] = createDatasetOfUniqueLabels(api_response['data']['data']);
    var unit = api_response['data']['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);
    var dataset_clubbed_by_exam = {}, total_dataset = {}, total_count = 0;
    $.each(api_response['data']['data'], function(_, node) {
        if(!(node[0] in dataset_clubbed_by_exam)) {
            dataset_clubbed_by_exam[node[0]] = [];
        }
        if(!(node[1] in total_dataset)) {
            total_dataset[node[1]] = 0;
        }
        dataset_clubbed_by_exam[node[0]].push([node[1], node[2]]);
        total_dataset[node[1]] += node[2];
        total_count += node[2];
    });
    /* Generate multi line chartjs data-structure */
    MULTI_LINE_CHART_DS = {
        'data': {
            0: [],                   // Store separate dataset for each app
            1: [],                   // Store dataset for "total_test_attempted" line series
        },
        'unit': unit,
        'date_format': date_format,
        'total_count': total_count,
    };
    $.each(dataset_clubbed_by_exam, function(exam_name, node) {
        var total_value = 0, data = [];
        $.each(node, function (_, value) {
            data.push({ x: value[0], y: value[1] });
            total_value += value[1];
        });
        // Push to multi-line chartjs DS
        pushDataInMultiLineDataset(0, data, exam_name, total_value);
    });

    var data = [];
    $.each(total_dataset, function(date, value) {
        data.push({ x: date, y: value });
    });
    pushDataInMultiLineDataset(1, data, 'Total Test Attempted', total_count);
    // Update last_update_date
    updateLastUpdateDate('user_test_attempted', api_response['last_update_date'])

    // sort line series by total signup value. It will help to draw legends with some sense of ordering
    MULTI_LINE_CHART_DS['data'][0].sort(function(a, b) {
        return b.total_value - a.total_value;
    });
}

function drawExamAnalyticsLineGraph(card_id, show_trend_graph = false) {
    // Showing graph initially makes the graph animation visible
    $(`#${card_id}`).fadeTo(500, 1);
    // Get dataset index for which the line chart should be drawn.
    var dataset_index = show_trend_graph ? 0: 1;

    if(MULTI_LINE_CHART_INSTANCE != null) {
        MULTI_LINE_CHART_INSTANCE.destroy();
    }

    if(!MULTI_LINE_CHART_DS['data'] || (MULTI_LINE_CHART_DS['data'] && !MULTI_LINE_CHART_DS['data'][dataset_index].length)) {
        $(`#${card_id} .canvasAreaWrapper`).hide();
        $(`#${card_id} .chart-legend`).hide();
        $(`#${card_id} .no_data`).fadeIn(500);
        return;
    }

    $(`#${card_id} .canvasAreaWrapper`).fadeIn(500);     // Show Canvas
    $(`#${card_id} .no_data`).hide();                    // Hide no-data message
    $(`#${card_id} .chart-legend`).css('height', "");    // Reset Height of legend div
    $(`#${card_id} .chart-legend`).fadeIn(500)           // Show legend div

    MULTI_LINE_CHART_INSTANCE = new Chart($(`#${card_id} canvas`), {
        responsive: true,
        type: 'line',
        data: {
            datasets: MULTI_LINE_CHART_DS['data'][dataset_index],
        },
        options: {
            scales: {
                xAxes: [{
                    type: 'time',
                    distribution: 'series',
                    time: {
                        tooltipFormat: MULTI_LINE_CHART_DS['date_format'],
                        unit: MULTI_LINE_CHART_DS['unit'],
                    },
                    ticks: {
                        autoSkip: true,
                        autoSkipPadding: 90,
                        maxRotation: 0           // We don't trust chart.js for this
                    }
                }],
            },
            tooltips: {
                // If true, the tooltip mode applies only when the mouse position intersects with an element. If false, the mode will be applied at all times.
                intersect: false,
            },
            legend: {
                display: false,
            },
            legendCallback: function(chart) {
                var text = [];
                if(chart.legend.legendItems.length > 15) {
                    $(`#${card_id} .chart-legend`).css('height', "85px");
                }
                $(chart.legend.legendItems).each(function(index, legend) {
                    text.push(`<div class="legend-${index}" style="padding:0 5px;display:inline-block;" onclick="toggleLineShow(${index})">`);
                    text.push('<span style="background-color:' + legend.strokeStyle + ';"></span>');
                    text.push(legend.text);
                    text.push("</div> ");
                });
                return text.join("");
            },
            hover: {
                animationDuration: 0,           // duration of animations when hovering an item
            },
            animation: {
                duration: 0,                    // general animation time
            },
            plugins: {
                colorschemes: {
                  scheme: 'tableau.Classic10',
                }
            },
            maintainAspectRatio: false,         // We set the height & width explicitly to achieve a consistent, non-cluttered look. So no need for this parameter.
        }
    });
    $(`#${card_id} .chart-legend`).html(MULTI_LINE_CHART_INSTANCE.generateLegend());    // Update legend
}

function toggleLineShow(dataset_index) {
    var meta = MULTI_LINE_CHART_INSTANCE.getDatasetMeta(dataset_index);
    meta.hidden = meta.hidden === null? !MULTI_LINE_CHART_INSTANCE.data.datasets[dataset_index].hidden : null;
    MULTI_LINE_CHART_INSTANCE.update();
    $(`.legend-${dataset_index}`).toggleClass('strike-through-text');
}

//######################################################################################################################################

//################################################### PAYMENT VS SIGNUP AND QC PERCENTAGE BAR CHART $#####################################################
// Prepare dataset for QC bar chart
function roundDecimals(x) { return Number(Math.round(x+'e2')+'e-2'); }    // Function to round decimal values
function createQcDatasetWithLabel(dataset) {
    let l2_qc_ds = {}
    $.each(dataset, function(_, node) {
        if (node[1] == null) return;
        if (!(node[1] in l2_qc_ds)) {
            l2_qc_ds[node[1]] = new Set();
        }
        l2_qc_ds[node[1]].add(node[0]);
    });

    let final_dataset = [];
    $.each(dataset, function(_, node) {
        let unique_label = node[1];
        if (l2_qc_ds[node[1]].size > 1) {
            unique_label += ` (${node[0]})`;
        }
        final_dataset.push([unique_label, roundDecimals((node[2]/node[3]) * 100)])
    });
    return final_dataset;
}

//########################################################## PIE CHART #####################################################################

function updateGlobalPieChartDataset(api_response, days, selected_product = null) {
    /* This is one of the most crucial function that aggregates all the child functions used to generate PieChart DS for various situations */

    function prepareFreeTestPieChartDS(data) {
       function generateSortedPieChartDS(dataset) {
            /*
            Based on standard DS this function creates a chartJS consumable dataset.
            The input standatd DS is of the following format: {label_1: count_1, label_2: count_2, ... }
            Ex. Input standrad DS generated by function "prepareDevicePieChartDS()"
            */
            var sortable = [], total_value = 0;
            $.each(dataset, function(key, value) {
                sortable.push([key, value]);
                total_value += value;
            })
            sortable = sortable.sort(function(a, b) {
                return b[1] - a[1];
            });
            // re-organize into form structure consumable by chart.js
            var pie_chart_ds = {
                'data_names': [],
                'data_values': [],
            };
            $.each(sortable, function(_, data) {
                pie_chart_ds['data_names'].push(data[0]);
                pie_chart_ds['data_values'].push(parseFloat(((data[1] / total_value) * 100).toFixed(2)));
            });
            return pie_chart_ds;
        }

        var data_grouped_by_platform = {};
        var data_grouped_by_exam = {};
        var total = 0;
        $.each(data, function(_, node) {
            var platform = node[1].trim();
            if(platform == UNKNOWN_DEVICE) return;
            platform = getNiceName(platform);

            if(!(platform in data_grouped_by_platform)) {
                data_grouped_by_platform[platform] = 0;
                data_grouped_by_exam[platform] = {};
            }
            data_grouped_by_platform[platform] += node[2];
            total += node[2];
            if(!(node[0] in data_grouped_by_exam[platform])) {
                data_grouped_by_exam[platform][node[0]] = 0;
            }
            data_grouped_by_exam[platform][node[0]] += node[2];
        });
        $.each(data_grouped_by_exam, function(platform, node) {
            data_grouped_by_exam[platform] = generateSortedPieChartDS(node, data_grouped_by_platform[platform]);
        });
        var final_device_dist = {
            'data_grouped_by_platform': generateSortedPieChartDS(data_grouped_by_platform, total),
            'data_grouped_by_l2': data_grouped_by_exam
        };
        return final_device_dist;
    }

    function prepareDevicePieChartDS(data) {
        /*
        The dataset created by this function has the adavantage of generating 2 pie charts that can be connected with each other.
        The first dataset can be created by "device_dist". And for each of the key in it, we have another DS "device_label_dist"
        which even stores more detail of that device type. And both of them are stored in a way that it can be directly passed to function drawPieChart()

        It has following steps:
            1. Decide whether to consider empty devices
                If any known device is found then unknown devices will not be displayed on pie chart.
                This is just a backward support for datasets that didn't have any device data
            2. Group data by devices
            3. Group data by more finer details of labels associated with each of the devices in previous step
        */

       function createDatasetOfUniqueLabels(dataset) {
            // Dataset may contain L2 exams of same name (if there is any L3 app). That's why it gets necessary to make each L2 exam name unique by appending package_name next to it enclosed in
            // brackets, for e.g., L2_exam (package_name). Also if L2_name does not exist (for main app) then we will show only package_name
            let label_cnt_ds = {};
            $.each(dataset, function(_, node) {
                if(node[2] == null) {
                    return;
                }
                if(!(node[2] in label_cnt_ds)) {
                    label_cnt_ds[node[2]] = new Set();
                }
                label_cnt_ds[node[2]].add(node[1]);
            });
            // Create a dataset for unique label of structure, similar to [ [xda_device, new_unique_label, count, app_package_name] ]
            let unique_label_dataset = [];
            $.each(dataset, function(_, node) {
                if(node[2] == null) {
                    if ($('select[name="payment_graph_type"]').val() == 'amount') {
                        unique_label_dataset.push([node[0], node[1], node[3], node[1], node[4]]);
                    } else {
                        unique_label_dataset.push([node[0], node[1], node[3], node[1]]);
                    }
                    return;
                }
                let new_label = node[2];
                if(label_cnt_ds[node[2]].size > 1) {
                    // If there is more than one L1 exam for a specific L2 exam then add L1 exam name next to L2 exam name
                    new_label += ` (${node[1]})`;
                }
                if ($('select[name="payment_graph_type"]').val() == 'amount') {
                    unique_label_dataset.push([node[0], new_label, node[3], node[1], node[4]]);
                } else {
                    unique_label_dataset.push([node[0], new_label, node[3], node[1]]);
                }
            });
            return unique_label_dataset;
        }

        function generateSortedDevcePieChartDS(dataset) {
            let sortable = [], total_value = 0;
            $.each(dataset, function(key, value) {
                sortable.push([key, value]);
                total_value += value;
            })
            sortable = sortable.sort(function(a, b) {
                return b[1] - a[1];
            });
            // re-organize into form structure consumable by chart.js
            let pie_chart_ds = {
                'data_names': [],
                'data_values': [],
            };
            $.each(sortable, function(_, data) {
                pie_chart_ds['data_names'].push(data[0]);
                pie_chart_ds['data_values'].push(parseFloat(((data[1] / total_value) * 100).toFixed(2)));
            });
            return pie_chart_ds;
        }

        function generateSortedLabelPieChartDS(dataset) {
            let sortable = [], total_value = 0;
            $.each(dataset, function(key, node) {
                if (node.hasOwnProperty('count')) {
                    sortable.push([key, node['package'], node['value'], node['count']]);
                } else {
                    sortable.push([key, node['package'], node['value']]);
                }
                total_value += node['value'];
            })
            sortable = sortable.sort(function(a, b) {
                return b[2] - a[2];
            });
            // re-organize into form structure consumable by chart.js
            let pie_chart_ds = {
                'data_names': [],
                'data_values': [],
                'packages': [],
            };
            let download_report = []
            $.each(sortable, function(_, data) {
                pie_chart_ds['data_names'].push(data[0]);
                let percentage_vlaue = parseFloat(((data[2] / total_value) * 100).toFixed(2))
                pie_chart_ds['data_values'].push(percentage_vlaue);
                pie_chart_ds['packages'].push(data[1]);
                download_report.push(data.length==4 ? [data[0], percentage_vlaue, data[2], data[3]] : [data[0], percentage_vlaue, data[2]])

            });
            let pie_chart_and_download_ds = {
                'pie_chart_ds': pie_chart_ds,
                'download_report' : download_report
            };
            return pie_chart_and_download_ds;
        }

        data = createDatasetOfUniqueLabels(data);
        var data_grouped_by_device = {};
        var data_grouped_by_label = {};
        var dont_consider_unknown_device = false;

        $.each(data, function (_, node) {
            if(node[0] != UNKNOWN_DEVICE) {
                dont_consider_unknown_device = true;
                return false;
            }
        });
        $.each(data, function (_, node) {
            var device = node[0];
            // Device label grouping
            if(device.trim() == UNKNOWN_DEVICE) {
                // EMpty device cases are delat here
                if(dont_consider_unknown_device) {
                    // Don't entertain these cases when there are devices with names
                    // Empty device names are not entertained becuase they are coming from time when device capturing ws not enabled
                    return;
                } else {
                    // In these we entertain the empty data because it was concluded there are no devices with a non-empty name.
                    device = "Unknown Device";
                }
            }
            device = getNiceName(device);
            if(!(device in data_grouped_by_device)) {
                data_grouped_by_device[device] = 0;
            }
            data_grouped_by_device[device] += node[2];
            // device package cannot be empty, if not given there will be '-'. Ignore all these packages  
            if(node[1] == null || node[1] == '-') {
                return;
            }
            var android_package = node[1];
            // Device label grouping
            if(!(device in data_grouped_by_label)) {
                data_grouped_by_label[device] = {};
            }
            if(!(android_package in data_grouped_by_label[device])) {
                if (node.length == 5) {
                    data_grouped_by_label[device][android_package] = {
                        'package': node[3],
                        'value': 0,
                        'count': node[4]
                    };
                } else {
                    data_grouped_by_label[device][android_package] = {
                        'package': node[3],
                        'value': 0,
                    };
                }
            }
            data_grouped_by_label[device][android_package]['value'] += node[2];
        });
        // Convert the aggregated data in chart.js pie chart consumable format
        var final_device_dist = {
            'device_dist': {},
            'device_label_dist': {}
        };
        let download_data = null;
        final_device_dist['device_dist'] = generateSortedDevcePieChartDS(data_grouped_by_device);
        $.each(data_grouped_by_label, function(device, node) {
            let data = generateSortedLabelPieChartDS(node);
            final_device_dist['device_label_dist'][device] = data['pie_chart_ds'];
            download_data = data['download_report']
        });
        return {'final_device_dist': final_device_dist, 'download_data': download_data};
    }


    function prepareExamPieChartDS(data) {
        let total_value = 0;
        $.each(data, function(_, node) {
            total_value += node[1];
        });
        data = data.sort(function(a, b) {
            return b[1] - a[1];
        });
        // re-organize into form structure consumable by chart.js
        let pie_chart_ds = {
            'data_names': [],
            'data_values': [],
        };
        $.each(data, function(_, data) {
            pie_chart_ds['data_names'].push(data[0]);
            pie_chart_ds['data_values'].push(parseFloat(((data[1] / total_value) * 100).toFixed(2)));
        });
        return pie_chart_ds;
    }

    /*
    The keys presence is checked in API response befoe updating the global dataset because this function "updateGlobalPieChartDataset()" can also be called by individual cards after time duration change.
    In such cases data is retrieved only for those cards only and other keys are empty. Hence it prevents un-necessary over-writes.
    */

    // Exam Dataset
    if(api_response['exam_distribution'] != null) {
        PIE_CHART_DATASETS['exam_distribution'] = prepareExamPieChartDS(api_response['exam_distribution']);
    }

    // Signup Dataset
    if(api_response['signup_distribution'] != null) {
        let data = prepareDevicePieChartDS(api_response['signup_distribution']);
        PIE_CHART_DATASETS['signup_distribution'] = data['final_device_dist'];
        PIE_CHART_DATASETS['signup_download_data'] = data['download_data'];
    }

    // Payment Dataset
    if(api_response['payment_distribution'] != null) {
        let data = prepareDevicePieChartDS(api_response['payment_distribution']);;
        PIE_CHART_DATASETS['payment_distribution'] = data['final_device_dist'];
        PIE_CHART_DATASETS['payment_download_data'] = data['download_data'];
    }

    if (!selected_product) {
        // all Free products Dataset
        $('#prdouct_list option').each(function () {
            // Used to select the product option which have API data response
            if ($(this).val() in api_response) {
                $(this).prop('selected', true);         // Select product option if data is available in api response
                selected_product = $(this).val();
                return false;
            }
        });
    }
    if(selected_product in api_response && api_response[selected_product] != null) {
        PIE_CHART_DATASETS['all_products_device_distribution'] = prepareFreeTestPieChartDS(api_response[selected_product]['data']);
        // Update last_update_date
        updateLastUpdateDate('all_products_device_distribution', api_response[selected_product]['last_update_date']);
    } else {
        PIE_CHART_DATASETS['all_products_device_distribution'] = {};
    }
    PIE_CHART_DATASETS['current_days'] = days;
}

function directDrawPieChart(card_id) {
    chart_class_name = `chart_level_0`;
    var canvas_wrapper_node = $(`#${card_id} .${chart_class_name}`);
    if(card_id == 'exam_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id], canvas_wrapper_node);
    } else if(card_id == 'signup_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id]['device_dist'], canvas_wrapper_node, true);
    } else if(card_id == 'payment_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id]['device_dist'], canvas_wrapper_node, true);
    } else if(card_id == 'all_products_device_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id]['data_grouped_by_platform'], canvas_wrapper_node, true);
    }
}

function clickEventDrawPieChart(evt, el, chart_level=0, curr_label=null, toggle=true) {
    /*
    This function draws the next graph in succession and toggles the state of existing graphs.
    In certain situation like autmatoed updating the graph, we might need to call it automatically. In suce cases, we
    exclusively pass "curr_label".

    Also we have the argument "toggle" for cases when we update the current chart, while updating others in background.
    This happens for cases when we are in the inner levels, and clickEventDrawPieChart() is explicitly called from "UpdatePieChart()"
    */
    if(!curr_label) {
        // If current click label is not exclusively passed, obtain it from the click event
        var activePoints = $(el).data('graph').getElementsAtEvent(evt);
        if(activePoints.length) {
            var curr_label = $(el).data('graph').data.labels[activePoints[0]["_index"]];
        }
    }

    if(curr_label) {
        var hover=false;
        // ###########################################################
        var card_id = $(el).parents('.card').attr('id');                            // Get current card_id
        PIE_CHART_CLICK_STATE_LABEL[card_id][chart_level] = curr_label;             // Save the current selection label for later use
        // ###########################################################
        if(card_id == 'free_tests_attempted_distribution') {
            if(chart_level == 0) {
                dataset = PIE_CHART_DATASETS[card_id]['data_grouped_by_l2'][curr_label];
            }
        } else {
            dataset = PIE_CHART_DATASETS[card_id]['device_label_dist'][curr_label];
        }
        var next_chart_node = $(`#${card_id} .chart_level_${chart_level+1}`);
        if(toggle) {
            // Toggle Charts and Back Arrows. We might want to skip this step when label is exclusively passed and
            // we want to updatet the current grap only in a visible manner, while updating others in the background
            var curr_arrow_node = $(`#${card_id} .arrow_level_${chart_level}`);
            var next_arrow_node = $(`#${card_id} .arrow_level_${chart_level+1}`);
            toggleNodes(curr_arrow_node, next_arrow_node);                          // Make current level arrow invisible, and next visible
            toggleNodes($(el).parent(), next_chart_node);                           // Hide current Pie-chart wrapper, and make the next one 
            $(`#${card_id}_download_csv_btn`).css('display', 'inline-block');
        }
        // Draw pie charts
        drawPieChart(dataset, next_chart_node, hover);                              // Draw next pie chart, as it gets destroyed
    }
}

function backArrowClick(object, level=1) {
    var card_id = $(object).parents('.card').attr('id');
    var curr_arrow_node = $(`#${card_id} .arrow_level_${level}`);
    var prev_arrow_node = $(`#${card_id} .arrow_level_${level-1}`);
    var curr_chart_node = $(`#${card_id} .chart_level_${level}`);
    var prev_chart_node = $(`#${card_id} .chart_level_${level-1}`);
    toggleNodes(curr_chart_node, prev_arrow_node);                                  // Toggle arrow display
    toggleNodes(curr_arrow_node, prev_chart_node);                                  // Toggle pie-chart display
    // Destroy the inner pie-chart to clean memory
    var curr_graph_el = curr_chart_node.find('canvas').data('graph');
    if(curr_graph_el) {
        curr_graph_el.destroy();        // Destroy graph if exist
    }
    // Delete saved state of pie chart
    delete PIE_CHART_CLICK_STATE_LABEL[card_id][level-1];
    $(`#${card_id}_download_csv_btn`).css('display', 'none');
}

function updatePieChart(el, selected_product = null) {
    /* Function to update pie chart based on the days change */
    var card_id = $(el).parents('.card').attr('id');                                // Get current card_id
    var chart_level = Object.keys(PIE_CHART_CLICK_STATE_LABEL[card_id]).length;     // Get current level of pie chart
    var selected_dropdown_days = $(`#${card_id} .time_interval`)[0].value;          // Get day value selected in dropdown
    var extra_args = "";
    if(card_id == 'payment_distribution') {
        var payment_graph_type = $('select[name="payment_graph_type"]').val();
        extra_args = `payment_graph_type=${payment_graph_type}`;
    }
    var url = `/wl_admin?action=${selected_product ? selected_product : card_id}&days=${selected_dropdown_days}${extra_args ? `&${extra_args}` : ''}`;
    $.get(url, function (resp) {
        var resp_data = resp.result.data;
        updateGlobalPieChartDataset(resp_data, selected_dropdown_days, selected_product);
        // Redraw all graphs in the card
        var curr_level = chart_level;
        for(; curr_level >=0; curr_level--) {
            if(curr_level == 0) {
                directDrawPieChart(card_id);
            } else {
                // We need to get the canvas object to properly call the function "clickEventDrawPieChart()"
                var prev_label = PIE_CHART_CLICK_STATE_LABEL[card_id][curr_level-1];
                var prev_canvas = $(`#${card_id} .chart_level_${curr_level-1}`);
                clickEventDrawPieChart(null, prev_canvas, curr_level-1, prev_label, toggle=false);
            }
        }
    });
}

function drawPieChart(dataset, canvas_wrapper_node, pointer_on_hover=false) {
        var canvas_node = canvas_wrapper_node.find('canvas')
    // Destroy existing chart of already exists
    if(canvas_node.data('graph')) {
        canvas_node.data('graph').destroy();
    }
    // Funtion to draw pie chart on Canvas
    if (dataset != undefined && dataset.data_values.length) {
        var drawPieChart = new Chart(canvas_node, {
            type: 'pie',
            animationEnabled: true,
            data: {
                datasets: [{
                    data: dataset.data_values,
                    backgroundColor: dataset.bg_colors,
                }],
                labels: dataset.data_names,
                packages: dataset.packages
            },
            options: {
                tooltips: {
                   callbacks: {
                       label: function(tooltipItem, data) {
                           return data.labels[tooltipItem.index] + ": " +data.datasets[0].data[tooltipItem.index] + "%";
                       },
                   },
                },
                responsive: true,
                legend: {
                    display: false,
                },
                legendCallback: function(chart) {
                    var text = [];
                    if(chart.legend.legendItems.length > 10) {
                        canvas_wrapper_node.find('div').css('height', "80px");
                    }
                    $(chart.legend.legendItems).each(function(index, legend) {
                        text.push(`<div style="padding:0 5px;display:inline-block;">`);
                        text.push('<span style="background-color:' + legend.fillStyle + ';"></span>');
                        text.push(legend.text);
                        text.push("</div> ");
                    });
                    return text.join("");
                },
                hover: {
                    onHover: function(e, el) {
                        if(pointer_on_hover) canvas_node.css("cursor", el[0] ? "pointer" : "default");
                    }
                },
                plugins: {
                    colorschemes: {
                        scheme: 'tableau.Classic10',
                    }
                }
            }
        });
        if(canvas_wrapper_node.parent().find('.no_data').is(':visible')) {
            // Only make the graph visible when it was hidden out due to absence of data.
            // Because a graph may also be in hidden state when user choose to enter inside it
            canvas_wrapper_node.parent().find('.no_data').hide();
            canvas_wrapper_node.fadeIn();
        }
        canvas_wrapper_node.find('div').html(drawPieChart.generateLegend());    // Update legend
        canvas_node.data('graph', drawPieChart);                                // Draw chart
    } else {
        var chart_element = canvas_wrapper_node.parents('.card');
        if(chart_element.find('.arrow_level_1').is(':visible')) {
            chart_element.find('.arrow_level_1').trigger('click');
        } else {
            canvas_wrapper_node.fadeOut(400, function() {
                chart_element.find('.no_data').fadeIn();                        // Show no-data message
            });
        }
    }
}

function setAllProductsDisributionPieChart() {
    let element = $('#time_interval_for_prod_dist');
    let selected_product = $('#prdouct_list').val();
    updatePieChart(element, selected_product);
}

// ####################### UTILITY FUNCTIONS ##################################


function redirectToAnalyticsPage(evt, el, package=true) {
    // This function will redirect to student/payment analytics page with query arguments device and days.
    var id = $(el).parents('.card').attr('id'); 
    var canvas_wrapper_class = $(el).parent()[0].className; 
    var no_of_days = $(`#${id} .time_interval`).val();
    var activePoints = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').getElementsAtEvent(evt);

    if(activePoints.length) {
        let primary_device = PIE_CHART_CLICK_STATE_LABEL[id][0].trim().toLowerCase();
        let clickedElementindex = activePoints[0]["_index"];
        if(package) {
            let app_package = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').data.packages[clickedElementindex];
            app_package = app_package.split('.')[2];
            window.location = `${CARD_ID_URL_MAP[id]}?primary_device=${primary_device}&device=${app_package}&days=${no_of_days}`;
        } else {
            let exam_name = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').data.labels[clickedElementindex];
            exam_name = encodeURIComponent(exam_name);
            window.location = `${CARD_ID_URL_MAP[id]}?primary_device=${primary_device}&exam=${exam_name}&days=${no_of_days}`;
        }
    }
}

function toggleNodes(curr_wrapper_node, next_wrapper_node) {
    /* Handy function to hide the current passed node, and show the next node */
    curr_wrapper_node.hide();
    next_wrapper_node.fadeIn();
}

function downloadReport(id=null) {
    if (id) {
        let download_data = PIE_CHART_DATASETS[id + '_download_data']
        let filename = `${id}_report_(${PIE_CHART_DATASETS['current_days']} days).csv`;
        let csvData = null;
        if (id == 'payment' && $('select[name="payment_graph_type"]').val() == 'amount') {
            let csvColumnNames = 'Exam Name,amount,Percentage,user_count\n';
            csvData = csvColumnNames;
            $.each(download_data, function(_, value) {
                csvData += `"${value[0]}","${value[2]}","${value[1]}","${value[3]}"\n` 
            });
        } else {
            let csvColumnNames = 'Exam Name,User Count,Percentage\n';
            csvData = csvColumnNames;
            $.each(download_data, function(_, value) {
                csvData += `"${value[0]}","${value[2]}","${value[1]}"\n` 
            });
        }
        // Check if the element is already in DOM
        if (!document.getElementById("csvHiddenLink")) {
            $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
        }
        var hiddenElement = document.getElementById("csvHiddenLink");
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvData);           // Add the string formated payment data into the href in encoded URI format
        hiddenElement.target = '_blank';
        hiddenElement.download = filename;                                                  // File name
        hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV fil
    } else {
        generateAlert(false, "Data not available")
    }
}
function updateDaysDropdown() {
    // The data for the free_test_attempted graphs will be fetched according to the "no of days" mentioned here.
    // Any change in "no of days" here, will require an update in logic of "autoUpdatePortalCachedData.py"
    var html = `
        <option value="0"> Today </option>
        <option value="1"> Yesterday </option>
        <option value="3"> 3 Days </option>
        <option value="7"> 1 Week </option>
        <option value="14"> 2 Weeks </option>
        <option value="30"> 1 Month </option>
        <option value="60"> 2 Months </option>
        <option value="90"> 3 Months </option>
        <option value="180"> 6 Months </option>
        <option value="365"> 1 Year </option>
    `;
    $('.time_interval').html(html);

    // Remove Today from days dropdown for "free_test_attempted graph" graph because data for "today" for these two graph cannot be fetched directly due to higher response time.
    $('#free_tests_attempted_distribution .time_interval option[value="0"]').remove();
}

function updateNoActivityHTML() {
    var html = `
        <div class="text-center">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">No Activity</div>
        </div>`;
    $('.no_data').html(html);
}

/* Initial function for static color generation
function getRandomColorHex1(name) {
    var hex = "",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += name.charCodeAt(i - 1);
    }
    return color;
}
*/

function sessionStorageDataCheckAndRestore() {
    var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
    if (sessionStorage.getItem(SESSION_STORE_KEY_NAME)) {
        var sess_json = JSON.parse(sessionStorage.getItem(SESSION_STORE_KEY_NAME));
        var time_gap = (new Date().getTime() - sess_json.DUMP_TIME) / 1000;
        if (time_gap < sess_json.STORE_AGE) {
            $(".egAlertTop strong").html(sess_json.MSG);
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        }
        sessionStorage.removeItem(SESSION_STORE_KEY_NAME);
    }
}

function getNiceName(word) {
    if(word === 'sso')         return 'SSO';                         // Change "sso" to "SSO"
    if(word === 'web_mobile')  return 'Mobile Site';                 // Change "web_mobile" to "Mobile Site"
    if(word === 'web_desktop') return 'Desktop Site';                // Change "web_desktop" to "Desktop Site"
    if(word === 'ios') return 'iOS';                                 // Change "ios" to "iOS"

    // Convert word of format like "abc_def_ghi" to "abc def ghi"
    word = word.split('_').join(' ');
    word = word.replace(/\w\S*/g, function(txt) {
        // Capitalize first letter of each word separated by space
        return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
    });
    return word;
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    var difference_ms = (new Date()).getTime() - date.getTime();
    var combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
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
}

function updateLastUpdateDate(card_id, last_update_date) {
    let convertToTimestamp = (str_date) => new Date(str_date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    last_updated_date = convertToTimestamp(last_update_date);
    let message = `(Last Updated: ${getTimeDifferenceFromCurrentTime(last_updated_date)} ago)`;
    $(`#${card_id} .data_last_fetch`).html(message);
}

function consumedCouponProgressBarData() {
    let url = "/wl_admin/coupons/status?action=get_coupon_status_data";
    let total_consumed_coupons = 0;
    let total_issued_coupons = 0;
    $.get(url, function(resp) {
        let data = resp.result.data.testseries_coupon;
        if (data.length) {
            $.each(data, function(_, row) {
                total_issued_coupons += row[2];
                total_consumed_coupons +=  row[2] - row[3];  
            });
        }
        let consumed_coupons_percentage = Math.round((total_consumed_coupons/total_issued_coupons)*100);
        $('#coupon_status_bar').css('width',`${consumed_coupons_percentage}%`);
        $('#coupon_status_percentage').html(`${consumed_coupons_percentage}%`);
        $('#consumed_coupons_count').html(`${total_consumed_coupons} coupons out of ${total_issued_coupons}`);
        if (consumed_coupons_percentage >= 90) {
            $('#consumed_coupons_progress_bar .card-body .canvasWrapper').append(`<div class="text-center mt-3" id="coupon_purchase_button">
                                                                                       <a href="/wl_admin/coupons/status" class="btn btn-sm btn-primary">
                                                                                          <i class="fa fa-dot-circle-o"></i> <span>Purchase Coupons</span>
                                                                                       </a>
                                                                                  </div>`);
        }
    });
}

function updateNotificationCard(response_data) {
    let contnet_notification_html = '';
    let total_announcement = 0;
    let content_announcement_data = [];
    if (('content_announcement_list' in response_data) || localStorage.getItem('content_announcement_list')) {
        if ('content_announcement_list' in response_data) {
            content_announcement_data = response_data.content_announcement_list;
            localStorage.setItem('content_announcement_list', JSON.stringify({
                "date_created": new Date(),
                "lifetime": 1440,     // Set life span as 24 hours in minutes.
                "value": content_announcement_data
            }));
        } else {
            let content = localStorage.getItem('content_announcement_list');
            content_announcement_data = JSON.parse(content).value;
        }
        content_announcement_data.forEach((element) => {
            contnet_notification_html += `
                <div class="alert alert-primary p-1 mb-2" role="alert">
                    <div class="row">
                        <div class="col-md-12 notification_text">${element[0]}</div>
                    </div>
                    <div class="row text-right">
                        <div class="col-md-12 notification_text font-italic"><small>${element[1]}</small></div>
                    </div> 
                </div>`;
        });
        $('#announcements').html(contnet_notification_html);
        total_announcement += content_announcement_data.length;
    }
    $('#content_updates_btn').find('small').text(` (${content_announcement_data.length})`);
    
    let tech_notification_html = '';
    if ('tech_announcement_list' in response_data) {
        response_data.tech_announcement_list.forEach((element) => {
            let span_element = '';
            if (element[0].split(':')[0].includes('Feature')) {
                span_element = '<span class="badge badge-success">✨ Feature</span>';
            } else if (element[0].split(':')[0].includes('BugFix')) {
                span_element = '<span class="badge badge-warning">Bug Fix</span>';
            }
            tech_notification_html += `
                <div class="alert alert-primary p-1 mb-2" role="alert">
                    <div class="row">
                        <div class="col-md-12 notification_text">${span_element} ${element[0].split(':')[1]}<br></div>
                    </div>
                    <div class="row">
                        <div class="col-md-7 notification_text"><small>by ${element[1]}</small></div>
                        <div class="col-md-5 text-right notification_text font-italic"><small>${element[2]}</small></div>
                    </div> 
                </div>`;
        });
        $('#tech_announcements').html(tech_notification_html);
        total_announcement += response_data.tech_announcement_list.length;
    }
    $('#tech_updates_btn').find('small').text(` (${'tech_announcement_list' in response_data ? response_data.tech_announcement_list.length : 0})`);
    
    if (!('tech_announcement_list' in response_data) && !('content_announcement_list' in response_data)) {
        $('.dropdown-menu').remove();
    }
    if (content_announcement_data.length === 0) {
        $('#tech_updates_btn').click();
    }

    $('.notifier').show();
    $('.no_of_update').text(total_announcement);
}

function showCardData(event, card_id) {
    event.preventDefault();
    $(`#${card_id}`).show();
    if (card_id == 'announcements') {
        $('#tech_svg').attr('fill', '#73818f');
        $('#tech_svg').attr('stroke', '#73818f');
        $('#content_svg').attr('fill', '#ffffff');
        $('#tech_announcements').hide();
        $('#content_updates_btn').addClass('nav_active');
        $('#tech_updates_btn').removeClass('nav_active');
    } else {
        $('#announcements').hide();
        $('#tech_svg').attr('fill', '#ffffff');
        $('#tech_svg').attr('stroke', '#ffffff');
        $('#content_svg').attr('fill', '#73818f');
        $('#tech_updates_btn').addClass('nav_active');
        $('#content_updates_btn').removeClass('nav_active');
    }
}

function setRecentDownAlignment() {
    $('.dropdown-menu').css({'right' : '0', 'left' : 'auto'});
    $('.notifier').attr("aria-expanded", true)
}

document.getElementsByClassName('dropdown-menu')[0].addEventListener('click', function(event) {
    event.stopPropagation();
});

function updateNotificationHeight(){
    // This function adjusts the max-height of the "Recent Update" card based on the page height. 
    // To account for the time it takes for the page layout to stabilize, we use setTimeout to delay the height adjustment, ensuring the card's height is set correctly after all elements are rendered.
        let chatsElementHeight = document.getElementById('charts_and_dashboards').offsetHeight - 98;       // Reduce custom height for exclude header and margins
        let techAnnouncemntsElement = document.getElementById('tech_announcements');
        let announcementsElement = document.getElementById('announcements');
        techAnnouncemntsElement.style.maxHeight = announcementsElement.style.maxHeight = chatsElementHeight + 'px';
}

const WL_ADMIN_EXPORT_URL = '/wl_admin/content_export';
const WL_ADMIN_EXPORT_POLL_MS = 5000;
let wlAdminExportStatusTimer = null;
let wlAdminExportRequestInFlight = false;
let wlAdminExportCreating = false;
let wlAdminExportCanCreate = false;
let wlAdminExportFeatures = null;
let wlAdminExportInitialized = false;
let wlAdminExportAllowed = [];
let wlAdminExportHistoryVisible = false;
let wlAdminExportHasHistory = false;
let wlAdminExportHasActiveJob = false;
let wlAdminExportAvailableSignature = null;

function updateWLAdminExportHistoryVisibility() {
    const visible = wlAdminExportHistoryVisible && wlAdminExportHasHistory;

    $('#wl_export_history_container').toggle(visible);
    $('#wl_export_history_toggle')
        .prop('disabled', !wlAdminExportHasHistory)
        .attr('aria-expanded', visible ? 'true' : 'false');
    $('#wl_export_history_toggle .wl-export-history-toggle-label')
        .text(visible ? 'Hide previous exports' : 'Show previous exports');
}

function requestWLAdminExport(options) {
    // Export polling must not trigger Pace's dashboard overlay or jQuery global loaders.
    const send = () => $.ajax(Object.assign({}, options, { global: false }));
    return window.Pace && typeof window.Pace.ignore === 'function'
        ? window.Pace.ignore(send) : send();
}

function setWLAdminExportRefreshing(busy) {
    $('#wl_export_refresh').toggle(wlAdminExportHasActiveJob || wlAdminExportCreating).prop('disabled', busy)
        .attr('aria-label', busy ? 'Refreshing export status' : 'Refresh export status');
    $('#wl_export_refresh .fa').toggleClass('fa-spin', busy);
    $('#wl_admin_export_panel').attr('aria-busy', busy ? 'true' : 'false');
}

function traceWLAdminExport(event, details = {}) {
    try {
        if (window.sessionStorage.getItem('wlExportDebug') !== '1') return;
    } catch (_) { return; }
    // Callers supply only stages, opaque IDs, counts and status. Never log a URL/ticket or response body.
    console.debug('[WL export]', new Date().toISOString(), event, details);
}
const wlAdminExportDatasets = {
    users: ['Users', []],
    video_courses: ['Video Courses', ['ft_allow_video_course']],
    live_classes: ['Live Class Recordings', ['ft_allow_live_classes', 'ft_allow_live_class_recording']],
    e_library: ['E-Library', ['ft_allow_e_library']],
    test_series: ['Test Series', []]
};

function initWLAdminContentExports() {
    if (!$('#wl_admin_export_panel').length || wlAdminExportInitialized) {
        return;
    }

    wlAdminExportInitialized = true;

    updateWLAdminExportHistoryVisibility();

    $('#wl_export_history_toggle').on('click', function() {
        if (!wlAdminExportHasHistory) return;

        wlAdminExportHistoryVisible = !wlAdminExportHistoryVisible;
        updateWLAdminExportHistoryVisibility();
    });

    $('.js-content-export').on('click', function() {
        createWLAdminContentExport(this);
    });
    $('#wl_export_refresh').on('click', refreshWLAdminContentExportStatus);
    $('#wl_export_dataset').on('change', updateWLAdminExportSelection);

    requestWLAdminExport({ url: '/api/v1/generic_handler?action=get_website_features_status&sub_action=get_admin_features',
        method: 'GET', dataType: 'json' })
        .done(function(response) {
            if (response.status && response.result) {
                wlAdminExportFeatures = response.result.data;
                if (!(wlAdminExportFeatures.allowed_urls || []).includes(WL_ADMIN_EXPORT_URL)) {
                    $('#wl_admin_export_panel').hide();
                    return;
                }
                refreshWLAdminContentExportStatus();
            } else {
                $('#wl_export_panel_message').text(response.msg || 'Unable to load export permissions.');
            }
        }).fail(function() {
            $('#wl_export_panel_message').text('Unable to load export permissions. Refresh the page.');
        });
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            stopWLAdminContentExportPolling();
        } else if (wlAdminExportFeatures && (wlAdminExportFeatures.allowed_urls || []).includes(WL_ADMIN_EXPORT_URL)) {
            refreshWLAdminContentExportStatus();
        }
    });
    window.addEventListener('pagehide', stopWLAdminContentExportPolling);
}

function refreshWLAdminContentExportStatus(message) {
    if (wlAdminExportRequestInFlight || wlAdminExportCreating || document.hidden) {
        return;
    }

    wlAdminExportRequestInFlight = true;
    setWLAdminExportRefreshing(true);
    traceWLAdminExport('status_requested');

    requestWLAdminExport({ url: `${WL_ADMIN_EXPORT_URL}?action=get_status`, method: 'GET', dataType: 'json', timeout: 15000 })
    .done(function(response) {
        const data = response && response.status && response.result ? response.result.data : null;

        if (!data) {
            wlAdminExportCanCreate = false;
            traceWLAdminExport('status_rejected');
            $('#wl_export_panel_message').text(
                wlAdminExportHasActiveJob ? 'Unable to check export status. Retrying automatically…'
                    : response && response.msg ? response.msg : 'Unable to load export status.'
            );
            return;
        }

        renderWLAdminContentExportStatus(data);
        if (!wlAdminExportHasActiveJob && typeof message === 'string' && message) $('#wl_export_panel_message').text(message);
        $('#wl_export_last_checked')
            .text(wlAdminExportHasActiveJob ? 'Last checked: ' + new Date().toLocaleTimeString('en-IN', {
                hour: '2-digit', minute: '2-digit', hour12: true
            }) : '')
            .toggle(wlAdminExportHasActiveJob);
    }).fail(function(xhr) {
        wlAdminExportCanCreate = false;
        traceWLAdminExport('status_http_failed', { httpStatus: xhr.status });
        $('#wl_export_panel_message').text(wlAdminExportHasActiveJob
            ? 'Unable to check export status. Retrying automatically…' : 'Unable to load export status. Please refresh the page.');
    }).always(function() {
        wlAdminExportRequestInFlight = false;
        setWLAdminExportRefreshing(false);
        const selected = $('#wl_export_dataset').val();
        $('.js-content-export').prop('disabled', !wlAdminExportCanCreate || wlAdminExportCreating || !wlAdminExportAllowed.includes(selected));
    });
}

function createWLAdminContentExport(buttonElement) {
    const $button = $(buttonElement);
    const datasetKey = $('#wl_export_dataset').val();

    if (!datasetKey || !wlAdminExportAllowed.includes(datasetKey) ||
        $button.prop('disabled') || wlAdminExportCreating || wlAdminExportRequestInFlight) {
        return;
    }

    // Immediate UI feedback. Tornado/database locking is the authoritative
    // duplicate protection when several browser tabs submit together.
    $('.js-content-export').prop('disabled', true);
    $('#wl_export_dataset').prop('disabled', true);
    wlAdminExportCreating = true;
    traceWLAdminExport('create_requested', { dataset: datasetKey });
    let submissionMessage = '';
    setWLAdminExportRefreshing(true);
    $('#wl_export_panel_message').text('Preparing export data and requesting the job...');

    requestWLAdminExport({ url: WL_ADMIN_EXPORT_URL, method: 'POST', dataType: 'json', timeout: 1800000,
        data: { action: 'create_export', dataset_key: datasetKey }
    }).done(function(response) {
        const data = response && response.status && response.result ? response.result.data : null;

        if (!data) {
            traceWLAdminExport('create_rejected');
            submissionMessage = response && response.msg ? response.msg : 'Unable to create export job.';
            return;
        }

        traceWLAdminExport('create_received', { exportId: data.job && data.job.id,
            status: data.job && data.job.status, created: data.created });
        submissionMessage = data.message || 'Export job requested.';
        // Show the accepted job immediately, then reconcile once with status.
        if (data.job && ['manifest_building', 'queued', 'downloading', 'packaging'].includes(data.job.status)) {
            renderWLAdminContentExportStatus({ active_jobs: [data.job],
                allowed_datasets: wlAdminExportAllowed, can_create_export: false });
        }
    }).fail(function(xhr) {
        traceWLAdminExport('create_http_failed', { httpStatus: xhr.status });
        submissionMessage = 'Export submission was interrupted. Status has been checked before retrying.';
    }).always(function() {
        wlAdminExportCreating = false;
        setWLAdminExportRefreshing(false);
        $('#wl_export_panel_message').text(submissionMessage);
        refreshWLAdminContentExportStatus(submissionMessage);
    });
}

function updateWLAdminExportSelection() {
    const selected = $('#wl_export_dataset').val();
    const enabled = wlAdminExportCanCreate && !wlAdminExportCreating && !wlAdminExportRequestInFlight && wlAdminExportAllowed.includes(selected);
    $('.js-content-export').prop('disabled', !enabled);
    if (wlAdminExportCanCreate && !wlAdminExportCreating) {
        let message = 'Select the data you’d like to download.';
        if (enabled) {
            message = selected === 'test_series' ? 'Download rendered questions, answers, images, and equations as HTML files.'
                : 'Create a secure export of your selected client data.';
        }
        $('#wl_export_panel_message').text(message);
    }
}

function renderWLAdminContentExportStatus(data) {
    const activeJobs = data.active_jobs || [];
    wlAdminExportHasActiveJob = activeJobs.length > 0;
    $('#wl_export_refresh').toggle(wlAdminExportHasActiveJob || wlAdminExportCreating);
    $('#wl_export_last_checked').toggle(wlAdminExportHasActiveJob);
    if (!wlAdminExportHasActiveJob) $('#wl_export_last_checked').empty();
    const previousExports = data.previous_exports || [];
    traceWLAdminExport('status_received', { canCreate: Boolean(data.can_create_export),
        active: activeJobs.map(job => ({ exportId: job.id, status: job.status,
            fileCount: job.file_count, downloadedCount: job.downloaded_count })),
        historyCount: previousExports.length });
    const selected = $('#wl_export_dataset').val();
    // Intersect server permissions with the data items currently offered by the UI.
    const allowed = (data.allowed_datasets || []).filter(key => Boolean(wlAdminExportDatasets[key]));
    wlAdminExportAllowed = allowed;
    const available = allowed;
    const $select = $('#wl_export_dataset').empty();
    $select.append($('<option>').val('').text('Select data item...').prop('disabled', true));
    allowed.forEach(key => $select.append($('<option>').val(key)
        .text(wlAdminExportDatasets[key][0])));
    $select.val(available.includes(selected) ? selected : '');
    const canCreateExport = Boolean(data.can_create_export) && available.length > 0 && !wlAdminExportCreating;
    wlAdminExportCanCreate = Boolean(data.can_create_export) && available.length > 0;
    $select.prop('disabled', !canCreateExport);

    updateWLAdminExportSelection();

    if (!canCreateExport) {
        $('#wl_export_panel_message').text(
            wlAdminExportCreating ? 'Preparing export data and requesting the job...'
                : activeJobs[0]?.status === 'queued' ? 'Export requested. Your export is in the queue.'
                : data.disabled_reason || (!available.length ? 'No data items are available for export.' : activeJobs.length ? 'An export is already in progress.': 'Export is currently unavailable. Please try again later.')
        );
    }

    if (activeJobs.length) {
        const job = activeJobs[0];
        const progress = Math.max(0, Math.min(100, parseInt(job.progress_percent || 0, 10)));

        $('#wl_export_active_job').show();
        const title = `${job.dataset_label}: ${formatWLAdminExportStatus(job.status, job.dataset_key)}`;
        const $title = $('#wl_export_active_title');
        if ($title.text() !== title) $title.text(title);
        $('#wl_export_active_progress')
            .css('width', `${progress}%`)
            .attr('aria-valuenow', progress);
        const eta = job.estimated_remaining_seconds;
        const preparing = ['preparing', 'submitting', 'submission_pending', 'manifest_building'].includes(job.status);
        const preparedFiles = job.dataset_key === 'test_series' ? Number(job.file_count) : 0;
        const remainingMinutes = Number.isFinite(Number(eta)) && Number(eta) > 0
            ? Math.ceil(Number(eta) / 60) : null;
        const remainingTime = remainingMinutes == null ? null : remainingMinutes >= 60
            ? `${Math.ceil(remainingMinutes / 60)} hour${Math.ceil(remainingMinutes / 60) === 1 ? '' : 's'}`
            : `${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'}`;
        const availability = remainingTime
            ? `Your download link should be available in about ${remainingTime}.`
            : 'Your download link is being prepared.';
        $('#wl_export_active_text').text(job.status === 'queued'
            ? 'Processing will start automatically when it’s your turn.'
            : preparing ? (preparedFiles > 0 ? `${preparedFiles} HTML files prepared so far.` : 'This panel updates automatically.')
                : job.status === 'packaging' ? `${progress}% complete · Creating your download link.`
                    : `${progress}% complete · ${availability}`);

        $('#wl_export_latest').hide();
        startWLAdminContentExportPolling();
    } else {
        $('#wl_export_active_job').hide();
        stopWLAdminContentExportPolling();
    }

    if (Array.isArray(data.previous_exports)) {
        const latestDownloads = new Map();
        // Status returns newest jobs first. Skip failed or expired attempts so
        // a still-valid download for the same dataset stays accessible.
        previousExports.forEach(job => {
            if (!latestDownloads.has(job.dataset_key) && getWLAdminExportDownloadableParts(job).length) {
                latestDownloads.set(job.dataset_key, job);
            }
        });
        const availableDownloads = Array.from(latestDownloads.values());
        const pinnedIds = new Set(availableDownloads.map(job => job.id));
        renderWLAdminExportAvailableDownloads(availableDownloads);

        const newest = previousExports[0];
        const latest = !wlAdminExportHasActiveJob && newest && !pinnedIds.has(newest.id) ? newest : null;
        const $latestResult = $('#wl_export_latest_result').empty();
        $('#wl_export_latest').toggle(Boolean(latest));
        if (latest) $latestResult.append(buildWLAdminExportResult(latest));
        if (latest) pinnedIds.add(latest.id);
        renderWLAdminContentExportHistory(previousExports.filter(job => !pinnedIds.has(job.id)));
    }
}

function renderWLAdminExportAvailableDownloads(jobs) {
    // Keep the same buttons in place during polling when availability hasn't changed.
    const signature = JSON.stringify(jobs.map(job => [job.id, job.status,
        getWLAdminExportDownloadableParts(job).map(part => part.id)]));
    if (signature === wlAdminExportAvailableSignature) return;
    wlAdminExportAvailableSignature = signature;
    const $list = $('#wl_export_available_downloads').empty();
    jobs.forEach(job => $list.append(buildWLAdminExportResult(job).attr('role', 'listitem')));
    $('#wl_export_available').toggle(jobs.length > 0);
}

function renderWLAdminContentExportHistory(exportsData) {
    const $body = $('#wl_export_history');
    $body.empty();

    wlAdminExportHasHistory = exportsData.length > 0;

    if (!wlAdminExportHasHistory) {
        updateWLAdminExportHistoryVisibility();
        return;
    }
    exportsData.forEach(job => $body.append(buildWLAdminExportResult(job).attr('role', 'listitem')));
    updateWLAdminExportHistoryVisibility();
}

function isWLAdminExportReady(job) {
    return ['completed', 'completed_with_warnings'].includes(job.status);
}

function isWLAdminExportExpired(job) {
    return job.status === 'expired' || (isWLAdminExportReady(job) && job.expires_at &&
        new Date(job.expires_at).getTime() <= Date.now());
}

function getWLAdminExportDownloadableParts(job) {
    return isWLAdminExportReady(job) && !job.failure_reason && !isWLAdminExportExpired(job)
        ? (job.parts || []).filter(part => part.can_download) : [];
}

function buildWLAdminExportResult(job) {
    const $row = $('<div>').addClass('wl-export-history-item');
    const failed = job.status === 'failed' || Boolean(job.failure_reason);
    const $name = $('<div>').addClass('font-weight-bold wl-export-history-name');
    $name.append($('<span>').addClass('wl-export-history-dot' + (failed ? ' is-failed' : ''))
        .attr('aria-hidden', 'true'), $('<span>').text(job.dataset_label));
    $row.append($name);
    const ready = isWLAdminExportReady(job);
    const expired = isWLAdminExportExpired(job);
    const downloadableParts = getWLAdminExportDownloadableParts(job);
    const $parts = $('<div>').addClass('wl-export-history-downloads');
    downloadableParts.forEach(function(part) {
        const $download = $('<button>').attr('type', 'button')
            .addClass('btn btn-outline-primary btn-sm')
            .text(job.parts.length === 1 ? 'Download' : `Download part ${part.part_number}`);
        $download.on('click', function() {
            if ($download.prop('disabled')) return;
            $download.prop('disabled', true);
            const title = $download.text();
            $download.text('Preparing download...');
            // Mint a fresh ticket on every click; cached status URLs may have expired.
            requestWLAdminExport({ url: WL_ADMIN_EXPORT_URL, method: 'POST', dataType: 'json',
                data: { action: 'get_download_url', export_id: job.id, part_id: part.id }
            }).done(function(response) {
                const data = response && response.status && response.result ? response.result.data : null;
                if (data && typeof data.url === 'string' && data.url.startsWith('https://')) {
                    window.location.assign(data.url);
                } else {
                    $('#wl_export_panel_message').text('Unable to download export. Please try again.');
                }
            }).fail(function() {
                $('#wl_export_panel_message').text('Unable to download export. Please try again.');
            }).always(function() { $download.text(title).prop('disabled', !part.can_download); });
        });
        $parts.append($download);
    });
    if (failed) {
        $row.append($('<div>').addClass('wl-export-history-status text-danger').text('Unable to complete export'));
        if (job.id) $row.append($('<div>').addClass('wl-export-history-date').text(`Export ID: ${job.id}`));
    } else if (expired) {
        $row.append($('<div>').addClass('wl-export-history-status text-muted').text('Download expired'));
    } else if (downloadableParts.length) {
        $row.append($('<div>').addClass('wl-export-history-status')
            .text(formatWLAdminExportStatus(job.status, job.dataset_key)), $parts);
    } else {
        $row.append($('<div>').addClass('wl-export-history-status text-muted')
            .text(ready ? 'Download unavailable' : formatWLAdminExportStatus(job.status, job.dataset_key)));
    }
    // The API provides export completion/creation times, not download history.
    const timestamp = job.completed_at || job.created_at;
    const dateLabel = job.completed_at ? 'Exported' : 'Requested';
    const formattedDate = formatWLAdminExportHistoryDate(timestamp);
    if (formattedDate) {
        $row.append($('<div>').addClass('wl-export-history-date')
            .text(`${dateLabel} ${formattedDate}`));
    }

    return $row;
}

function formatWLAdminExportHistoryDate(value) {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-IN', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true
    });
}

function startWLAdminContentExportPolling() {
    if (wlAdminExportStatusTimer !== null || document.hidden) return;
    wlAdminExportStatusTimer = window.setInterval(refreshWLAdminContentExportStatus, WL_ADMIN_EXPORT_POLL_MS);
}

function stopWLAdminContentExportPolling() {
    if (wlAdminExportStatusTimer === null) {
        return;
    }

    window.clearInterval(wlAdminExportStatusTimer);
    wlAdminExportStatusTimer = null;
    traceWLAdminExport('polling_stopped');
}

function formatWLAdminExportStatus(status, datasetKey) {
    if (status === 'downloading' && datasetKey === 'users') return 'Preparing user data';
    if (status === 'downloading' && datasetKey === 'test_series') return 'Preparing test files';
    if (status === 'manifest_building' && datasetKey === 'test_series') return 'Preparing test data';
    const labels = {
        preparing: 'Preparing your export',
        submitting: 'Requesting your export',
        submission_pending: 'Checking export request',
        queued: 'Export queued',
        manifest_building: 'Preparing your files',
        submitted_to_worker: 'Waiting to start',
        waiting_for_worker: 'Waiting to start',
        downloading: 'Preparing your files',
        packaging: 'Creating your ZIP files',
        completed: 'Ready to download',
        completed_with_warnings: 'Ready to download with notes',
        failed: 'Export unsuccessful',
        cancelled: 'Export cancelled',
        expired: 'Download expired'
    };

    return labels[status] || 'Checking export status';
}

function formatWLAdminExportSize(bytes) {
    return `${(Number(bytes) / 1073741824).toFixed(2)} GiB`;
}

function formatWLAdminExportDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}
