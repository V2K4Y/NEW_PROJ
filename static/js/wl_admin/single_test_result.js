function createTestReport() {
    let form_handle = $('#support_form') 
    if (!form_handle[0].checkValidity()) {
        form_handle.find(':submit').click();
        return;
    }
    let test_id = {
        'test_id' : $(".test-id").val(),
        'from_date': $("#test_time_from").val(),
        'to_date' : $("#test_time_to").val()
    }
    
    let url = `/wl_admin/single_test_result?action=get_test_details`;
    $.getJSON(url, test_id, function (response) {
        let json_data = response.result.data;
        let page_data = json_data['paged_results'];
        let filename = `given_exam_details.csv`;
        let csvColumnNames = 'User name,User email,User phone,Marks Scored,Time taken, Rank, Link\n';
        let csvData = csvColumnNames;
        let origin = window.location.origin;
        for (let values of page_data) {
            let link = new URL(`${origin}/my_report/${values[6]}/${test_id['test_id']}?user=${values[0]}`);
            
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
