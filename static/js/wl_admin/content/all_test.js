window.onload = init();

function init() {
    getTestDetails();
}

function getTestDetails(page_id=1) {
    var url = '/wl_admin/content/all_test?action=get_test_details';
    // #########################################################################
    // Aggregate DS
    var request_ds = {
        'page': page_id,
    };

    // #########################################################################
    $.post(url, JSON.stringify(request_ds), function(resp) {
        if(resp.status) {
            json_data = resp.result.data;
            if(json_data['paged_results'].length) {
                // Draw paginated data on table
                var html_table = generateTableHTML(json_data['paged_results'], page_id);
                // Update pagination numbers with correct URLs
                var html_footer = "";
                var no_of_pages = Math.ceil(json_data['count'] / 50);
                var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                $.each(pages_with_pagination, function(_, data){
                    if(isNaN(data)) {
                        html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                    } else {
                        html_footer += `
                            <li onclick="getTestDetails(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                <a class="page-link">${data}</a>
                            </li>`;
                    }
                });
                html_footer = `
                    <nav aria-label="..." style="float:right;">
                        <ul class="pagination">
                            ${html_footer}
                        </ul>
                    </nav>`;
                $('#table_data').html(html_table);                                                                 // Update table
                $("#card_test_details .card-footer").html(html_footer);                                            // Update footer
            } else {
                var html = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No Activity</div>
                    </div>`;
                $('#table_data').html(html);                                                                       // Update table
                $("#card_test_details .card-footer").html('');                                                     // Update footer
            }
            $('#card_test_details').fadeIn(500);                                                                   // Fade-in card
        }
    });
}

function generateTableHTML(FILTER_DATA, page_id = null) {
    var html = "";
    var current_page = page_id || 1;
    $.each(FILTER_DATA, function (index, data) {
        html += `
            <tr>
                <td>${index + 1 + (current_page - 1) * 50}</td>
                <td>${data[1]}</td>
                <td>${data[2]}</td>
                <td>${data[3]}</td>
                <td>${data[4]}</td>
                <td>${data[5]}</td>
                <td>${data[6]}</td>
            <tr>`;
    });
    html = `
        <div class="col-sm-12 col-md-12 col-lg-12 col-xl-12">
            <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>Level 0</th>
                        <th>Level 1</th>
                        <th>Level 2</th>
                        <th>Level 3</th>
                        <th>Level 4</th>
                        <th>Level 5</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}

// ################################### UTILITY FUNCTIONS ##############################################

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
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
// ####################################################################################################