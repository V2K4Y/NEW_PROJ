"use strict";
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var ORDER_VAL = null;   // Store order value to get data in given order
var EXAM_NAME = null;   // Store Exam name to sort data to searched exam name
var BOOK_DATA = null;   // Store book data for later use
var PAGE_MAX_DATA = 50; // Max pagination data 
window.onload = init();

function init() {
    loadTableData();
}


//################################ BOOK TABLE ########################################

function loadTableData(page_id = 1, order_by=null) {
    /*
    Loads data for book detail table
        STEP 1: Generate request DS based on values from current filter
        STEP 2: API call to update paginated table in general
    */
    var url = `/wl_admin/analytics/book_details?action=get_book_details`;
    // STEP 2: API call to update paginated table in general
    let request_ds = (ORDER_VAL) ? {'order_by': ORDER_VAL, 'page': page_id} : {'page': page_id};
    if (EXAM_NAME) {
        request_ds['exam_name'] = EXAM_NAME;
    }
    $.getJSON(url, request_ds, function (response) {
        var json_data = response.result.data;
        var html_table = "", html_footer = "";
        if (json_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results'], json_data['qc_last_updated_date'], page_id, order_by);
            // Update pagination numbers with correct URLs
            var no_of_pages = Math.ceil(json_data['count'] / PAGE_MAX_DATA);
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
                <nav aria-label="..." style="float: inline-end;">
                    <ul class="pagination flex-wrap">
                        ${html_footer}
                    </ul>
                </nav>`;
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Data</div>
                </div>`;
        }
        $('#book_table').html(html_table);                                               // Update table
        $("#card_book_table .card-footer").html(html_footer);                            // Update footer
        $('#card_book_table').fadeTo(500, 1);                                            // Fade-in card
    });
}


