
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
        $("#caleder_view_training_1 iframe").attr("src", "https://calendar.google.com/calendar/appointments/schedules/AcZssZ0nRI0acGG2TnZWjCP9R0voZ_kWOqMIsQYe_5QJpMDwNXw0sd4vn0rRD9fCJTQMJqzjMW94SJ_M?gv=true");
        $("#caleder_view_training_2 iframe, #caleder_view_marketing iframe").attr("src", "");
    }
    else if (training_type === '2') {
        $("#caleder_view_training_1 iframe, #caleder_view_marketing iframe").attr("src", "");
        $("#caleder_view_training_2 iframe").attr("src", "https://calendar.google.com/calendar/appointments/schedules/AcZssZ3GPWB-IX_bRIDEU_NR9AELRHHtIZ4kRiCM4KNs25MChoNV59vVvY7ZPVSh3-c7QvZ-Rl8okBOp?gv=true");
    }
    else if (training_type === '3') {
        $("#caleder_view_training_1 iframe, #caleder_view_training_2 iframe").attr("src", "");
        $("#caleder_view_marketing iframe").attr("src", "https://calendar.google.com/calendar/u/0/appointments/schedules/AcZssZ0Fv325_psZ4Cu5FtujtU4QwHunYG0Z6iu2hcjaO80jnneNYpKcMyPikGNV3RNOgMtetVYWXwDT?gv=true");
    }
}

function openYouTubePlaylist(youtube_type) {
    if (youtube_type === '1') {
        $("#youtube_play_training_1 iframe").attr("src", "https://www.youtube.com/embed/videoseries?si=0GPH2mcy_3RqzOz4&amp;list=PLs7weCtHJAZAMy0RsAvK-amPUqg14t7v2");
        $("#youtube_play_training_2 iframe, #youtube_play_marketing iframe").attr("src", "");
    }
    else if (youtube_type === '2') {
        $("#youtube_play_training_1 iframe, #youtube_play_marketing iframe").attr("src", "");
        $("#youtube_play_training_2 iframe").attr("src", "https://www.youtube.com/embed/videoseries?si=bLqXBJIC9Ib6IsRy&amp;list=PLs7weCtHJAZAW_XSc7V5t2ST_qExM0XD5");
    }
    else if (youtube_type === '3') {
        $("#youtube_play_training_1 iframe, #youtube_play_training_2 iframe").attr("src", "");
        $("#youtube_play_marketing iframe").attr("src", "https://www.youtube.com/embed/videoseries?si=GaUJ8RCGw1ijsYHm&amp;list=PLx7aXVIMB6UI1SzLMC0O4X2TCtFLmdXky");
    }
}

let tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
let starting_GMT = new Date("2012/04/10 04:30:00 +0000");
let support_start = starting_GMT.toLocaleTimeString('en-US', { timeZone: tz, hour12: true, hour: 'numeric', minute: 'numeric', second: undefined });
let ending_GMT = new Date("2012/04/10 13:30:00 +0000");
let support_end = ending_GMT.toLocaleTimeString('en-US', { timeZone: tz, hour12: true, hour: 'numeric', minute: 'numeric', second: undefined });
$('#support_timings').html(`&lrm;( ${support_start} to ${support_end} IST)`);