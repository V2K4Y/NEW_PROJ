"use strict";

// Separators used for separating level names to show L5 location for test given by student
var NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;

// #########################################
// Constants used by function 'getTimeDifferenceFromCurrentTime()' for time beautification 
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
//#########################################

var SEARCH_FIELDS = ['user_info', 'xda_device', 'android_device', 'exam_name'];
var MULTI_LINE_CHART_DS = {};                   // Store dataset for multi-line series graph
var MULTI_LINE_CHART_INSTANCE = null;           // Store chart_js instance for the multi-line series graph
var ANDROID_DEVICE_ID = null;                   // Store id of "android", which will be used to identify whether selected device is android or not.

window.onload = init();

function init() {
    /*
    Promise 1: XDA Device Call
    The value of "xda_device" is used to decide for which device data is needed. Since the option for this dropdown is
    updated from ajax call and it is necessary to update this field from the url arguement. That's why it gets necessary to
    use "promise" for the api call.
    */
    var promise_1 = new Promise(resolve => {
        var url = '/wl_admin/analytics/signups?action=get_xda_devices';
        $.get(url, function(resp) {
            var data = resp.result.data;

            // Update "xda_device" dropdown
            var html = '<option value="" selected>All</option>';
            $.each(data, function(_, node) {
                html += `<option value="${node[0]}">${getNiceName(node[1])}</option>`;
                if(node[1] == 'android') {
                    ANDROID_DEVICE_ID = node[0];
                }
            });
            $('#xda_device').html(html);
            resolve();
        });
    });

    var pending_promises = [promise_1];
    // Promise 2: Anroid Package Call
    if(getUrlArgument('device')) {
        pending_promises.push(updateAndroidDeviceDropdown());
    }

    initializeDateRangePicker();        // Initialize daterangepicker
    initializeSelectPicker();           // Initialize selectpicker

    // Update UI if all promises succeed
    Promise.all(pending_promises).then(function() {
        Pace.track(function() {
            updateFieldsByUrlArguments();
            loadGraphData();
            loadTableData();
        });
    });
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#user_info').parent().find('small').html('Search By Email or Phone No.');
    }
}

//################################ SINGUP ANALYTICS GRAPH ########################################

function loadGraphData() {
    /*
    Loads data for student detail table
        STEP 1: Generate request DS based on values from current filter
        STEP 2: API call to draw / update graph
    */

    var url = `/wl_admin/analytics/signups?action=get_graph_data`;
    // STEP 1: Generate request DS based on values from current filter
    var request_ds = generateRequestDS();
    // Post request won't have "show_overall_graph" if we are explicitly interested in "trend_graph"
    var show_trend_graph = $('#signup_trend_checkbox').prop('checked');
    var only_primary_name = true;
    if(!show_trend_graph) request_ds['show_overall_graph'] = true;
    if(request_ds['xda_device'] == ANDROID_DEVICE_ID) {
        request_ds['only_android_package'] = true
        only_primary_name = false;
    }

    // STEP 2: API call to draw / update graph
    let load_animation_node = $('#card_signup_graph .canvasWrapper');
    toggleLoadAnimation(load_animation_node, 'on');

    $.post(url, request_ds, function(response) {
        var json_data = response.result.data;
        prepareGraphDataset(json_data, show_trend_graph, only_primary_name);                    // Prepare graph dataset
        createGraph(function() {
            toggleLoadAnimation(load_animation_node, 'off');
        });
        $("#total_signup").html(MULTI_LINE_CHART_DS['total_value'].toLocaleString("en-IN"));    // Update total signup value
    });
}

//################################ USER SIGNUP TABLE ########################################

