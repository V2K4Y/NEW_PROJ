window.onload = init();
// General quick solution just for demo, to be replaced
var deviceAndTestData = {};

function init() {
    sessionStorageDataCheckAndRestore();
    drawGraph();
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

function drawGraph() {
    // function to draw graph on canvas
    var url = "/api/v1/wl_admin/ajax_homepage";
    $.getJSON(url, function (json_data) {
        $('#user_count').html(json_data.user_count);
        $('#test_count').html(json_data.test_count);

        prepareDeviceAndTestDataset(json_data);
        drawPieChart(deviceAndTestData.exam_dist, 'exam_dist');
        drawPieChart(deviceAndTestData.signup_dist, 'signup_dist', true);
        drawPieChart(deviceAndTestData.payment_dist, 'payment_dist', true);
    });
}

function drawPieChart(dataset, id, pointer_on_hover = false) {
    // Funtion to draw pie chart on Canvas
    if (dataset != undefined && dataset.data_values.length) {
        var pieChart = new Chart($(`#${id}`), {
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
                        $(`#${id}_legend`).css('height', "130px");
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
                        if(pointer_on_hover) $(`#${id}`).css("cursor", el[0] ? "pointer" : "default");
                    }
                }
            }
        });
        $(`#${id}_legend`).html(pieChart.generateLegend());
        $(`#${id}`).data('graph', pieChart);
    } else {
        $(`#${id}`).parent().html('<h2>No Data</h2>');
    }
}

function changeToLabelPieChart(evt, id_prefix) {
    // render new pie chart for the label of existing pie chart. It will replace the existing pie chart.
    var activePoints = $(`#${id_prefix}_dist`).data('graph').getElementsAtEvent(evt);
    if(activePoints.length) {
        var clickedElementindex = activePoints[0]["_index"];
        var label = $(`#${id_prefix}_dist`).data('graph').data.labels[clickedElementindex];
        if(label in deviceAndTestData[`${id_prefix}_label_dist`]) {
            toggleCanvas(`#${id_prefix}_dist`, `#${id_prefix}_label_dist`);
            $(`#back_${id_prefix}`).show();
            drawPieChart(deviceAndTestData[`${id_prefix}_label_dist`][label], `${id_prefix}_label_dist`);
        }
    }
}

function prepareDeviceAndTestDataset(data) {
    function sortDeviceAndTestData(dataset, total_value) {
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
        // populate deviceAndTestDataset
        var res_dataset = makeObject();
        $.each(dataset, function() {
            res_dataset.data_names.push(this.label);
            res_dataset.data_values.push(this.data);
            res_dataset.bg_colors.push(getRandomColorHex2());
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
        var device_data = sortDeviceAndTestData(data_grouped_by_device, total_device);
        final_device_dist.device_dist = populateDataset(device_data);

        $.each(data_grouped_by_label, function(device, value) {
            var device_label_data = sortDeviceAndTestData(value,  data_grouped_by_device[device]);
            final_device_dist.device_label_dist[device] = populateDataset(device_label_data);
        });
        return final_device_dist;
    }

    // exam dataset
    var total_test = 0;
    var exam_dist = {}
    $.each(data.exam_dist, function(_, value) {
        if(value[0].trim() == '') {
            value[0] = "Others";
        }
        exam_dist[value[0]] = value[1];
        total_test += value[1];
    });
    var exam_data = sortDeviceAndTestData(exam_dist, total_test);
    deviceAndTestData.exam_dist = populateDataset(exam_data);

    // signup dataset
    var signup_dist = prepareDeviceData(data.signup_dist);
    deviceAndTestData.signup_dist = signup_dist.device_dist;
    deviceAndTestData.signup_label_dist = signup_dist.device_label_dist;

    // payment dataset
    var payment_dist = prepareDeviceData(data.payment_dist);
    deviceAndTestData.payment_dist = payment_dist.device_dist;
    deviceAndTestData.payment_label_dist = payment_dist.device_label_dist;
}

function showMainPieChart(id_prefix) {
    // This function will hide signup_label and payment_label chart and display signup and payment chart according to id_prefix
    // id_prefix will be signup in case of signup chart
    // and payment in case of payment chart
    if ($(`#${id_prefix}_label_dist`).data('graph')) {
        $(`#${id_prefix}_label_dist`).data('graph').destroy();
    }
    toggleCanvas(`#${id_prefix}_label_dist`, `#${id_prefix}_dist`);
    $(`#back_${id_prefix}`).hide();
}

function toggleCanvas(id1, id2) {
    // funtion to decide which pie chart should be displayed on the canvas.
    $(`${id1}_legend`).hide();
    $(id1).hide();
    $(`${id1}_wrapper`).hide();
    
    $(`${id2}_legend`).show();
    $(id2).show();
    $(`${id2}_wrapper`).show();
}

function getRandomColorHex1(name) {
    var hex = "",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += name.charCodeAt(i - 1);
    }
    return color;
}

function getRandomColorHex2() {
    var hex = "0123456789ABCDEF",
        color = "#";
    for (var i = 1; i <= 6; i++) {
        color += hex[Math.floor(Math.random() * 16)];
    }
    return color;
}