"use strict";
var LANG_MAP = {}
var QUESTION_DATA = {};

window.onload = init();

function init() {
    // Promise 1: Language map call
    var promise_1 = new Promise(resolve => {
        var url = '/static/json/languages_map.json';
        $.getJSON(url, function(json_data) {
            for(var key in json_data) {
                LANG_MAP[key] = json_data[key]['fullname'];
            };
            resolve();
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
            resolve();
        });
    });

    // Update UI if all promises succeed
    Promise.all([promise_1, promise_2]).then(function() {
        // Update test location
        $('#test_location').html(QUESTION_DATA['test_location'].join('&nbsp;&nbsp;&rarr;&nbsp;&nbsp;'));

        // Update language dropdown
        var html = "";
        $.each(QUESTION_DATA['q_data'], function(lang_code, _) {
            html += `<option value="${lang_code}">${LANG_MAP[lang_code]}</option>`;
        });
        $('#lang_dropdown').html(html);

        // Update question data in HTML
        updateQuestionDetailsOfSelectedLanguage();

        // Update open test button url
        var url = `/testapp/${getUrlArgument('test_id')}?render=test_mode`;
        $('#open_test_button').attr('onclick', `window.open('${url}', '_blank')`);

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
    $('#explanation_string').html(QUESTION_DATA['q_ans'][lang_code][1]);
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