function loadTableData(page_id = 1, delete_event = false) {
    /*
    Loads data for student detail table
        STEP 1: Generate request DS based on values from current filter
        STEP 2: API call to update paginated table in general
    */

    var url = `/wl_admin/analytics/signups?action=get_student_details`;

    // STEP 1: Generate request DS based on values from current filter
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    // STEP 2: API call to update paginated table in general
    $.post(url, request_ds, function (response) {
        var json_data = response.result.data;
        var html_table = "", html_footer = "";
        let custom_signup_fields = "";
        if ('custom_signup_form_fields' in json_data) {
            custom_signup_fields = JSON.parse(json_data['custom_signup_form_fields']);
            let temp_arr  = [];
            for (let key in custom_signup_fields) {
                if (!['full_name', 'email', 'phone', 'password', 'country'].includes(custom_signup_fields[key][0])) {
                    temp_arr.push(custom_signup_fields[key])
                }
            }
            custom_signup_fields = temp_arr;
        }
        if (json_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results'], page_id, custom_signup_fields);
            // Update pagination numbers with correct URLs
            var no_of_pages = Math.ceil(json_data['count'] / 50);
            var pages_with_pagination = pagination(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html_footer += `
                        <li onclick="loadTableData(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                            <a class="page-link">${data}</a>
                        </li>`;
                }
            });
            html_footer = `
                <nav aria-label="..." style="float:right;">
                    <ul class="pagination flex-wrap">
                        ${html_footer}
                    </ul>
                </nav>`;
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Students</div>
                </div>`;
        }
        $('#student_table').html(html_table);                                               // Update table
        if (delete_event) {
            $('[data-toggle="tooltip"]').tooltip();
            $('.signups_loader').css('display', 'none');
            $('body').css('overflow','auto');
            generateAlert(true, "Successfully deleted and User's transaction (if any) will be moved to the current admin account");
        }
        $("#card_student_table .card-footer").html(html_footer);                            // Update footer
        $('#card_student_table').fadeTo(500, 1);                                            // Fade-in card
    });
}

function prepareGraphDataset(api_response, show_trend_graph, only_primary_name=true) {
    function pushDataInMultiLineDataset(data, label, total_value) {
        if(!data.length) return;
        MULTI_LINE_CHART_DS['data'].push({
            label: getNiceName(label),
            data: data,
            fill: false,
            borderWidth: 2,
            pointRadius: 2,
            pointHoverRadius: 2,
            total_value: total_value,
        });
    }

    function aggregateDateByDate(dataset) {
        // Aggregate user signup data according to date
        var data = [];
        $.each(dataset, function(_, node) {
            data.push({ x: node[0], y: node[1] });
            MULTI_LINE_CHART_DS['total_value'] += node[1];
        });
        pushDataInMultiLineDataset(data, 'Total Signup', MULTI_LINE_CHART_DS['total_value']);
    }

    function aggregateDateByDevice(dataset, only_primary_name) {
        // Aggregate user signup data according to device name and date
        var dataset_clubbed_by_device = {};
        $.each(dataset, function(_, node) {
            var device = deviceNameInterpret(node[0], only_primary_name);
            if(!(device in dataset_clubbed_by_device)) {
                dataset_clubbed_by_device[device] = {
                    'data': [],
                    'total_value': 0
                };
            }
            dataset_clubbed_by_device[device]['data'].push({ x: node[1], y: node[2] });
            dataset_clubbed_by_device[device]['total_value'] += node[2];
        });

        $.each(dataset_clubbed_by_device, function(device, node) {
            // Push device data to multi-line chart DS
            pushDataInMultiLineDataset(node['data'], device, node['total_value']);
            // Accumulating "total_signup" value here, will make sure there is no mismatch in the values plotted in graph and the actual total signup value
            MULTI_LINE_CHART_DS['total_value'] += node['total_value'];
        });
        // sort line series by total signup value. It will help to draw legends with some sense of ordering
        MULTI_LINE_CHART_DS['data'].sort(function(a, b) {
            return b.total_value - a.total_value;
        });
    }

    // #####################################################################################################

    let unit = api_response['date_unit'];
    let date_format = getDateFormatFromDateUnit(unit);

    /* Generate multi line chartjs data-structure */
    MULTI_LINE_CHART_DS = {
        'data': [],
        'unit': unit,
        'date_format': date_format,
        'total_value': 0,
    };

    if(show_trend_graph) {
        aggregateDateByDevice(api_response['data'], only_primary_name);
    } else {
        aggregateDateByDate(api_response['data']);
    }
}

function createGraph(removeLoadingAnimationCallback) {
    if(MULTI_LINE_CHART_INSTANCE != null) {
        MULTI_LINE_CHART_INSTANCE.destroy();
    }
    if(!MULTI_LINE_CHART_DS['data'].length) {
        removeLoadingAnimationCallback();
        $("#card_signup_graph .canvasAreaWrapper").hide();
        $("#card_signup_graph .chart-legend").hide();
        $("#card_signup_graph .no_data").fadeIn(500);
        return;
    }
    // Showing graph initially makes the graph animation visible
    $('#card_signup_graph').fadeTo(500, 1);                     // Show Card
    $('#card_signup_graph .canvasAreaWrapper').fadeIn(500);     // Show Canvas
    $('#card_signup_graph .no_data').hide();                    // Hide no-data message
    $('#card_signup_graph .chart-legend').css('height', "");    // Reset Height of legend div
    $('#card_signup_graph .chart-legend').fadeIn(500)           // Show legend div

    MULTI_LINE_CHART_INSTANCE = new Chart($('#card_signup_graph canvas'), {
        responsive: true,
        type: 'line',
        data: {
            datasets: MULTI_LINE_CHART_DS['data'],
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
                    $('#card_signup_graph .chart-legend').css('height', "85px");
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
    $('#card_signup_graph .chart-legend').html(MULTI_LINE_CHART_INSTANCE.generateLegend());    // Update legend
    removeLoadingAnimationCallback();
}

function toggleLineShow(dataset_index) {
    var meta = MULTI_LINE_CHART_INSTANCE.getDatasetMeta(dataset_index);
    meta.hidden = meta.hidden === null? !MULTI_LINE_CHART_INSTANCE.data.datasets[dataset_index].hidden : null;
    MULTI_LINE_CHART_INSTANCE.update();
    $(`.legend-${dataset_index}`).toggleClass('strike-through-text');
}

function generateTableHTML(filter_data, page_id = 1, custom_signup_fields) {
    function getXDADeviceName(device_name, package_name) {
        if(package_name == '-') package_name = "unknown_android";
        return (package_name == null) ? device_name : `${device_name} : ${package_name}`;
    }

    let special_client = $('#wlc_id').text();
    let additional_html = '';
    if (special_client == '189') {
        additional_html = `<th>Branch</th><th>School / College</th><th>Course Enrolled For</th><th>qualification</th>`;
    } else if (special_client == '256') {
        additional_html = `<th>College Name</th><th>Branch</th><th>State</th><th>Pincode</th>`;
    } else if (special_client === '412') {
        additional_html = `<th>Course</th>`;
    } else if (special_client == '479') {
        additional_html = `<th>Class Name</th><th>Coaching Name</th><th>Father's Name</th><th>DOB</th>`;
    } else if (special_client == '558') {
        additional_html = `<th>Institute Name</th>`;
    } else if (special_client == '550') {
        additional_html = `<th>District</th><th>State</th>`;
    } else if (special_client == '707') {
        additional_html = `<th>Institute Name</th><th>State</th>`;
    } else if (special_client == '840') {
        additional_html = `<th>Father's Name</th><th>Mother's Name</th><th>Class Name</th>`;
    } else if (special_client == '851') {
        additional_html = `<th>Income Certificate No.</th>`;
    } else if (special_client == '882') {
        additional_html = `<th>Referral Code</th>`;
    } else if (special_client == '886') {
        additional_html = `<th>City</th><th>Exam Name</th>`;
    } else if (special_client == '812') {
        additional_html = `<th>City</th><th>State</th>`;
    } else if (special_client == '967') {
        additional_html = `<th>Coaching Name</th>`;
    } else if (special_client == '953') {
        additional_html = `<th>Class</th>`;
    } else if (special_client == '710') {
        additional_html = `<th>State</th>`;
    } else if (special_client == '978') {
        additional_html = `<th>Exam Category</th>`;
    } else if (special_client == '1030') {
        additional_html = `<th>College/Institute</th>`;
    } else if (special_client == '1091') {
        additional_html = `<th>State Name</th><th>City Name</th><th>Year Of Passing</th><th>Stream Of 12th</th>`;
    } else if (special_client == '1095') {
        additional_html = `<th>Father's Name</th><th>Mother's Name</th><th>Qualification</th><th>Experience</th><th>Parent's Occupetion</th>`;
    } else if (special_client == '1196') {
        additional_html = `<th>Student Serial Number</th><th>Parent Type</th><th>Parent Name</th><th>Address</th><th>Fees</th><th>Fee Receipt Number</th>`;
    } else if (special_client == '1268') {
        additional_html = `<th>Partner Code</th><th>Promoter Code</th>`;
    } else if (special_client == '1364') {
        additional_html = `<th>City</th><th>Qualification</th><th>Aadhar/PAN</th>`;
    } else if (special_client == '1398') {
        additional_html = `<th>Coaching Code</th>`;
    } else if (special_client == '1521') {
        additional_html = `<th>State</th><th>District</th><th>Pincode</th>`;
    } else if (special_client == '1894') {
        additional_html = `<th>Father's Name</th><th>Batch</th>`;
    } else if (special_client == '616') {
        additional_html = `<th>Institute Name</th>`;
    } else if (special_client == '1622') {
        additional_html = `<th>State</th><th>City</th><th>Preference</th>`;
    } else if (special_client == '1741') {
        additional_html = `<th>Interested Course</th>`;
    } else if (special_client == '1915') {
        additional_html = `<th>College Name</th>`;
    } else if (special_client == '2412') {
        additional_html = `<th>DOB</th><th>Qualification</th><th>Location</th>`;
    } else if (special_client == '2782') {
        additional_html = `<th>State</th><th>City</th>`;
    } else if (special_client == '2589') {
        additional_html = `<th>City</th><th>Institute Name</th>`;
    } else if (special_client == '2855') {
        additional_html = `<th>School / Coaching Name</th><th>Pincode</th>`;
    } else if (custom_signup_fields.length) {
        custom_signup_fields.forEach(function (field) {
            additional_html += `<th>${field[1]}</th>`;
        });
    }
    var html = "";
    $.each(filter_data, function (index, data) {
        let custom_meta = {};
        let client_td_html = '';
        let special_client_list = ['189', '256', '412', '479', '558', '550', '616', '707', '710', '812','840', '851', '882', '886','953','967','978','1030', '1091', '1095', '1196', '1268', '1364', '1398', '1521', '1622', '1894', '1741', '1915', '2412', '2589', '2782', '2855'];
        let meta_ds = JSON.parse(data[9]);
        if (meta_ds) {
            meta_ds.forEach(element => {
                custom_meta[Object.keys(element)[0]] = element[Object.keys(element)[0]];
            });
        }
        if (special_client_list.includes(special_client)) {
            if (special_client == '189') {
                client_td_html = `
                <td>${custom_meta.coaching_name || ''}</td>
                <td>${custom_meta.school_college_name || ''}</td>
                <td>${custom_meta.course_enrolled_for || ''}</td>
                <td>${custom_meta.qualification == '_ _ _' ? '' : custom_meta.qualification || ''}</td>
                `;
            } else if (special_client == '256') {
                client_td_html = `
                <td>${custom_meta.school_college_name || ''}</td>
                <td>${custom_meta.branch || ''}</td>
                <td>${custom_meta.state || ''}</td>
                <td>${custom_meta.pincode || ''}</td>
                `;
            } else if (special_client === '412') {
                client_td_html = `
                <td>${custom_meta.course_enrolled_for || ''}</td>
                `;
            } else if (special_client == '479') {
                client_td_html = `
                <td>${custom_meta.class_name || ''}</td>
                <td>${custom_meta.coaching_name || ''}</td>
                <td>${custom_meta.father_name || ''}</td>
                <td>${custom_meta.dob ? custom_meta.dob : ''}</td>
                `;
            } else if (special_client == '558') {
                client_td_html = `
                <td>${custom_meta.school_college_name || ''}</td>
                `;
            } else if (special_client == '550') {
                client_td_html = `
                <td>${custom_meta.district || ''}</td>
                <td>${custom_meta.state || ''}</td>
                `;
            } else if (special_client == '707') {
                client_td_html = `
                <td>${custom_meta.school_college_name || ''}</td>
                <td>${custom_meta.state || ''}</td>
                `;
            } else if (special_client == '840') {
                client_td_html = `
                <td>${custom_meta.father_name || ''}</td>
                <td>${custom_meta.mother_name || ''}</td>
                <td>${custom_meta.class_name || ''}</td>
                `;
            } else if (special_client == '851') {
                client_td_html = `<td>${custom_meta.certificate_no || ''}</td>`;
            } else if (special_client == '882') {
                client_td_html = `<td>${custom_meta.referral_code || ''}</td>`;
            } else if (special_client == '886') {
                client_td_html = `
                <td>${custom_meta.city || ''}</td>
                <td>${custom_meta.exam_category || ''}</td>`;    
            } else if (special_client == '812') {
                client_td_html = `
                <td>${custom_meta.city || ''}</td>
                <td>${custom_meta.state || ''}</td>
                `;
            } else if (special_client == '967') {
                client_td_html = `
                <td>${custom_meta.coaching_name || ''}</td>`;
            } else if (special_client == '953') {
                client_td_html = `
                <td>${custom_meta.class_name || ''}</td>
                `;
            } else if (special_client == '710') {
                client_td_html = `<td>${custom_meta.state || ''}</td>`;
            }  else if (special_client == '978') {
                client_td_html = `
                <td>${custom_meta.exam_category || ''}</td>
                `;
            } else if (special_client == '1030') {
                client_td_html = `<td>${custom_meta.school_college_name || ''}</td>`;
            } else if (special_client == '1091') {
                client_td_html = `<td>${custom_meta.state || ''}</td>
                    <td>${custom_meta.city || ''}</td>
                    <td>${custom_meta.year_of_passing || ''}</td>
                    <td>${custom_meta.stream_of_12th || ''}</td>`;
            } else if (special_client == '1095') {
                client_td_html = `
                <td>${custom_meta.father_name || ''}</td>
                <td>${custom_meta.mother_name || ''}</td>
                <td>${custom_meta.qualification || ''}</td>
                <td>${custom_meta.experience || ''}</td>
                <td>${custom_meta.parents_occupation || ''}</td>
                `;
            } else if (special_client == '1196') {
                client_td_html = `
                <td>${custom_meta.student_serial_number || ''}</td>
                <td>${custom_meta.parent_type || ''}</td>
                <td>${custom_meta.parent_name || ''}</td>
                <td>${custom_meta.address || ''}</td>
                <td>${custom_meta.fees || ''}</td>
                <td>${custom_meta.fee_receipt_number || ''}</td>
                `;
            }  else if (special_client == '1268') {
                client_td_html = `
                <td>${custom_meta.partner_code || ''}</td>
                <td>${custom_meta.promoter_code || ''}</td>
                `;
            } else if (special_client == '1364') {
                client_td_html = `
                <td>${custom_meta.city || ''}</td>
                <td>${custom_meta.qualification || ''}</td>
                <td>${custom_meta.adhaar_or_pan || ''}</td>
                `;
            } else if (special_client == '1398') {
                client_td_html = `
                <td>${custom_meta.coaching_code || ''}</td>
                `;
            } else if (special_client == '1521') {
                client_td_html = `
                <td>${custom_meta.state || ''}</td>
                <td>${custom_meta.district || ''}</td>
                <td>${custom_meta.pincode || ''}</td>
                `;
            } else if (special_client == '1622') {
                client_td_html = `
                 <td>${custom_meta.state || ''}</td>
                 <td>${custom_meta.city || ''}</td>
                 <td>${custom_meta.preference || ''}</td>
                `;
                
            } else if (special_client == '1894') {
                client_td_html = `
                <td>${custom_meta.father_name || ''}</td>
                <td>${custom_meta.class_name || ''}</td>
                `;
            } else if (special_client == '1741') {
                client_td_html = `
                <td>${custom_meta.class_name || ''}</td>
                `;
            } else if (special_client == '1915') {
                client_td_html = `<td>${custom_meta.school_college_name || ''}</td>`;
            } else if (special_client == '2412') {
                client_td_html = `
                 <td>${custom_meta.dob || ''}</td>
                 <td>${custom_meta.qualification || ''}</td>
                 <td>${custom_meta.location || ''}</td>
                `;
            } else if (special_client == '2589') {
                client_td_html = `
                 <td>${custom_meta.city || ''}</td>
                 <td>${custom_meta.school_college_name || ''}</td>
                `;
            } else if (special_client == '616') {
                client_td_html = `<td>${custom_meta.school_college_name || ''}</td>`;
            } else if (special_client == '2782') {
                client_td_html = `
                    <td>${custom_meta.state || ''}</td>
                    <td>${custom_meta.city || ''}</td>
                `;
            } else if (special_client == '2855') {
                client_td_html = `
                 <td>${custom_meta.pincode || ''}</td>
                 <td>${custom_meta.coaching_name || ''}</td>
                `;
            }
        } else if (custom_signup_fields.length > 0) {
            custom_signup_fields.forEach(function (field) {
                client_td_html += `<td>${custom_meta[field[0]] || '-'}</td>`;
            });
        }
        let device_naming_abbr = {
            'android' : 'Android',
            'ios' : 'iOS',
            'sso' : 'SSO',
            'unknown_device' : 'Unknown Device',
            'web_desktop' : 'Web Desktop',
            'web_mobile' : 'Web Mobile'
        }
        html += `
            <tr>
                <td>${index + 1 + (page_id - 1) * 50}</td>
                <td>${data[0]}</td>
                <td>${data[1] ? data[1] : '-'}</td>
                <td>${data[2]}</td>
                ${client_td_html}
                <td>${data[3]}</td>
                <td>${data[4]}</td>
                <td style="min-width: 8em;">
                    <div>${localDatetimeString(data[5])}</div>
                    <div class="small text-muted">${getTimeDifferenceFromCurrentTime(data[5])} from <strong> ${getXDADeviceName(data[7], data[8]) ? getXDADeviceName(data[7], data[8]).includes('android') ? device_naming_abbr[getXDADeviceName(data[7], data[8]).split(':')[0]] : device_naming_abbr[getXDADeviceName(data[7], data[8])] : ""} </strong> </div>
                </td>
                <td>
                    <button onclick="getStudentTestReprtsById(${data[6]}, '${encodeURI(data[0])}')" type="button" class="btn ${data[4] ==0 ? '':'btn-primary'} btn-sm" ${data[4] == 0 ? 'disabled': ''}>
                        ${data[4] == 0 ? 'No Test Given':'Check Report'}
                    </button>
                </td>
                <td>
                    <button class="btn btn-sm btn-danger mb-1" type="button" onclick="deleteUser(${data[6]})" data-toggle="tooltip" data-placement="top" data-original-title="Delete user">
                        <i class="fa fa-trash"></i>
                    </button>
                </td>
            </tr>`;
    });
    html = `
        <table class="table table-bordered text-center">
            <thead class="thead-light">
                <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Email</th>
                    ${additional_html}
                    <th>No of Packages Bought</th>
                    <th>No of Test Attempted</th>
                    <th>Signup Details</th>
                    <th>Tests Details</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;
    return html;
}

function generateTableHTMLforTests (filter_data, page_id = null,user_name) {

    var html = "";
    var current_page = page_id || 1;
    $.each (filter_data, function (index, data) {
      html += `
          <tr>
              <td>${index + 1 + (current_page - 1) * 10}</td>
              <td style="min-width: 16em;">${data.slice(6, 11).concat([`<u>${data[0]}</u>`]).join(NAME_SEPARATORS)}</td>
              <td>${data[1]}</td>
              <td>${data[2]}</td>
              <td style="min-width: 8em;">
                  <div>${localDatetimeString(data[3])}</div>
                  <div class="small text-muted">${getTimeDifferenceFromCurrentTime(data[3])}</div>
              </td>
              <td>
                  <a href="/my_report/${data[5]}/${data[4]}?user=${user_name}" target="_blank">View Report</a>
              </td>
          </tr>`;
    });
    html = `
        <table class="table table-bordered animated fadeIn text-center">
            <thead class="thead-light">
                <tr>
                    <th>#</th>
                    <th>Test Location</th>
                    <th>Student Score</th>
                    <th>Topper Score</th>
                    <th>Test Date</th>
                    <th>Report</th>
                </tr>
            </thead>
            <tbody>
                ${html}
            </tbody>
        </table>`;
    return html;
}

function getStudentTestReprtsById(user_id, user_name, page_id=1) {
    if(!user_id) {
        return;
    }

    let url = `/wl_admin/analytics/signups?action=get_student_test_details&user_id=${user_id}&page_id=${page_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            var json_data = resp.result.data;
            var html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
              html_table = generateTableHTMLforTests(json_data['paged_results'], page_id, user_name);
              // Update pagination numbers with correct URLs
              var no_of_pages = Math.ceil(json_data['count'] / 10);
              if(no_of_pages > 1) {
                  // Show Pagination only if "no_of_pages" is more than 1
                  var pages_with_pagination = pagination(page_id, no_of_pages);
                  $.each (pages_with_pagination, function(_, data){
                      if (isNaN(data)) {
                          html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                      } else {
                        let link_info = 'getStudentTestReprtsById('+user_id+',"'+ user_name+'",'+data+');';
                          html_footer += `
                              <li onclick='${link_info}' class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                  <a class="page-link">${data}</a>
                              </li>`;
                      }
                      
                  });
                  html_footer = `
                      <nav aria-label="..." style="float:right;">
                          <ul class="pagination flex-wrap">
                              ${html_footer}
                          </ul>
                      </nav>`;
              }
            }
            else {
                html_table = '<center><h4 class="text-danger">No details avaible</h4></center>';
            }
            $("#test_details").html(html_table);
            $("#modal_footer").html(html_footer);
            $('.modal').modal("show");        
        } else {
            generateAlert(false, "Something went wrong");
        }
    });
}

