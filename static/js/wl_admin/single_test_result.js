window.onload = init;

function init() {
    initializeDateRangePicker();
    getAllTestIDBetweenDate();
    initializeRankingPreference();
}

function submitEnableDisableRequest(btn) {
    $(btn).prop("disabled", true);
    let request_ds = {
        'action': 'insert_global_ranking_preference',
        'status': $('#enable_disable_preference').is(":checked") ? 1 : 0
    };
    let url = "/wl_admin/single_test_result";
    $.post(url, request_ds, function (response) {
        if (response.status) {
            generateAlert(true, "Preference Saved Successfully");
            $('#enable_disable_preference').prop("checked", $('#enable_disable_preference').is(":checked"));
        }
    }).fail(() => {
        generateAlert(false, "Server Side Error");
        initializeRankingPreference();
    }).always(() => {
        $(btn).prop("disabled", false);
    });
}

function initializeRankingPreference() {
    let url = "/wl_admin/single_test_result?action=get_global_ranking_preference";
    $.get(url, function(resp) {
        $('#enable_disable_preference').prop("checked", (resp.status && resp.result.data));
    }).fail(function() {
        console.log("Server Side Error");
    });
}

// This function is for making safe data for csv.
function dataForCSV(data) {
    data = data.toString().replaceAll(/"/g,'""');
    return `"${data}"`;
}

function createTestReport() {
    let form_handle = $('#support_form') 
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return;
    }
    let test_ids_list = $("#test_name").val();
    let date_range = $("#date_filter").data('daterangepicker');
    let from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
    let to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    let request_ds = {
        'action': 'get_test_details',
        'test_ids' : JSON.stringify(test_ids_list),
        'from_date': from_date,
        'to_date' : to_date
    }
    // When the length of selections equal all college then no need to filter as it would just make query expensive without while the results will remain the same.
    let colleges_filter = $("#college_filter select").val();
    if(colleges_filter.length !== 0 && colleges_filter.length !== $("#college_filter option").length) {
        request_ds['colleges_filter'] = JSON.stringify(colleges_filter)
    }

    let url = '/wl_admin/single_test_result';
    $.post(url, request_ds, function (response) {
        let page_data = response.result.data;
        let filename = `given_exam_details.csv`;
        let column_name = [], section_ids_order_array = [], all_attempted_test_ids = [], meta_keys = [], meta_values = [], csvData= "", csvColumnNames = "", meta_key_string = "", meta_value_string = "";   
        let origin = window.location.origin;
        let count = 0;
        let students_with_attemped_test_ds = {};
        for (let data of page_data) {
            if (data[10]) {
                let custom_fields_data = JSON.parse(data[10]);
                if (custom_fields_data[0]) {
                    for (let meta_data_pair of custom_fields_data) {
                        let key = Object.keys(JSON.parse(meta_data_pair))[0];
                        if (!Object.values(meta_keys).includes(key)) {
                            meta_keys.push(key);
                            meta_key_string += key + ",";
                        }                            
                    }
                } 
            }
        }
        if (['skillio.online', 'exam.campuscredentials.com', 'thescorenation.com'].includes(location.hostname)) {
            meta_key_string = meta_key_string.replace("school_college_name", "Institute name");
        }
        else if (location.hostname === 'dishaayodhyaonline.com') {
            meta_key_string = meta_key_string.replace("father_name", "Father name").replace("class_name", "Batch");                    
        }
        for (let values of page_data) {
            let link = new URL(`${origin}/my_report/${values[5]}/${values[6]}?user=${values[0]}`);
            let section_data = [];
            let total_marks = 0;
            let marks_scored = values[3];
            let report_insight = JSON.parse(values[8]);
            // Checking for special client data if available 
            if (test_ids_list.length === 1){
                if(count == 0) {
                    for(let [sec_id, sec_insight] of Object.entries(report_insight)) {
                        column_name += sec_insight['sec_name'] + ",";    // Used to add section name as name of column.
                        section_ids_order_array.push(sec_id)
                    }
                }
                // Iterating over "section_ids_order_array" ensures that marks of different sections are not interchanged. 
                for(let sec_id of section_ids_order_array) {
                    if (sec_id in report_insight) {
                        total_marks += report_insight[sec_id]['total_marks'];
                        section_data += `${parseFloat(report_insight[sec_id]['marks_scored']).toFixed(2)}/${report_insight[sec_id]['total_marks']},`;
                    }
                }
                count += 1;
                marks_scored = parseFloat(values[3]).toFixed(2) + "/" + total_marks;
                if (values[10]) {
                    let custom_fields_data = JSON.parse(values[10]);
                    meta_values = [];
                    meta_value_string = "";
                    for (let key of meta_keys) {
                        meta_values[key] = "NA";
                    }
                    if (custom_fields_data[0]) {
                        for (let meta_data_pair of custom_fields_data) {
                            meta_values[Object.keys(JSON.parse(meta_data_pair))] = Object.values(JSON.parse(meta_data_pair))[0];
                        }
                    } 
                } 
                for (let key of meta_keys) {
                    meta_value_string += dataForCSV(`"${meta_values[key]}"`) + ",";
                }
                csvData += `${dataForCSV(values[0])},${dataForCSV(values[1])},${values[2]},${meta_value_string}${section_data}${marks_scored},${dataForCSV(values[4])},${count},${dataForCSV(`=HYPERLINK("${link.href}", "${link.href}")`)}\n`;
            } else {
                /*Creating a structured DS to filter the students attempted the multiple exams
                Sample DS:
                students_with_attemped_test_ds = {
                    abc123@email.com : [[name, phone, marks1, exam_name_1], [name, phone, marks2, exam_name_2]]
                }
                */
                if (values[1] in students_with_attemped_test_ds) {
                    students_with_attemped_test_ds[values[1]].push([values[0], values[2], values[3], values[9]]);     // if email already attempted other exam then append a new list
                } else {
                    students_with_attemped_test_ds[values[1]] = [];     // If users is is not in ds then add email as key and list of list as value. In list we have to add user attempted exam related details.                 
                    if (values[10]) {
                        students_with_attemped_test_ds[values[1]].push([values[0], values[2], values[3], values[9], values[10]]);
                    } else {
                        students_with_attemped_test_ds[values[1]].push([values[0], values[2], values[3], values[9]]);
                    }
                }
                // Creating column name and a list of exams selected.
                if (!all_attempted_test_ids.includes(values[9])) {
                    // Calculate total marks to be used in heading name
                    let report_insight = JSON.parse(values[8]), total_marks = 0;
                    for(const[sec_id, sec_insight] of Object.entries(report_insight)) {
                        total_marks += sec_insight['total_marks'];
                    }
                    // Add to attempted test data and to column name to keep them in the same order
                    all_attempted_test_ids.push(values[9]);                                                // Used to test ids of attempted tests which are later used for adding row data
                    column_name += values[7].replace(/,/g, " ") + ` (Total marks: ${total_marks})` + ',';   // Used to add test name as name of column. Adding regex to ignore issue of added unwanted column if test name contains comma.
                }
            }
        }
        if (test_ids_list.length === 1){
            csvColumnNames = `User name,User email, User phone, ${meta_key_string} ${column_name} Marks Scored, Time taken, Rank, Link\n`;
        } else {
            Object.keys(students_with_attemped_test_ds).forEach(function(student_email) {
                if (students_with_attemped_test_ds[student_email][0][4]) {
                    custom_fields_data = JSON.parse(students_with_attemped_test_ds[student_email][0][4]);
                    for (let key of meta_keys) {
                        meta_values[key] = "NA";
                    }
                    if (custom_fields_data[0]) {
                        for (let meta_data_pair of custom_fields_data) {
                            meta_values[Object.keys(JSON.parse(meta_data_pair))] = Object.values(JSON.parse(meta_data_pair))[0];
                        }
                    }
                }
                let temp_list = [];
                //  Creating rows for csv data
                all_attempted_test_ids.forEach(function(test_id, idx) {
                    if (idx === 0){
                        temp_list = [dataForCSV(students_with_attemped_test_ds[student_email][idx][0]), dataForCSV(student_email), students_with_attemped_test_ds[student_email][idx][1]];
                        if (students_with_attemped_test_ds[student_email][0][4]) {
                            Object.values(meta_values).forEach(val => temp_list.push(dataForCSV(val)));
                        }
                    }
                    let test_attempted_by_user = false;
                    for(let attempted_test_ds of students_with_attemped_test_ds[student_email]) {
                        if (attempted_test_ds[3] === test_id) {
                            test_attempted_by_user = true;
                            temp_list.push(attempted_test_ds[2]);
                            break;
                        }
                    }
                    if (!test_attempted_by_user){
                        temp_list.push('NA');
                    }
                });
                csvData += `${temp_list.join(',')} \n`;
            });
            csvColumnNames = `User name,User email, User phone, ${meta_key_string} ${column_name} \n`;
        }
        let hiddenElement = document.createElement('a');
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvColumnNames + csvData);
        hiddenElement.target = '_blank';  
          
        //provide the name for the CSV file to be downloaded  
        hiddenElement.download = filename;  
        hiddenElement.click();  
    });
}

