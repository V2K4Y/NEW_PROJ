"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var TEST_HISTORY_DATA = {};

window.onload = init();

function init() {
    // Promise 1: Test data call
    var promise_1 = new Promise(resolve => {
        var url = '/wl_admin/content/test_edit_history?action=test_edit_history';
        var request_ds = {
            'test_id': getUrlArgument('test_id'),
        };
        $.get(url, request_ds, function(resp) {
            if(resp.status) {
                var data = resp.result.data;
                TEST_HISTORY_DATA = data;
            }
            resolve();
        });
    });

    // Update UI if all promises succeed
    Promise.all([promise_1]).then(function(promise_responses) {
        let lang_map = promise_responses[0];
        // Update edit history table
        renderEditHistoryTables();
    });
}

function renderEditHistoryTables() {
    function getTableHTML(rows_array) {
        let rows_html = "";
        $.each(rows_array, function(_, row) {
            rows_html += `
                <tr>
                    <td>${row[0]}</td>
                    <td><div>${localDatetimeString(row[1])}</div><small class="text-faded">${getTimeDifferenceFromCurrentTime(row[1])}</small></td>
                </tr>`;
        });
        let table_html = `
            <table class = "this_table" border="1" style="margin: 1em; align-items: center; width: 80%; margin-left:20%;">
                <tbody>
                    <tr>
                        <th colspan=2>
                            <div>TEST HISTORY</div>
                            ${rows_array.length == TEST_HISTORY_DATA['max_edit_history_rows'] ? '<small class="text-faded">(showing latest %% edits)</small>'.replace('%%', TEST_HISTORY_DATA['max_edit_history_rows']) : ''}
                        </th>
                    </tr>
                    <tr>
                        <th>User Name</th>
                        <th>Date Edited</th>
                    </tr>
                    ${rows_html}
                    </tbody>
            </table>`;
        return table_html;
    }
    let edit_history_html = "";

    if (TEST_HISTORY_DATA.length == 0) {
        var html = `
        <div class="text-center">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">No Activity</div>
        </div>`;
    $('#edit_history_tables').html(html);
    }
    else {
        edit_history_html = getTableHTML(TEST_HISTORY_DATA);
        $('#edit_history_tables').html(edit_history_html);
    }
    // fadeIn the card
    $('#card_existing_upcoming_exams').fadeIn();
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
