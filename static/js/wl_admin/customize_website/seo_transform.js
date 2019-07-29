"use strict";

window.onload = init();

function init() {
    getL2Exams();
}

function getL2Exams(page_id=1) {
    var url = `/wl_admin/customize_website/seo_transform?action=get_l2_exams&page=${page_id}`;
    // #########################################################################
    // Update table data
    $.getJSON(url, function(response) {
        var json_data = response.result.data;
        var html_table = "", html_footer = "";
        if(json_data['paged_results'].length) {
            // Draw paginated data on table
            html_table = generateTableHTML(json_data['paged_results'], page_id);
            // Update pagination numbers with correct URLs
            html_footer = "";
            var no_of_pages = Math.ceil(json_data['count'] / 50);
            var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html_footer += `
                        <li onclick="getL2Exams(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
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
        } else {
            html_table = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Activity</div>
                </div>`;
        }
        $('#l2_exam_data .card-body').html(html_table);                                              // Update table
        $("#l2_exam_data .card-footer").html(html_footer);                                           // Update footer
        $('#l2_exam_data').fadeIn(500);                                                              // Fade-in card
    });
}


function generateTableHTML(filter_data, page_id = null) {
    var html = "";
    var current_page = page_id || 1;
    $.each(filter_data, function (index, da) {
        html += `
            <tr>
                <td>${index + 1 + (current_page - 1) * 50}</td>
                <td>${da[0]}</td>
                <td>${da[1]}</td>
                <td>${da[2]}</td>
                <td>
                    <form>
                        <div class="input-group">
                            <input class="form-control exam_title" type="text" name="exam_title" value="${da[3] || ''}" disabled required>
                            <div class="input-group-prepend">
                                <button class="btn btn-square" name="l2_exam_edit_icon" type="button" title="Click to edit L2 exam title" style="background-color: transparent;" onclick="l2ExamDetailsEdit(this)">
                                    <i class="icon-pencil icons mb-1"></i>
                                </button>
                                <button class="btn btn-sm btn-primary" name="l2_exam_submit_button" type="button" style="display:none" onclick="submitL2ExamDetails(this, ${da[5]})">Submit</button>
                            </div>
                            <input type="submit" style="display: none;">
                        </div>
                    </form>
                </td>
                <td>
                    <form>
                        <div class="input-group">
                            <input class="form-control exam_heading" type="text" name="exam_heading" value="${da[4] || ''}" disabled required>
                            <div class="input-group-prepend">
                                <button class="btn btn-square" name="l2_exam_edit_icon" type="button" title="Click to edit L2 exam name" style="background-color: transparent;" onclick="l2ExamDetailsEdit(this)">
                                    <i class="icon-pencil icons mb-1"></i>
                                </button>
                                <button class="btn btn-sm btn-primary" name="l2_exam_submit_button" type="button" style="display:none" onclick="submitL2ExamDetails(this, ${da[5]})">Submit</button>
                            </div>
                        </div>
                    </form>
                </td>
            </tr>`;
    });
    html = `
        <div class="col-sm-12 col-md-12 col-lg-12 col-xl-12">
            <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>L0 Exam</th>
                        <th>L1 Exam</th>
                        <th>L2 Exam</th>
                        <th>Page Title</th>
                        <th>Exam Name</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}

function l2ExamDetailsEdit(el) {
    // This function will do two task
    // 1.) Enable input field
    // 2.) Hide icon button and show submit button
    $(el).parent().parent().find('input').attr('disabled', false);
    $(el).parent().find('button[name=l2_exam_submit_button]').fadeIn();
    $(el).hide();
}

function submitL2ExamDetails(el, l2_id) {
    if(!$(el).parent().parent().parent()[0].checkValidity()) {      // Make sure input field is not empty
        $(el).parent().parent().find(':submit').click();
        return;
    }
    // get attribute name and attribute value
    var attribute_name = $(el).parent().parent().find('input')[0].name;
    var attribute_value = $(el).parent().parent().find('input')[0].value.trim();

    // generate request ds
    var request_ds = {};
    request_ds['l2_id'] = l2_id;
    request_ds[attribute_name] = attribute_value;
    
    var url = '/wl_admin/customize_website/seo_transform?action=update_l2_exam_details';
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            $(el).hide();
            $(el).parent().parent().find('input').attr('disabled', true);
            $(el).parent().find('button[name=l2_exam_edit_icon]').fadeIn();
            generateAlert(true, 'Successfully Updated');
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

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

function generateAlert(status, msg, delay=2000) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(delay).fadeOut();
}