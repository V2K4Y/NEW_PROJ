// General quick solution just for demo, to be replaced
var DEVICE_EXAM_DATA = {};
var BG_COLORS = [];
var TOTAL_BG_COLORS = 500;

// store recently clicked label of signup/payment distribution graph
var PIE_CHART_CLICK_STATE_LABEL = {
    signup: null,
    payment: null,
    free_test: null,
};

window.onload = init();

function init() {
    var default_days = 7;
    $("#signup .time_interval").val(`${default_days}`);
    $("#payment .time_interval").val(`${default_days}`);
    generateBGColors();                                 // generate colors which later be used
    sessionStorageDataCheckAndRestore();                // store and restore session
    drawGraph(default_days);                            // draw pie chart for various distribution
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

function drawGraph(days) {
    // function to draw graph on canvas
    var url = `/api/v1/wl_admin/ajax_homepage?action=all&days=${days}`;
    $.get(url, function (resp) {
        var resp_data = resp.result.data;
        $('#user_count').html(resp_data.user_count);
        $('#exam_count').html(resp_data.exam_count);

        prepareDeviceAndExamDataset(resp_data);
        drawPieChart(DEVICE_EXAM_DATA.exam_dist, 'exams', 'outer_canvas_wrapper');
        drawPieChart(DEVICE_EXAM_DATA.signup_dist, 'signup', 'outer_canvas_wrapper', true);
        drawPieChart(DEVICE_EXAM_DATA.payment_dist, 'payment', 'outer_canvas_wrapper', true);
        drawPieChart(DEVICE_EXAM_DATA.free_test_dist, 'free_test', 'outer_canvas_wrapper', true);
    });
}

function drawPieChart(dataset, id, canvas_wrapper_class, pointer_on_hover = false) {
    // Funtion to draw pie chart on Canvas
    if (dataset != undefined && dataset.data_values.length) {
        $(`#${id} .no_data`).hide();
        var pieChart = new Chart($(`#${id} .${canvas_wrapper_class} canvas`), {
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
                   mode: 'label',
                   label:   `${id}_label`,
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
                        $(`#${id} .${canvas_wrapper_class} div`).css('height', "130px");
                    }
                    $(chart.legend.legendItems).each(function(index, legend) {
                        text.push(`<div id="${id}_index" style="padding:0 5px;display:inline-block;">`);
                        text.push('<span style="background-color:' + legend.fillStyle + ';"></span>');
                        text.push(legend.text);
                        text.push("</div> ");
                    });
                    return text.join("");
                },
                hover: {
                    onHover: function(e, el) {
                        if(pointer_on_hover) $(`#${id} .${canvas_wrapper_class} canvas`).css("cursor", el[0] ? "pointer" : "default");
                    }
                }
            }
        });
        $(`#${id} .${canvas_wrapper_class} div`).html(pieChart.generateLegend());
        $(`#${id} .${canvas_wrapper_class} canvas`).data('graph', pieChart);
    } else {
        PIE_CHART_CLICK_STATE_LABEL[id] = null;
        $(`#${id} .${canvas_wrapper_class} div`).html('');
        $(`#${id} .inner_canvas_wrapper div`).html('');
        if($(`#${id} .${canvas_wrapper_class} canvas`).data('graph')) {
            $(`#${id} .${canvas_wrapper_class} canvas`).data('graph').destroy();
        }
        if($(`#${id} .inner_canvas_wrapper canvas`).data('graph')) {
            $(`#${id} .inner_canvas_wrapper canvas`).data('graph').destroy();
        }
        $(`#${id} .no_data`).show();
    }
}

