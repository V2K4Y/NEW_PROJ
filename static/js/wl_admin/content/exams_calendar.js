"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

const NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location
var EVENT_TYPE_DEFINITION = {};                                                     // Holds the dictionary of the various exam events and is obtained from wl_admin
var LINK = {};                                                                      
window.onload = init();

function init() {
    updateL0("L2");
    initializeDateRangePicker();
    initializeSelect2();
    initializeDateRangePickerFilter();
    updateEventDropdownAndExistingUpcomgExams();
}

// ######################################### EXISITING UPCOMING EXAMS ##########################################


function updateEventDropdownAndExistingUpcomgExams() {
    // Function to update the event dropdown
    let url = `/wl_admin/content/exams_calendar?action=get_event_details`;
    $.get(url, function (resp) {
        if(resp.status) {
            let html = "", json_data = resp.result.data;
            EVENT_TYPE_DEFINITION = json_data['events'];
            json_data['ordered_events_keys'].forEach((key) => {
                html += `<option value="${key}">${EVENT_TYPE_DEFINITION[key]}</option>`;
            });
            $(`#card_upcoming_exams select[name='event_id']`).html(html);               // Update select dropdown
            $(`#card_upcoming_exams select[name='event_id']`)[0].selectedIndex = -1;    // Remove default selecion
            updateExisitingUpcomingExamTable();
            updateEventTypeFilterDropdown(html);
        }
    });
}

function updateEventTypeFilterDropdown(html) {
    html += `<option value="" selected>All</option>`;
    $('#event_type_filter').html(html);
}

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
            let verification_links_html = '';
            let tentative_duration_check = '';
            if (data[10]) {
                tentative_duration_check = `
                    <div class="small text-muted" title="Tentative Duration">
                        <i class="fa fa-exclamation-circle text-danger" aria-hidden="true"></i>
                        <span>Tentative Duration</span>
                    </div>`;
            }
            let links = JSON.parse(data[7]);
            $.each(links, function(_, data) {
                verification_links_html += `<a href='${data}' target='_blank'>Link-${_ + 1}</a>${_ < links.length-1 ? ', ' : ''}`;
            });
            html += `
                <tr>
                    <td>${idx+1 + (current_page - 1) * max_row_per_page}</td>
                    <td style="min-width:20em">${data.slice(0, 3).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
                    <td>${EVENT_TYPE_DEFINITION[data[6]]}</td>
                    <td style="min-width: 11em">
                        <div>${localDateString(data[3])}</div>
                        ${tentative_duration_check}
                    </td>
                    <td style="min-width: 11em">
                        <div>${localDateString(data[4])}</div>
                        ${tentative_duration_check}
                    </td>
                    <td style="max-width: 11em">${verification_links_html}</td>
                    <td>
                        <div>${data[8]}</div>
                        <div class='small text-muted'>${localDatetimeString(data[9])}</div>
                        <div class='small text-muted'>(${getTimeDifferenceFromCurrentTime(data[9])} ago)</div>
                    </td>
                    <td>
                        <button class="btn btn-sm btn-warning" type="button" onclick="editExistingExam(${data[5]}, ${data[11]});">Edit</button>
                    </td>
                </tr>`;
        });
        html = `
            <table class="table table-bordered">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Exam</th>
                        <th>Event Type</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Official Verfication Link</th>
                        <th>Updated By</th>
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
        // Capture exam name
        let search_fields = ['exam_name', 'event_type_filter'];
        $.each(search_fields, function(_, field_name) {
            let cleaned_val = ($(`#card_existing_upcoming_exams [name="${field_name}"]`).val() || '').trim();
            if(!cleaned_val) {
                // empty should always be null
                cleaned_val = null;
            }
            request_ds[field_name] = cleaned_val;
        });

        // Check for Tentative dates filter
        if($('#tentative_date_checkbox').is(':checked')) {
            request_ds['filter_tentative_date'] = true;
        }
        // Capture exam date
        let from_date = null, to_date = null;
        if($("#date_filter").val()) {
            let date_range = $("#date_filter").data('daterangepicker');
            from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            to_date = date_range.endDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        }
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        return request_ds;
    }

    // List all existing L2 Single Description Page added till now
    let url = `/wl_admin/content/exams_calendar?action=existing_upcoming_exams`;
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

function resetFilters() {
    let search_fields = ['exam_name', 'event_type_filter'];
    $.each(search_fields, function(_, field_name) {
        $(`#card_existing_upcoming_exams [name="${field_name}"]`).val('');
    });
    $('#tentative_date_checkbox').prop('checked', false);
    updateDatedaterangepickerValue();
    applyFilters();
}

