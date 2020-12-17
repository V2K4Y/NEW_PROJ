"use strict";

window.onload = getTagsData();

function getTagsData(page_id=1) {
    let url = `/admin/global_tagging?action=get_global_tags_data&page=${page_id}`;
    let html = ``;
    let optional_html = ``;

    $.get(url, null, function(resp) {
        if(resp.result.data.tag_data.length == 0) {
            html = `
                <div style="text-align:center;">
                    <b>No Tags</b>
                </div`;
                $('#tags_table').html(html);
                return;
        }
        $.each(resp.result.data.tag_data, function(idx, dt) {
            optional_html += `
                        <tr>
                            <td>${idx + 1 + (page_id - 1) * 50}</td>
                            <td style="text-align:left;">${dt[0]}</td>
                            <td style="text-align:left;">${localDatetimeString(dt[1])}</td>
                        </tr>`;
        });
    html = `
        <table border="1" style="width:1000px;" align="center">
            <tr>
                <th>#</th>
                <th>Tag Name</th>
                <th>Date Created</th>
            </tr>
                ${optional_html}
        </table>`;
    let html_footer = ``;
    let no_of_pages = Math.ceil(resp.result.data.total_rows / 50);
    let pages_with_pagination = pagination(page_id, no_of_pages);

    $.each(pages_with_pagination, function(_, data) {
        if(isNaN(data)) {
            html_footer += `<span class="page-link dot-pagination">${data}</span>`;
        }
        else {
            html_footer +=`
                <button onclick="getTagsData(${data})" class="page-item ${(page_id == data) ? 'active' : ''}">
                    <span class="page-link">${data}</span>
                </button>`;
        }
    });

    html_footer = `
        <div aria-label="..." style="text-align:center;">
            <div class="pagination">
                ${html_footer}
            </div>
        </div>`;
    html = html + html_footer;
    $('#tags_table').html(html);
    });
    $('#tag_name').select2({
        tags: true,
        multiple: true,
        tokenSeparators: [',']
    });
}

function submitTag() {
    let url = `/admin/global_tagging?action=save_global_tags`;
    let tags = $('#tag_name').val();
    let data = {
        'tags': JSON.stringify(tags)
    };
    if(tags[0].length == 0) {
        return generateAlert(false, 'Please enter tag names');
    }else if(hasNumber(data.tags)) {
        return generateAlert(false, 'Numbers are not allowed');
    }else {
        $.post(url, data, function(resp) {
            if(resp.status) {
                generateAlert(true, 'Tags Updated');
            } else {
                generateAlert(false, resp.msg);
            }
            getTagsData();
            $('#tag_name').val(null).trigger('change');
        }).fail(function() {
            generateAlert(false, 'Something went wrong');
        });
    }
}

function generateAlert(status, msg) {
    if (status){
        $(".egAlertTop strong").css('color', '#4BB543');
    } else {
        $(".egAlertTop strong").css('color', '#FC100D');
    }
    $(".egAlertTop strong").html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

// Checks is string contains any number.
function hasNumber(myString) {
    return /\d/.test(myString);
}

function pagination(current, last) {
    let diff = 3, left = current - diff, right = current + diff +1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . .');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}