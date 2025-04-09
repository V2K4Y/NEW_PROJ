"use strict";

window.onload = init();

function init() {
    getL2Exams();
}

function getL2Exams(page_id=1) {
    var l2_exam = ($('#exam_filter input').val() || '').trim();
    var args = l2_exam ? `l2_exam=${l2_exam}`: '';
    var url = `/wl_admin/seo/l2_page_title_examname?action=get_l2_exams&page=${page_id}&${args}`;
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
                <nav aria-label="..." style="float: inline-end;">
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
        $('#exam_table').html(html_table);                         // Update table
        $("#l2_exam_data .card-footer").html(html_footer);         // Update footer
        $('#l2_exam_data').fadeIn();                               // Fade-in card
        var tags_input = $("#exam_table .tags_input");
        tags_input.select2({
          ajax: {
            url: "/wl_admin/seo/l2_page_title_examname?action=search_exam_tag",
            dataType: 'json',
            type: "POST",
            delay: 400,     // This parameter is used to stop ajax calling on every key press.
            data: function (params) {
              return {
                keyword: params.term // search term
              };
            },
            processResults: function (response, params) {
              return {
                results: response.result.data
              };
            },
            cache: true
          },
          tags: true,
          multiple: true,
          tokenSeparators: [','],
          minimumInputLength: 3,
          templateResult: formatTagsInput,
          templateSelection: formatTagsInputSelection
        });
    });
    window.scrollTo(0, 0);
}


function generateTableHTML(filter_data, page_id = null) {
    var html = "";
    var current_page = page_id || 1;
    $.each(filter_data, function (index, node) {
        var selected_tag_options = "";
        $.each(node[6], function(index, val) {
            if (val != null)
                selected_tag_options += `<option value='${val}' selected>${val}</option>`;
        });
        html += `
            <tr>
                <td>${index + 1 + (current_page - 1) * 50}</td>
                <td>${node[0]}</td>
                <td>${node[1]}</td>
                <td>${node[2]}</td>
                <td>
                    <form style="min-width: 8rem;">
                        <div class="input-group">
                            <input class="form-control seo_page_title" type="text" name="seo_page_title" value="${node[4] || ''}" disabled required>
                            <button class="btn btn-square" type="button" onclick="l2ExamDetailsEdit(this)">
                                <i class="icon-pencil icons"></i>
                            </button>
                            <button class="btn btn-square" type="button" style="display: none;" onclick="submitL2ExamDetails(this, ${node[3]})">
                                <i class="fa fa-save"></i>
                            </button>
                            <input type="submit" style="display: none;">
                        </div>
                    </form>
                </td>
                <td>
                    <form style="min-width: 8rem;">
                        <div class="input-group">
                            <input class="form-control seo_exam_name" type="text" name="seo_exam_name" value="${node[5] || ''}" disabled required>
                            <button class="btn btn-square" type="button" onclick="l2ExamDetailsEdit(this)">
                                <i class="icon-pencil icons"></i>
                            </button>
                            <button class="btn btn-square" type="button" style="display: none;" onclick="submitL2ExamDetails(this, ${node[3]})">
                                <i class="fa fa-save"></i>
                            </button>
                            <input type="submit" style="display: none;">
                        </div>
                    </form>
                </td>
                <td class="search_tags_column">
                    <form style="min-width: 12rem;">
                        <div class="input-group">
                            <select class="form-control tags_input" disabled="true" multiple="true" required>
                            ${selected_tag_options}
                            </select>
                            <button class="btn btn-square" type="button" onclick="l2ExamTagssEdit(this)">
                                <i class="icon-pencil icons"></i>
                            </button>
                            <button class="btn btn-square" type="button" style="display: none;" onclick="submitl2ExamTags(this, ${node[3]})">
                                <i class="fa fa-save"></i>
                            </button>
                            <input type="submit" style="display: none;">
                        </div>
                    </form>
                </td>
            </tr>`;
    });
    html = `
        <div class="col-12 table-responsive">
            <table class="table table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>#</th>
                        <th>L0 Name</th>
                        <th>L1 Name</th>
                        <th>Exam Name</th>
                        <th>Page HTML Title</th>
                        <th>Page Exam Name</th>
                        <th>Serach Tags</th>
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
    var buttons = $(el).parent().find('button');
    $(buttons[0]).hide();
    $(buttons[1]).show();
}

function l2ExamTagssEdit(el) {
    // This function will do two task
    // 1.) Enable input field
    // 2.) Hide icon button and show submit button
    $(el).parent().parent().find('select').attr('disabled', false);
    var buttons = $(el).parent().find('button');
    $(buttons[0]).hide();
    $(buttons[1]).show();
}

function submitl2ExamTags(el, l2_id) {
    var form_handle = $(el).parent().parent();
    if(!form_handle[0].checkValidity()) {      // Make sure input field is not empty
        form_handle.find(':submit').click();
        return;
    }

    // get tags value
    var tags = $(el).parent().find('.tags_input').eq(0).val();

    // generate request ds
    var request_ds = {};
    request_ds['l2_id'] = l2_id;
    request_ds['tags'] = JSON.stringify(tags);

    var url = '/wl_admin/seo/l2_page_title_examname?action=save_exam_tag';
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            var buttons = $(el).parent().find('button');
            $(buttons[1]).hide();
            $(buttons[0]).show();
            $(el).parent().find('.tags_input').attr('disabled', true);
            generateAlert(true, 'Successfully Updated');
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function submitL2ExamDetails(el, l2_id) {
    var form_handle = $(el).parent().parent();
    if(!form_handle[0].checkValidity()) {      // Make sure input field is not empty
        form_handle.find(':submit').click();
        return;
    }

    // get attribute name and attribute value
    var attribute_name = $(el).parent().find('input')[0].name;
    var attribute_value = $(el).parent().find('input')[0].value.trim();

    // generate request ds
    var request_ds = {};
    request_ds['l2_id'] = l2_id;
    request_ds[attribute_name] = attribute_value;

    var url = '/wl_admin/seo/l2_page_title_examname?action=submit_L2_exam_details';
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            var buttons = $(el).parent().find('button');
            $(buttons[1]).hide();
            $(buttons[0]).show();
            $(el).parent().find('input').attr('disabled', true);
            generateAlert(true, 'Successfully Updated');
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function applyFilters(el) {
    getL2Exams();
}

// Make filter form enter button to prevent default submit and choose get
$('#exam_filter').parent().on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        applyFilters();             // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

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

function formatTagsInput (response) {
    if (response.loading) {
        return response.text;
    }
    if(response.tag_name != undefined) {
      var $container = $(
            `<div class='select2-result-repository clearfix'>
              <div class='select2-result-repository__meta'>
                <div class='select2-result-repository__title'>${response.tag_name}</div> 
              </div> 
            </div>`
      );
      return $container;
    }
}

function formatTagsInputSelection (response) {
  return response.tag_name || response.text;
}