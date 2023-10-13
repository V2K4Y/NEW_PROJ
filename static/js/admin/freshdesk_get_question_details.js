"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var QUESTION_DATA = {};

window.onload = init();

function init() {
    // Promise 1: Language map call
    var promise_1 = new Promise(resolve => {
        var url = '/static/json/languages_map.json';
        $.getJSON(url, function(json_data) {
            let lang_map = {};
            for(var key in json_data) {
                lang_map[key] = json_data[key]['fullname'];
            };
            resolve(lang_map);
        });
    });

    // Promise 2: Question data call
    var promise_2 = new Promise(resolve => {
        var url = '/admin/freshdesk_get_question_details?action=get_question_details';
        var request_ds = {
            'test_id': getUrlArgument('test_id'),
            'sec_id': getUrlArgument('sec_id'),
            'qid': getUrlArgument('qid')
        };
        $.get(url, request_ds, function(resp) {
            if(resp.status) {
                var data = resp.result.data;
                QUESTION_DATA = data;
            }
            else {
                return $('#data_not_found_msg').html(`<h2 style="color: red;">${resp.msg}</h2>`);
            }
            resolve();
        });
    });

    // Update UI if all promises succeed
    Promise.all([promise_1, promise_2]).then(function(promise_responses) {
        let lang_map = promise_responses[0];
        // Update test location
        $('#test_location').html(QUESTION_DATA['test_location'].join('&nbsp;&nbsp;&rarr;&nbsp;&nbsp;'));
        if (QUESTION_DATA['is_test_accessible'] == false) {
            $('#q_not_found_msg').html("<h2>This test is no longer accessible to the user from the front-end. Hence the editing is disabled for this question. Also, the Tech team is in the process to release a feature where you can find if a duplicate of this question exists that might be accessible to the user from the front-end.</h2>").show();
            $('button').prop('disabled', true);
        }

        // Update language dropdown
        var html = "";
        $.each(QUESTION_DATA['q_data'], function(lang_code, _) {
            html += `<option value="${lang_code}">${lang_map[lang_code]}</option>`;
        });
        $('#lang_dropdown').html(html);

        // Select the language dictate by the url params
        if (getUrlArgument('lang_id')) {
            $('#lang_dropdown').val(getUrlArgument('lang_id')).trigger('change');
        }

        // Update question data in HTML
        updateQuestionDetailsOfSelectedLanguage();

        // Update open test button url
        var url = `/testapp/${getUrlArgument('test_id')}?render=test_mode`;
        $('#open_test_button').attr('onclick', `window.open('${url}', '_blank')`);

        // Update edit history table
        renderEditHistoryTables();

        renderFreshdeskTicketTable();

        // Fade in body
        $('#main_body').fadeIn();
    });
}

function updateQuestionDetailsOfSelectedLanguage() {
    /* Update the HTML from question data save in global variable: "QUESTION_DATA" */

    var lang_code = $('#lang_dropdown').val();

    // Update section name
    $('#section_name').html(QUESTION_DATA['sec_name'][lang_code]);

    // Update question number
    $('#que_no').html(QUESTION_DATA['idx_que']+1);

    // Update passage details
    if(QUESTION_DATA['passage'] !== null) {
        $('#que_passage').html(QUESTION_DATA['passage'][lang_code]);
    }
    // Update question string
    $('#que_string').html(QUESTION_DATA['q_data'][lang_code]['q_string']);

    // Update option string
    var html = "";
    $.each(QUESTION_DATA['q_data'][lang_code]['q_option'], function(_, opt) {
        html += `<li>${opt}</li>`;
    });
    html = `<ol>${html}</ol>`;
    $('#option_string').html(html);

    // Update answer string
    var correct_options = [];
    $.each(QUESTION_DATA['q_ans'][lang_code][0], function(idx, value) {
        if(value) {
            correct_options.push(idx+1);
        }
    });
    $('#answer_string').html(correct_options.join(','));

    // Update explanation
    let explanation_string = '';
    if (QUESTION_DATA['sol_passage'] !== null) {
        explanation_string += QUESTION_DATA['sol_passage'][lang_code];
    }
    explanation_string += QUESTION_DATA['q_ans'][lang_code][1];
    $('#explanation_string').html(explanation_string);

    // Show or Hide QC pass button
    if (QUESTION_DATA.qc_details.includes(parseInt(lang_code))) {
        $("#mark_qc_pass").hide();
    }
    else {
        $("#mark_qc_pass").show();
    }

    // Initialize MathJax
    MathJax.typesetPromise();
}

