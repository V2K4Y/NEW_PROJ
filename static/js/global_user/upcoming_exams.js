"use strict";

const NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location

window.onload = init();

function init() {
    updateExisitingUpcomingExamTable();
    initializeDateRangePicker('card_upcoming_exams');
    initializeDateRangePicker('card_edit_upcoming_exams');
    updateL0("L2");
}

// ######################################### EXISITING UPCOMING EXAMS ##########################################

function updateExisitingUpcomingExamTable(page_id = 1) {
    function generatePaginationHTML(current_page, data_count, max_row_per_page) {
        let html = "";
        let no_of_pages = Math.ceil(data_count / max_row_per_page);
        if(no_of_pages > 1) {
            // Show Pagination only if "no_of_pages" is more than 1
            let pages_with_pagination = getPaginationArrayWithDots(current_page, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html += `
                        <li onclick="updateExisitingUpcomingExamTable(${data});" class="page-item ${(current_page == data) ? 'active' : ''}">
                            <a class="page-link">${data}</a>
                        </li>`;
                }
            });
            html = `
                <nav aria-label="..." style="float:right;">
                    <ul class="pagination flex-wrap">
                        ${html}
                    </ul>
                </nav>`;
        }
        return html;
    }

    function generateTableHTML(filter_data, current_page, max_row_per_page) {
        let html = "";
        let search_keyword = ($(`#card_existing_upcoming_exams input[name="exam_name"]`).val() || '').trim().toLowerCase();           // We turn it to lower case for case-insensitive highlighting
        function serachKeyHighlighter(full_name) {
            // This function highlights the "search_keyword" in the "full_name" via HTML syntax in case in-sensitive way.
            // And if there was no "search_keyword" it returns the original "full_name".
            if(search_keyword) {
                let start_index = full_name.toLowerCase().indexOf(search_keyword);                                  // We turn it to lower case for case-insensitive highlighting
                if (start_index != -1) {
                    return full_name.substring(0, start_index) + 
                            `<span style="background-color: #fbe54e;">${full_name.substring(start_index, start_index + search_keyword.length)}</span>` +
                            full_name.substring(start_index + search_keyword.length, full_name.length);
                }
            }
            return full_name;
        }
        $.each(filter_data, function (idx, data) {
            html += `
                <tr>
                    <td>${idx+1 + (current_page - 1) * max_row_per_page}</td>
                    <td style="min-width:20em">${data.slice(0, 3).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
                    <td style="min-width: 11em">
                        <div>${localDatetimeString(data[3])}</div>
                    </td>
                    <td style="min-width: 11em">
                        <div>${localDatetimeString(data[4])}</div>
                    </td>
                    <td>
                        <button class="btn btn-sm btn-warning" type="button" onclick="editExistingExam(${data[5]});">Edit</button>
                    </td>
                </tr>`;
        });
        html = `
            <table class="table table-bordered">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Exam</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        return html;
    }
    
    function generateRequestDS() {
        // Generate the datastructure that will be sent to the server as part of POST request of getting L5 for
        let request_ds = {};
        let search_fields = ['exam_name'];
        $.each(search_fields, function(_, field_name) {
            let cleaned_val = ($(`#card_existing_upcoming_exams input[name="${field_name}"]`).val() || '').trim();
            if(!cleaned_val) {
                // empty should always be null
                cleaned_val = null;
            }
            request_ds[field_name] = cleaned_val;
        });
        return request_ds;
    }

    // List all existing L2 Single Description Page added till now
    let url = `/api/v1/global_user/upcoming_exams?action=existing_upcoming_exams`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    $.get(url, request_ds, function (resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let html_footer = "", html_table = "";
            if(json_data['paged_results'].length) {
                html_table = generateTableHTML(json_data['paged_results'], page_id, json_data['max_row_per_page']);
                html_footer = generatePaginationHTML(page_id, json_data['count'], json_data['max_row_per_page']);
            } else {
                html_table = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No upcoming exam</div>
                    </div>`;
            }
            $(`#card_existing_upcoming_exams .table_area`).html(html_table);
            $(`#card_existing_upcoming_exams .card-footer`).html(html_footer);
            $(`#card_existing_upcoming_exams`).fadeIn(500);
        }
    });
}

function showHideCrossBtn(el) {
    let card_id = $(el).closest('.card')[0].id;
    if($(`#${card_id} input[name="exam_name"]`).val().trim() == '') {
        $(`#${card_id} .cross`).fadeOut(400);
    } else {
        $(`#${card_id} .cross`).fadeIn(400);
    }
}

function resetFilter(el) {
    let card_id = $(el).closest('.card')[0].id;
    $(`#${card_id} input[name="exam_name"]`).val('');
    $(`#${card_id} .cross`).fadeOut(400);
    applyFilter();
}

function applyFilter() {
    updateExisitingUpcomingExamTable();
}

// ##################################################################################################################

// ########################################### CREATE UPCOMING EXAMS ################################################

