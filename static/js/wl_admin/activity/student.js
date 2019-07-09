"use strict";

// Separators used for separating level names to show L5 location for test given by student
var NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;

// #########################################
// Constants used by function 'getTimeDifference()' for time beautification 
var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;
// #########################################

window.onload = init();

function init() {
    initializeDateRangePicker();
    loadXDADeviceData().then(initializeStudentTable);
}

function loadXDADeviceData() {
    return new Promise(function(resolve, reject) {
        var url = "/api/v1/wl_admin/ajax_student_activity?action=xda_device_types";
        $.getJSON(url, function(response) {
            if(response.status) {
                // Extract device names into set (will prevent duplicates)
                var device_names_set = new Set();
                $.each(response.result.data, function(_, device) {
                    var device_info_array = device.split('|');
                    var device_name = device_info_array[0].trim();
                    // If device name is empty, exclude
                    if(!device_name) return;
                    // If device name can be further refined, take the most appropriate name
                    if(device_info_array.length > 2 && device_info_array[2].trim() != '-') {
                        device_name = device_info_array[2];
                    }
                    device_names_set.add(device_name);
                });
                // Sort name and Generate HTML
                var html = "";
                $.each(Array.from(device_names_set).sort(), function(_, device_name) {
                    html += `<option value="${device_name}">${device_name}</option>`;
                });
                $("#xda_device").html(html);
                $("#xda_device")[0].selectedIndex = -1;
            }
        }).done(resolve);
    })
}

function initializeStudentTable() {
    // if every DOM element has been initialized, update fields by URL Arguments
    updateFieldsByUrlArguments();
    // if everything has been done, get students details
    getStudentsDetails();
    // As there are 2 serial API call we can't wait for the second API call to finish. Hence we are making card visible,
    // after the 2nd call itself
    $('.card').fadeIn();
}

