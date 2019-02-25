window.onload = init()
var common = 0;
function init() {
    updateL0("L4");
    $('.card_001').fadeIn(500);
    grpDropdown();
    my_schedules();
}

function grpDropdown() {
    var url = "/api/v1/wl_admin/classroom_assist/groups"
    $.getJSON(url, function(resp){
        var html = "<option></option>"
        $.each(resp.result.data, function(idx, dt){
            html += `<option value="${dt[0]}">${dt[1]}</option>`
        });
        $('#test_group').html(html);
    });
}

function DateCheck()
{
  var Start = $('#test_start_time').val();
  var End = $('#test_end_time').val();
  var eDate = new Date(End);
  var sDate = new Date(Start);
  if(Start!= '' && Start!= '' && sDate>= eDate)
    {
    generateAlert(0, "Please ensure that the End-Time is greater than or equal to the Start-Time.");
    return false;
    }
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(700).delay(1000).fadeOut();
}

$('#L5')[0].addEventListener('taxonomy_dropdown_updated', function() {
    console.log('@@ L5 Updated');
    $('.bucket-body').parent().parent().show();
    var html = "";
    $("#L5 option").each(function()
    {
        vl = $(this).val();
        nm = $(this).text();
        html +=
            `<label class="btn btn-default">
                <input type="checkbox" name="${nm}" value="${vl}" onchange="add_exams()"> ${nm}
            </label>`;
    });
    $('.bucket-body').html(html);
})

function decider() {

}

function add_exams() {
    var html = ""
    var flag = 0;
    $.each($('.bucket-body input[type=checkbox]:checked') , function(val, data) {
        $.each($('.selected_exams_body button'), function(vl,dt){
            if( (dt.value)==data.value ) {
                flag = 1;
            }
        });
        if( flag == 0 ) {
            html += 
            `<button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${data.value}" ">
                <span>
                    ${data.name}
                </span>&nbsp;&nbsp;
                <span class="cross pull-right" onclick="removeExams(this)">
                    <i class="mt-1 nav-icon cui-circle-x" style="font-size: 1.2em;"></i>
                </span>
            </button>
            <input name="btn_ids" type="text" id="btn_ids" value="${data.value}" style="display:none;">`;
        }
    });
    if($('.bucket-body input[type=checkbox]:checked').length>0) {
        $('.selected_exams_card').parent().fadeIn(500);
        $('.selected_exams_body').append(html);
    }
}

function removeExams(obj) {
    $(`input#btn_ids[value="${$(obj).parent().val()}"]`).remove();
    $(obj).parent().remove();
}

function my_schedules() {
    var url = "/api/v1/wl_admin/classroom_assist/schedules"
    var html = "";
    $.getJSON(url, function(resp){
        $.each(resp.result.data, function(idx,data){
            html += `
                <tr>
                    <td>${idx+1}</td>
                    <td>${data[4]}</td>
                    <td>${data[5]}</td>
                    <td>${new Date(data[6]).toLocaleDateString()}&nbsp;${new Date(data[6]).toLocaleTimeString()}</td>
                    <td>${new Date(data[7]).toLocaleDateString()}&nbsp;${new Date(data[7]).toLocaleTimeString()}</td>
                    <td><button class="btn btn-sm btn-primary animated fadeIn" type="button" value="${data[3]}" onclick="edit_schedule(this.value)">Edit/Reschedule</button></td>
                </tr>
            `;
        });
        html = `
            <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th scope="col">#</th>
                        <th scope="col">Name</th>
                        <th scope="col">Description</th>
                        <th scope="col">Start Date-Time</th>
                        <th scope="col">End Date-Time</th>
                        <th scope="col">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${html}
                </tbody>
            </table>
        `;
        // Update table
        $("#my_schedules").html(html);
    });
}


function edit_schedule(vl) {
    generateAlert(1,"Now you can Edit/Reschedule Tests")
    var url = `/api/v1/wl_admin/classroom_assist/schedules?sch_id=${vl}`;
    $.getJSON(url, function(resp) {
        var obj = JSON.parse(resp.result.data)
        $('#test_name').val(obj[vl][0]);
        $('#test_desp').val(obj[vl][1]);
        $('#test_start_time').val( new Date(obj[vl][2]).toLocaleDateString() + ' ' + edit_sch_time_check( new Date(obj[vl][2]).toLocaleTimeString() ) );
        $('#test_end_time').val( new Date(obj[vl][3]).toLocaleDateString() + ' ' + edit_sch_time_check( new Date(obj[vl][3]).toLocaleTimeString() ) );
        $('#test_group').val(obj[vl][4]);
        var arr = obj[vl][6]
        var html = "";
        $.each(arr, function(idx,ex){
            console.log(idx,ex)
            if(ex) {
                html += 
                `&nbsp;<button class="btn btn-outline-primary btn-md animated fadeIn mt-1" type="button" value="${ex}" ">
                    <span>
                        ${obj[vl][7][idx]}
                    </span>&nbsp;&nbsp;
                    <span class="cross pull-right" onclick="removeExams(this)">
                        <i class="nav-icon cui-circle-x" style="font-size: 1.2em;"></i>
                    </span>
                </button>
                <input name="btn_ids" type="text" id="btn_ids" value="${ex}" style="display:none;">`;
            }
        });
        $('.selected_exams_card').parent().fadeIn(500);
        $('.selected_exams_body').html(html);
        $('#update_sch').val(vl);
    });
    $('#submitBtn').addClass('btn-success');
    $('html, body').animate({scrollTop: '0px'}, 500);
}

function edit_sch_time_check(st){
    var nw_st = st.substr(0, 4);
    for ( var i = 4; i < st.length; i++ )
    {
        if( st[i] == ':' )
            break;
        nw_st +=st[i]
    }
    nw_st += ' ' + st.substr(st.length-2);
    return nw_st;
}