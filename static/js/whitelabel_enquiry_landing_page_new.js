jQuery(document).ready(function($) {
	// Adding offer ribbon image
	let current_month = new Date().getMonth() + 1;
	$('.ribbon_img').attr('src' , `/static/images/whitelabel_enquiry_landing_page/ribbon/${current_month}.png`);
	$(".carousel").slick({
		slidesToShow: 4,
		slidesToScroll: 1,
		autoplay: true,
		autoplaySpeed: 2000,
		nextArrow: $(".slick-next"),
		prevArrow: $(".slick-prev"),
		responsive: [
			{
				breakpoint: 1024,
				settings: {
					slidesToShow: 3,
				}
			},
			{
				breakpoint: 768,
				settings: {
					slidesToShow: 2,
				}
			}
		]
	});
	$(".carousel-testimonial").slick({
		slidesToShow: 3,
		slidesToScroll: 1,
		autoplay: true,
		autoplaySpeed: 2000,
		nextArrow: $(".testimonial-next"),
		prevArrow: $(".testimonial-prev"),
		responsive: [
			{
				breakpoint: 768,
				settings: {
					slidesToShow: 1,
				}
			}
		]
	});

	//Adding logic to create show additional fields on the page
	let radioButtonTrue = $('input[name=coachingvalid]', '#whitelabel_enquiry_form');
	radioButtonTrue.change((_) => {
		let currentValueOfRadioButton = $('input[name=coachingvalid]:checked', '#whitelabel_enquiry_form').val();		
		if(currentValueOfRadioButton == 'Yes'){
			$('.conditional-open').css('display', 'block');
			
		}
		if(currentValueOfRadioButton == 'No'){
			$('.conditional-open').css('display', 'none');
		}	
	});

	$('#whitelabel_enquiry_form').submit(function(e) {
		// Submit form to server
		// Check validation
		if ( !$('#whitelabel_enquiry_form')[0].checkValidity() ) {
			$("#whitelabel_enquiry_form input[type='submit']").click();
			return;
		}
		
		function gtag_report_conversion() {
			gtag('event', 'conversion', {
				'send_to': 'AW-765902704/dD4MCJ7T3fsBEPD-mu0C',
			});
		} 
		e.preventDefault();
		let postData = {
			name: $('#name').val(),
			email: $('#email').val(),
			phone: $('#mobile').val(),
			ins_name: $('#institutename').val() != '' ? $('#institutename').val() : $('#name').val(),
			ticket_code: 1
		};
		let url = '/api/v1/gen_freshdesk_ticket?action=whitelable_enquiry';
		let fresh_desk_msg = `
			<b><u>Message:</u></b>
			<br>
			<p>Contact me soon on this number: ${postData.phone}</p>
			<br>
			<b><u>Enquiry Details:</u></b>
			<br>
			<ul>
				<li>Full Name: ${postData.name}</li>
				<li>Phone: ${postData.phone}</li>
				<li>Email: ${postData.email}</li>
				<li>Institute Name: ${postData.ins_name}</li>
				${$('#studentnumber').val()!='' ? '<li>No. of Students: ' + $('#studentnumber').val() + '</li>' : ''}
				${($('#city').val()) ? '<li>City: ' + $('#city').val() + '</li>' : ''}
				${$('input[name=coachingvalid]:checked', '#whitelabel_enquiry_form').val() ? '<li>CoachingExists: ' + $('input[name=coachingvalid]:checked', '#whitelabel_enquiry_form').val() + '</li>' : ''}
			</ul>`;
		postData.msg = fresh_desk_msg;
		let response_message = '';
		$('.alert').removeClass('alert-success');
		$('.alert').removeClass('alert-danger');
		$.post(url, JSON.stringify(postData)).done(function(response) {
			if (response.status) {
				response_message = 'Successfully submitted your query.';
				$('.alert').addClass('alert-success');
				$('.success-container').css('display','block');
				$('.main_container').css('display','none');
			} else {
				response_message = response.msg;
				$('.alert').addClass('alert-danger');
			}
		}).fail(function(error) {
			response_message = 'Something went wrong!';
			$('.alert').addClass('alert-danger');
		}).always(function(final) {
			$('.alert').html(response_message);
			$('.alert_box').fadeIn(300);
			setTimeout(() => {
				$('.alert_box').fadeOut(300);
				$('.alert').html('');
			}, 3000);
			$('#whitelabel_enquiry_form')[0].reset();
		});
		// Trigger google analytics event
		gtag_report_conversion();
	});

});






