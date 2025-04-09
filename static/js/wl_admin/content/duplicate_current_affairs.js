"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

let NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp;`;    // The separators used for separating level names showing their location

window.onload = init();

function init() {
    listAllL2s();
}

function listAllL2s(page_id=1, show_after_update=true) {
    function generateRequestDS() {
        // Generate the datastructure that will be sent to the server as part of POST request of getting L5 for
        let request_ds = {};
        let search_fields = ['exam_name'];
        $.each(search_fields, function(_, field_name) {
            let cleaned_val = ($(`input[name="${field_name}"]`).val() || '').trim();
            if(!cleaned_val) {
                // empty should always be null
                cleaned_val = null;
            }
            request_ds[field_name] = cleaned_val;
        });
        if ($('#checkbox_filter').is(':checked')) {
            request_ds['checkbox_filter'] = '1';
        };
        return request_ds;
    }

    let url = `/wl_admin/content/duplicate_current_affairs?action=get_l2s&page_no=${page_id}`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    $.getJSON(url, request_ds, function (resp) {
        let l2_data = resp.result.data;
        let last_updated_date = `<small>(Last updated: ${l2_data['last_update_date'] !== null ?  getTimeDifferenceFromCurrentTime(l2_data['last_update_date']).toString() + ' ago' : 'Unavailable'})</small>`;
        $('#last_updated_date').html(last_updated_date);
        if (show_after_update) {
            let html_table ="";
            if (l2_data['l2_info'].length) {
                html_table = generateL2DescTableHTML(l2_data['l2_info'], page_id);
            }else {
                noDataAction();
            }
            $('#show_exams').fadeIn(500);
            $('#l2_exam_table').html(html_table);
            updatePaginationFooter(page_id, l2_data['count']);
        }
    });
    window.scrollTo(0, 0);
}

function generateL2DescTableHTML(filter_data, current_page) {
    let html = "";
    let search_keyword = ($(`input[name="exam_name"]`).val() || '').trim().toLowerCase();           // We turn it to lower case for case-insensitive highlighting
    function serachKeyHighlighter(full_name) {
        // This function highlights the "search_keyword" in the "full_name" via HTML syntax in case in-sensitive way.
        // And if there was no "search_keyword" it returns the original "full_name".
        if(search_keyword) {
            let start_index = full_name.toLowerCase().indexOf(search_keyword);                                  // We turn it to lower case for case-insensitive highlighting
            if (start_index != -1) {
                return full_name.substring(0, start_index) + 
                        `<span style="background-color: #fbe54e;">${full_name.substring(start_index, start_index + search_keyword.length)}</span>` +
                        full_name.substring(start_index + search_keyword.length, full_name.length);
            }
        }
        return full_name;
    }
    // Separator for l0_name, l1_name & l2_name
    $.each(filter_data, function (idx, l2_info) {
        html += `
                <tr>
                    <td class="align-middle">${idx+1 + (current_page - 1) * 20}</td>
                    <td class="align-middle">${l2_info.slice(0, l2_info.length-3).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
                    <td class="align-middle">
                        <form>
                            <input class="form-control pos_mark" id="pos_mark_${l2_info[3]}" type="number" name="mark_pos" placeholder="Enter Marks" min="0" max="5" step="0.001" value="${l2_info[4] ? JSON.parse(l2_info[5]).pos_mark: ''}" ${l2_info[4] ? "disabled": ''} required>
                            <input type="submit" style="display: none">
                        </form>
                    </td>
                    <td class="align-middle">
                        <form>
                            <input class="form-control neg_mark" id="neg_mark_${l2_info[3]}" type="number" name="mark_neg" placeholder="Enter Marks" min="0" max="5" step="0.001" value="${l2_info[4] ? JSON.parse(l2_info[5]).neg_mark: ''}" ${l2_info[4] ? "disabled": ''} required>
                            <input type="submit" style="display: none">
                        </form>
                    <td>
                        <input class="l2_check" id="${l2_info[3]}" type="checkbox" onclick="checkboxTrig(this, ${l2_info[3]})" value="0" ${l2_info[4]? 'checked disabled': ''}>
                    </td>
                </tr>
            `;
    });
    html = `
        <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
            <thead class="thead-light">
                <tr>
                    <th class="align-middle">#</th>
                    <th class="align-middle">Exam</th>
                    <th class="align-middle"><span>&#x200E;</span>+ve Marks Per Question</th>
                    <th class="align-middle"><span>&#x200E;</span>-ve Marks Per Question</th>
                    <th class="align-middle">Enable Auto Copy CA</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;
    return html;    
} 

