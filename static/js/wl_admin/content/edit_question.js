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
        3. Updating slug_pos and slug_neg.
        4. Updating question string.
        5. Updating Explanation for answer.
        6. Updating Submit & Edit next button.
        7. Updating Edit Explanation Button if question has explantion part in answer array.
        8. Updating Options.
        9. Updating Answer Dropdown.
    */
    var hidden_q_obj = document.getElementById("hidden_q_no");
    if (hidden_q_obj) {
        console.log('>> Edit case');
        var q_no = parseInt($('#hidden_q_no').val());
        // Updating Displayed Que No.
        document.getElementById("displayed_q_no").innerHTML = q_no + 1;

        var cookies = getCookies();
        var url = `/admin/updateAjaxQuePreload?q_no=${q_no}&qs_L5=${cookies['qs_L5']}&qs_L5_Section=${cookies['qs_L5_Section']}${(cookies['qs_lang_code']) ? '&qs_lang_code='+cookies['qs_lang_code']:''}`;
        $.getJSON(url, function (resp) {
            if (!resp.status) {
                $('body').html(resp.msg);
            } else {
                var lg_arr = resp.result.data.lang_supported;
                var lang_code = resp.result.data.lang_code;
                var options = "";
                for (var idx = 0; idx < lg_arr.length; ++idx) {
                    child = lg_arr[idx];
                    if (lang_code == child[0])
                        options += `<option value="${child[0]}" selected>${child[1]}</option>`;
                    else
                        options += `<option value="${child[0]}" >${child[1]}</option>`;
                }

                // Updating lang_supported in select.
                document.getElementById("lang_code").innerHTML = options;

                var max_marks = resp.result.data.max_marks;
                var neg_marks = resp.result.data.neg_marks;
                var slug_pos_arr = resp.result.data.slug_pos;
                var slug_neg_arr = resp.result.data.slug_neg;
                var options = "";
                for (var idx = 0; idx < slug_pos_arr.length; ++idx) {
                    if (max_marks == slug_pos_arr[idx])
                        options += `<option value="${slug_pos_arr[idx]}" selected>${slug_pos_arr[idx]}</option>`;
                    else
                        options += `<option value="${slug_pos_arr[idx]}">${slug_pos_arr[idx]}</option>`;
                }
                // Updating slug_pos in max_marks
                document.getElementById("max_marks").innerHTML = options;

                var options = "";
                for (var idx = 0; idx < slug_neg_arr.length; ++idx) {
                    if (neg_marks == slug_neg_arr[idx])
                        options += `<option value="${slug_neg_arr[idx]}" selected>${slug_neg_arr[idx]}</option>`;
                    else
                        options += `<option value="${slug_neg_arr[idx]}">${slug_neg_arr[idx]}</option>`;
                }
                // Updating slug_pos in max_marks
                document.getElementById("neg_marks").innerHTML = options;
                // Create template
                add_template_1();
                // Update template
                edit_update_template_1(resp.result.data.q_option, resp.result.data.q_string, resp.result.data.ans_arr);
                // Updating Edit Explanation Button if question has explantion part in answer array
                if (resp.result.data.ans_arr[1]) {
                    $('#btn_add_exp span').html(`Edit Explanation`)
                    $('#btn_add_exp').show();
                } else {
                    $('#btn_add_exp span').html(`Add Explanation`)
                    $('#btn_add_exp').show();
                }
            }
        });
        $('#duplicate_into_other').parent().hide();
        // Updating Submit & Edit next button.
        $('#submit_n_edit_next').show();
    }
}

function edit_update_template_1(options, q_string, q_ans_arr) {
    $('#editable-question').trumbowyg('html', q_string);
    if( options.length == 5) {
        add5thOption();
    }
    $.each(options, function(idx, opt) {
        if( idx < ( q_ans_arr[0].length ) && q_ans_arr[0][idx] ) {
            $('#answer').val(idx).attr("selected");
        }
        init_trumbowyg(["#editable-option"+idx]);
        $(`#editable-option${idx}`).trumbowyg('html', opt);
    });
    $('#editable-explanation').trumbowyg('html', q_ans_arr[1]);
}