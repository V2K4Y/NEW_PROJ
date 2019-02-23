window.onload = init();

function init() {
    grpDropdown();
    getUsersDetails();
}

function grpDropdown() {
    var url = "/api/v1/wl_admin/classroom_assist/groups"
    $.getJSON(url, function(resp){
        var html = "<option></option>"
        $.each(resp.result.data, function(idx, dt){
            html += `<option value="${dt[0]}">${dt[1]}</option>`
        });
        $('#st_group').html(html);
    });
}

function getUsersDetails(page_id = null, user = null) {
    var html = "";
    var ext = "";
    if (user == null && page_id == null) {
        ext = "";
    }
    else if (user == null) {
        ext = "page="+page_id;
    }
    else if (page_id == null) {
        ext = "page="+user;
    }
    else if (user != null && page_id != null) {
        ext = "page="+page_id+"&user="+user;
    }
    var url = "/api/v1/wl_admin/classroom_assist/users?" + ext;
    var current_page = page_id ? page_id : 1;
    var ajaxObj = $.ajax({ url: url, method: 'GET', headers: { 'Content-Type': 'application/json' } });
    ajaxObj.done(function (response) {
        var json_data = response;
        if (json_data.user_count) {
            var count = 0;
            $.each(json_data.data, function (index, data) {
                html += `
                    <tr>
                        <td>${ (count) + 1 + (current_page - 1) * 50}</td>
                        <td>${data[0]}</td>
                        <td>${data[1]}</td>
                        <td>${data[2]}</td>
                        <td>${data[3]}</td>
                        <td><button href="#myModal" onclick="edit_group(this.value)" value=${index} type="button" class="btn btn-sm btn-primary" data-toggle="modal">Edit Groups</button></td>
                    </tr>
                `;
                count++;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Name</th>
                            <th scope="col">Phone</th>
                            <th scope="col">Email</th>
                            <th scope="col">Group</th>
                            <th scope="col">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>
            `;
            // Update table
            $("#users_table").html(html);
            html = "";
            no_of_pages = Math.ceil(json_data.user_count / 50);
            var pages_with_pagination = pagination(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html += `
                        <li class="page-item"><a class="page-link dot-pagination">${data}</a></li>
                    `;
                }
                else {
                    if (user) {
                        html += `
                            <li onclick="getUsersDetails(${data}, '${user}');" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>
                        `;        
                    }
                    else {
                        html += `
                            <li onclick="getUsersDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>
                        `; 
                    }
                }
            });
            //Update pagination
            html = `
            <nav aria-label="..." style="float:right;">
                <ul class="pagination">
                    ${html}
                </ul>
            </nav>
            `;
            $(".card-footer").html(html);
        } else {
            $('#users_table').html('<center><h3 class="text-center text-danger">No activity</h3><center>');
            $(".card-footer").html('');
        }
    });
}

//pagination system with dot
function pagination(current, last) {
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . . ');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}

function modalsubmit() {
    user_id = $('#modal_user_id').val();
    group_data = $('#st_group').val();
    if(group_data) {
        var formData = new FormData();
        formData.append('user_id', user_id);
        formData.append('group_data', group_data);
        var url = "/api/v1/wl_admin/classroom_assist/users";
        $.ajax({
            type: 'POST',
            url: url,
            data: formData,
            processData: false,
            contentType: false,
            cache: false,
            success: function () {
                generateAlert(true, "Succesfully Updated");
            },
            error: function (xhr, status, err) {
                generateAlert(false, "Somethinhg went wrong");
            }
        });
        $('#myModal').modal("hide");
        window.location = window.location.href;
    }
}

function edit_group(obj) {
    $('#modal_user_id').val(obj);
    //console.log(obj);
    var url = "/api/v1/wl_admin/classroom_assist/users?user_id="+obj;
    var html = ""
    $.getJSON(url, function(resp){
        console.log(resp.result.data);
        $.each(resp.result.data, function(idx,vl){
            console.log(idx,vl[0],vl[1],vl[2])
            html +=`
                <tr>
                    <td>${idx+1}</td>
                    <td>${vl[1]}</td>
                    <td>${vl[2]}</td>
                    <td><button onclick="delete_group(this.value)" value=${vl[0]} type="button" class="btn btn-sm btn-danger rounded-circle mt-1">
                                <i class="nav-icon cui-circle-x" style="font-size: 1.2em;"></i>
                        </button>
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
                    <th scope="col">Description</th>
                    <th scope="col">Action</th>
                </tr>
            </thead>
            <tbody>
                ${html}
            </tbody>
        </table>`;
        $("#rm_group").html(html);
    });
}

function delete_group(vl){
    var user_id = $('#modal_user_id').val();
    var group_id = vl
    var url = `/api/v1/wl_admin/classroom_assist/users?user_id=${user_id}&del_group_id=${vl}`;
    $.ajax({
        type: 'POST',
        url: url,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
    window.location = window.location.href;
}