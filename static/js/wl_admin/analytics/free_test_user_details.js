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

window.onload = init();

function init() {
    initializeDateRangePicker();
    updateFieldsByUrlArguments();
    updateUserDetailTable();
}

function updateUserDetailTable(page_id = 1) {
   function generateRequestDS() {
        // Generate the datastructure that will be sent to the server as part of POST request
        let request_ds = {};
        let from_date = null, to_date = null;
        if($("#date_filter").val()) {
            let date_range = $("#date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;
        let exam_name = null;
        if($('button[name="free_test_package_name"] span').html()) {
            exam_name = $('button[name="free_test_package_name"] span').html();
            exam_name = exam_name.replace('&amp;', '&');
        }
        request_ds['exam_name'] = exam_name;
        return request_ds;
    }

    function generateTableHTML(filter_data, page_id = 1) {
        var html = "";
        $.each(filter_data, function (index, data) {
            html += `
                <tr>
                    <td>${index + 1 + (page_id - 1) * 50}</td>
                    <td>${data[0]}</td>
                    <td>${data[1] ? data[1] : '-'}</td>
                    <td>${data[2]}</td>
                    <td style="min-width: 8em;">
                        <div>${localDatetimeString(data[3])}</div>
                        <div class="small text-muted">${getTimeDifferenceFromCurrentTime(data[3])}</div>
                    </td>
                    <td>
                        <button onclick="getStudentTestReprtsById(${data[5]}, '${encodeURI(data[0])}')" type="button" class="btn ${data[4] ==0 ? '':'btn-primary'} btn-sm" ${data[4] == 0 ? 'disabled': ''}>
                            ${data[4] == 0 ? 'No Test Given':'Check Report'}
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
                        <th>Date Joined</th>
                        <th>Tests Report</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        return html;
    }

    let url = `/wl_admin/analytics/free_test_user_details?action=get_user_details`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    $.get(url, request_ds, function (response) {
        let json_data = response.result.data;
        let html_table = "", html_footer = "";
        if (json_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results'], page_id);
            // Update pagination numbers with correct URLs
            let no_of_pages = Math.ceil(json_data['count'] / 50);
            let pages_with_pagination = pagination(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html_footer += `
                        <li onclick="updateUserDetailTable(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                            <a class="page-link">${data}</a>
                        </li>`;
                }
            });
            html_footer = `
                <nav aria-label="..." style="float: inline-end;">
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
        $('#total_users').html(json_data['count'].toLocaleString("en-IN"));
        $('#user_table').html(html_table);                                               // Update table
        $("#user_detail_table .card-footer").html(html_footer);                            // Update footer
        $('#user_detail_table').fadeTo(500, 1);                                            // Fade-in card
    });
}

function generateTableHTMLforTests (filter_data, page_id, user_name) {
    let html = "";
    let current_page = page_id || 1;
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
            let json_data = resp.result.data;
            let html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
              html_table = generateTableHTMLforTests(json_data['paged_results'], page_id, user_name);
              // Update pagination numbers with correct URLs
              let no_of_pages = Math.ceil(json_data['count'] / 10);
              if(no_of_pages > 1) {
                  // Show Pagination only if "no_of_pages" is more than 1
                  let pages_with_pagination = pagination(page_id, no_of_pages);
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
                      <nav aria-label="..." style="float: inline-end;">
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
// ###########################################################################################################

// ######################################### Date Range Util #################################################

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

function clearDateFilter() {
    $('#date_filter').val('');
    updateUserDetailTable();
}

// ###########################################################################################################

// ####################################### UTILITY FUNCTION ##################################################

function updateFieldsByUrlArguments() {
    // Update search field from url argument
    let days = getUrlArgument('days');
    let exam_name = getUrlArgument('exam');

    if(days) {
        updateDatedaterangepickerValue(days);
    }
    if(exam_name) {
        $('button[name="free_test_package_name"] span').html(exam_name);
        $('button[name="free_test_package_name"]').parent().parent().fadeIn(500);
    }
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

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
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