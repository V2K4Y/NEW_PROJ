window.onload = init();

function init() {
    updateL0('L2');
    updateAppPackageTable();
}

function updateAppPackageTable() {
    function generateTableHTML(filter_data) {
        let filtered_idx = 0;
        let html = "";
        $.each(filter_data, function (index, data) {
            if (data[1].startsWith("com.app.testseries.")) {
                // skipping rendering of whitelabel apps and main apps as they cannot be mapped with an exam. Pattern of the package names of these apps are as follows "com.app.testseries.{company_name}"
                return;
            }
            html += `
                <tr>
                    <td>${filtered_idx + 1}</td>
                    <td>${data[1]}</td>
                    <td><button onclick="updatePackageExamId(${data[0]}, '${data[1]}')" type="button" class="btn ${data[2] ==0 ? '':'btn-primary'} btn-sm" ${data[4] == 0 ? 'disabled': ''}>
                    ${data[4] == 0 ? 'No Test Given':'Add Exam'}
                </button></td>
                </tr>`;
            filtered_idx++;
        });
        html = `
        <table border="1" width="1000" align="center" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>App Package</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        return html;
    }

    let url = `/admin/map_app_packages_to_exams?action=get_app_packages`;
    $.get(url, function (response) {
        let json_data = response.result.data;
        let html_table = "";
        if (json_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results']);
        } else {
            html_table = `
                <div style="text-align:center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No App Package</div>
                </div>`;
        }
        $('#package_table').html(html_table);                                               // Update table of packages
    });
}

function backButtonClick(){
    $('#update_l2_id').hide();
    $('#app_package_table').fadeIn(400);
    $('#success_info').html('');
}

function updatePackageExamId(package_id, package_name){
    $('#app_package_table').hide();
    $('#update_l2_id').fadeIn(400);
    $('span[name="app_package_name"]').html(package_name);
    $('input[name="package_id"').val(package_id);
    if($('#L2').val()) {
        $('#L2').trigger('change');
    }
}

function showAppPackageInfoAndSubmitBtn(el) {
    let l2_name = $(el).find('option:selected').text();
    $('span[name="l2_exam_name"]').html(l2_name);
    $('#app_package_info').fadeIn(400);
    $('button[name="submit_btn"]').fadeIn(400);
}

function dataSubmitAction(el) {
    $(el).hide();

    let l2_id=$('#L2').val();
    let package_id = $('input[name="package_id"').val();
    let url =`/admin/map_app_packages_to_exams?action=map_app_package_to_l2_id`;
    let request_ds = {
        'l2_id': l2_id,
        'package_id': package_id
    };

    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            $('#success_info').html("Successfully Updated");
        }
    });
}