function changeToLabelPieChart(evt, el, redirect_allow = false, free_test = false) {
    // render new pie chart for the label of existing pie chart. It will replace the existing pie chart.
    var id = $(el).parents('.card').attr('id');
    var activePoints = $(`#${id} .outer_canvas_wrapper canvas`).data('graph').getElementsAtEvent(evt);
    if(activePoints.length) {
        var clickedElementindex = activePoints[0]["_index"];
        var label = $(`#${id} .outer_canvas_wrapper canvas`).data('graph').data.labels[clickedElementindex];
        if(free_test) {
            PIE_CHART_CLICK_STATE_LABEL[id] = {
                exam: label,
                device: null,
            };
        } else {
            PIE_CHART_CLICK_STATE_LABEL[id] = label;
        }
        
        if(label in DEVICE_EXAM_DATA[`${id}_label_dist`]) {
            toggleCanvas(`#${id} .outer_canvas_wrapper`, `#${id} .inner_canvas_wrapper`);
            $(`#${id} .left-arrow`).show();
            var dataset = DEVICE_EXAM_DATA[`${id}_label_dist`][label];
            var pointer_on_hover = false;
            if(free_test) {
                dataset = dataset['device_dist'];
                pointer_on_hover = true;
            }
            drawPieChart(dataset, id, 'inner_canvas_wrapper', pointer_on_hover);
        } else {
            PIE_CHART_CLICK_STATE_LABEL[id] = null;
            $(`#${id} .inner_canvas_wrapper div`).html('');
            if(redirect_allow) {
                // only signup device should be redirected
                redirectToStudentActivityPage(evt, el);
            }
        }
    }
}

function changeToFreeTestDeviceLabelPieChart(evt, el) {
    // render new pie chart for the label of existing pie chart. It will replace the existing pie chart.
    // This is basically used by Free Test Distribution
    var id = $(el).parents('.card').attr('id');
    var activePoints = $(`#${id} .inner_canvas_wrapper canvas`).data('graph').getElementsAtEvent(evt);
    if(activePoints.length) {
        var clickedElementindex = activePoints[0]["_index"];
        var label = $(`#${id} .inner_canvas_wrapper canvas`).data('graph').data.labels[clickedElementindex];
        
        var exam = PIE_CHART_CLICK_STATE_LABEL[id]['exam'];
        PIE_CHART_CLICK_STATE_LABEL[id]['device'] = label;
        if(label in DEVICE_EXAM_DATA[`${id}_label_dist`][exam]['device_label_dist']) {
            toggleCanvas(`#${id} .inner_canvas_wrapper`, `#${id} .innermost_canvas_wrapper`);
            $(`#${id} .left-arrow`).hide();
            $(`#${id} .inner-left-arrow`).show();
            drawPieChart(DEVICE_EXAM_DATA[`${id}_label_dist`][exam]['device_label_dist'][label], id, 'innermost_canvas_wrapper');
        } else {
            PIE_CHART_CLICK_STATE_LABEL[id][exam] = null;
            $(`#${id} .innermost_canvas_wrapper div`).html('');
        }
    }
}

function prepareDeviceData(res_data) {
    // this function will group same dataset by device name
    var data_grouped_by_device = {};
    var data_grouped_by_label = {};
    var total_device = 0;
    
    // If any known device is found then Unknown devices will not be displayed on pie chart
    // otherwise only unknown devices will be displayed with label "Unknown device"
    var dont_consider_unknown_device = false;
    $.each(res_data, function (_, node) {
        if(node[0] != "") {
            dont_consider_unknown_device = true;
            return false;
        }
    });

    $.each(res_data, function (_, node) {
        var device = node[0].split("|");
        // device can be empty so ignore it
        if(device[0].trim() == '') {
            if(dont_consider_unknown_device) {
                return;
            } else {
                device[0] = "unknown device";
            }
        }
        if(device[0] in data_grouped_by_device) {
            data_grouped_by_device[device[0]] += node[1];
        } else {
            data_grouped_by_device[device[0]] = node[1];
        }
        total_device += node[1];
        // device package cannot be empty, if not given there will be '-'. Ignore all these packages  
        if(device.length < 3 || device[2].trim() == '-') {
            return;
        }
        if(!(device[0] in data_grouped_by_label)) {
            data_grouped_by_label[device[0]] = {};
        }
        if(device[2] in data_grouped_by_label[device[0]]) {
            data_grouped_by_label[device[0]][device[2]] += node[1];
        } else {
            data_grouped_by_label[device[0]][device[2]] = node[1];
        }
    });
    var final_device_dist = {
        device_dist: {},
        device_label_dist: {},
    };
    var device_data = sortDeviceAndExamData(data_grouped_by_device, total_device);
    final_device_dist.device_dist = populateDataset(device_data);

    $.each(data_grouped_by_label, function(device, value) {
        var device_label_data = sortDeviceAndExamData(value,  data_grouped_by_device[device]);
        final_device_dist.device_label_dist[device] = populateDataset(device_label_data);
    });
    return final_device_dist;
}

