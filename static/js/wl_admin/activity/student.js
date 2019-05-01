"use strict";

var CONST_SEC = 1000;
var CONST_MIN = CONST_SEC*60;
var CONST_HOUR = CONST_MIN*60;
var CONST_DAY = CONST_HOUR*24;
var CONST_MONTH = CONST_DAY*30;

window.onload = init();

function init() {
    getStusentsDetails();
}

function getStusentsDetails(page_id = null, user = null) {
    var html = "";
    var ext = "";
    if (user == null && page_id == null) {
        ext = "";
    }
    else if (user == null) {
        ext = "page="+page_id;
    }
    else if (page_id == null) {
        ext = "page="+user;
    }
    else if (user != null && page_id != null) {
        ext = "page="+page_id+"&user="+user;
    }
    var url = "/api/v1/wl_admin/ajax_student_activity?" + ext;
    var current_page = page_id ? page_id : 1;
    $.getJSON(url, function (response) {
        var json_data = response.result.data;
        if (json_data.user_count) {
            $.each(json_data.data, function (index, data) {
                html += `
                    <tr>
                        <td>${index + 1 + (current_page - 1) * 50}</td>
                        <td>${data[0]}</td>
                        <td>${data[1]}</td>
                        <td>${data[2]}</td>
                        <td>${data[3]}</td>
                        <td>${data[4]}</td>
                        <td>
                            <div>${nonDevReadableDateTime(data[5])}</div>
                            <div class="small text-muted">${getTimeDifference(data[5])}</div>
                        </td>
                        <td><button onclick="getTestDetails(${data[6]}, '${encodeURI(data[0])}')" type="button" class="btn ${data[4]!=0?'btn-primary':''} btn-sm" data-toggle="modal" data-target=".docs-example-modal-lg" ${data[4]==0?'disabled>No Test Given':'>Click Here'}</button></td>
                    </tr>
                `;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Name</th>
                            <th scope="col">Phone</th>
                            <th scope="col">Email</th>
                            <th scope="col">No of Packages Bought</th>
                            <th scope="col">No of Test Attempted</th>
                            <th scope="col">Date Joined</th>
                            <th scope="col">Tests Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>
            `;
            // Update table
            $("#student_table").html(html);
            html = "";
            var no_of_pages = Math.ceil(json_data.user_count / 50);
            var pages_with_pagination = pagination(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html += `
                        <li class="page-item"><a class="page-link dot-pagination">${data}</a></li>
                    `;
                }
                else {
                    if (user) {
                        html += `
                            <li onclick="getStusentsDetails(${data}, '${user}');" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>
                        `;        
                    }
                    else {
                        html += `
                            <li onclick="getStusentsDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>
                        `; 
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
                            <td>${index + 1}</td>
                            <td>${data[6]} <i class="icons cui-chevron-right"></i>${data[7]} <i class="icons cui-chevron-right"></i>${data[8]} <i class="icons cui-chevron-right"></i>${data[9]} <i class="icons cui-chevron-right"></i>${data[0]}</td>
                            <td>${data[1]}</td>
                            <td>${data[2]}</td>
                            <td>
                                <div>${nonDevReadableDateTime(data[3])}</div>
                                <div class="small text-muted">${getTimeDifference(data[3])}</div>
                            </td>
                            <td><a href="/my_report/${data[5]}/${data[4]}?user=${user_name}" target="_blank">View Report</a></td>
                        </tr>
                    `;
                });
                html = `
                    <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                        <thead class="thead-light">
                            <tr>
                                <th scope="col">#</th>
                                <th scope="col">Test Name</th>
                                <th scope="col">Student Score</th>
                                <th scope="col">Topper Score</th>
                                <th scope="col">Test Date</th>
                                <th scope="col">Report</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${html}
                        </tbody>
                    </table>
                `;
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

//#######################################################################################