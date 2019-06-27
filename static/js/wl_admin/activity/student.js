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

function init(resetStudentTable = false) {
    // "init()" can be called at reset button click as well. hence cleaning in case old data remained.
    $("#search_text").val("");
    $("#select_device")[0].selectedIndex = -1;
    $("#select_days")[0].selectedIndex = -1;

    if(resetStudentTable) {
        // remove query arguments (if any) from the url without page refresh
        window.history.pushState({}, document.title, window.location.pathname);
        // update student details table
        initializeStudentTable();
    } else {
        simplePageLoad();
    }
}

function initializeStudentTable() {
    // if every DOM element has been initialized, update fields by URL Arguments
    updateFieldsByUrlArguments();
    // if everything has been done, get students details
    getStudentsDetails();
}

function simplePageLoad() {
    if($('#select_device > option').length) {
        return;
    } 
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
            $("#select_device").html(html);
            $("#select_device")[0].selectedIndex = -1;
        }
    }).done(initializeStudentTable);
}

function getStudentsDetails(page_id = null) {
    var user = $("#search_text").val();
    var device = $("#select_device").val();
    var days = $("#select_days").val();
    var html = "";
    var args = ["action=search"];
    if(page_id != null) {
        args.push("page="+page_id);
    }
    if(user != null && user.trim() != '') {
        args.push("user="+user);
    }
    if(device != null && device.trim() != '') {
        args.push("device="+device);
    }
    if(days != null && days.trim() != '') {
        args.push("days="+days);
    }
    args = args.join('&');
    var url = `/api/v1/wl_admin/ajax_student_activity?${args}`;
    var current_page = page_id ? page_id : 1;
    $.getJSON(url, function (response) {
        var json_data = response.result.data;
        if (json_data.user_count) {
            $.each(json_data.data, function (index, data) {
                var device_info_array = data[7].split('|');
                var device_name = device_info_array[0];
                if(device_info_array.length > 2 && device_info_array[2].trim() != '-') {
                    device_name += " : " + device_info_array[2];
                }
                html += `
                    <tr>
                        <td class="align-middle">${index + 1 + (current_page - 1) * 50}</td>
                        <td class="align-middle">${data[0]}</td>
                        <td class="align-middle">${data[1]}</td>
                        <td class="align-middle">${data[2]}</td>
                        <td class="align-middle">${data[3]}</td>
                        <td class="align-middle">${data[4]}</td>
                        <td class="align-middle" style="min-width: 8em;">
                            <div>${nonDevReadableDateTime(data[5])}</div>
                            <div class="small text-muted">${getTimeDifference(data[5])}</div>
                        </td>
                        <td><button onclick="getTestDetails(${data[6]}, '${encodeURI(data[0])}')" type="button" class="btn ${data[4]!=0?'btn-primary':''} btn-sm" data-toggle="modal" data-target=".docs-example-modal-lg" ${data[4]==0?'disabled>No Test Given':'>Click Here'}</button></td>
                        <td class="align-middle">${device_name}</td>
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th class="align-middle">#</th>
                            <th class="align-middle">Name</th>
                            <th class="align-middle">Phone</th>
                            <th class="align-middle">Email</th>
                            <th class="align-middle">No of Packages Bought</th>
                            <th class="align-middle">No of Test Attempted</th>
                            <th class="align-middle">Date Joined</th>
                            <th class="align-middle">Tests Details</th>
                            <th class="align-middle">Signup Device</th>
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
                    if (user) {
                        html += `<li onclick="getStudentsDetails(${data}, '${user}', ${device_search});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>`;
                    } else {
                        html += `<li onclick="getStudentsDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>`;
                    }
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
                            <td class="align-middle">${index + 1}</td>
                            <td class="align-middle" style="min-width: 16em;">${data.slice(6, 11).concat([`<u>${data[0]}</u>`]).join(NAME_SEPARATORS)}</td>
                            <td class="align-middle">${data[1]}</td>
                            <td class="align-middle">${data[2]}</td>
                            <td class="align-middle" style="min-width: 8em;">
                                <div>${nonDevReadableDateTime(data[3])}</div>
                                <div class="small text-muted">${getTimeDifference(data[3])}</div>
                            </td>
                            <td class="align-middle">
                                <a href="/my_report/${data[5]}/${data[4]}?user=${user_name}" target="_blank">View Report</a>
                            </td>
                        </tr>`;
                });
                html = `
                    <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                        <thead class="thead-light">
                            <tr>
                                <th class="align-middle">#</th>
                                <th class="align-middle">Test Location</th>
                                <th class="align-middle">Student Score</th>
                                <th class="align-middle">Topper Score</th>
                                <th class="align-middle">Test Date</th>
                                <th class="align-middle">Report</th>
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


//##################################### UTILITY FUNCTIONS #################################

function nonDevReadableDateTime(date) {
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date + " UTC")).toLocaleDateString("en-US", options);
}

function getTimeDifference(date) {
    var difference_ms = (new Date()).getTime() - (new Date(date + " UTC")).getTime();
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
    $("#search_text").val(user);
    $("#select_device").val(device);
    $("#select_days").val(days);
}
//#######################################################################################