function prepareFreeTestData(res_data) {
    // this function is used to prepare dataset for free test distribution
    var free_test_detail = {};
    var free_test_dist = {};
    var free_test_label_data = {};
    $.each(res_data.user_count_for_free_test, function(_, node) {
        if(!(node[0] in free_test_detail)) {
            free_test_detail[node[0]] = [];
            free_test_dist[node[0]] = 0;
        }
        free_test_dist[node[0]] += node[2];
        free_test_detail[node[0]].push([node[1], node[2]]);
    });
    
    $.each(res_data.l2_exams_name, function(_, exam) {
        var user_count_for_free_test = free_test_dist[exam] || 0;
        var user_count_for_purchased_test = res_data.user_count_for_purchased_test[exam] || 0;
        var value = 0;
        if(user_count_for_free_test == 0) {
            value = 0;
        } else if(user_count_for_purchased_test == 0) {
            value = 100;
        } else {
            value = parseFloat(((user_count_for_free_test / user_count_for_purchased_test) * 100).toFixed(2));
        }
        free_test_dist[exam] = value;
        free_test_label_data[exam] = [];
        // var total_device = 0;
        $.each(free_test_detail[exam], function(_, device) {
            free_test_label_data[exam].push([device[0], device[1]]);
            // total_device += device[1];
        });
        if(free_test_label_data[exam].length > 0) {
            free_test_label_data[exam] = prepareDeviceData(free_test_label_data[exam]);
        }
    });

    var final_free_test_dist = {
        free_test_dist: free_test_dist,
        free_test_label_dist: free_test_label_data,
    };
    return final_free_test_dist;
}

function sortDeviceAndExamData(dataset, total_value) {
    // Sort device data in non increasing order
    var dist = [];
    $.each(dataset, function(device, value) {
        dist.push({
            label: device,
            data:  parseFloat(((value / total_value) * 100).toFixed(2)),
        });
    });
    var device_data = dist.sort(function(a, b) {
        return b.data - a.data;
    });
    return device_data;
}

function populateDataset(dataset) {
    // populate DEVICE_EXAM_DATA
    var res_dataset = makeObject();
    $.each(dataset, function(index) {
        res_dataset.data_names.push(this.label);
        res_dataset.data_values.push(this.data);
        res_dataset.bg_colors.push(BG_COLORS[index % TOTAL_BG_COLORS]);
    });
    return res_dataset;
}

function makeObject() {
    // default layout of signup, payment and exam distribution is same
    return {
        data_names: [],
        data_values: [],
        bg_colors: [],
    };
}

function prepareDeviceAndExamDataset(data) {
    // exam dataset
    var total_exam = 0;
    var exam_dist = {}
    $.each(data.exam_dist, function(_, value) {
        exam_dist[value[0]] = value[1];
        total_exam += value[1];
    });
    var exam_data = sortDeviceAndExamData(exam_dist, total_exam);
    DEVICE_EXAM_DATA.exam_dist = populateDataset(exam_data);

    // free test dataset
    var free_test_dist = prepareFreeTestData(data.free_test);
    var free_test_data = sortDeviceAndExamData(free_test_dist.free_test_dist, 100);
    DEVICE_EXAM_DATA.free_test_dist = populateDataset(free_test_data);
    DEVICE_EXAM_DATA.free_test_label_dist = free_test_dist.free_test_label_dist;

    // signup dataset
    var signup_dist = prepareDeviceData(data.signup_dist);
    DEVICE_EXAM_DATA.signup_dist = signup_dist.device_dist;
    DEVICE_EXAM_DATA.signup_label_dist = signup_dist.device_label_dist;

    // payment dataset
    var payment_dist = prepareDeviceData(data.payment_dist);
    DEVICE_EXAM_DATA.payment_dist = payment_dist.device_dist;
    DEVICE_EXAM_DATA.payment_label_dist = payment_dist.device_label_dist;
}

