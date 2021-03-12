"use strict";

let LANG_MAP;
window.onload = init();

function init() {
    $.getJSON("/static/json/languages_map.json", function(json_data) {
        LANG_MAP = json_data;
    });
    updateL0();
}

function reset() {
    $('.body button').hide();
    $('#tags_table').remove();
    $('#l2_tags_div').remove();
}

function populateAllL2Tags(l2_id) {
    $('.body button').show();
    let url =  `/admin/global_tagging?action=get_l2_data_with_tags&l2_id=${l2_id}`;
    let html ='';
    $.get(url, function(resp) {
        if (resp.status) {
            if(resp.result.data.length == 0) {
                html = `
                    <div style="text-align-center;">
                        <b>No Tags</b>
                    </div>
                    `;
                    $('#tags_table_div').html(html);
            }
            else {
                let sr_no = 0;
                $.each(resp.result.data, function(tag_id, dt) {
                    sr_no += 1;
                    let total_question_lang_wise_html = '';
                    let total_que_tag_and_lang_wise = dt[1];
                    if(total_que_tag_and_lang_wise.length) {
                        $.each(total_que_tag_and_lang_wise, function(idx, total_que_dt) {
                            total_question_lang_wise_html += `<li>${LANG_MAP[total_que_dt[0]]['fullname']}: ${total_que_dt[1]}</li>`;
                        });
                        total_question_lang_wise_html = `<td style="text-align:left;"><ul>${total_question_lang_wise_html}<ul></td>`;
                    }
                    else {
                        total_question_lang_wise_html = '<td style="text-align:center;"><span class="small_font">-- No Questions --</span></td>';
                    }
                    html +=`
                        <tr>
                            <td>${sr_no}</td>
                            <td style="text-align:left;">${dt[0]}</td>
                            ${total_question_lang_wise_html}
                            <td><button type="button" onclick="deleteL2GlobalTagMapping(${tag_id});">Delete Tag Mapping</button></td>
                        </tr>`;
                });
                html = `
                    <table id="tags_table" border="1" cellspacing="0" cellpadding="5" style="width:800px;" align="center">
                        <tr>
                            <th>#</th>
                            <th>Tag Name</th>
                            <th>Total Question Count</th>
                            <th>Delete</th>
                        </tr>
                        ${html}
                    </table>`;
            }
        }
        $('#tags_table_div').html(html);
    });
}

function getL2SelectBox() {
    let html_select = `
        <div id="l2_tags_div">
            <label>Search question tag to assign to L2:&nbsp;
                <select class="l2_tags" multiple="true">
                </select>
            </label>
        </div>`;

    $(`#l2_tags_select`).append(html_select);

    $("#l2_tags_select .l2_tags").select2({
        ajax: {
            url: "/admin/global_tagging?action=search_question_tag",
            type: "POST",
            delay: 400,    //This is used to stop ajax calling on every key press.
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
        },
        multiple: true,
        tokenSeparators: [','],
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
    let url = `/admin/global_tagging?action=save_l2_tags`;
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

function deleteL2GlobalTagMapping(tag_id) {
    if(confirm("Confirm ?")){
        let l2_id = $('#L2').val();
        if (!l2_id) return generateAlert(false, 'Please select Level 2 first');
        let data = {
            'tag_id': Number(tag_id),
            'l2_id': Number(l2_id)
        };
        let url = `/admin/global_tagging?action=delete_l2_global_tag_mapping`;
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
    if(response.text != undefined) {
      let tag_container = $(
            `<div class='select2-result-repository clearfix'>
              <div class='select2-result-repository__meta'>
                <div class='select2-result-repository__title'>${response.text}</div>
              </div> 
            </div>`
      );
      return tag_container;
    }
}

function formatTagsInputSelection (response) {
  return response.text;
}