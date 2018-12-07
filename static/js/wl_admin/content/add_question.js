window.onload = init();

function init() {
    updateL0('L5_Section');
    $('.card_001').fadeIn(500);
}

function addExplanationAction(obj) {
    $(obj).hide();
    $('.explanation_textarea').fadeIn(500);
}
function addFileAction(obj) {
    $(obj).hide();
    $('.attachments').parent().fadeIn(500);
}
function checkAllHidden(obj) {
    /*
    When both the btns (Add Explanation & Images) are hidden, there is an extra space available beacuse of div: text-center
    This functions keeps a check, that if all buttons in it are hidden, then entire div gets hidden to prevent extra space floating around.
    */
    var btns = $(obj).find('button');
    var hidden_count = 0;
    $.each(btns, function(_, btn) {
        if($(btn).is(":hidden")) {
            hidden_count += 1;
        }
    });
    if (hidden_count == btns.length) {
        $(obj).hide();
    }
}
function showAddedFiles() {
    var html = "";
    for (var i = 0; i < $('#file')[0].files.length; ++i) {
        html += `<tr><td style="padding:0 20px;">${$('#file')[0].files.item(i).name}</td></tr>`;
    }
    $('#fileList').html(`
        <table border="1" align="center">
            <tr><th style="padding:0 20px;">Files Added</th></tr>
            ${html}
        </table>`);
    $('#file').hide();
    $('#fileList').fadeIn(500);
}