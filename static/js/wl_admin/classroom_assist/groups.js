window.onload = init()

function init() {
    groupUpdate();
}

function groupUpdate() {
    var url = "/api/v1/wl_admin/classroom_assist/groups"
    $.getJSON(url, function(resp){
        var html = "";
        $.each(resp.result.data, function(idx, dt){
                html +=`
                <tr>
                    <td>${idx+1}</td>
                    <td>${dt[1]}</td>
                    <td>${dt[2]}</td>
                    <td>${new Date(dt[3]).toLocaleDateString()}&nbsp;${new Date(dt[3]).toLocaleTimeString()}</td>
                    <td>
                        <button class="btn btn-sm btn-primary animated fadeIn" type="button" value="${dt[0]}" onclick="modalInfo(this.value)">
                        Details</button>
                    </td>
                </tr>
                `;
        });
        html =`
        <table class="table table-hover table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
            <thead class="thead-light">
                <tr>
                    <th scope="col">#</th>
                    <th scope="col">Group Name</th>
                    <th scope="col">Group Description</th>
                    <th scope="col">Date Created</th>
                    <th scope="col">Details</th>
                </tr>
            </thead>
            <tbody style="overflow:scroll; height:100px;">
                ${html}
            </tbody>
        </table>`;
        $('#accordion').html(html);
    });
}

function modalInfo(obj) {
    $('#myModal').modal("show");
    var g_id = obj
    var url = `/api/v1/wl_admin/classroom_assist/groups?group_id=${g_id}`;
    var html_sch = ""
    var html_stu = ""
    $.getJSON(url, function(resp) {
        var hash_stu = {};
        var hash_sch = {};
        $.each(resp.result.data, function(idx, vl) {
            ls = [ vl[8], vl[9], vl[10], vl[11] ];
            ls_1 = [ vl[4], vl[5], vl[6], vl[7] ];
            hash_stu[vl[8]] = ls;
            hash_sch[vl[3]] = ls_1 ;
        });
        count = 1;
        $.each(hash_stu, function(idx,vl){
            html_stu += `
                <tr>
                    <td>${count++}</td>
                    <td>${vl[1]}</td>
                    <td>${vl[2]}</td>
                    <td>${vl[3]}</td>
                </tr>`;
        });
        count = 1;
        $.each(hash_sch, function(idx,vl){
            html_sch += `
                <tr>
                    <td>${count++}</td>
                    <td>${vl[0]}</td>
                    <td>${vl[1]}</td>
                    <td>${new Date(vl[2]).toLocaleDateString()}&nbsp;${new Date(vl[2]).toLocaleTimeString()}</td>
                    <td>${new Date(vl[3]).toLocaleDateString()}&nbsp;${new Date(vl[3]).toLocaleTimeString()}</td>
                </tr>`;
        });
        html_sch = `
        <table class="table table-hover table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
            <thead class="thead-light">
                <tr>
                    <th scope="col">#</th>
                    <th scope="col">Schedule Name</th>
                    <th scope="col">Schedule Description</th>
                    <th scope="col">Start-Time</th>
                    <th scope="col">End-Time</th>
                </tr>
            </thead>
            <tbody>
                ${html_sch}
            </tbody>
        </table>`;
        $('#schedule_table').html(html_sch);
        /////////////
        html_stu = `
        <table class="table table-hover table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
            <thead class="thead-light">
                <tr>
                    <th scope="col">#</th>
                    <th scope="col">User Name</th>
                    <th scope="col">User Email</th>
                    <th scope="col">User Phone</th>
                </tr>
            </thead>
            <tbody style="overflow:scroll; height:100px;">
                ${html_stu}
            </tbody>
        </table>`;
        $('#alloted_student_table').html(html_stu);
    });
}