function applyFilters() {
    loadTableData();
    loadGraphData();
}

function deleteUser(user_id) {
    if (confirm('On confirmation all the data (test report, purchased packages, etc.) related to this user will be deleted.')) {
        $('.signups_loader').css('display', 'flex');
        $('body').css('overflow','hidden');
        $('[data-toggle="tooltip"]').tooltip('hide').tooltip('disable');
        let data = {'user_id' : user_id};
        let url = ` /api/v1/generic_handler?action=delete_user&sub_action=admin_request`;
        $.post(url, data).done(function (response) {
            if (response.status) {
                let delete_event = true
                let page_id = parseInt($('.pagination .active a').text());
                loadTableData(page_id, delete_event);
            } else {
                $('.signups_loader').css('display', 'none');
                $('body').css('overflow','auto');
                generateAlert(false, response.msg);
            }
        }).fail(function () {
            $('.signups_loader').css('display', 'none');
            $('body').css('overflow','auto');
            generateAlert(false, "Something went wrong");
        });
    }
}

function resetFilters() {
    // Remove query arguments from URL
    window.history.pushState({}, document.title, window.location.pathname);
    // Reset form values
    $.each(SEARCH_FIELDS, function(_, html_id) {
        $(`#${html_id}`).val('');
    });

    // Reset date filter
    updateDatedaterangepickerValue();
    $("#xda_device")[0].selectedIndex = 0;

    // Clear "android_device" dropdown
    refreshSelectPicker();

    loadTableData();
    loadGraphData();
};

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};
    $.each(SEARCH_FIELDS, function(_, html_id) {
        var cleaned_val = ($(`#${html_id}`).val() || '').trim();
        if(!cleaned_val) {
            // empty should always be null
            cleaned_val = null;
        }
        request_ds[html_id] = cleaned_val;
    });

    var from_date = null, to_date = null;
    if($("#date_filter").val()) {
        var date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    return request_ds;
}

