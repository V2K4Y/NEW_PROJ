"use strict";

window.onload = init;

function init() {
    initializeDateRangePicker();
    getFreshdeskInsight();
}


function getFreshdeskInsight() {
    let url = "/admin/reported_questions_analytics?action=get_reported_questions_analytics";
    // Aggregate DS
    let request_ds = generateRequestDS();
    $.post(url, request_ds, function(resp) {
        if(resp.status != 200) {
            let json_data = resp.result.data;
            $('#visited_questions').html(json_data['visited_questions']);
            $('#reported_questions').html(json_data['reported_questions']);
        }
    })
}

function applyFilters() {
    getFreshdeskInsight();
}

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request
    let request_ds = {};
    let from_date = null, to_date = null;
    // empty should always be null
    if($("#date_filter").val() != '') {
        let date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        // console.log(from_date)
        // console.log(to_date)
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;
    // console.log(request_ds)
    return request_ds;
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

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});