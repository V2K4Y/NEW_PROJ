window.onload = init()

function init() {
    updateL0("L4");
    $('.card_001').fadeIn(500);
    grpDropdown();
}


function add_L5() {
    var l0 = $('#L0').val();
    var l1 = $('#L1').val();
    var l2 = $('#L2').val();
    var l3 = $('#L3').val();
    var l4 = $('#L4').val();
    if(l4) {
        $('.bucket-body').parent().parent().show();
    }
    var url = "/admin/updateAjaxL5?L4_id=" + L4_id;
    $.getJSON(url, function(data){
        //console.log(data)
        var html = "";
        $.each(data, function(id, name){
            html +=
            `<label class="btn btn-default">
                <input type="checkbox" name="${name[1]}" value="${name[0]}"> ${name[1]}
            </label>`;
        });
        $('.bucket-body').html(html);
    });
}

function grpDropdown() {
    var url = "/api/v1/wl_admin/classroom_assist/schedules"
    $.getJSON(url, function(resp){
        var html = "<option></option>"
        $.each(resp.result.data, function(id,name){
            html += `<option value="${id}">${name}</option>`
        });
        $('#test_group').html(html);
    });
}

function add_exams() {
    $('.selected_exams_card').parent().show();
    var html = ""
    $.each($('.bucket-body input[type=checkbox]:checked') , function(val, name) {
        html += 
        `&nbsp;<button class="btn btn-outline-primary btn-md animated fadeIn" type="button" ">
            <span>
                ${name.name}
            </span>&nbsp;&nbsp;
            <span class="cross pull-right" onclick="removeExams(this)">
                <i class="nav-icon cui-circle-x" style="font-size: 1.2em;"></i>
            </span>
        </button>`;
    });
    $('.selected_exams_body').append(html);
}

function removeExams(obj) {
    $(obj).parent().remove();
}