"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

let LANG_MAP = {};                                                                // Store language name mapped by language id
let PAGE_NAME = null;                                                            // store page name to render

window.onload = init();

function init() {
    let page_name = getUrlArgument('page_name')
    PAGE_NAME = page_name;
    initializeDateRangePicker();
    if (PAGE_NAME === 'qc_history') {
        $('#qc_history_and_non_qc_toggle').show()
    }
    $.getJSON('/static/json/languages_map.json', function(json_data) {
        for(var key in json_data) {
            LANG_MAP[key] = json_data[key]['fullname'];
        }
        applyFilters();
    });
}

function nonQCPassQuestions(lang_code=false) {
    let url = `/wl_admin/content/activity_history?action=non_qc_pass_que&test_id=${atob(getUrlArgument('test_id'))}`;
    if (lang_code) {
        url += `&lang_id=${lang_code}`
    }
    $.get(url, function(resp) {
        if(resp.status) {
            let response = resp.result.data;
            let lang_html = '';
            $.each(response['lang_supported'], function(index, language_id) {
                let is_select = lang_code ? lang_code === language_id : index === 0;
                lang_html += `
                    <option value=${language_id} ${is_select ? 'selected' : ''}>${LANG_MAP[language_id]}</option>
                    `;
            });
            delete response['lang_supported']

            let rows_html = "";
            let total_count = 0;
            $.each(response, function(key, value) {
                $.each(value[1], function(index, question_number) {
                    total_count += 1;
                    rows_html += `
                        <tr>
                        <td>${total_count}</td>
                            <td>${value[0]}</td>
                            <td>${question_number[1]}</td>
                        </tr>`;
                });
            });

            let table_html = `
            <table border="1" align="center" style="min-width: 700px;">
                <tbody>
                    <tr>
                        <th>S.No.</th>
                        <th>Section Name</th>
                        <th>Question Number</th>
                    </tr>
                    ${rows_html}
                    </tbody>
            </table>`;
            $('#history_data_table').html(table_html);
            $('#language_map select').html(lang_html);
            $('#show_fail_data, #date_time_filter, #total_count, .card-footer').hide();
            $('#page_for').text("Non-QC Pass Questions");
            $('#language_map').show();
        }
    });
}

function toggleQCHistoryAndNonQCPassQno(event) {
    if (event === 'non_qc_pass_que') {
        nonQCPassQuestions();
    }
    else {
        init();
        $('#show_fail_data, #date_time_filter, #total_count, .card-footer').show(); 
        $('#language_map').hide();
    }
}

function handleWithLanguage(lang_code) {
    nonQCPassQuestions(lang_code)
}

function updateQuePassTableData(from_date=null, to_date=null, email=null, show_fail=null, page_id) {
    let url = `/wl_admin/content/activity_history?action=${PAGE_NAME}&test_id=${atob(getUrlArgument('test_id'))}`;
    let sec_id = getUrlArgument('sec_id');
    let q_id = getUrlArgument('q_id');
    if (sec_id) url += `&sec_id=${atob(sec_id)}`;
    if (q_id) url += `&q_id=${atob(q_id)}`;

    let request_ds = {
        'from_date': from_date,
        'to_date': to_date,
        'user_email': email,
        'show_fail': show_fail,
        'page': page_id
    }
    $.get(url, request_ds, function(resp) {
        if(resp.status) {
            renderTable(resp.result.data, show_fail, page_id);
        }
    });
}

