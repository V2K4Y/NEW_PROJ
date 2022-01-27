window.onload = init;

function init() {
    initializeDateRangePicker();
    getAllTestIDBetweenDate();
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
    let test_id = {
        'test_ids' : JSON.stringify(test_ids_list),
        'from_date': from_date,
        'to_date' : to_date
    }
    
    let url = `/wl_admin/single_test_result?action=get_test_details`;
    $.getJSON(url, test_id, function (response) {
        let page_data = response.result.data;
        let filename = `given_exam_details.csv`;
        let column_name = [], all_attempted_test_ids = [], csvData= "", csvColumnNames = "";
        let origin = window.location.origin;
        let count = 0;
        let students_with_attemped_test_ds = {};
        for (let values of page_data) {
            let link = new URL(`${origin}/my_report/${values[6]}/${values[7]}?user=${values[0]}`);
            let section_data = [];
            let total_marks = 0;
            let marks_scored = values[3];
            if (test_ids_list.length === 1){
                $.each(JSON.parse(values[9]), function(idx, insight) {
                    total_marks +=insight['total_marks'];
                    if(count == 0) column_name += insight['sec_name'] + ",";    // Used to add section name as name of column.
                    section_data += `${parseFloat(insight['marks_scored']).toFixed(2)} / ${insight['total_marks']},`;
                });
                count += 1;
                marks_scored = values[3] + " / " + total_marks;
                csvData += `"${values[0]}","${values[1]}", ${values[2]}, ${section_data} ${marks_scored},"${values[4]}", ${values[5]}, ${link.href}\n`;
            } else {
                /*Creating a structured DS to filter the students attempted the multiple exams
                Sample DS:
                students_with_attemped_test_ds = {
                    abc123@email.com : [[name, phone, marks1, exam_name_1], [name, phone, marks2, exam_name_2]]
                }
                */
                if (values[1] in students_with_attemped_test_ds){
                    students_with_attemped_test_ds[values[1]].push([values[0], values[2], values[3], values[10]]);     // if email already attempted other exam then append a new list 
                } else {
                    students_with_attemped_test_ds[values[1]] = [];     // If users is is not in ds then add email as key and list of list as value. In list we have to add user attempted exam related details.
                    students_with_attemped_test_ds[values[1]].push([values[0], values[2], values[3], values[10]]);
                }
                // Creating column name and a list of exams selected.
                if (!all_attempted_test_ids.includes(values[10])) {
                    all_attempted_test_ids.push(values[10]);               // Used to test ids of attempted tests which are later used for adding row data
                    column_name += values[8].replace(/,/g, " ") + ',';     // Used to add test name as name of column. Adding regex to ignore issue of added unwanted column if test name contains comma.
                }
            }
        }
        if (test_ids_list.length === 1){
            csvColumnNames = `User name,User email, User phone, ${column_name} Marks Scored, Time taken, Rank, Link\n`;
        } else {
            Object.keys(students_with_attemped_test_ds).forEach(function(student_email) {
                let temp_list = [];
                let attempted_test_count = 0;
                //  Creating rows for csv data
                all_attempted_test_ids.forEach( function(test, idx) {
                    let test_attempted_by_user = false;
                    if (idx === 0){
                        temp_list = [students_with_attemped_test_ds[student_email][idx][0], student_email, students_with_attemped_test_ds[student_email][idx][1]];    // Adding user details
                    }
                    students_with_attemped_test_ds[student_email].forEach( function(attempted_test){
                        // checking if test is attempted by the user or not. If attempted then append marks in csv row else it will be NA.
                    if (students_with_attemped_test_ds[student_email][attempted_test_count] && attempted_test.includes(test)){
                            temp_list.push(students_with_attemped_test_ds[student_email][attempted_test_count][2]);
                            attempted_test_count += 1;
                            test_attempted_by_user = true;
                        }
                    });
                    if (!test_attempted_by_user){
                        temp_list.push('NA');
                    }
                });
                csvData += `${temp_list.join(',')} \n`;
            });
            csvColumnNames = `User name,User email, User phone, ${column_name} \n`;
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
    let test_duration = {
        'from_date': from_date,
        'to_date' : to_date
    }
    let url = `/wl_admin/single_test_result?action=get_test_ids_between_date`;
    $.getJSON(url, test_duration, function (response) {
        if (response.status){
            let test_data = response.result.data;
            let select = $("#test_name");
            select.empty();
            $("#no_test_found").hide();
            $.each(test_data , function(index, test) {
                let content=`<option value="${test[0]}"> ${test[1]} </option>'`;
                select.append(content);
            });
            $('#date_filter').prop('disabled', false);
            $("#select_all_ids").removeAttr('disabled');
        } else {
            $("#test_name").empty();
            $("#no_test_found").show();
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