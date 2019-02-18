window.onload = init()

function init() {
    groupUpdate();
}


function groupUpdate() {
    var url = "/api/v1/wl_admin/classroom_assist/schedules"
    $.getJSON(url, function(resp){
        var html = ""
        $.each(resp.result.data, function(idx, dt){
            html += `
            <div class="card">
                <h5 class="mb-0">
                    <a data-toggle="modal" role="button" class="btn" href="#myModal" onclick="modalInfo(this)">${dt[1]}</a>
                    <input style="display:none;" value="${dt[0]}">
                </h5>
            </div>`;
        });
        $('#accordion').html(html);
    });
}

function modalInfo(obj) {
    var g_id = $(obj).parent().find('input').val();
    var url = `/api/v1/wl_admin/classroom_assist/groups?group_id=${g_id}`;
    var html = ""
    $.getJSON(url, function(resp) {
        //console.log(resp.result.data[0][0], resp.result.data[0][1], resp.result.data[0][2], resp.result.data[0][3]);
        $('#grp_id').val(resp.result.data[0][0]);
        $('#grp_name').val(resp.result.data[0][1]);
        $('#grp_desp').val(resp.result.data[0][2]);
        html += `
            <tr>
                <td>1</td>
                <td>${resp.result.data[0][3]}</td>
                <td><button type="button" class="btn btn-sm btn-youtube" onclick="$(this).parent().parent().remove()">&times;</button></td>
            </tr>
        `;
        html = `
        <table class="table table-hover table-bordered animated fadeIn" style="text-align: center;">
            <thead class="thead-light">
                <tr>
                    <th scope="col">#</th>
                    <th scope="col">Test Name</th>
                    <th scope="col">Action</th>
                </tr>
            </thead>
            <tbody>
                ${html}
            </tbody>
        </table>`;
        $('#modal_table').html(html);
    });
}