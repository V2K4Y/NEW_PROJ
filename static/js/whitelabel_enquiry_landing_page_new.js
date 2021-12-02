jQuery(document).ready(function($) {
	//google event on page load
	ga('send', 'event', 'B2B Lead Page', 'Open', 'User');

	function isMobile() {
		let check = false;
		// For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
		(function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
		return check;
	}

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
			$('#institutename, #studentnumber').prop('required', true);
		}
		else if(currentValueOfRadioButton == 'No'){
			$('.conditional-open').css('display', 'none');
			$('#institutename, #studentnumber').val('').prop('required', false);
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
		let form_submit_btn = $("#whitelabel_enquiry_form button[type='submit']");
		form_submit_btn.attr('disabled', true);
		let postData = {
			action: "whitelabel_enquiry",
			name: $('#name').val(),
			email: $('#email').val(),
			phone: $('#mobile').val(),
			city: $('#city').val(),
			do_you_have_a_coaching_centre: $('#coaching-yes').prop('checked') ? "Yes" : "No",
			ins_name: $('#institutename').val() ? $('#institutename').val() : '',
			Number_of_Students: $('#studentnumber').val() ? parseInt($('#studentnumber').val()) : 0,
			remarks: $('#remarks').val() ? $('#remarks').val() : '',
			utm_medium: url_param.utm_medium ? url_param.utm_medium : (isMobile() ? 'MWeb' : 'Web'),
			utm_source: url_param.utm_source ? url_param.utm_source : 'B2B Enquiry',
			utm_campaign: url_param.utm_campaign ? url_param.utm_campaign : 'Organic Search',
			mx_Source_URL: window.location.href
		};
		let url = '/api/v1/gen_leadsquared_lead';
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
			form_submit_btn.removeAttr('disabled');
		});
		// Trigger google analytics event
		gtag_report_conversion();
	});

});






