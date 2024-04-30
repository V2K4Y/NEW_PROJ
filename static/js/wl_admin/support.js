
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

let tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
let starting_GMT = new Date("2012/04/10 04:30:00 +0000");
let support_start = starting_GMT.toLocaleTimeString('en-US', { timeZone: tz, hour12: true, hour: 'numeric', minute: 'numeric', second: undefined });
let ending_GMT = new Date("2012/04/10 13:30:00 +0000");
let support_end = ending_GMT.toLocaleTimeString('en-US', { timeZone: tz, hour12: true, hour: 'numeric', minute: 'numeric', second: undefined });
$('#support_timings').html(`( ${support_start} to ${support_end} IST)`);