function pagination(current, last) {
    // pagination system with dot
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

function clearDateFilter() {
    $('#date_filter').val('');
    applyFilters();
}

function getSignupReport() {
    let report_option_value = $("#report_dropdown").val();
    if (!report_option_value) return;
    let url = `/wl_admin/analytics/signups?action=get_students_data&duration=${report_option_value}`;
    let filename = `signup_report_${report_option_value}.csv`;
    $.getJSON(url, function(response) {
        if (response.status) {
            // Generate payment details CSV file
            let data = response.result.data.users_data;
            let custom_signup_fields = "";
            if ('custom_signup_form_fields' in response.result.data) {
                custom_signup_fields = JSON.parse(response.result.data.custom_signup_form_fields);
                let temp_arr  = [];
                for (let key in custom_signup_fields) {
                    if (!['full_name', 'email', 'phone', 'password', 'country'].includes(custom_signup_fields[key][0])) {
                        temp_arr.push(custom_signup_fields[key])
                    }
                }
                custom_signup_fields = temp_arr;
            }
            let csvColumnTitle = 'Name,Email,Phone,Date';
            let special_client = $('#wlc_id').text();
            if (special_client == '189') {
                csvColumnTitle = csvColumnTitle + ',Branch,School / College,Course Enrolled For,qualification';
            } else if (special_client == '256') {
                csvColumnTitle = csvColumnTitle + ",College Name,Branch,State,Pincode";
            } else if (special_client === '412') {
                csvColumnTitle = csvColumnTitle + ",Course";
            } else if (special_client == '479') {
                csvColumnTitle = csvColumnTitle + ',Class Name,Coaching Name,Whatsapp,DOB';
            } else if (special_client == '558') {
                csvColumnTitle = csvColumnTitle + ',Institute Name';
            } else if (special_client == '550') {
                csvColumnTitle = csvColumnTitle + ',District,State';
            } else if (special_client == '840') {
                csvColumnTitle = csvColumnTitle + ",Father's Name, Mother's Name,Class Name";
            } else if (special_client == '851') {
                csvColumnTitle = csvColumnTitle + ',Income Certificate No.';
            } else if (special_client == '882') {
                csvColumnTitle = csvColumnTitle + ',Referral Code';
            } else if (special_client == '886') {
                csvColumnTitle = csvColumnTitle + ',City,Exam Name';    
            } else if (special_client == '707') {
                csvColumnTitle = csvColumnTitle + ',Institute Name,State';
            } else if (special_client == '978') {
                csvColumnTitle = csvColumnTitle + ',Exam Category';
            } else if (special_client == '1091') {
                csvColumnTitle = csvColumnTitle + ',State Name,City Name,Year Of Passing,Stream Of 12th';  
            } else if (special_client == '1095') {
                csvColumnTitle = "Name,Email,Father's Name,Mother's Name,Phone,Qualification,Experience,Parent's Occupation";
            } else if (special_client == '1268') {
                csvColumnTitle = csvColumnTitle + ",Partner Code,Promoter Code";
            } else if (special_client == '1364') {
                csvColumnTitle = csvColumnTitle + ",Qualification,City,Adhaar/PAN";
            } else if (special_client == '1398') {
                csvColumnTitle = csvColumnTitle + ",Coaching Code";
            } else if (special_client == '1521') {
                csvColumnTitle = csvColumnTitle + ",State,District,Pincode";
            }else if (special_client == '1622') {
                csvColumnTitle = csvColumnTitle + ",State,City,Preference"
            } else if (special_client == '1894') {
                csvColumnTitle = csvColumnTitle + ",Father's Name,Batch";
            } else if (special_client == '1741') {
                csvColumnTitle = csvColumnTitle + ',Interested Course';
            } else if (special_client == '1915') {
                csvColumnTitle = csvColumnTitle + ",College Name";
            } else if (special_client == '2412') {
                csvColumnTitle = csvColumnTitle + 'DOB,Qualification,Location';
            } else if (special_client == '2589') {
                csvColumnTitle = csvColumnTitle + ',City,Institute Name';
            } else if (special_client == '616') {
                csvColumnTitle = csvColumnTitle + ",Institute Name";
            } else if (special_client == '2782') {
                csvColumnTitle = csvColumnTitle + ",State,City";
            } else if (special_client == '2855') {
                csvColumnTitle = csvColumnTitle + ",School / Coaching Name,Pincode";
            } else if (custom_signup_fields.length > 0) {
                custom_signup_fields.forEach(function (field) {
                    csvColumnTitle = csvColumnTitle+`,${field[1]}`;
                });
            }
            let csvData = csvColumnTitle + '\n';
            data.forEach(function(row) {
                let special_client_list = ['189','256', '412', '479', '558', '550', '616', '707','710','812', '840', '851', '882','886', '953','967','978','1091', '1095', '1268', '1364', '1398', '1521','1622', '1894', '1741', '1915', '2412', '2589', '2782', '2855'];
                csvData += `"${row[0]}",${row[1]},${row[2]},"${localDatetimeString(row[3])}"`;
                let meta = {};
                let meta_ds = JSON.parse(row[4]);
                if (meta_ds) {
                    meta_ds.forEach(element => {
                        meta[Object.keys(element)[0]] = element[Object.keys(element)[0]];
                    });
                }
                if (special_client_list.includes(special_client)) {
                    if (special_client == '189') {
                        csvData += `,${meta.coaching_name || ''},${meta.school_college_name || ''},${meta.course_enrolled_for || ''},${meta.qualification || ''}\n`;
                    } else if (special_client == '256') {
                        csvData += `, ${meta.school_college_name ? meta.school_college_name: ''}, ${meta.branch ? meta.branch: ''}, ${meta.state ? meta.state: ''}, ${meta.pincode ? meta.pincode: ''}\n`;
                    } else if (special_client === '412') {
                        csvData += `, ${meta.course_enrolled_for ? meta.course_enrolled_for: ''}\n`;
                    } else if (special_client == '479') {
                        csvData += `,${meta['class_name'] || ''},${meta.coaching_name || ''},${meta.whatsapp_no || ''},${meta.dob ? meta.dob : ''}\n`;
                    } else if (special_client == '558') {
                        csvData += `,${meta.school_college_name ? meta.school_college_name : ''}\n`;
                    } else if (special_client == '550') {
                        csvData += `,"${meta.district ? meta.district : ''}","${meta.state ? meta.state : ''}"\n`;
                    } else if (special_client == '707') {
                        csvData += `,"${meta.school_college_name ? meta.school_college_name : ''}","${meta.state ? meta.state : ''}"\n`;
                    } else if (special_client == '840') {
                        csvData += `, ${meta.father_name || ''}, ${meta.mother_name || ''}, ${meta.class_name || ''}\n`;
                    } else if (special_client == '851') {
                        csvData += `,"${meta.certificate_no ? meta.certificate_no : ''}"\n`;
                    } else if (special_client == '882') {
                        csvData += `,"${meta.referral_code ? meta.referral_code : ''}"\n`;
                    } else if (special_client == '886') {
                        csvData += `,"${meta.city ? meta.city : ''}, ${meta.exam_category || ''}"\n`;     
                    } else if (special_client == '812') {
                        csvData += `,"${meta.city ? meta.city : ''}","${meta.state ? meta.state : ''}"\n`;
                    } else if (special_client == '967') {
                        csvData += `,"${meta.coaching_name ? meta.coaching_name : ''}"\n`;
                    } else if (special_client == '710') {
                        csvData += `,"${meta.state ? meta.state : ''}"\n`;
                    } else if (special_client == '978') {
                        csvData += `,"${meta.exam_category ? meta.exam_category : ''}"\n`;
                    }  else if (special_client == '953') {
                        csvData += `,"${meta.class_name ? meta.class_name : ''}\n`;
                    } else if (special_client == '1091') {
                        csvData += `,${meta.state || ''}, ${meta.city || ''}, ${meta.year_of_passing || ''}, ${meta.stream_of_12th || ''}\n`;     
                    } else if (special_client == '1095') {
                        csvData += `,"${meta.father_name || ''}, ${meta.mother_name || ''}, ${meta.qualification ? meta.qualification: ''}, ${meta.experience ? meta.experience: ''}, ${meta.parents_occupation ? meta.parents_occupation: ''},\n`;
                    } else if (special_client == '1268') {
                        csvData += `, ${meta.partner_code ? meta.partner_code: ''}, ${meta.promoter_code ? meta.promoter_code: ''}\n`;
                    } else if (special_client == '1364') {
                        csvData += `, ${meta.qualification ? meta.qualification: ''}, ${meta.city ? meta.city: ''}, ${meta.adhaar_or_pan ? meta.adhaar_or_pan: ''}\n`;
                    } else if (special_client == '1398') {
                        csvData += `, ${meta.coaching_code ? meta.coaching_code: ''}\n`;
                    } else if (special_client == '1521') {
                        csvData += `, ${meta.state ? meta.state: ''}, ${meta.district ? meta.district: ''}, ${meta.pincode ? meta.pincode: ''}\n`;
                    } else if (special_client == '1622') {
                        csvData += `, ${meta.state ? meta.state: ''}, ${meta.city ? meta.city: ''}, ${meta.preference ? meta.preference: ''}\n`;
                    } else if (special_client == '1894') {
                        csvData += `, ${meta.father_name || ''}, ${meta.class_name || ''}\n`;
                    } else if (special_client == '1741') {
                        csvData += `, ${meta.class_name || ''}\n`;
                    } else if (special_client == '1915') {
                        csvData += `, ${meta.school_college_name ? meta.school_college_name : ''}\n`;
                    } else if (special_client == '2412') {
                        csvData += `, ${meta.dob ? meta.dob: ''}, ${meta.qualification ? meta.qualification: ''}, ${meta.location ? meta.location: ''}\n`;
                    } else if (special_client == '2589') {
                        csvData += `, ${meta.city ? meta.city: ''}, ${meta.school_college_name ? meta.school_college_name: ''}\n`;
                    } else if (special_client == '616') {
                        csvData += `, "${meta.school_college_name ? meta.school_college_name : ''}"\n`;
                    } else if (special_client == '2782') {
                        csvData += `, ${meta.state ? meta.state: ''}, ${meta.city ? meta.city: ''}\n`;
                    } else if (special_client == '2855') {
                        csvData += `, ${meta.coaching_name ? meta.coaching_name: ''}, ${meta.pincode ? meta.pincode: ''}\n`;
                    }
                } else if (custom_signup_fields.length > 0) {
                    let data = '';
                    custom_signup_fields.forEach(function (field) {
                        data += `,${meta[field[0]] ? meta[field[0]] : ''}`;
                    });
                    csvData += `${data}\n`;
                } else {
                    csvData += `\n`;
                }
            });

            // Check if the element is already in DOM
            if (!document.getElementById("csvHiddenLink")) {
                $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
            }
            let hiddenElement = document.getElementById("csvHiddenLink");
            hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvData);           // Add the string formated payment data into the href in encoded URI format
            hiddenElement.target = '_blank';
            hiddenElement.download = filename;                                                  // File name
            hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV file
        }
        else {
            generateAlert(false, response.msg);
        }
    }).fail(function() {
        generateAlert(false, 'You are not allowed to download!');
    });
}

