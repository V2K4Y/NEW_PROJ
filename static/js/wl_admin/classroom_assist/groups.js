window.onload = init()

function init() {
    existingGroupUpdate();
}

function existingGroupUpdate() {
    // Fills the existing groups table with details
    var url = "/api/v1/wl_admin/classroom_assist/groups"
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            $.each(resp.result.data, function(idx, dt){
                    html +=`
                    <tr>
                        <td>${idx+1}</td>
                        <td>${dt[1]}</td>
                        <td>${dt[2]}</td>
                        <td>${new Date(dt[3]).toLocaleDateString()}&nbsp;${new Date(dt[3]).toLocaleTimeString()}</td>
                        <td><button class="btn btn-sm btn-primary animated fadeIn" type="button" value="${dt[0]}" onclick="modalInfo(this.value)">Details</button></td>
                    </tr>
                    `;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Group Name</th>
                            <th scope="col">Group Description</th>
                            <th scope="col">Date Created</th>
                            <th scope="col">Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = '<center><h4 class="text-center text-danger">No groups created</h4><center>';
        }
        console.log(html);
        $('#existing_groups').html(html);
    });
}

function modalInfo(obj) {
    // This will be called for specific group details, for scheduled tests and alloted student
    $('#myModal').modal("show");
    var g_id = obj
    var url = `/api/v1/wl_admin/classroom_assist/groups?group_id=${g_id}`;
    var html_sch = ""
    var html_stu = ""
    $.getJSON(url, function(resp) {
        var hash_stu = {};
        var hash_sch = {};
        $.each(resp.result.data, function(idx, vl) {
            if(vl.length == 12) {
                hash_stu[vl[8]] = [ vl[8], vl[9], vl[10], vl[11] ];
                hash_sch[vl[3]] = [ vl[4], vl[5], vl[6], vl[7] ];
            } else if(vl.length == 7) {
                hash_stu[vl[3]] = [ vl[3], vl[4], vl[5], vl[6] ];
            }
        });
        if( Object.keys(hash_stu).length > 0 ) {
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
                <tbody>
                    ${html_stu}
                </tbody>
            </table>`;
            $('#alloted_student_table').html(html_stu);
        } else{
            $('#alloted_student_table').html('<center><h4 class="text-center text-danger">No user allotted for this group</h4><center>');
        }
        count = 1;
        if( Object.keys(hash_sch).length > 0 ) {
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
        } else{
            $('#schedule_table').html('<center><h4 class="text-center text-danger">No schedule created for this group</h4><center>');
        }
    });
}