// General quick solution just for demo, to be replaced
var BG_COLORS = [];
var TOTAL_BG_COLORS = 500;

var PIE_CHART_DATASETS = {
    'signup_distribution': {},
    'payment_distribution': {},
    'free_tests_attempted_distribution': {}
};

// store recently clicked label of signup/payment distribution graph
var PIE_CHART_CLICK_STATE_LABEL = {
    'signup_distribution': {},
    'payment_distribution': {},
    'free_tests_attempted_distribution': {}
};

window.onload = init();

function init() {
    var default_days = 7;
    updateNoActivityHTML();                                                 // Update the no data HTML case
    updateDaysDropdown();                                                   // Update the select dropdown values
    $(".time_interval").val(`${default_days}`);                             // Choose defalut value on all
    generateBGColors();                                                     // generate colors which later be used
    updateHomepageElements(default_days);                                   // draw pie chart for various distribution
    sessionStorageDataCheckAndRestore();                                    // store and restore session (Outdated concept. has to be removed with timestamp in URL)
}

function updateHomepageElements(days) {
    // Update all the homepage elemts at ones
    var url = `/api/v1/wl_admin/ajax_homepage?action=all&days=${days}`;
    $.get(url, function (resp) {
        // Update card stats 
        var resp_data = resp.result.data;
        $('#user_count').html(resp_data.user_count.toLocaleString("en-IN"));
        $('#exam_count').html(resp_data.exam_count.toLocaleString("en-IN"));
        // Prepare dataset & update pie-charts
        updateGlobalPieChartDataset(resp_data);
        directDrawPieChart('exam_distribution');
        directDrawPieChart('signup_distribution');
        directDrawPieChart('payment_distribution');
        directDrawPieChart('free_tests_attempted_distribution');
    });
}