function renderTable(data, show_fail, page_id) {
    function getTableHTML() {
        let rows_html = "";
        if(data.history_data){
            $.each(data.history_data, function(idx, row) {
                let review_fail_date_html = '';
                if (show_fail == 1) {
                    if (row[6] != null) {
                        review_fail_date_html = `
                        <td>
                            <div>${localDatetimeString(row[6])}</div>
                            <small class="text-faded">${getTimeDifferenceFromCurrentTime(row[6])}</small>
                        </td>
                            `;
                    } else {
                        review_fail_date_html = '<td></td>';
                    }
                }
        
                rows_html += `
                    <tr>
                        <td>${max_row_in_table*(page_id-1) + idx + 1}</td>
                        <td>${row[0]}</td>
                        <td>${row[1]}</td>
                        <td>${data.sec_id_name_mapping[row[2]] || '-'}</td>
                        <td>${data.qid_number_mapping[row[2] + '_' + row[3]] || '-'}</td>
                        <td>${LANG_MAP[row[5]] || '-'}</td>
                        <td>
                            <div>${localDatetimeString(row[4])}</div>
                            <small class="text-faded">${getTimeDifferenceFromCurrentTime(row[4])}</small>
                        </td>
                        ${review_fail_date_html}
                    </tr>`;
            });
        }
        else if(data.delete_history_data) {
            $.each(data.delete_history_data, function(idx, row) {
                rows_html += `
                    <tr>
                        <td>${max_row_in_table*(page_id-1) + idx + 1}</td>
                        <td>${row[0]}</td>
                        <td>${row[1]}</td>
                        <td>${data.sec_id_name_mapping[row[4]] || '-'}</td>
                        <td>${row[3]}</td>
                        <td>
                            <div>${localDatetimeString(row[2])}</div>
                            <small class="text-faded">${getTimeDifferenceFromCurrentTime(row[2])}</small>
                        </td>
                    </tr>`;
            });
        }
        // Language column is hidden for deleted question history page 
        let table_html = `
            <table border="1" align="center" style="min-width: 700px;">
                <tbody>
                    <tr>
                        <th>S.No.</th>
                        <th>${user_action_text}</th>
                        <th>Email</th>
                        <th>Section Name</th>
                        <th>Question Number</th>
                        ${PAGE_NAME == 'question_delete_history' ? ''  : '<th>Language</th>' }
                        <th>${card_label_name} Date</th>
                        ${show_fail == 1 ? `<th>${PAGE_NAME == 'qc_history' ? button_label_for_fail_data : card_label_name} Fail Date</th>` : ''}
                    </tr>
                    ${rows_html}
                    </tbody>
            </table>`;
        return table_html;
    }

    let max_row_in_table = 20;
    // Update pagination numbers with correct URLs
    var html_footer = "";
    var no_of_pages = Math.ceil(data.total_count / max_row_in_table);
    if(no_of_pages > 1) {
        // Show pagination only if no of pages is more than 1
        var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
        $.each(pages_with_pagination, function(_, data){
            if(isNaN(data)) {
                html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
            } else {
                html_footer += `
                    <li onclick="applyFilters(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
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

    let history_data_html = "";
    $('#total_count').html(`<strong>Total Count : </strong>${data.total_count}`);
    // Prepare table headings and labels
    let card_label_name = '';
    let button_label_for_fail_data = '';
    let user_action_text = 'Passed By';
    if (PAGE_NAME == 'question_pass_history') {
        card_label_name = 'QP';
        button_label_for_fail_data =  card_label_name;
    }
    else if (PAGE_NAME == 'qc_history') {
        card_label_name = 'QC';
        button_label_for_fail_data = 'QA';
    }
    else if(PAGE_NAME == 'qa_history') {
        card_label_name = 'QA';
        button_label_for_fail_data = card_label_name;
    }
    else if(PAGE_NAME == 'test_edit_history') {
        card_label_name = 'Edit';
        button_label_for_fail_data = card_label_name;
        user_action_text = 'Edited By';
        $('#show_fail_data').hide();
    }
    else if(PAGE_NAME == 'question_delete_history') {
        card_label_name = 'Delete';
        button_label_for_fail_data = card_label_name;
        user_action_text = 'Deleted By';
        $('#show_fail_data').hide();
    }
    let history_data_length = 0;
    if(data.history_data) {
        history_data_length = data.history_data.length;
    }
    else if(data.delete_history_data) {
        history_data_length = data.delete_history_data.length;
    }
    if (history_data_length == 0) {
        history_data_html = `
            <div class="text-center">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No History Available</div>
            </div>`;
    } 
    else {
        history_data_html = getTableHTML();
    }

    if (PAGE_NAME != 'test_edit_history') $('#fail_button_label').html(`Show ${button_label_for_fail_data} Fail Data`);
    $('#page_for').html(`${card_label_name} History`);
    
    $('#test_name').html(atob(getUrlArgument('test_name')));
    $('#history_data_table').html(history_data_html);                        // Update table HTMl
    $("#card_activity_history .card-footer").html(html_footer);              // Update footer
    $('#card_activity_history').fadeIn();                                    // fadeIn the card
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

// ################################# UTILITY FUNCTIONS #################################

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
        opens: 'right',
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        }
    });
}

function clearDateFilter() {
    $('#date_filter').val('');
    applyFilters();
}

function applyFilters(page_id=1) {
    let req_ds = generateRequestDS();
    let show_fail = +$('#review_fail').prop('checked');
    let user_email = $('#search_by_email').val() || null;
    updateQuePassTableData(req_ds['from_date'], req_ds['to_date'], user_email, show_fail, page_id);
}

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    var request_ds = {};
    // Date Filter
    var from_date = null, to_date = null;       // empty should always be null
    if($("#date_filter").val() != '') {
        var date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;

    return request_ds;
}

function getUrlArgument(arg) {
    // Get arguments from URL
    var vars = {};
    window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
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

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || (i >= left && i < right)) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push('. . .');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}