// ##################################### EVENT LISTENERS ##############################################

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});


// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        applyFilters();             // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

//##################################### UTILITY FUNCTIONS #################################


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
        // Add loader (the classes used in the nodes below are explicitly defined in "signups.css")
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}

function initializeSelectPicker() {
    $('#android_device').select2({
        'theme': 'bootstrap'
    });
}

function refreshSelectPicker(value = null) {
    /*
    After updating the selected option in select2 dropdown, new values will be displayed by three ways :-
        1. Trigger change event -> This will call "applyFilter()", which will update signup graph and table everytime which is completely unnecessary.
        2. Trigger change.select2 event -> This event will trigger change event at the end, hence it won't work for the same reason.
        3. Destroy select2 and initialize again -> Doing this will not trigger any event hence it is a completely viable solution.
    */

    $('#android_device').select2('destroy');            // Destroy Select2
    $('#android_device').val(value).select2({           // Initialize Select2 again
        'theme': 'bootstrap'
    });
}

function updateAndroidDeviceDropdown() {
    if($('#android_device > option').length) {
        // If "android_devie" is already up-to-date, just show "android_device" dropdown
        $("#android_device").parents('.android_device_filter_col').fadeIn(400);
        return;
    }

    // It gets necessary to use "promise" for this api call because we are selecting the option from here and based on this selection
    // the result is asked for the graph data and signup table data. This is needed only when the url contains the value for this field.

    var url = '/wl_admin/analytics/signups?action=get_android_packages';
    var promise = new Promise(resolve => {
        $.get(url, function(resp) {
            var data = resp.result.data;
            var html = "";
            $.each(data, function(_, node) {
                var device = deviceNameInterpret(node[1], false);
                html += `<option value="${node[0]}">${getNiceName(device)}</option>`;
            });
            $('#android_device').html(html);
            refreshSelectPicker();
            $("#android_device").parents('.android_device_filter_col').fadeIn(400);
            resolve();
        });
    });

    return promise;
}

