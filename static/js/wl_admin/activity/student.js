(function(){
    window.onload = init();

    function init() {
        getStusentsDetails();
    }

    function getStusentsDetails() {
        var html = "";
        var url = "/api/v1/wl_admin/ajax_student_activity";
        var ajaxObj = $.ajax({url: url,method: 'GET',headers: {'Content-Type': 'application/json'}});
        ajaxObj.done(function(response) {
            var json_data = response;
            $.each(json_data, function(index, data){
                html += `
                    <tr>
                        <td>${index+1}</td>
                        <td>${data[0]}</td>
                        <td>${data[1]}</td>
                        <td>${data[2]}</td>
                        <td>${data[3]}</td>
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
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>
            `;
            $("#student_table").html(html);
        });
    }
})(jQuery)