function createSubmitAction(el) {
    function generateRequestDS(card_id) {
        let request_ds = {};
        // L2 Exam Dropdown
        request_ds['l2_id'] = $(`#${card_id} select[name="L2"]`).val();

        // Exam Date Range
        let date_range = $(`#${card_id} input[name='exam_date_range']`).data('daterangepicker');
        let from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        let to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Tentative Exam Date
        request_ds['tentative_exam_date'] = $(`#${card_id} input[name="tentative_exam_date"]`).prop('checked') ? 1: 0;

        // Reference URL
        request_ds['reference_url'] = $(`#${card_id} input[name="reference_url"]`).val();
        return request_ds;
    }

    function resetAllFields(card_id) {
        $(`#${card_id} input[name="exam_date_range"]`).val('');
        $(`#${card_id} input[name="reference_url"]`).val('');
        $(`#${card_id} input[name="tentative_exam_date"]`).prop('checked', false);
    }

    let card_id = $(el).closest('.card')[0].id;
    var form_handle = $(`#${card_id} form`);
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    let url = `/api/v1/global_user/upcoming_exams?action=create_upcoming_exam`;
    let request_ds = generateRequestDS(card_id);
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            generateAlert(true, 'Successfully Created');
            updateExisitingUpcomingExamTable();
            resetAllFields(card_id);
        }
    });
}
// ##################################################################################################################

// ########################################## EDIT UPCOMING EXAM ####################################################

function editExistingExam(upcoming_exam_id) {
    let url = `/api/v1/global_user/upcoming_exams?action=get_upcoming_exam_data_by_id&upcoming_exam_id=${upcoming_exam_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let data = resp.result.data;
            $('#card_edit_upcoming_exams .card-header strong').html(data.slice(0, 3).join(NAME_SEPARATORS));                            // Update Header by exam location
            $('#card_edit_upcoming_exams input[name="exam_date_range"]').data('daterangepicker').setStartDate((new Date(data[3])));     // Update startdate of exam
            $('#card_edit_upcoming_exams input[name="exam_date_range"]').data('daterangepicker').setEndDate((new Date(data[4])));       // Update enddate of exam
            $('#card_edit_upcoming_exams input[name="tentative_exam_date"]').prop('checked', data[5]);                                  // Update status of exam date
            $('#card_edit_upcoming_exams input[name="reference_url"]').val(data[6]);                                                    // Update reference url
            $('#card_edit_upcoming_exams input[name="upcoming_exam_id"]').val(upcoming_exam_id);                                        // Store upcoming_exam_id which will be used in saving the edited data

            $('#card_existing_upcoming_exams').hide();                                                                                  // Hide existing upcoming exam card
            $('#card_upcoming_exams').hide();                                                                                           // Hide create upcoming exam card
            $('#card_edit_upcoming_exams').fadeIn(400);                                                                                 // Show edit upcoming exam card
        }
    });
}

function editSubmitAction(el) {
    function generateRequestDS(card_id) {
        let request_ds = {};

        // Exam Date Range
        let date_range = $(`#${card_id} input[name='exam_date_range']`).data('daterangepicker');
        let from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        let to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Tentative Exam Date
        request_ds['tentative_exam_date'] = $(`#${card_id} input[name="tentative_exam_date"]`).prop('checked') ? 1: 0;

        // Reference URL
        request_ds['reference_url'] = $(`#${card_id} input[name="reference_url"]`).val();

        // Upcoming exam id will be present only if update / edit operation is done
        request_ds['upcoming_exam_id'] = $(`#${card_id} input[name="upcoming_exam_id"]`).val();
        return request_ds;
    }

    let card_id = $(el).closest('.card')[0].id;
    var form_handle = $(`#${card_id} form`);
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    let url = `/api/v1/global_user/upcoming_exams?action=edit_upcoming_exam`;
    let request_ds = generateRequestDS(card_id);
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            generateAlert(true, 'Successfully Created');
        }
    });
}

// ##################################################################################################################

// ############################################# EVENT LISTENERS ####################################################

// Make filter form enter button to prevent default submit and choose get
$('#card_existing_upcoming_exams form').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        applyFilter();              // Show all existing images
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ######################################### Date Range Util ##########################################################

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $(`input[name="exam_date_range"]`).daterangepicker({
        startDate: moment().subtract(45, 'days'),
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
        opens: 'right',                         // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",           // User friendly format to be used throughout
        },
        linkedCalendars: false                  // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });
    $(`input[name="exam_date_range"]`).val('');
}

// ###########################################################################################################

// ############################################ UTILITY FUNCTION ##############################################

function backButtonClick() {
    $('#card_edit_upcoming_exams').hide();  // Hide Edit Upcoming Exam
    $('#card_upcoming_exams').fadeIn(500);  // Show Create Upcoming Exam Table
    updateExisitingUpcomingExamTable();     // Update Existing Exam Table
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    let diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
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

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    return date;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'};
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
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

// ###########################################################################################################