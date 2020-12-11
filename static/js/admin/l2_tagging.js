"use strict";

window.onload = init();

function init() {
    updateL0();
}

function reset() {
    $('.body button').hide();
    $('#tags_table').remove();
    $('#l2_tags_div').remove();
}

function populateAllL2Tags(l2_id) {
    $('.body button').show();
    let url =  `/admin/l2_tagging?action=get_l2_data_with_tags&l2_id=${l2_id}`;
    let html ='';
    let optional_html = '';
    $.get(url, function(resp) {
        if (resp.status) {
            if(resp.result.data.length == 0) {
                html = `
                    <div style="text-align-center;">
                        <b>No Tags</b>
                    </div>
                    `;
                    $('#tags_table_div').html(html);
            } else {
                $.each(resp.result.data, function(idx, dt) {
                    optional_html +=`
                                    <tr>
                                        <td>${idx +1}</td>
                                        <td style="text-align:center;">${dt[0]}</td>
                                        <td style="text-align:center;">${dt[1]}</td>
                                        <td><button type="button" onclick="deleteTag(this);">Delete</button></td>
                                    </tr>`;
                });
                html = `
                <table id="tags_table" border="1" style="width:800px;" align="center">
                    <tr>
                        <th>#</th>
                        <th>Tag ID</th>
                        <th>Tag Name</th>
                        <th>Delete</th>
                    </tr>
                    ${optional_html}
                </table>`;
            }
        }
        $('#tags_table_div').html(html);
    });
}

function getL2SelectBox() {
    let html_select = `
        <div id="l2_tags_div">
            <label>Search Tag to Assign to L2:
                <select class="l2_tags" style="width: 50%;" multiple="true">
                </select>
            </label>
        </div>`;

    $(`#l2_tags_select`).append(html_select);

    $("#l2_tags_select .l2_tags").select2({
        ajax: {
            url: "/admin/l2_tagging?action=search_tag",
            dataType: 'json',
            type: "POST",
            delay: 400,    //This is used to stop ajax caaling on every key press.
            data: function (params) {
                return {
                    keyword: params.term // Search Term
                };
            },
            processResults: function (response, params) {
                return {
                    results: response.result.data
                };
            },
            cache: true
        },
        multiple: true,
        tokenSeperators: [','],
        minimumInputLength: 3,
        templateResult: formatTagsInput,
        templateSelection: formatTagsInputSelection
    });
}

function submitTag(el) {
    let l2_id = $('#L2').val();
    if (!l2_id) return generateAlert(false, 'Please select Level 2 first');
    // Prepare form data to submit
    let tag_id = $(el).parent().find('.l2_tags').eq(0).val();
    let data = {
        'tag_ids': JSON.stringify(tag_id),
        'l2_id': Number(l2_id)
    };

    $('.body button').prop('disabled', true);
    let url = `/admin/l2_tagging?action=save_tags`;
    $.post(url, data, function(resp) {
        if(resp.status) {
            generateAlert(true, "Tag Added successfully!");
        } else {
            generateAlert(false, resp.msg);
        }
        populateAllL2Tags(l2_id);
        $('#l2_tags_div .l2_tags').val(null).trigger('change');
        $('.body button').prop('disabled', false);
    }).fail(function() {
        generateAlert(false, "Something went wrong");
        $('.body button').prop('disabled', false);
    });
}

function deleteTag(el) {
    let l2_id = $('#L2').val();
    if (!l2_id) return generateAlert(false, 'Please select Level 2 first');
    let tag_id = $(el).parents('tr')[0].cells[1].innerText;
    let data = {
        'tag_id': Number(tag_id),
        'l2_id': Number(l2_id)
    };
    let url = `/admin/l2_tagging?action=delete_tag`;
    $.post(url, data, function(resp) {
        if(resp.status) {
            generateAlert(true, "Tag Deleted successfully!");
            populateAllL2Tags(l2_id);
        } else {
            generateAlert(false, resp.msg);
        }
        $('.body button').prop('disabled', false);
    }).fail(function() {
        generateAlert(false, "Something went wrong");
        $('.body button').prop('disabled', false);
    });
}

function generateAlert(status, msg) {
    if (status){
        $(".egAlertTop strong").css('color', '#4BB543');
    } else {
        $(".egAlertTop strong").css('color', '#FC100D');
    }
    $('.egAlertTop strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function formatTagsInput (response) {
    if (response.loading) {
        return response.text;
    }
    if(response.tag_name != undefined) {
      let tag_container = $(
            `<div class='select2-result-repository clearfix'>
              <div class='select2-result-repository__meta'>
                <div class='select2-result-repository__title'>${response.tag_name}</div>
              </div> 
            </div>`
      );
      return tag_container;
    }
}

function formatTagsInputSelection (response) {
  return response.tag_name || response.text;
}