function showInnerMainPieChart(el) {
    // This function will hide innermost free test chart and display inner free test
    showMainPieChart(el, true);
}

function showMainPieChart(el, innermost=false) {
    // This function will hide signup_label and payment_label chart and display signup and payment chart
    // It is also used as a utility funciton for showInnerMainPieChart
    var id = $(el).parents('.card').attr('id');
    var canvas_wrapper_to_hide = 'inner_canvas_wrapper';
    var canvas_wrapper_to_show = 'outer_canvas_wrapper';
    if(innermost) {
        $(`#${id} .inner-left-arrow`).hide();
        $(`#${id} .left-arrow`).show();
        canvas_wrapper_to_hide = 'innermost_canvas_wrapper';
        canvas_wrapper_to_show = 'inner_canvas_wrapper';
        PIE_CHART_CLICK_STATE_LABEL[id]['device'] = null;
    } else {
        $(`#${id} .left-arrow`).hide();
        PIE_CHART_CLICK_STATE_LABEL[id]['exam'] = null;
    }
    
    if ($(`#${id} .${canvas_wrapper_to_hide} canvas`).data('graph')) {
        $(`#${id} .${canvas_wrapper_to_hide} canvas`).data('graph').destroy();
    }
    toggleCanvas(`#${id} .${canvas_wrapper_to_hide}`, `#${id} .${canvas_wrapper_to_show}`);
}

function toggleCanvas(id1, id2) {
    $(`${id1}`).hide();
    $(`${id2}`).show();
}

function updatePieChart(el) {
    var id = $(el).parents('.card').attr('id');
    var value = $(el)[0].value;
    var url = `/api/v1/wl_admin/ajax_homepage?action=${id}&days=${value}`;
    $.get(url, function (resp) {
        var resp_data = resp.result.data;
        var data = prepareDeviceData(resp_data[`${id}_dist`]);
        DEVICE_EXAM_DATA[`${id}_dist`] = data.device_dist;
        DEVICE_EXAM_DATA[`${id}_label_dist`] = data.device_label_dist;
        if ($(`#${id} .outer_canvas_wrapper canvas`).data('graph')) {
            $(`#${id} .outer_canvas_wrapper canvas`).data('graph').destroy();
        }
        if ($(`#${id} .inner_canvas_wrapper canvas`).data('graph')) {
            $(`#${id} .inner_canvas_wrapper canvas`).data('graph').destroy();
        }
        toggleCanvas(`#${id} .inner_canvas_wrapper`, `#${id} .outer_canvas_wrapper`);
        $(`#${id} .left-arrow`).hide();
        drawPieChart(DEVICE_EXAM_DATA[`${id}_dist`], id, 'outer_canvas_wrapper', true);
        
        if(PIE_CHART_CLICK_STATE_LABEL[id] != null && PIE_CHART_CLICK_STATE_LABEL[id] in DEVICE_EXAM_DATA[`${id}_label_dist`]) {
            toggleCanvas(`#${id} .outer_canvas_wrapper`, `#${id} .inner_canvas_wrapper`);
            $(`#${id} .left-arrow`).show();
            drawPieChart(DEVICE_EXAM_DATA[`${id}_label_dist`][PIE_CHART_CLICK_STATE_LABEL[id]], id, 'inner_canvas_wrapper', false);
        } else {
            PIE_CHART_CLICK_STATE_LABEL[id] = null;
        }
    });
}

function redirectToStudentActivityPage(evt, el) {
    // this function will redirect to student activity page with query arguments device and days
    // this will be called by event handler of singup device distribution only, but it has been generalized for future changes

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
    window.location = `/wl_admin/activity/student?device=${label}&days=${no_of_days}`;
}

function generateBGColors() {
    for(var i = 0; i < TOTAL_BG_COLORS; i ++) {
        BG_COLORS.push(getRandomColorHex2(i + 1));
    }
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
