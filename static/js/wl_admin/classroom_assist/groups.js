window.onload = init()

function init() {
    groupUpdate();
}


function groupUpdate() {
    var url = "/api/v1/wl_admin/classroom_assist/schedules"
    $.getJSON(url, function(resp){
        var html = ""
        $.each(resp.result.data, function(id,name){
            html += `
            <div class="card">
                <h5 class="mb-0">
                    <a data-toggle="modal" role="button" class="btn" href="#myModal">${name}</a>
                </h5>
            </div>`;
        });
        $('#accordion').html(html);
    });
}