function applyFilters() {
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
        let to_date = date_range.endDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Tentative Exam Date
        request_ds['tentative_exam_date'] = $(`#${card_id} input[name="tentative_exam_date"]:checked`).val();
        // Reference URL
        request_ds['reference_url'] = JSON.stringify($(`#${card_id} select[name="reference_url"]`).val());

        //event_type
        request_ds['event_type'] = $(`#${card_id} select[name="event_id"]`).val();
        return request_ds;
    }

    function resetAllFields(card_id) {
        $(`#${card_id} input[name="exam_date_range"]`).val('');
        $(`#${card_id} select[name="reference_url"]`).val('').trigger('change');
        $(`#${card_id} input[name="tentative_exam_date"]:checked`).prop('checked', false);
    }

    let card_id = $(el).closest('.card')[0].id;
    // Check valid URL
    if (!validateAllUrls($(`#${card_id} select[name="reference_url"]`).val())) {
        return generateAlert(false, 'Please Enter Valid Official Verfication Link');
    }
    var form_handle = $(`#${card_id} form`);
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    let url = `/wl_admin/content/exams_calendar?action=create_upcoming_exam`;
    let request_ds = generateRequestDS(card_id);
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            generateAlert(true, resp.msg);
            updateExisitingUpcomingExamTable();
            resetAllFields(card_id);
        }
        else {
            generateAlert(false, resp.msg);
        }
    });
}

// ##################################################################################################################

// ########################################## EDIT UPCOMING EXAM ####################################################

function editExistingExam(exam_id, l2_id) {
    function generateEventCard(data) {
        let card_id = `card_event_id_${data[7]}`;
        let card_html = `
            <div class="card" id=${card_id} style="display: none;">
            <div class="card-header text-center">
                <strong>${EVENT_TYPE_DEFINITION[data[7]]}</strong>
            </div>
            <div class="card-body text-center">
                <form>
                    <div class="form-group row">
                        <label class="col-md-4 col-form-label">Duration</label>
                        <div class="col-md-6">
                            <input class="form-control hide-cursor" name="exam_date_range" autocomplete="off" onkeydown="return false" placeholder="Select Exam Duration" required>
                        </div>
                    </div>
                    <div class="form-group row">
                        <label class="col-md-4 col-form-label">Tentative Exam Duration</label>
                        <div class="col-md-6">
                            <div class="pull-left-md">
                                <input type="radio" name="tentative_exam_date" value="1" id="${card_id}_tentative_date_yes" style="vertical-align:middle;" required> <label for="${card_id}_tentative_date_yes">Yes</label>
                                <input type="radio" name="tentative_exam_date" value="0" id="${card_id}_tentative_date_no" style="vertical-align:middle; margin-left: 3em; " required><label for="${card_id}_tentative_date_no" class="ml-1"> No</label>
                            </div>
                        </div>
                    </div>
                    <div class="form-group row">
                        <label class="col-md-4 col-form-label">Official Verfication Link</label>
                        <div class="col-md-6">
                            <div class="input-group">
                                <select class="form-control reference_url_dropdown" multiple="true" name="reference_url">
                                </select>
                            </div>
                        </div>
                    </div>
                    <!-- Store 'exam_id' and 'event_id'. These will later be sent back to server during form-submit -->
                    <input name="exam_id" value="${exam_id}" style="display: none;">
                    <input name="event_id" value="${data[7]}" style="display: none;">
                    <input type="submit" style="display: none;">
                </form>
            </div>
            <div class="card-footer">
                <div class="text-center">
                    <button class="btn btn-sm btn-warning" type="button" name="submit_action_btn" onclick="backButtonClick()">
                        <i class="fa fa-arrow-left"></i> Back
                    </button>
                    <button class="btn btn-sm btn-primary" type="button" name="submit_action_btn" onclick="editSubmitAction(this, ${l2_id})">
                        <i class="fa fa-dot-circle-o"></i> Save
                    </button>
                </div>
            </div>
        </div>`;
        $("#existing_exam_events").append(card_html);
        initializeDateRangePicker();

        $(`#${card_id} input[name="exam_date_range"]`).data('daterangepicker').setStartDate((new Date(data[3])));     // Update startdate of exam
        $(`#${card_id} input[name="exam_date_range"]`).data('daterangepicker').setEndDate((new Date(data[4])));       // Update enddate of exam
        $(`#${card_id} input[name="tentative_exam_date"][value="${data[5] ? 1: 0}"]`).prop('checked', true);          // Update status of exam date

        let option_html = "";
        let reference_urls = JSON.parse(data[6]);
        $.each(reference_urls, function(_, url) {
            option_html += `<option value="${url}" selected>${url}</option>`;
        });
        
        $(`#${card_id} select[name="reference_url"]`).html(option_html);                                              // Update status of exam date
        $(`#${card_id}`).fadeIn(400);                                                                                 // Show edit upcoming exam card
        LINK=  $(`#${card_id} select[name="reference_url"]`).val();
    }

    $('#card_upcoming_exams').hide();
    $('#card_existing_upcoming_exams').hide();                                                                          // Hide existing upcoming exam card

    let url = `/wl_admin/content/exams_calendar?action=get_upcoming_exam_data_by_id&exam_id=${exam_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            $.each(json_data, function(_, node) {
                generateEventCard(node);
            });
        // select2 dropdown does not render completely if it is hidden, hence reinitialize select2 so that it can take its maximum width
        initializeSelect2();
        }
    });
}

function editSubmitAction(el, l2_id) {
    function generateRequestDS(card_id) {
        let request_ds = {};

        // Exam Date Range
        let date_range = $(`#${card_id} input[name='exam_date_range']`).data('daterangepicker');
        let from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        let to_date = date_range.endDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        request_ds['from_date'] = from_date;
        request_ds['to_date'] = to_date;

        // Tentative Exam Date
        request_ds['tentative_exam_date'] = $(`#${card_id} input[name="tentative_exam_date"]:checked`).val();

        // Reference URL
        request_ds['reference_url'] = JSON.stringify($(`#${card_id} select[name="reference_url"]`).val());

        // Upcoming exam id will be present only if update / edit operation is done
        request_ds['exam_id'] = $(`#${card_id} input[name="exam_id"]`).val();
        request_ds['event_type'] = $(`#${card_id} input[name="event_id"]`).val();
        request_ds['l2_id'] = l2_id;
        return request_ds;
    }

    let card_id = $(el).closest('.card')[0].id;
    // Check valid URL
    if (!validateAllUrls($(`#${card_id} select[name="reference_url"]`).val())) {
        return generateAlert(false, 'Please Enter Valid Official Verfication Link');
    }
    var form_handle = $(`#${card_id} form`);
    if (!form_handle[0].checkValidity() ) {
        form_handle.find(':submit').click();
        return;
    }

    let url = `/wl_admin/content/exams_calendar?action=edit_upcoming_exam`;
    let request_ds = generateRequestDS(card_id);
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            generateAlert(true, resp.msg);
            backButtonClick();
        }
    });
}