function showAndroidDeviceFilter(value) {
    if(value == ANDROID_DEVICE_ID) {
        updateAndroidDeviceDropdown();
    } else {
        refreshSelectPicker();
        $("#android_device").parents('.android_device_filter_col').fadeOut(400);
    }
}

function toggleTotalLineSeries() {
    // function to toggle between signup trend graph and total_signup graph
    loadGraphData();
}

function deviceNameInterpret(device_name, only_primary_name) {
    if(only_primary_name) {
        return device_name;
    }
    return (device_name == '-') ? 'Unknown Android' : device_name.split('.').splice(-1)[0];
}

function getDaysGapBetweenDate(from_date, to_date) {
    // Return number of days between from_date and to_date
    from_date = new Date(from_date);
    to_date = new Date(to_date);
    return Math.ceil((to_date.getTime() - from_date.getTime()) / (1000 * 3600 * 24));
}

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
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
        opens: 'right',                     // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        },
        linkedCalendars: false              // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function updateDatedaterangepickerValue(days=null) {
    // update daterange in daterangepicker
    if(days == null) {
        days = 29;                          // Set default date range
    }
    var start_date = moment().subtract(days, 'days');
    var end_date = moment();
    $("#date_filter").data('daterangepicker').setStartDate(start_date);
    $("#date_filter").data('daterangepicker').setEndDate(end_date);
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

