jQuery(document).ready(function($) {
    $("#import_from_doc_form").on('submit', function(event) {
        // Send a ajax request to upload a doc file to import
        event.preventDefault();
        document.getElementById("base_api_url").value = location.origin + '/';
        var formData = new FormData($(this)[0]);
        $.ajax({
            url: '/wl_admin/content/import_from_doc',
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
                window.location = "/wl_admin/content/imports_status"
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