function updateGlobalPieChartDataset(api_response) {
    /* This is one of the most crucial function that aggregates all the child functions used to generate PieChart DS for various situations */

    function prepareFreeTestPieChartDS(data) {
        /*
        Create chartJS dataset from standard free test attempted distribution dataset.
        The standatd device distribution dataset looks like: [["L2 name", "device_name_in_standard_format", count], ..., ...]
        where "device_name_in_standard_format" is = 'label_1' - 'label_2' - 'label_3'
        */
        
        var data_grouped_by_platform = {};
        var data_grouped_by_exam = {};
        var total = 0;
        $.each(data, function(idx, node) {
            var platform = node[1].split("|")[0].trim();
            if(!platform) return;

            if(!(platform in data_grouped_by_platform)) {
                data_grouped_by_platform[platform] = 0
                data_grouped_by_exam[platform] = {};
            }
            data_grouped_by_platform[platform] += node[2]
            total += node[2];
            if(!(node[0] in data_grouped_by_exam[platform])) {
                data_grouped_by_exam[platform][node[0]] = 0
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
        Create chartJS dataset from standard device ditribution dataset.
        The standatd device distribution dataset looks like: [["device_name_in_standard_format", count], ..., ...]
        where "device_name_in_standard_format" is = 'label_1' - 'label_2' - 'label_3'
        */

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

        var data_grouped_by_device = {};
        var data_grouped_by_label = {};
        var total_device = 0;
        var dont_consider_unknown_device = false;

        $.each(data, function (_, node) {
            if(node[0] != "") {
                dont_consider_unknown_device = true;
                return false;
            }
        });
        $.each(data, function (_, node) {
            var device = node[0].split("|");
            // Device label grouping
            if(device[0].trim() == '') {
                // EMpty device cases are delat here
                if(dont_consider_unknown_device) {
                    // Don't entertain these cases when there are devices with names
                    // Empty device names are not entertained becuase they are coming from time when device capturing ws not enabled
                    return;
                } else {
                    // In these we entertain the empty data because it was concluded there are no devices with a non-empty name.
                    device[0] = "unknown device";
                }
            }
            if(!(device[0] in data_grouped_by_device)) {
                data_grouped_by_device[device[0]] = 0;
            }
            data_grouped_by_device[device[0]] += node[1];
            total_device += node[1];
            // device package cannot be empty, if not given there will be '-'. Ignore all these packages  
            if(device.length < 3 || device[2].trim() == '-') {
                return;
            }
            // Device label grouping
            if(!(device[0] in data_grouped_by_label)) {
                data_grouped_by_label[device[0]] = {};
            }
            if(!(device[2] in data_grouped_by_label[device[0]])) {
                data_grouped_by_label[device[0]][device[2]] = 0;
            }
            data_grouped_by_label[device[0]][device[2]] += node[1];
        });
        // Convert the aggregated data in chart.js pie chart consumable format
        var final_device_dist = {
            'device_dist': {},
            'device_label_dist': {}
        };
        final_device_dist['device_dist'] = generateSortedPieChartDS(data_grouped_by_device, total_device);
        $.each(data_grouped_by_label, function(device, value) {
            final_device_dist['device_label_dist'][device] = generateSortedPieChartDS(value,  data_grouped_by_device[device]);
        });
        return final_device_dist;
    }
    function generateSortedPieChartDS(dataset, total_value) {
        /*
        Based on standard DS this function creates a chartJS consumable dataset.
        The input standatd DS is of the following format: {label_1: count_1, label_2: count_2, ... }
        Ex. Input standrad DS generated by function "prepareDevicePieChartDS()"
        */
        var sortable = [];
        $.each(dataset, function(key, value) {
            sortable.push([key, value]);
        })
        sortable = sortable.sort(function(a, b) {
            return b[1] - a[1];
        });
        // re-organize into form structure consumable by chart.js
        var pie_chart_ds = {
            'data_names': [],
            'data_values': [],
            'bg_colors': [],
        };
        $.each(sortable, function(idx, data) {
            pie_chart_ds['data_names'].push(data[0]),
            pie_chart_ds['data_values'].push(parseFloat(((data[1] / total_value) * 100).toFixed(2))),
            pie_chart_ds['bg_colors'].push(BG_COLORS[idx % TOTAL_BG_COLORS]);
        });
        return pie_chart_ds;
    }

    /*
    The keys presence is checked in API response befoe updating the global dataset because this function "updateGlobalPieChartDataset()" can also be called by individual cards after time duration change.
    In such cases data is retrieved only for those cards only and other keys are empty. Hence it prevents un-necessary over-writes.
    */
    // Exam Dataset
    if(api_response['exam_distribution'] != null) {
        var total_exam = 0;
        var exam_distribution = {}
        $.each(api_response['exam_distribution'], function(_, value) {
            exam_distribution[value[0]] = value[1];
            total_exam += value[1];
        });
        PIE_CHART_DATASETS['exam_distribution'] = generateSortedPieChartDS(exam_distribution, total_exam);
    }

    // Signup Dataset
    if(api_response['signup_distribution'] != null) {
        PIE_CHART_DATASETS['signup_distribution'] = prepareDevicePieChartDS(api_response['signup_distribution']);
    }

    // Payment Dataset
    if(api_response['payment_distribution'] != null) {
        PIE_CHART_DATASETS['payment_distribution'] = prepareDevicePieChartDS(api_response['payment_distribution']);
    }

    // Free Test Dataset
    if(api_response['free_tests_attempted_distribution'] != null) {
        PIE_CHART_DATASETS['free_tests_attempted_distribution'] = prepareFreeTestPieChartDS(api_response['free_tests_attempted_distribution']);
    }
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
    } else if(card_id == 'free_tests_attempted_distribution') {
        drawPieChart(PIE_CHART_DATASETS[card_id]['data_grouped_by_platform'], canvas_wrapper_node, true);
    }
}

function clickEventDrawPieChart(evt, el, chart_level=0, curr_label=null, toggle=true) {
    /*
    This function draws the next graph in succession and toggles the state of existing graphs.
    In certain situation like autmatoed updating the graph, we might need to call it automatically. In suce cases, we
    exclusively pass "curr_label".

    Also we have the argument "toggle" for cases when we update the current chart, while updating others in background.
    This happens for cases when we are in the inner levels, and clickEventDrawPieChart() is explicitly called from "durationChangeUpdatePieChart()"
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
                if(!dataset) return;
            }
        } else {
            dataset = PIE_CHART_DATASETS[card_id]['device_label_dist'][curr_label];
            if(!dataset) return;
        }
        var next_chart_node = $(`#${card_id} .chart_level_${chart_level+1}`);
        if(toggle) {
            // Toggle Charts and Back Arrows. We might want to skip this step when label is exclusively passed and
            // we want to updatet the current grap only in a visible manner, while updating others in the background
            var curr_arrow_node = $(`#${card_id} .arrow_level_${chart_level}`);
            var next_arrow_node = $(`#${card_id} .arrow_level_${chart_level+1}`);
            toggleNodes(curr_arrow_node, next_arrow_node);                          // Make current level arrow invisible, and next visible
            toggleNodes($(el).parent(), next_chart_node);                           // Hide current Pie-chart wrapper, and make the next one visible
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
    curr_chart_node.find('canvas').data('graph').destroy();
    // Delete saved state of pie chart
    delete PIE_CHART_CLICK_STATE_LABEL[card_id][level-1];
}

function durationChangeUpdatePieChart(el) {
    /* Function to update pie chart based on the days change */
    var card_id = $(el).parents('.card').attr('id');                                // Get current card_id
    var chart_level = Object.keys(PIE_CHART_CLICK_STATE_LABEL[card_id]).length;     // Get current level of pie chart
    var selected_dropdown_days = $(el)[0].value;                                    // Get day value selected in dropdown
    var url = `/api/v1/wl_admin/ajax_homepage?action=${card_id}&days=${selected_dropdown_days}`;
    $.get(url, function (resp) {
        var resp_data = resp.result.data;
        console.log('resp_data', resp_data);
        updateGlobalPieChartDataset(resp_data);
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
    console.log(dataset);
    var canvas_node = canvas_wrapper_node.find('canvas')
    // Destroy existing chart of already exists
    if(canvas_node.data('graph')) {
        canvas_node.data('graph').destroy();
    }
    // Funtion to draw pie chart on Canvas
    if (dataset != undefined && dataset.data_values.length) {
        canvas_wrapper_node.find('.no_data').hide();
        var drawPieChart = new Chart(canvas_node, {
            type: 'pie',
            animationEnabled: true,
            data: {
                datasets: [{
                    data: dataset.data_values,
                    backgroundColor: dataset.bg_colors,
                }],
                labels: dataset.data_names,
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
                    if(chart.legend.legendItems.length > 8) {
                        canvas_wrapper_node.find('div').css('height', "130px");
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
                }
            }
        });
        if(canvas_wrapper_node.parent().find('.no_data').is(':visible')) {
            // Only make the graph visible when it was hidden out due to absence of data.
            // Because a graph may also be in hidden state when user choose to enter inside it
            canvas_wrapper_node.parent().find('.no_data').fadeOut();
            canvas_wrapper_node.show();
        }
        canvas_wrapper_node.find('div').html(drawPieChart.generateLegend());    // Update legend
        canvas_node.data('graph', drawPieChart);                                // Draw chart
    } else {
        canvas_wrapper_node.fadeOut(400, function() {
            canvas_wrapper_node.parent().find('.no_data').fadeIn();
        });
    }
}


// ####################### UTILITY FUNCTIONS ##################################


function redirectToStudentActivityPage(evt, el) {
    // This function will redirect to student activity page with query arguments device and days.
    // Currently its only called by event handler of singup device distribution only.
    var id = $(el).parents('.card').attr('id'); 
    var canvas_wrapper_class = $(el).parent()[0].className; 
    var no_of_days = $(`#${id} .time_interval`).val();
    var activePoints = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').getElementsAtEvent(evt);
    var label = null;
    if(activePoints.length) {
        var clickedElementindex = activePoints[0]["_index"];
        label = $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').data.labels[clickedElementindex];
    } else {
        label = activePoints[0]._view.label;
    }
    window.location = `/wl_admin/activity/student?primary_device=${PIE_CHART_CLICK_STATE_LABEL['signup_distribution'][0].trim()}&device=${label.trim()}&days=${no_of_days}`;
}

function toggleNodes(curr_wrapper_node, next_wrapper_node) {
    /* Handy function to hide the current passed node, and show the next node */
    curr_wrapper_node.hide();
    next_wrapper_node.show();
}

function generateBGColors() {
    for(var i = 0; i < TOTAL_BG_COLORS; i ++) {
        BG_COLORS.push(getRandomColorHex2(i + 1));
    }
}

function updateDaysDropdown() {
    var html = `
        <option value="0"> Today </option>
        <option value="yesterday"> Yesterday </option>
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

function getRandomColorHex2(val) {
    function random(val) {
        // function to generate same random values every time
        var seed = 1;
        var r = Math.PI * (val ^ seed);
        return Math.floor((r - Math.floor(r)) * 16);
    }
    var hex = "0123456789ABCDEF",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += hex[random(val)];
        val ++;
    }
    return color;
}

function sessionStorageDataCheckAndRestore() {
    var SESSION_STORE_KEY_NAME = 'EDUGORILLA_NOTIFICATION_DATA';
    if (sessionStorage.getItem(SESSION_STORE_KEY_NAME)) {
        var sess_json = JSON.parse(sessionStorage.getItem(SESSION_STORE_KEY_NAME));
        var time_gap = (new Date().getTime() - sess_json.DUMP_TIME) / 1000;
        console.log('time gap:', time_gap);
        if (time_gap < sess_json.STORE_AGE) {
            $(".egAlertTop strong").html(sess_json.MSG);
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        }
        sessionStorage.removeItem(SESSION_STORE_KEY_NAME);
    }
}