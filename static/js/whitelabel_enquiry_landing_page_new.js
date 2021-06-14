jQuery(document).ready(function($) {
	//google event on page load
	ga('send', 'event', 'B2B Lead Page', 'Open', 'User');

	// Adding offer ribbon image
	let current_month = new Date().getMonth() + 1;
	$('.ribbon_img').attr('src' , `/static/images/whitelabel_enquiry_landing_page/ribbon/${current_month}.png`);
	//URL params for hidden form fields
	const url_all_params = new URLSearchParams(window.location.search);
	let url_param = {
		utm_medium: url_all_params.get('utm_medium') ? url_all_params.get('utm_medium') : null,
		utm_source: url_all_params.get('utm_source') ? url_all_params.get('utm_source') : null,
		utm_campaign: url_all_params.get('utm_campaign') ? url_all_params.get('utm_campaign') : null,
		utm_content: url_all_params.get('utm_content') ? url_all_params.get('utm_content') : null,
		utm_term: url_all_params.get('utm_term') ? url_all_params.get('utm_term') : null,
		service: url_all_params.get('service') ? url_all_params.get('service') : null,
		fbclid: url_all_params.get('fbclid') ? url_all_params.get('fbclid') : null,
		gclid: url_all_params.get('gclid') ? url_all_params.get('gclid') : null
	}
	//Carousel related logic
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

	//Scrolling without changing the URL params_string
	$('a[href^="#whitelabel_enquiry_form-container"]').click(function(event) {
		event.preventDefault();
		$('html,body').animate({scrollTop: $("#whitelabel_enquiry_form-container").offset().top - 100},'slow');
	});

	//Adding logic to create show additional fields on the page
	let radioButtonTrue = $('input[name=coachingvalid]', '#whitelabel_enquiry_form');
	radioButtonTrue.change((_) => {
		let currentValueOfRadioButton = $('input[name=coachingvalid]:checked', '#whitelabel_enquiry_form').val();		
		if(currentValueOfRadioButton == 'Yes'){
			$('.conditional-open').css('display', 'block');
			$('#institutename').prop('required', true);
			$('#studentnumber').prop('required', true);
			
		}
		if(currentValueOfRadioButton == 'No'){
			$('.conditional-open').css('display', 'none');
			$('#institutename').prop('required', false);
			$('#studentnumber').prop('required', false);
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
			city: $('#city').val(),
			do_you_have_a_coaching_centre: $('#coaching-yes').prop('checked') ? "Yes" : "No",
			ins_name: $('#institutename').val() ? $('#institutename').val() : '',
			Number_of_Students: $('#studentnumber').val() ? parseInt($('#studentnumber').val()) : 0,
			utm_medium: url_param.utm_medium ? url_param.utm_medium : '',
			utm_source:	url_param.utm_source ? url_param.utm_source : '',
			utm_campaign: url_param.utm_campaign ? url_param.utm_campaign : '',

		};
		let url = '/api/v1/gen_leadsquared_lead?page=whitelable_enquiry';
		let response_message = '';
		$('.alert').removeClass('alert-success');
		$('.alert').removeClass('alert-danger');
		$.post(url, postData).done(function(response) {
			if (response.status) {
				response_message = 'Successfully submitted your query.';
				$('.alert').addClass('alert-success');
				$('.success-container').css('display','block');
				$('.main_container').css('display','none');
				window.history.pushState({urlPath:'/thank-you'}, 'Thank You', '/thank-you');
				let time = new Date().getHours() + ":" + new Date().getMinutes() + ":" + new Date().getMinutes();
				//facebook event when lead is submitted
				fbq('track', 'Lead', {
					url: window.location.href,
					time: time,
					name: postData.name,
					email: postData.email,
					number: postData.phone,
					city: city
				});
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