function clearDateFilter() {
    $('#date_filter').val('');
    applyFilters();
}

// ##################################################################################################################

// ############################################# EVENT LISTENERS ####################################################

// Make filter form enter button to prevent default submit and choose get
$('#card_existing_upcoming_exams input[name="exam_name"]').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        applyFilters();              // Apply filters and load result
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});

// ######################################### Date Range Util ##########################################################

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $(`input[name="exam_date_range"]`).daterangepicker({
        opens: 'right',                         // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",           // User friendly format to be used throughout
        },
        linkedCalendars: false                  // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });
    $(`input[name="exam_date_range"]`).val('');
}


function initializeDateRangePickerFilter() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
        startDate: moment().subtract(29, 'days'),
        endDate: moment(),
        ranges: {
           'Next Week': [moment().add(1, 'week').startOf('week'), moment().add(1, 'week').endOf('week')],
           'Next Month': [moment().add(1, 'month').startOf('month'), moment().add(1, 'month').endOf('month')],
           'Next 30 days': [moment(), moment().add(29, 'days'), moment()],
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

// ###########################################################################################################

function initializeSelect2() {
    $('.reference_url_dropdown').select2({
        tags: true,
        multiple:true,
        placeholder: "Enter verification link for the exam"
    });
}

// ############################################ UTILITY FUNCTION ##############################################

function backButtonClick() {
    $('#card_edit_upcoming_exams').hide();  // Hide Edit Upcoming Exam
    $('#card_upcoming_exams').fadeIn(500);  // Show Create Upcoming Exam Table
    $("#existing_exam_events").html('');    // Hide the existing exam events
    initializeSelect2();                    // Reinitialize select2 so that select2 can take its maximum width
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
    date = (date.split('.')[0].replace(/\-/g, '/') + " UTC");
    return date;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}
function localDateString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'};
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    date = new Date(date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let difference_ms = (new Date()).getTime() - date.getTime();
    let combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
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

    function genMessage(unit) {
        let handle = combination_pairs[unit];
        let unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            let remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
}

function validateAllUrls(url_str_list) {
    // Source code: https://stackoverflow.com/questions/5717093/check-if-a-javascript-string-is-a-url
    for(let idx in url_str_list) {
        var pattern = new RegExp('^((https?:)?\\/\\/)?'+ // protocol
        '(?:\\S+(?::\\S*)?@)?' + // authentication
        '((([a-z\\d]([a-z\\d-]*[a-z\\d])*)\\.)+[a-z]{2,}|'+ // domain name
        '((\\d{1,3}\\.){3}\\d{1,3}))'+ // OR ip (v4) address
        '(\\:\\d+)?(\\/[-a-z\\d%_.~+]*)*'+ // port and path
        '(\\?[;&a-z\\d%_.~+=-]*)?'+ // query string
        '(\\#[-a-z\\d_]*)?$','i'); // fragment locater

        if (!pattern.test(url_str_list[idx])) return false;
    };
    return true;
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