function updateFieldsByUrlArguments() {
    // Update search field from url argument
    var days = getUrlArgument('days');
    var user_info = getUrlArgument('user');
    var xda_device = getUrlArgument('primary_device');
    var android_device = getUrlArgument('device');
    let exam_name = getUrlArgument('exam')

    if(days) {
        updateDatedaterangepickerValue(days);
    }
    if(user_info) {
        $('#user_info').val(user_info);
    }
    if(xda_device) {
        $(`#xda_device option:contains(${getNiceName(xda_device)})`).attr('selected', 'selected');
    }
    if(android_device) {
        $(`#android_device option:contains(${getNiceName(android_device)})`).each(function(idx, option) {
            let option_text = $(option).text();
            if(option_text.trim() == getNiceName(android_device)) {
                let option_value = $(option)[0].value;
                refreshSelectPicker(option_value);
                return false;
            }
        });
    }
    // Show free test user data of exam
    if(exam_name) {
        $('input, select, .btn-brand').prop('disabled', true);
        $('.cui-circle-x').hide();
        $('#free_test_details_label').show();
        $('#free_test_details_label li').html(`${exam_name}`);
        let l2_exam_name = document.createElement('input');
        l2_exam_name.setAttribute('id', 'exam_name');
        l2_exam_name.setAttribute('type', 'hidden');
        l2_exam_name.setAttribute('value', exam_name);
        $('body').append(l2_exam_name);
    }
}

function getTimeDifferenceFromCurrentTime(date) {
    date = getStandardDate(date);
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
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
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

function getNiceName(word) {
    if(word == 'sso')         return 'SSO';                         // Change "sso" to "SSO"
    if(word == 'web_mobile')  return 'Mobile Site';                 // Change "web_mobile" to "Mobile Site"
    if(word == 'web_desktop') return 'Desktop Site';                // Change "web_desktop" to "Desktop Site"

    // Convert word of format like "abc_def_ghi" to "abc def ghi"
    word = word.split('_').join(' ');
    word = word.replace(/\w\S*/g, function(txt) {
        // Capitalize first letter of each word separated by space
        return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
    });
    return word;
}

//#######################################################################################