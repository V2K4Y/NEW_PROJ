function createTestReport() {
    let form_handle = $('#support_form') 
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return;
    }
    let test_id_list = $("#test_name").val();
    let test_id = {
        'test_ids' : JSON.stringify(test_id_list),
        'from_date': $("#test_time_from").val() + ' +0530',
        'to_date' : $("#test_time_to").val() + ' +0530'
    }
    
    let url = `/wl_admin/single_test_result?action=get_test_details`;
    $.getJSON(url, test_id, function (response) {
        let json_data = response.result.data;
        let page_data = json_data;
        let filename = `given_exam_details.csv`;
        let csvColumnNames = 'User name,User email,User phone,Marks Scored,Time taken, Rank, Link\n';
        let csvData = csvColumnNames;
        let origin = window.location.origin;
        for (let values of page_data) {
            let link = new URL(`${origin}/my_report/${values[6]}/${values[7]}?user=${values[0]}`);
            
            csvData += `"${values[0]}","${values[1]}","${values[2]}","${values[3]}","${values[4]}", ${values[5]}, ${link.href}\n` 
        }
        let hiddenElement = document.createElement('a');  
        hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURI(csvData);  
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
}