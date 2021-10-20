function createTestReport() {
    let form_handle = $('#support_form') 
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return;
    }
    let test_ids_list = $("#test_name").val();
    let test_id = {
        'test_ids' : JSON.stringify(test_ids_list),
        'from_date': $("#test_time_from").val() + ' +0530',
        'to_date' : $("#test_time_to").val() + ' +0530'
    }
    
    let url = `/wl_admin/single_test_result?action=get_test_details`;
    $.getJSON(url, test_id, function (response) {
        let json_data = response.result.data;
        let page_data = json_data;
        let filename = `given_exam_details.csv`;
        let section_name = [];
        let csvData = "";
        let origin = window.location.origin;
        let count = 0;
        for (let values of page_data) {
            let link = new URL(`${origin}/my_report/${values[6]}/${values[7]}?user=${values[0]}`);
            let section_data = [];
            let total_marks = 0;
            let marks_scored = values[3];
            if (test_ids_list.length === 1){
                $.each(JSON.parse(values[8]), function(idx, insight) {
                    total_marks +=insight['total_marks'];
                    if(count == 0) section_name += insight['sec_name'] + ",";
                    section_data += `${parseFloat(insight['marks_scored']).toFixed(2)} / ${insight['total_marks']},`;
                });
                count += 1;
                marks_scored = values[3] + " / " + total_marks;
            }
            csvData += `"${values[0]}","${values[1]}", ${values[2]}, ${section_data} ${marks_scored},"${values[4]}", ${values[5]}, ${link.href}\n`;
        }
        let csvColumnNames = `User name,User email, User phone, ${section_name} Marks Scored, Time taken, Rank, Link\n`;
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
    let from_date = $("#test_time_from").val();
    let to_date = $("#test_time_to").val();
    if (!from_date || !to_date){
        return
    }
    $('.datetime').prop('disabled', true);
    let test_duration = {
        'from_date': from_date + ' +0530',
        'to_date' : to_date + ' +0530'
    }
    let url = `/wl_admin/single_test_result?action=get_test_ids_between_date`;
    $.getJSON(url, test_duration, function (response) {
        if (response.status){
            let test_data = response.result.data;
            let select = $("#test_name");
            select.empty();
            $("#not_test_found").hide();
            $.each(test_data , function(index, test) {
                let content=`<option value="${test[0]}"> ${test[1]} </option>'`;
                select.append(content);
            });
            $('.datetime').prop('disabled', false);
            $("#select_all_ids").removeAttr('disabled');
        } else {
            $("#not_test_found").text(response.msg);
            $('.datetime').prop('disabled', false);
        }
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
    if (selected_test.length === 1){
        $('#submit_btn span').html('Download Sectional Report');
    } else {
        $('#submit_btn span').html('Download Report');
    }
}