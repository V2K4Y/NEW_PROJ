window.onload = init();

function init() {
    getClientsDetails();
}

function getClientsDetails() {
    
    var html = "";
    var url = "/api/v1/global_user/ajax_panel?ClientDetails";
    $.getJSON ( url, function(json_data) {
        $.each(json_data.client_data, function(index, data){
            html += `
                <tr>
                    <td>${index+1}</td>
                    <td style="text-align: center;">
                        <input type="text" name="client_id" value="${data[0]}" style="display: none">
                        <button class="btn btn-sm btn-primary" type="button" data-toggle="modal" data-target="#myModal" onclick="showClientDetails(this);">
                        <i class="fa fa-dot-circle-o"></i> Details</button>
                        <div class="modal fade" id="myModal" role="dialog">
                            <div class="modal-dialog modal-lg">
                                <div class="modal-content">
                                    <div class="modal-header">
                    
                                        <h4 class="modal-title">Client Details</h4>
                                        <button type="button" class="close" data-dismiss="modal">&times;</button>
                                    </div>
                                    <div class="modal-body">
                                        <form class="form-horizontal" action="" method="GET" id="form_1">
                                            <div class="form-group row">
                                                <label class="col-md-3 col-form-label" for="text-area">Client Id</label>
                                                <div class="col-md-9">
                                                    <textarea class="form-control" id="client_id" type="text" name="client_id" placeholder="Client's Id" disabled></textarea>
                                                </div>
                                            </div>
                                            <div class="form-group row">
                                                <label class="col-md-3 col-form-label" for="text-input">Brand Name</label>
                                                <div class="col-md-9">
                                                    <textarea class="form-control" id="name_brand" type="text" name="name_brand" placeholder="Client's Brand Name" disabled ></textarea>
                                                </div>
                                            </div>
                                            <div class="form-group row">
                                                <label class="col-md-3 col-form-label" for="text-input">Contact Number</label>
                                                <div class="col-md-9">
                                                    <textarea class="form-control" id="contact_no" type="text" name="contact_no" placeholder="Client's Contact Number" disabled></textarea>
                                                </div>
                                            </div>
                                            <div class="form-group row">
                                                <label class="col-md-3 col-form-label" for="text-input">Contact E-Mail</label>
                                                <div class="col-md-9">
                                                    <textarea class="form-control" id="bank_ifsc" type="text" name="contact_email" placeholder="Client's Contact E-Mail" disabled></textarea>
                                                </div>
                                            </div>
                                        </form>
                                    </div>
                                    <div class="modal-footer">
                                        <button type="button" class="btn btn-default" data-dismiss="modal">Close</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </td>
                    <td>${data[1]}</td>
                    <td>${data[2]}</td>
                </tr>
            `;
        });

        html = `
        <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Show</th>
                            <th scope="col">Domain</th>
                            <th scope="col">FQDN</th>
                        </tr>
                    </thead>
                    
                    <tbody>
                        ${html}
                    </tbody>
        </table>
        `

        $("#client_table").html(html);
    });
}

function showClientDetails(handle) {
    
    var old_handle = $(handle).parent().parent();
    var client_id = old_handle.find("input[name=client_id]").val();
    console.log(client_id)
    $('#form_1').find("textarea[name=client_id]").val(client_id)

    var url = `/api/v1/global_user/ajax_panel?show_details&client_id=${client_id}`;

    $.getJSON(url, function(json_data) {
        
        $.each(json_data , function(key,value) {
            $('#form_1').find(`textarea[name=${key}]`).val(value)
        });
    });

}