function updatePaginationFooter(page_id, data_count) {
    if(data_count == 0) {
        noDataAction();
        $('.pagination_footer').hide();             // Hide pagination footer
        return;
    }

    let no_of_pages = Math.ceil(data_count / 20);
    if(no_of_pages == 1) {
        $('.pagination_footer').hide();             // If there is only one page data then don't show pagination
        return;
    }

    let html_footer = "";
    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
    $.each(pages_with_pagination, function(_, data){
        if(isNaN(data)) {
            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
        } else {
            html_footer += `
                <li onclick="listAllL2s(${data});" class="page-item ${page_id == data ? 'active' : ''}">
                    <a class="page-link">${data}</a>
                </li>`;
        }
    });
    html_footer = `
        <nav aria-label="..." style="float: inline-end; margin-top:10px;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}

function noDataAction() {
    let html = `
            <div class="text-center">
                <div>
                    <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                </div>
                <div class="text-muted">No Exams Available</div>
            </div>`;
    $(`#l2_exam_table`).html(html);
}

function showHideCrossBtn(el) {
    if($(`#show_exams input[name="exam_name"]`).val().trim() == '') {
        $(`#show_exams .cross`).fadeOut(400);
    } else {
        $(`#show_exams .cross`).fadeIn(400);
    }
}

function resetFilter(el) {
    $(`#show_exams input[name="exam_name"]`).val('');
    $(`#show_exams .cross`).fadeOut(400);
    applyFilters();
}

function applyFilters() {
    listAllL2s();        
}

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        applyFilters();    
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

function duplicateCurrentAffairs(current_exam_id) {
    if (!$('form')[0].checkValidity()) {
        return; 
    }
    let pos_mark = $(`#pos_mark_${current_exam_id}`).val();
    let neg_mark = $(`#neg_mark_${current_exam_id}`).val();
    // If any mark field is empty then return
    if (!pos_mark || !neg_mark) {
        return;
    }

    $(`#${current_exam_id}`).attr('disabled', true);                                                                  // Enable btn
    // Duplicate current affairs
    let url = `/wl_admin/content/duplicate_current_affairs`;
    let request_ds = {'target_l2_id': Number(current_exam_id), "marking_data": JSON.stringify({'pos_mark': Number(pos_mark), 'neg_mark': Number(neg_mark)})};
    $.post(url, request_ds, function(resp) {
        if(resp.status) {
            generateAlert(true, 'Submitted Successfully');
            $("#" + current_exam_id).attr('disabled', false);
        } else {
            generateAlert(false, 'Something went wrong');
            $("#" + current_exam_id).attr('disabled', false);
        }
    });
}
// ################################################### UTILITIES ##################################################

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    let diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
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

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
    } else {
        $('.egAlertTop div').addClass('alert-danger');
    }
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    date = new Date(date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    var difference_ms = (new Date()).getTime() - date.getTime();
    var combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
    }
    function genMessage(unit) {
        var handle = combination_pairs[unit]; var unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            var remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
}

function checkboxTrig(obj, l2_id) {
    if (obj.checked == true) {
        if (!checkMarksFieldValidation(obj)) return;
        if (!confirm("This will allow to auto copy current affairs and it will not be editable in future. \nAre you sure! ")) {
            return $(obj).prop('checked', false);
        }
        let pos_mark = $(`#pos_mark_${l2_id}`).val();
        let neg_mark = $(`#neg_mark_${l2_id}`).val();
        // If any mark field is empty then return
        if (!pos_mark || !neg_mark) {
            return;
        }
        
        let url = `/wl_admin/content/duplicate_current_affairs`;
        let request_ds = {'target_l2_id': Number(l2_id), "marking_data": JSON.stringify({'pos_mark': Number(pos_mark), 'neg_mark': Number(neg_mark)})};
        $.post(url, request_ds, function(resp) {
            if(resp.status) {
                generateAlert(true, 'Submitted Successfully');
                $(`#pos_mark_${l2_id}, #neg_mark_${l2_id}, #${l2_id}`).prop('disabled', true);
            } else {
                generateAlert(false, 'Something went wrong');
            }
        });
    } else {
        $(`#pos_mark_${l2_id}, #neg_mark_${l2_id}, #${l2_id}`).prop('disabled', false);
        $(`#pos_mark_${l2_id}`).val('');
        $(`#neg_mark_${l2_id}`).val('');
    }
}

function checkMarksFieldValidation(obj) {
    let tr_handle = $(obj).parent().parent();
    obj.checked == (obj.checked == true) ? false : true;
    let validation_status = true;
    $.each(tr_handle.find('form'), function(_, form) {
        if (!form.checkValidity()) {
            $(form).find(':submit').click();
            $(obj).prop('checked', false);
            validation_status = false;
        }
    });
    return validation_status;
}
