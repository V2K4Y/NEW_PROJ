$(function () {
	$(document).ready(function() {
		$("#booking_form").on('submit', function(e) {
			e.preventDefault();
			let postData = {
				name: $('#user_name').val(),
				email: $('#user_email').val(),
				phone: $('#user_phone').val(),
				l2_id: $('#l2_id').val(),
				l2_name: $('#l2_name').val(),
				alternate_phone: $('#alternate_phone').val(),
				ticket_code: 2
			};

			let url = '/api/v1/gen_freshdesk_ticket?action=live_class_enquiry';
			let response_message = '';
			$('.alert').removeClass('alert-success');
			$('.alert').removeClass('alert-danger');
			$.post(url, JSON.stringify(postData)).done(function (response) {
				if (response.status) {
					response_message = 'Successfully submitted your query.';
					$('.alert').addClass('alert-success');
				} else {
					response_message = response.msg;
					$('.alert').addClass('alert-danger');
				}
			}).fail(function (error) {
				response_message = 'Something went wrong!';
				$('.alert').addClass('alert-danger');
			}).always(function (final) {
				$('.alert').html(response_message);
				$('.alert_box').fadeIn(300);
				setTimeout(() => {
					$('.alert_box').fadeOut(300);
					$('.alert').html('');
				}, 3000);
				$('#user_name, #user_phone, #alternate_phone, #user_email').val('');
			});
		});
		$("#close_btn").on('click', function(event) {
			window.top.close();
		});
	});
});