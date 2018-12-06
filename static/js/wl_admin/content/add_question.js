window.onload = init();

function init() {
    updateL0();
    $('.card_001').fadeIn(500);
}

function addExplanationAction(obj) {
    $(obj).fadeOut(250);
    $(obj).parent().find('.explanation_textarea').slideToggle();
}
function addFileAction(obj) {
    $(obj).parent().hide();
    $('.attachments').fadeIn(500);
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