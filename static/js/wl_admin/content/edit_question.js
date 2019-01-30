"use strict";

$(document).on('card_visible', function() {
    // This trigger implies that the question is getting edited
    console.log(">> card visible");
    load_body();
});

function load_body() {
    /*
    Tasks:
        1. Updating Displayed Que No.
        2. Updating lang_supported in select.
    */
    var hidden_q_obj = document.getElementById("hidden_q_no");
    if (hidden_q_obj) {
        console.log('>> Edit case');
        var q_no = parseInt($('#hidden_q_no').val());
        document.getElementById("displayed_q_no").innerHTML = q_no + 1;
        var cookies = getCookies();
        var url = `/admin/updateAjaxQuePreload?q_no=${q_no}&qs_L5=${cookies['qs_L5']}&qs_L5_Section=${cookies['qs_L5_Section']}${(cookies['qs_lang_code']) ? '&qs_lang_code='+cookies['qs_lang_code']:''}`;
        $.getJSON(url, function (resp) {
            var arr = resp.result.data.q_data.lang_supported;
            var lang_code = resp.result.data.q_data.lang_code;
            var options = "";
            for( var idx = 0; idx < arr.length; ++idx ) {
                child = arr[idx];
                if( lang_code == child[0] )
                    options += `<option value="${child[0]}" selected>${child[1]}</option>`;
                else
                    options += `<option value="${child[0]}" >${child[1]}</option>`;
            }
            document.getElementById("lang_code").innerHTML = options;
        });
        $('#duplicate_into_other').parent().hide();
    }
}