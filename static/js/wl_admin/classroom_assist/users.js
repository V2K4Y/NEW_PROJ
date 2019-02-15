window.onload = init();

function init() {
    getUsersDetails();
}

function getUsersDetails(page_id = null, user = null) {
    var html = `
        <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
            <thead class="table">
                <tr>
                    <th scope="col">#</th>
                    <th scope="col">Name</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Email</th>
                    <th scope="col">Group</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <th scope="row">1</th>
                    <td>Shivam Verma</td>
                    <td>8303447485</td>
                    <td>shivam@edugorilla.com</td>
                    <td>XII</td>
                </tr>
            </tbody>
        </table>`;
    // Update table
    $("#users_table").html(html);
}