function getStudentsDetails(page_id = 1) {
    var url = `/api/v1/wl_admin/ajax_student_activity`;
    // #########################################################################
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    // #########################################################################
    $.post(url+"?action=get_student_details", JSON.stringify(request_ds), function (response) {
        var json_data = response.result.data;
        if (json_data.user_count) {
            var html = '';
            $.each(json_data.data, function (index, data) {
                var device_info_array = data[7].split('|');
                var device_name = device_info_array[0];
                if(device_info_array.length > 2 && device_info_array[2].trim() != '-') {
                    device_name += " : " + device_info_array[2];
                }
                html += `
                    <tr>
                        <td>${index + 1 + (page_id - 1) * 50}</td>
                        <td>${data[0]}</td>
                        <td>${data[1]}</td>
                        <td>${data[2]}</td>
                        <td>${data[3]}</td>
                        <td>${data[4]}</td>
                        <td style="min-width: 8em;">
                            <div>${nonDevReadableDateTime(data[5])}</div>
                            <div class="small text-muted">${getTimeDifference(data[5])}</div>
                        </td>
                        <td><button onclick="getTestDetails(${data[6]}, '${encodeURI(data[0])}')" type="button" class="btn ${data[4]!=0?'btn-primary':''} btn-sm" data-toggle="modal" data-target=".docs-example-modal-lg" ${data[4]==0?'disabled>No Test Given':'>Click Here'}</button></td>
                        <td>${device_name}</td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th>#</th>
                            <th>Name</th>
                            <th>Phone</th>
                            <th>Email</th>
                            <th>No of Packages Bought</th>
                            <th>No of Test Attempted</th>
                            <th>Date Joined</th>
                            <th>Tests Details</th>
                            <th>Signup Device</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
            // Update table
            $("#student_table").html(html);
            html = "";
            var no_of_pages = Math.ceil(json_data.user_count / 50);
            var pages_with_pagination = pagination(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html += `
                        <li onclick="getStudentsDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                            <a class="page-link">${data}</a>
                        </li>`;
                }
            });
            //Update pagination
            html = `
            <nav aria-label="..." style="float:right;">
                <ul class="pagination">
                    ${html}
                </ul>
            </nav>
            `;
            $(".card-footer").html(html);
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No Activity
                    </div>
                </div>`;
            $('#student_table').html(html);
            $(".card-footer").html('');
        }
    });
}

function getTestDetails(user, user_name) {
    if (user) {
        $("#test_details").html('');
        var url = '/api/v1/wl_admin/ajax_student_activity_test_details?user='+user;
        $.getJSON(url, function (response) {
            var html = '';
            if(response) {
                $.each(response.result.data, function(index, data) {
                    html += `
                        <tr>
                            <td>${index + 1}</td>
                            <td style="min-width: 16em;">${data.slice(6, 11).concat([`<u>${data[0]}</u>`]).join(NAME_SEPARATORS)}</td>
                            <td>${data[1]}</td>
                            <td>${data[2]}</td>
                            <td style="min-width: 8em;">
                                <div>${nonDevReadableDateTime(data[3])}</div>
                                <div class="small text-muted">${getTimeDifference(data[3])}</div>
                            </td>
                            <td>
                                <a href="/my_report/${data[5]}/${data[4]}?user=${user_name}" target="_blank">View Report</a>
                            </td>
                        </tr>`;
                });
                html = `
                    <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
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
            }
            else {
                html = '<center><h4 class="text-danger">No details avaible</h4></center>';
            }
            $("#test_details").html(html);
        });
    }
}

function applyFilters() {
    var request_ds = generateRequestDS();
    // Make sure that at-least 1 filter is filled before initiating API call
    if(Object.values(request_ds).every(function(_) { return _ == null; }) ) {
        generateAlert(false, "Please choose at-least 1 filter !");
    } else {
        getStudentsDetails();
    }
}

function resetFilters() {
    // Remove query arguments from URL
    window.history.pushState({}, document.title, window.location.pathname);
    // Reset form values
    $.each(['user_info', 'xda_device'], function(_, html_id) {
        $(`#${html_id}`).val('');
    });
    // Reset date filter
    $("#date_filter").val('');
    $("#xda_device")[0].selectedIndex = -1;
    getStudentsDetails();
};

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};
    $.each(['user_info', 'xda_device'], function(_, html_id) {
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

//pagination system with dot
function pagination(current, last) {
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

// ##################################### EVENT LISTENERS ##############################################
$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    $(this).val(picker.startDate.format('MMMM D, YYYY') + ' - ' + picker.endDate.format('MMMM D, YYYY'));
});

$('#date_filter').on('cancel.daterangepicker', function(_, picker) {
    $(this).val('');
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

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
        startDate: moment().subtract(30, 'days'),
        endDate: moment(),
        ranges: {
           'Today': [moment(), moment()],
           'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
           'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
           'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
           'Last 7 days': [moment().subtract(7, 'days'), moment()],
           'Last 30 days': [moment().subtract(30, 'days'), moment()],
        },
        opens: 'right',
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        }
    });
}

function nonDevReadableDateTime(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");

    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function updateDatedaterangepickerValue(start_date=null, end_date=null) {
    $("#date_filter").data('daterangepicker').startDate = start_date;
    $("#date_filter").data('daterangepicker').endDate = end_date;
}

function getTimeDifference(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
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

function updateFieldsByUrlArguments() {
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
    var user = getUrlArgument('user');
    var device = getUrlArgument('device');
    var days = getUrlArgument('days');
    $("#user_info").val(user);
    $("#xda_device").val(device);
    if(days) {
        var start_date = moment().subtract(days, 'days');
        var end_date = moment();
        updateDatedaterangepickerValue(start_date, end_date);
        $('#date_filter').val(start_date.format('MMMM D, YYYY') + ' - ' + end_date.format('MMMM D, YYYY'));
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
//#######################################################################################