function test_id_dailog(){
    $('#test_dailog').modal();
}


function getAllTestIDBetweenDate(){
    if($("#date_filter").val() == '') {
        return
    }
    let from_date = null, to_date = null;       // empty should always be null
    let date_range = $("#date_filter").data();
    from_date = date_range.daterangepicker.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
    to_date = date_range.daterangepicker.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    $('#date_filter').prop('disabled', true);
    let request_ds = {
        'action': 'get_test_ids_between_date',
        'from_date': from_date,
        'to_date' : to_date
    }
    // As college name filter is expensive, we are selectively rolling it out for few clients.
    if(['exam.campuscredentials.com', 'thescorenation.com'].includes(location.host)) {
        request_ds['get_college_names'] = 1;
    }
    let url = '/wl_admin/single_test_result';
    $.post(url, request_ds, function (response) {
        if (response.status) {
            // Prepare the college filter if applicable. Presence of key column in response is optional. And when its not there, we also hide the filter from the UI.
            if(response.result.data.college_names && response.result.data.college_names.length > 0) {
                let html_college = "";
                for(college of response.result.data.college_names) {
                    html_college += `<option value="${college}">${college}</option>'`;
                };
                $("#college_filter select").html(html_college);
                $("#college_filter").show();
            } else {
                $("#college_filter select").empty();
                $("#college_filter").hide();
            }
            // Prepare the test filter
            let html_select = "";
            for(test of response.result.data.attempted_tests_ds) {
                html_select += `<option value="${test[0]}"> ${test[1]} </option>'`;
            };
            $("#no_test_found").hide();
            $("#test_name").html(html_select);
            $('#date_filter').prop('disabled', false);
            $("#select_all_ids").removeAttr('disabled');
        } else {
            $("#test_name").empty();
            $("#no_test_found").show();
            $("#college_filter select").empty();
            $("#college_filter").hide();
            $("#no_test_found").text(response.msg);
            $('#date_filter').prop('disabled', false);
        }
        $('#select_all_ids').prop('checked', false);
    });
}

function selectAllTestIDs(value){
    if(value.checked){
        $('#test_name option').prop('selected', true);
    } else{
        $('#test_name option').prop('selected', false);
    }
    toggleDownloadReportType();
}

function selectAllColleges(value){
    if(value.checked){
        $('#college_filter option').prop('selected', true);
    } else{
        $('#college_filter option').prop('selected', false);
    }
}

function toggleSelectAllCollegesCheckbox(){
    if ($("#college_filter select").val().length <= 1){
        $('#select_all_colleges').prop('checked', false);
    }
}

function toggleDownloadReportType(){
    let selected_test = $('#test_name').val();
    if (selected_test.length <= 1){
        $('#submit_btn span').html('Download Sectional Report');
        $('#select_all_ids').prop('checked', false);
    } else {
        $('#submit_btn span').html('Download Consolidated Report');
    }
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
    getAllTestIDBetweenDate();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});

function clearDateFilter() {
    $('#date_filter').val('');
    $("#test_name").empty();
    $('#submit_btn span').html('Download Sectional Report');
    $('#select_all_ids').prop('checked', false);
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});