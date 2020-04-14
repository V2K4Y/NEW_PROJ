"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

window.onload = init();

function init() {
    let url = `/wl_admin/content/test_edit_history?action=test_edit_history&test_id=${atob(getUrlArgument('test_id'))}`;
    let sec_id = getUrlArgument('sec_id');
    let q_id = getUrlArgument('q_id');
    if (sec_id) url += `&sec_id=${atob(sec_id)}`;
    if (q_id) url += `&q_id=${atob(q_id)}`;

    $.get(url, function(resp) {
        if(resp.status) {
            renderEditHistoryTables(resp.result.data);
        }
    });
}

function renderEditHistoryTables(data) {
    function getTableHTML() {
        let rows_html = "";
        $.each(data.edit_history, function(_, row) {
            rows_html += `
                <tr>
                    <td>${row[0]}</td>
                    <td>${data.sec_id_name_mapping[row[1]] || '-'}</td>
                    <td>${data.qid_number_mapping[row[1] + '_' + row[2]] || '-'}</td>
                    <td>
                        <div>${localDatetimeString(row[3])}</div>
                        <small class="text-faded">${getTimeDifferenceFromCurrentTime(row[3])}</small>
                    </td>
                </tr>`;
        });
        let table_html = `
            <table border="1" align="center" style="min-width: 700px;">
                <tbody>
                    <tr>
                        <th>Edited By</th>
                        <th>Section Name</th>
                        <th>Question Number</th>
                        <th>Date Edited</th>
                    </tr>
                    ${rows_html}
                    </tbody>
            </table>`;
        return table_html;
    }
    let edit_history_html = "";

    if (data.edit_history.length == 0) {
        edit_history_html = `
            <div class="text-center">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No History Available</div>
            </div>`;
    } else {
        edit_history_html = getTableHTML();
    }
    $('#test_name').html(atob(getUrlArgument('test_name')));
    $('#edit_history_table').html(edit_history_html);   // Update table HTMl
    $('#card_existing_upcoming_exams').fadeIn();        // fadeIn the card
}

// ################################# UTILITY FUNCTIONS #################################


function getUrlArgument(arg) {
    // Get arguments from URL
    var vars = {};
    window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    return date;
}

function getTimeDifferenceFromCurrentTime(date) {
    date = getStandardDate(date);
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
    }
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}
