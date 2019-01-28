window.onload = init();

function init() {
    getStusentsDetails();
}

function getStusentsDetails(page_id = null, user = null) {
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
    var url = "/api/v1/wl_admin/ajax_student_activity?" + ext;
    var current_page = page_id ? page_id : 1;
    var ajaxObj = $.ajax({ url: url, method: 'GET', headers: { 'Content-Type': 'application/json' } });
    ajaxObj.done(function (response) {
        var json_data = response;
        if (json_data.user_count) {
            $.each(json_data.data, function (index, data) {
                html += `
                    <tr>
                        <td>${index + 1 + (current_page - 1) * 50}</td>
                        <td>${data[0]}</td>
                        <td>${data[1]}</td>
                        <td>${data[2]}</td>
                        <td>${data[3]}</td>
                        <td>${data[4]}</td>
                        <td>${nonDevReadableDateTime(data[5])}</td>
                        <td><button onclick="getTestDetails(${data[6]})" type="button" class="btn ${data[4]!=0?'btn-primary':''} btn-sm" data-toggle="modal" data-target=".docs-example-modal-lg" ${data[4]==0?'disabled>No Test Given':'>Click Here'}</button></td>
                    </tr>
                `;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Name</th>
                            <th scope="col">Phone</th>
                            <th scope="col">Email</th>
                            <th scope="col">No of Packages Bought</th>
                            <th scope="col">No of Test Attempted</th>
                            <th scope="col">Date</th>
                            <th scope="col">Tests Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>
            `;
            // Update table
            $("#student_table").html(html);
            html = "";
            no_of_pages = Math.ceil(json_data.user_count / 50);
            for (var i = 1; i <= no_of_pages; i++) {
                if (user) {
                    html += `
                        <li onclick="getStusentsDetails(${i}, '${user}');" class="page-item ${(page_id == i || (!page_id && i == 1)) ? 'active' : ''}"><a class="page-link">${i}</a></li>
                    `;        
                }
                else {
                    html += `
                        <li onclick="getStusentsDetails(${i});" class="page-item ${(page_id == i || (!page_id && i == 1)) ? 'active' : ''}"><a class="page-link">${i}</a></li>
                    `; 
                }
            }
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
            $('#student_table').html('<center><h3 class="text-center text-danger">No activity</h3><center>');
            $(".card-footer").html('');
        }
    });
}
function nonDevReadableDateTime(data) {
    var ts = new Date(data);
    return ts.toLocaleString();
}

function getTestDetails(user) {
    if (user) {
        $("#test_details").html('');
        $.ajax({ url: '/api/v1/wl_admin/ajax_student_activity_test_details?user='+user,  method: 'GET' }).done(function (response) {
            html = '';
            if(response) {
                json_data = JSON.parse(response);
                $.each(json_data, function(index, data) {
                    html += `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${data[0]}</td>
                            <td>${data[1]}</td>
                            <td>${data[2]}</td>
                            <td>${nonDevReadableDateTime(data[3])}</td>
                            <td><a href="/my_report/${data[5]}/${data[4]}" target="_blank">View Report</a></td>
                        </tr>
                    `;
                });
                html = `
                    <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                        <thead class="thead-light">
                            <tr>
                                <th scope="col">#</th>
                                <th scope="col">Test Name</th>
                                <th scope="col">Student Score</th>
                                <th scope="col">Topper Score</th>
                                <th scope="col">Date</th>
                                <th scope="col">Report</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${html}
                        </tbody>
                    </table>
                `;
            }
            else {
                html = '<center><h4 class="text-danger">No details avaible</h4></center>';
            }
            $("#test_details").html(html);
        });
    }
}