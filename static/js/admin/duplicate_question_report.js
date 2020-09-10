"use strict;"


function updateInterface(mode) {
    if(mode == 0) {
        updateL0("L4");                                 // trigger auto-dropdown update till L4 (there is a reason we go till L4 and is documented at bottom in the evnet listener's section)
    } else if (mode == 1) {
        updateL0("L3");                                 // trigger auto-dropdown update till L3 (there is a reason we go till L3 and is documented at bottom in the evnet listener's section)
        $('.taxonomy_band tr:eq(0) th:eq(3)').hide();   // hide the L4 dropdown as its not neeed
        $('.taxonomy_band tr:eq(1) td:eq(3)').hide();   // hide the L4 dropdown as its not neeed
    } else {
        alert("Invalid mode selected")
        return;
    }
    deactivateDownloadReportButton();       // Disable the download report button in the start
    $('#interface_1').hide();               // Hide interface 1
    $('#interface_2').fadeIn();             // Show interface 2
}


function downloadReport() {
    function getRequestDS() {
        let request_ds = {};
        if(checkIfL3Visible()) {
            request_ds['level'] = 3;
            request_ds['row_id'] = $('.taxonomy_band tr:eq(1) td:eq(3) select').val();
            request_ds['filename'] = $('.taxonomy_band tr:eq(1) td:eq(3) select option:selected').text().trim();
        } else {
            request_ds['level'] = 2;
            request_ds['row_id'] = $('.taxonomy_band tr:eq(1) td:eq(2) select').val();
            request_ds['filename'] = $('.taxonomy_band tr:eq(1) td:eq(2) select option:selected').text().trim();
        }
        return request_ds;
    }

    // Control can come because of Enter key press as well. Hence checking property in general.
    if ($('#download_report_btn_text').prop('disabled')) {
        return;
    } else {
        // Disable button to prevent consecutive click API calls
        $('#download_report_btn_text').prop('disabled', true);
    }

    // Get request DS and validate
    let request_ds = getRequestDS();

    // Download report
    let url = "/admin/duplicate_question_report?action=download_report";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let json_data = resp.result.data;
            // Update duplicates data message
            let duplicates_message = `Report downloaded. Total duplicates: ${json_data['duplicates_count']}`;
            $('#duplicates_count_message').html(duplicates_message);
            // Prepare csv data
            let csv_data = "";
            json_data['csv_rows'].forEach(function(row) {
                csv_data += row.map(x => `"${x}"`).join(',')+"\n"
            });
            // Add download link for csv in HTML
            if (!document.getElementById("csv_hidden_link")) {
                $('body').append('<a id="csv_hidden_link" hidden></a>');                    // Need to append a hidden link in present DOM
            }
            let file_name = `${request_ds['filename']} - ${json_data['duplicates_count']} duplicates.csv`;
            let hidden_element = document.getElementById("csv_hidden_link");
            hidden_element.href = 'data:text/csv;charset=utf-8,' + encodeURI(csv_data);     // Add the string formated payment data into the href in encoded URI format
            hidden_element.target = '_blank';
            hidden_element.download = file_name                                             // File name
            hidden_element.click();
            // Enable button
            $('#download_report_btn_text').prop('disabled', false);
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}


/********************** UTILS ***********************/

function activateDownloadReportButton() {
    // Update button messsage
    $('#download_report_btn_text').html("Download Report");
    // Enable button
    $('#download_report_btn_text').prop('disabled', false);
    // Empty the duplicates count report message
    $('#duplicates_count_message').html('');
}

function deactivateDownloadReportButton() {
    // Update button message
    if(checkIfL3Visible()) {
        $('#download_report_btn_text').html("Please fill dropdown till Level 3 to request report generation");
    } else{
        $('#download_report_btn_text').html("Please fill dropdown till Level 2 to request report generation");
    }
    // Disable button
    $('#download_report_btn_text').prop('disabled', true);
    // Empty the duplicates count report message
    $('#duplicates_count_message').html('');
}

function checkIfL3Visible() {
    return $('.taxonomy_band tr:eq(1) td:eq(3)').is(':visible')
}

/*****************************************************/


/********************** EVENTS ***********************/

$('#L0, #L1, #L2').on('taxonomy_dropdown_updated', function(event) {
    // This will make sure when the user randomly changes other level, the state of button and message changes
    deactivateDownloadReportButton();
});

$('#L3').on('taxonomy_dropdown_updated', function (event) {
    // Update only if it was meant for L2. This can be distinguished when L3 dropdown is not visible.
    if(!checkIfL3Visible()) {
        // This will activate the button when the user has selected the L2 dropdown manually or, it got updated automatically using the cookies
        // Having the test at L4 ensures both cases because when its updated by cookies, "onChange" will not get triggered.
        activateDownloadReportButton();
    } else {
        deactivateDownloadReportButton();
    }
});

$('#L4').on('taxonomy_dropdown_updated', function (event) {
    // This will activate the button when the user has selected the L3 dropdown manually or, it got updated automatically using the cookies
    // Having the test at L4 ensures both cases because when its updated by cookies, "onChange" will not get triggered.
    activateDownloadReportButton();
});

/*****************************************************/