function renderEditHistoryTables() {
    function getTableHTML(rows_array, is_test_edit_table=false) {
        let table_name="", table_note="";
        if(is_test_edit_table) {
            // Table is for test level data. Contril coming here implies that we don't have all the  question level edit details.
            table_name = `<u>TEST</u> EDITS`;
            table_note = `
                <tr>
                    <td colspan=2>
                        <span class="text-faded">This table represents edit history happening at Test level, and not at Question level. It's currently drawn because some edits were saved without tagging the Question information. So the recent changes for this question have to be inferred from Test level changes shown in this table.</span>
                    </td>
                </tr>
                `;
        } else {
            // Table is for question level data
            table_name = `<u>QUESTION</u> EDITS`;
        }
        let rows_html = "";
        $.each(rows_array, function(_, row) {
            rows_html += `
                <tr>
                    <td>${row[0]}</td>
                    <td><div>${localDatetimeString(row[1])}</div><small class="text-faded">${getTimeDifferenceFromCurrentTime(row[1])}</small></td>
                </tr>`;
        });
        let table_html = `
            <table border="1" style="display: inline-block; margin: 1em; vertical-align: top; max-width: 40%;">
                <tbody>
                    <tr>
                        <th colspan=2>
                            <div>${table_name}</div>
                            ${rows_array.length == QUESTION_DATA['max_edit_history_rows'] ? '<small class="text-faded">(showing latest %% edits)</small>'.replace('%%', QUESTION_DATA['max_edit_history_rows']) : ''}
                        </th>
                    </tr>
                    <tr>
                        <th>User Name</th>
                        <th>Date Edited</th>
                    </tr>
                    ${rows_html}
                    ${table_note}
                    </tbody>
            </table>`;
        return table_html;
    }
    let edit_history_html = "";
    if (QUESTION_DATA['test_edit_history'].length == 0) {
        edit_history_html = `<span style="margin: 1em; padding: 0.4em; border: 1px solid;">No edit history available</span>`;
    }
    else if(JSON.stringify(QUESTION_DATA['test_edit_history']) == JSON.stringify(QUESTION_DATA['question_edit_history'])) {
        // When "test_edit_history" and "question_edit_history" are same, it implies that these are new questions and we have all necessary history details tagged till question level
        // This is why we can directly show question level data.
        edit_history_html = getTableHTML(QUESTION_DATA['question_edit_history']);
    } else {
        // When "test_edit_history" and "question_edit_history" are not same, it implies that the questions got inserted/edited before we were capturing question level detail.
        // Hence some edit history has to be inferred from test level detail also
        edit_history_html = getTableHTML(QUESTION_DATA['test_edit_history'], true);
        if(QUESTION_DATA['question_edit_history'].length != 0) {
            edit_history_html += getTableHTML(QUESTION_DATA['question_edit_history'], false);
        }
    }
    $('#edit_history_tables').html(edit_history_html);

}

function redirectToEditQuestion() {
    function setCookie(name, value) {
        document.cookie = `${name}=${value}; path=/wl_admin/content`;
    }
    function deleteCookie(name) {
        document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:01 GMT; path=/wl_admin/content';
    }

    // Add section_id into test_hierarchy_ids to set cookies
    QUESTION_DATA.test_hierarchy_ids.push(getUrlArgument('sec_id'));
    $.each(['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L5_Section'], function(idx, cookie_id) {
        deleteCookie(`qs_${cookie_id}`);
        // set cookie for all levels
        setCookie(`qs_${cookie_id}`, QUESTION_DATA.test_hierarchy_ids[idx]);
    });
    let edit_question_url = `/wl_admin/content/add_question?q_no=${QUESTION_DATA.idx_que+1}`;
    window.open(edit_question_url, '_blank');
}

function renderFreshdeskTicketTable() {
    var url = '/admin/get_open_duplicate_freshdesk_tickets?action=get_data';
    var request_ds = {
        'test_id': getUrlArgument('test_id'),
        'sec_id': getUrlArgument('sec_id'),
        'qid': getUrlArgument('qid')
    };
    $.get(url, request_ds, function(resp) {
        let html = '';
        let data = resp.result.data;
        if(Object.keys(data).length == 0){
            html = `<b> No Feshdesk Tickets</b>`
            $("#freshdesk_tickets").html(html);
            return
        }
        html = `
            <tr>
                <th colspan="3">
                    <div>Freshdesk Tickets</div>
                </th>
            </tr>
            <tr>
                <th>#</th>
                <th>Ticket Id</th>
                <th>Date created</th>
            </tr>`;
        
        $.each(data.freshdesk_details, function(idx, data){
            html += `
                <tr>
                    <td>${idx+1}</td>
                    <td><a target='_blank' href="https://edugorilla.freshdesk.com/a/tickets/${data[0]}">${data[0]}</a></td>
                    <td><div>${localDatetimeString(data[1])}</div><small class="text-faded">${getTimeDifferenceFromCurrentTime(data[1])}</small></td>
                </tr>`;
        });
        html = `
            <table border="1" style="display: inline-block; margin: 1em; vertical-align: top; max-width: 40%;">
                ${html}
            </table>`;
        $("#freshdesk_tickets").html(html);
    })
}

function markQCpass() {
    if (!confirm('Want to mark as QC Pass?')) return;
    $('#mark_qc_pass').prop('disabled', true);
    let lang_code = $('#lang_dropdown').val();
    let url = '/api/v1/testapp/testreport/question_quality_check?action=set_qc_status&qc_type=pass';
    let data = {
        'test_id': getUrlArgument('test_id'),
        'sec_id': getUrlArgument('sec_id'),
        'q_id': getUrlArgument('qid'),
        'lang_code': lang_code
    };
    $.post(url, data).done(function(response) {
        if (response.status) {
            QUESTION_DATA.qc_details.push(lang_code);
            $('#mark_qc_pass').hide();
            alert('Success!');
        }
        else {
            alert('Failed!');
        }
    }).fail(function(error) {
        alert('Failed!');
    }).always(function() {
        $('#mark_qc_pass').prop('disabled', false);
    });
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
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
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