function generateTableHTML(filter_data, qc_updated_date, page_id = 1, order_by=null) {
    var html = "";
    let order_by_check = ['test_0', 'test_1', 'utest_0', 'utest_1', 'books_0', 'books_1', 'qc_0', 'qc_1'];  // Ckeck given id to hide the sorting sign(up or down arrow).
    let order_by_css = ['style="display: inline-block; cursor: pointer;"', 'style="display: none"'];
    BOOK_DATA = filter_data;
    $.each(filter_data, function (index, data) {
        // Show QC value HTML
        let tick_html = '';
        if (data[8] == 100) {
            tick_html = `
                <span class="triangle_shape" title="100% Book Level QC"></span>
                <span title="100% Book Level QC" style="cursor: default; color: white; font-size:16px; position: absolute; top: -3px; right: 3px">&#10003;</span>
                `;
        }
        else if (data[8] > 0) {
            tick_html = `
                <span class="triangle_shape" title="${data[8] + "%"} Book Level QC" style="border-top: 25px solid #ffc107;"></span>
                <span title="${data[8] + "%"} Book Level QC" style="cursor: default; color: black; font-size:8px; position: absolute; top: 2px; right: 1px">${data[8]}%</span>
                `;
        }
        else if (data[8] == 0) {
            tick_html = `
                <span class="triangle_shape" title="${data[8] + "%"} Book Level QC" style="border-top: 25px solid #ed5249;"></span>
                <span title="${data[8] + "%"} Book Level QC" style="cursor: default; color: white; font-size:8px; position: absolute; top: 2px; right: 1px">${data[8]}%</span>
                `;
        }

        html += `
            <tr>
                <td>${index + 1 + (page_id - 1) * PAGE_MAX_DATA}</td>
                <td>${data[6]}</td>
                <td>${data[7]}</td>
                <td>
                    <div style="display:inline-table">${data[0]}</div>
                    <div style="display: inline-table" data-toggle="tooltip" data-original-title="Show alloted coupons">
                        <button class="btn btn-square btn-block btn-link popup-btn" type="button" data-toggle="modal" onclick="showL3BookDetails(${data[5]}, '${getTimeDifferenceFromCurrentTime(qc_updated_date)}', '${data[6]}', '${data[7]}' , '${data[0]}')">
                            <i class="fa fa-clone fa-flip-horizontal"></i>
                        </button>
                    </div>
                </td>
                </td>
                <td>${data[1] ? data[1] : '-'}</td>
                <td>${data[2]}</td>
                <td style="min-width:11em; position: relative;">
                    ${tick_html}
                    <div style="display:inline-table">${data[3].length}</div>
                    <div style="display: inline-table" data-toggle="tooltip" data-original-title="Show alloted coupons">
                        <button class="btn btn-square btn-block btn-link popup-btn" type="button" data-toggle="modal" onclick="showBookDetails(${index}, '${data[6]}', '${data[7]}' , '${data[0]}')">
                            <i class="fa fa-clone fa-flip-horizontal"></i>
                        </button>
                    </div>
                </td>
                <td>${data[4]}%</td>
            </tr>`;
    });
    html = `
        <table class="table table-bordered text-center mt-2">
            <thead class="thead-light">
                <tr>
                    <th style="vertical-align: middle;">S.No.</th>
                    <th style="vertical-align: middle;">
                        <span>L0 Name</span>
                    </th>
                    <th style="vertical-align: middle;">
                        <span>L1 Name</span>
                    </th>
                    <th style="vertical-align: middle;">
                        <span>Exam Name</span>
                    </th>
                    <th style="vertical-align: middle;">
                        <div>Total Available Tests</div>
                        <span class="order_by ml-3" id="${order_by_check[0]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[0] ? order_by_css[1] : order_by_css[0]}><p>&#x25B2;</p></span>
                        <span class="order_by ml-1" id="${order_by_check[1]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[1] ? order_by_css[1] : order_by_css[0]}><p>&#x25BC;</p></span>
                    </th>
                    <th style="vertical-align: middle;">
                        <div>Used Tests in Book</div>
                        <span class="order_by ml-3" id="${order_by_check[2]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[2] ? order_by_css[1] : order_by_css[0]}><p>&#x25B2;</p></span>
                        <span class="order_by ml-1" id="${order_by_check[3]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[3] ? order_by_css[1] : order_by_css[0]}><p>&#x25BC;</p></span>
                    </th>
                    <th style="vertical-align: middle;">
                        <div>Total Books</div>
                        <span class="order_by ml-3" id="${order_by_check[4]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[4] ? order_by_css[1] : order_by_css[0]}><p>&#x25B2;</p></span>
                        <span class="order_by ml-1" id="${order_by_check[5]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[5] ? order_by_css[1] : order_by_css[0]}><p>&#x25BC;</p></span>
                    </th>
                    <th style="vertical-align: middle;">
                        <div>
                            <div>Question Level QC</div>
                            <span class="order_by ml-3" id="${order_by_check[6]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[6] ? order_by_css[1] : order_by_css[0]}><p>&#x25B2;</p></span>
                            <span class="order_by ml-1" id="${order_by_check[7]}" onclick="showSortedData(this.id)" ${order_by == order_by_check[7] ? order_by_css[1] : order_by_css[0]}><p>&#x25BC;</p></span>
                        </div>
                        <div class="text-muted small margin-left-md google_play_data_last_fetch" style="vertical-align: middle;">Last Updated ${getTimeDifferenceFromCurrentTime(qc_updated_date)} ago</div>
                    </th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;
    return html;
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

function showBookDetails(idx, l0_name, l1_name, l2_name) {
    let html = '';
    if(BOOK_DATA[idx][3].length) {
        $.each(BOOK_DATA[idx][3], function(index, data) {
            html += `
                <tr>
                    <td>${data[0]}</td>
                    <td>${data[1]}</td>
                    <td>${data[2]}</td>
                    <td>${data[3] && !(data[3] == 'None') ? getTimeDifferenceFromCurrentTime(data[3]) + ' ago' : 'Not Available'}</td>
                    <td>${data[4]}%</td>
                </tr>`;
        });
        html = `
            <table class="table table-bordered animated fadeIn text-center">
                <thead class="thead-light">
                    <tr>
                        <th>Book Id</th>
                        <th>Book Title</th>
                        <th>Book Subtitle</th>
                        <th>Last Updated Date</th>
                        <th>Book Level QC</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>`;
    } else {
        html += `<div class="text-center">Data Not Available</div>`
    }
    $('#book_details').html(html);
    let book_details_title_html = [l0_name, l1_name, l2_name].join(' <i class="icons cui-chevron-right"></i> ')
    $('#myLargeModalLabel').html(`${book_details_title_html} Exam Book Details`);
    $('#book').modal('show');
    return html;
};

function showL3BookDetails(l2_id, qc_updated_date, l0_name, l1_name, l2_name) {
    let url = `/wl_admin/analytics/book_details?action=get_l3_book_details&l2_id=${l2_id}`
    $.getJSON(url, function(response) {
        let l3_book_data = response.result.data;
        let html = '';
        if (l3_book_data.length) {
            $.each(l3_book_data, function(index, data) {
                html += `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${data[0]}</td>
                        <td>${data[1]}</td>
                        <td>${data[2]}</td>
                        <td>${data[3]}%</td>
                    </tr>`;
                });
                html = `
                    <table class="table table-bordered animated fadeIn text-center">
                        <thead class="thead-light">
                            <tr>
                                <th>S.No</th>
                                <th>L3 Name</th>
                                <th>Total Tests</th>
                                <th>Used Tests in Book</th>
                                <th>Total QC
                                    <div class="text-muted small margin-left-md google_play_data_last_fetch" style="vertical-align: middle;">Last Updated ${qc_updated_date} ago</div>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            ${html}
                        </tbody>
                    </table>`;
        } else {
            html += `<div class="text-center">Data Not Available</div>`
        }
        let l2_breakdown_title_html = [l0_name, l1_name, l2_name].join(' <i class="icons cui-chevron-right"></i> ')
        $('#myLargeModalLabel_3').html(`${l2_breakdown_title_html} Exam L3 Breakdown`);
        $('#l3_book_details').html(html);
        $('#l3_book').modal('show');
    })
};

// ##################################### EVENT LISTENERS ##############################################

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        e.preventDefault();         // Prevent default behaviour
        return searchByExam();
    }
});

function searchByExam() {
    EXAM_NAME = $('#search_exam').val();
    loadTableData(1);
}
//##################################### UTILITY FUNCTIONS #################################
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

function showSortedData(order_value) {
    ORDER_VAL = order_value;
    loadTableData(1, ORDER_VAL);
}
//#######################################################################################