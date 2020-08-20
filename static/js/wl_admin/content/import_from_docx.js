window.onload = init();

function init() {
    getImportStatus();
}

function getImportStatus(){
    // Send a ajax request and generate the all imports status.
    $.ajax({
        url: "/wl_admin/content/import_from_doc?action=get_import_list",
        dataType: "json"
    })
    .done(function(response) {
        htmlRendor = '';
        if (response.length > 0) {
            for (var i = 0; i < response.length; i++) {
                id = response[i].id;
                import_type = response[i].import_type;
                import_status = response[i].import_status;
                import_date = localDatetimeString(response[i].import_date);
                msg = response[i].msg == "" ? "-" : response[i].msg;
                test_url = response[i].test_url;
                status_class = "warning";
                test_url_tag = test_url != undefined ? `<td style="min-width: 8em;"><a href="${test_url}" target="_blank">Open Test</a></td>` : "<td>-</td>";
                if (import_status == 'Processing') {
                    status_class = "primary";
                }
                else if (import_status == 'Completed') {
                    status_class = "success";
                }
                else if (import_status == 'Failed') {
                    status_class = "danger";
                }
                // generate imports status on table.
                htmlRendor += `<tr>
                                    <td>${id}</td>
                                    <td><span class="badge badge-${status_class}">${import_status}</span></td>
                                    <td style="min-width: 8em;">${msg}</td>
                                    <td style="min-width: 8em;">${import_date}</td>
                                    ${test_url_tag}
                                </tr>`;
            }
            htmlRendor = `<table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                            <thead>
                                <tr>
                                    <th>Import Id</th>
                                    <th>Import Status</th>
                                    <th>Message</th>
                                    <th>Import Date</th>
                                    <th>Test URL</th>
                                </tr>
                            </thead>
                            <tbody id="import_data_body">
                            ${htmlRendor}
                            </tbody>
                        </table>`;
        }
        else{
            htmlRendor = `<div class="no_data text-center" style="">
                            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                            <div class="text-muted">No Import</div>
                        </div>`;
        }
        $("#import_status_container").html(htmlRendor); // Update table
    })
    .fail(function() {
        console.log("error");
    })  
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    date = formatDate(date);
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function formatDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    return (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
}

jQuery(document).ready(function($) {
    $("#import_from_doc_form").on('submit', function(event) {
        // Send a ajax request to upload a doc file to import
        event.preventDefault();
        document.getElementById("base_api_url").value = location.origin + '/';
        var formData = new FormData($(this)[0]);
        $.ajax({
            url: '/wl_admin/content/import_from_doc?action=submit_docx_to_import',
            type: 'POST',
            data: formData,
            dataType: "json",
            async: false,
            cache: false,
            contentType: false,
            processData: false
        })
        .done(function(response) {
            var data = response.result.data;
            if (data.status == true) {
                window.location.reload();
            }
            else {
                $("#response-msg").html(data.msg);
                $('#dangerModal').modal("show");
            }
        })
        .fail(function() {
            console.log("error");
        })
    });
});