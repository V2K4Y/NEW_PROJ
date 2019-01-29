"use strict";

$(document).on('card_visible', function() {
    console.log(">> card visible");
    load_body();
});

function load_body() {
    var hidden_q_obj = document.getElementById("hidden_q_no");
    if (hidden_q_obj) {
        console.log('>> Edit case');
        var q_no = parseInt($('#hidden_q_no').val());
        document.getElementById("displayed_q_no").innerHTML = q_no + 1;
    } else {
        $('#follows_previous').parent().show();
    }
}