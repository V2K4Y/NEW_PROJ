
$('#support_form').submit(function (e) {
    e.preventDefault();
    if (!confirm('Want to submit?')) return;
    $('#submit_btn').addClass('disabled');
    
    let url = "/wl_admin/support?action=submit_ticket";
    let data = {
        'subject': $('#subject').val(),
        'message': $('#message').val(),
        'department': $('#department').val()
    };

    $.post(url, JSON.stringify(data)).done(function(response) {
        if (response.status) {
            generateAlert(true,  "Your query has been successfully submitted!");
            $('form')[0].reset();
        }
        else {
            generateAlert(false, "Something went wrong! Please try again later!");
        }
    }).fail(function(error) {
        generateAlert(false, "Something went wrong! Please try again later!");
    }).always(function() {
        $('#submit_btn').removeClass('disabled');
    });
});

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
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

$(document).ready(function(){
    $('[data-target]').on('click', function(){
        let target = $(this).data('target');
        $('.collapse').not(target).collapse('hide');
        $(target).collapse('toggle');
    });
});

function openGoogleCalender(training_type) {
    if (training_type === '1') {
        $("#caleder_view_training_1 iframe").attr("src", "https://calendar.google.com/calendar/appointments/schedules/AcZssZ1qIqmvmpTFVwQDRGDh20uLuoOnm_3OuETkSS-I_q5BdOAue5O8e4G8ZSCVIGwxvZrysvD1OwDw?gv=true");
        $("#caleder_view_training_2 iframe").attr("src", "");
        $("#caleder_view_marketing iframe").attr("src", "");
    }
    else if (training_type === '2') {
        $("#caleder_view_training_1 iframe").attr("src", "");
        $("#caleder_view_training_2 iframe").attr("src", "https://calendar.google.com/calendar/appointments/schedules/AcZssZ1eXfgrw3WVHBwYk9aAu3UFJnSbovxEC0WpR5bhIeGpYrzyfz-S_gwP2zxvhMBnvV7sEyZsnLOh?gv=true");
        $("#caleder_view_marketing iframe").attr("src", "");
    }
    else if (training_type === '3') {
        $("#caleder_view_training_1 iframe").attr("src", "");
        $("#caleder_view_training_2 iframe").attr("src", "");
        $("#caleder_view_marketing iframe").attr("src", "https://calendar.google.com/calendar/appointments/schedules/AcZssZ31vAVJEeThkHfOLRulW6Vjc2GcaxxK-Plwfr9KCZIEfWJ85M5l3XN4MaDBwjXl08bSWfYcC3Qh?gv=true");
    }
}

let tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
let starting_GMT = new Date("2012/04/10 04:30:00 +0000");
let support_start = starting_GMT.toLocaleTimeString('en-US', { timeZone: tz, hour12: true, hour: 'numeric', minute: 'numeric', second: undefined });
let ending_GMT = new Date("2012/04/10 13:30:00 +0000");
let support_end = ending_GMT.toLocaleTimeString('en-US', { timeZone: tz, hour12: true, hour: 'numeric', minute: 'numeric', second: undefined });
$('#support_timings').html(`( ${support_start} to ${support_end} IST)`);