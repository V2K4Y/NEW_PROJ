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
        $.each(resp.result.data, function(idx, dt){
            html += `<option value="${dt[0]}">${dt[1]}</option>`
        });
        $('#test_group').html(html);
    });
}

function add_exams() {
    $('.selected_exams_card').parent().show();
    var html = ""
    var flag = 0;
    $.each($('.bucket-body input[type=checkbox]:checked') , function(val, data) {
        var re = data.value
        $.each($('.selected_exams_body button'), function(vl,dt){
            if( (dt.value)==data.value ) {
                flag = 1;
            }
        });
        if( flag == 0 ) {
            html += 
            `&nbsp;<button class="btn btn-outline-primary btn-md animated fadeIn" type="button" value="${data.value}" ">
                <span>
                    ${data.name}
                </span>&nbsp;&nbsp;
                <span class="cross pull-right" onclick="removeExams(this)">
                    <i class="nav-icon cui-circle-x" style="font-size: 1.2em;"></i>
                </span>
            </button>`;
        }
    });
    $('.selected_exams_body').append(html);
}

function removeExams(obj) {
    $(obj).parent().remove();
}

function group_map_l5() {
    var arr = []
    $.each($('.selected_exams_body button'), function(val,data){
        arr.push(data.value);
    });
    console.log(arr, $('#test_group').val);
    var test_group = $('#test_group').val()
    var formData = new FormData();
    formData.append('exam_id', arr);
    formData.append('test_group', test_group);
    var url = "/api/v1/wl_admin/classroom_assist/schedules";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}