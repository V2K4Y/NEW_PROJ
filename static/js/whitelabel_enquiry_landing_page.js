jQuery(document).ready(function($) {

	var SEARCH_XHR = '';
	// Get the modal
	var modal = ""
	if (document.getElementById('more_examModal')) {
		modal = document.getElementById('more_examModal');
		window.onclick = function(event) {
			if (event.target == modal) {
				modal.style.display = "none";
			}
		}
	}

	// Get the button that opens the modal....
	var btn = "";
	if (document.getElementById("more_exam_click")) {
		btn = document.getElementById("more_exam_click");
		btn.onclick = function() {
			modal.style.display = "block";
		}
	}

	// Get the <span> element that closes the modal
	var span = "";
	if (document.getElementsByClassName("exam_popupclose")[0]) {
		span = document.getElementsByClassName("exam_popupclose")[0];
		span.onclick = function() {
			modal.style.display = "none";
		}
	}
	$(".Ts_more_sublist").hide();
	$(".Ts_more_exm_name").show();

	$('.Ts_more_exm_name').click(function() {
		$(this).find(".Ts_more_sublist").slideToggle();
		$(this).children('a').toggleClass('active');
	});
	$('.TS_PromoMmodal').css('display', 'block');
	
	
	
	
	$('#search_box').keyup(function (e) {
		if (SEARCH_XHR) {
			SEARCH_XHR.abort();
		}
		let search_text = $('#search_box').val();
		if (!search_text) {
			$('#search_box').removeClass('searchViewFocus');
			$('.TsH_examSearch_list').hide();
			return;
		}
		if (search_text.length < 3) {
			$('.TsH_examSearch_list').hide();
			return;
		}
		let html = '';
		let url = '/api/v1/ecatalog/examajaxsearch';
		let data = {
			'keyword': search_text
		}
		SEARCH_XHR = $.post(url, JSON.stringify(data)).done(function (response) {
			if (response.status) {
				var data = response.result.data;
				if (data.length > 0) {
					$.each(data, function (_, node) {
						html += `
                      <li title="${node.name}" class="TsH_Exam_name_li">
                          <a target="_self" href="${node.url}">${node.name}</a>
                      </li>
                      `;
					});
				} else {
					html += `
                  <li class="TsH_Exam_name_li">
                      <a>No Result Found</a>
                  </li>
                  `;
				}
				$('.TsH_Exam_nameList').html(html);
				$('#search_box').addClass('searchViewFocus');
				$('.TsH_examSearch_list').fadeIn();
			}
		});
	});
	
	// hide and show section
	

	$(".carousel").slick({
		slidesToShow: 4,
		slidesToScroll: 1,
		autoplay: true,
		autoplaySpeed: 2000,
		nextArrow: $(".right"),
		prevArrow: $(".left"),
	});


	// for the big slider whts our customer saying
	$('.multiple-items').slick({
		infinite: true,
		slidesToShow: 3,
		slidesToScroll: 1,
		autoplay: true,
		autoplaySpeed: 2000,
		nextArrow: $(".right--2"),
		prevArrow: $(".left--2"),
	});


	var counts = 0;
	$("#slide-big-btn-right").click(function() {
		counts = counts + 1;

		console.log(counts);

		$("#frame-1-1").toggle();
		$("#frame-1-2").toggle();
		$("#frame-1-3").toggle();

		$("#frame-2-1").toggle();
		$("#frame-2-2").toggle();
		$("#frame-2-3").toggle();

		$("#frame-3-1").toggle();
		$("#frame-3-2").toggle();
		$("#frame-3-3").toggle();

		if (counts == 1) {
			$("#frame-1-2").is(":visible");
			$("#frame-1-1").hide();
			$("#frame-1-3").hide();

			$("#frame-2-3").is(":visible");
			$("#frame-2-1").hide();
			$("#frame-2-2").hide();

			$("#frame-3-1").is(":visible");
			$("#frame-3-2").hide();
			$("#frame-3-3").hide();
		}
		if (counts == 2) {
			$("#frame-1-3").is(":visible");
			$("#frame-1-2").hide();
			$("#frame-1-1").hide();

			$("#frame-2-1").is(":visible");
			$("#frame-2-2").hide();
			$("#frame-2-3").hide();

			$("#frame-3-2").is(":visible");
			$("#frame-3-1").hide();
			$("#frame-3-3").hide();
		}
		if (counts > 2) {
			counts = 0;
			$("#frame-1-1").is(":visible");
			$("#frame-1-2").hide();
			$("#frame-1-3").hide();

			$("#frame-2-2").is(":visible");
			$("#frame-2-1").hide();
			$("#frame-2-3").hide();

			$("#frame-3-3").is(":visible");
			$("#frame-3-1").hide();
			$("#frame-3-2").hide();
		}
	});

	$("#slide-big-btn-left").click(function() {
		counts = counts - 1;

		console.log(counts);

		$("#frame-1-1").toggle();
		$("#frame-1-2").toggle();
		$("#frame-1-3").toggle();

		$("#frame-2-1").toggle();
		$("#frame-2-2").toggle();
		$("#frame-2-3").toggle();

		$("#frame-3-1").toggle();
		$("#frame-3-2").toggle();
		$("#frame-3-3").toggle();

		if (counts < 0) {
			counts = 2;
			$("#frame-1-3").is(":visible");
			$("#frame-1-2").hide();
			$("#frame-1-1").hide();

			$("#frame-2-1").is(":visible");
			$("#frame-2-2").hide();
			$("#frame-2-3").hide();

			$("#frame-3-2").is(":visible");
			$("#frame-3-1").hide();
			$("#frame-3-3").hide();
		}
		if (counts == 1) {
			$("#frame-1-2").is(":visible");
			$("#frame-1-3").hide();
			$("#frame-1-1").hide();

			$("#frame-2-3").is(":visible");
			$("#frame-2-2").hide();
			$("#frame-2-1").hide();

			$("#frame-3-1").is(":visible");
			$("#frame-3-2").hide();
			$("#frame-3-3").hide();
		}
		if (counts == 0) {
			$("#frame-1-1").is(":visible");
			$("#frame-1-2").hide();
			$("#frame-1-3").hide();

			$("#frame-2-2").is(":visible");
			$("#frame-2-3").hide();
			$("#frame-2-1").hide();

			$("#frame-3-3").is(":visible");
			$("#frame-3-1").hide();
			$("#frame-3-2").hide();
		}
	});

	$('#whitelabel_enquiry_form').submit(function(e) {
		e.preventDefault();
		let postData = {
			name: $('#full_name').val(),
			email: $('#email').val(),
			phone: $('#phone_no').val(),
			ins_name: $('#ins_name').val(),
			ticket_code: 1
		};
		console.log($('#full_name').val());
		
		let url = '/api/v1/gen_freshdesk_ticket?action=whitelable_enquiry';
		let fresh_desk_msg = `
          <b><u>Message:</u></b>
          <br>
          ${$('#message').val()}
          <br>
          <b><u>Enquiry Details:</u></b>
          <br>
          <ul>
              <li>Full Name: ${postData.name}</li>
              <li>Phone: ${postData.phone}</li>
              <li>Email: ${postData.email}</li>
              <li>Institute Name: ${postData.ins_name}</li>
              ${$('#students_count').val() ? '<li>No. of Students: ' + $('#students_count').val() : ''}</li>
              ${$('#url').val() ? '<li>Website: ' + $('#url').val() : ''}</li>
          </ul>
      `;
		postData.msg = fresh_desk_msg;
		let response_message = '';
		$('.alert').removeClass('alert-success');
		$('.alert').removeClass('alert-danger');
		$.post(url, JSON.stringify(postData)).done(function(response) {
			if (response.status) {
				response_message = 'Successfully submitted your query.';
				$('.alert').addClass('alert-success');
				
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
		

	});

	// $('input[type="text"], textarea').val('');

	count = 1;
	$("#first-hid").click(function () {
		count += 1;
		
		if (count == 2) {

			$(".hidden").show();

			$(".show").hide();
		}
		if (count == 3) {
			count = 1;
			$(".hidden").hide();

			$(".show").show();
		}
	});
	$(".first-hid").click(function() {
		
		$(this).children().children().toggleClass('fa-minus');
		$(this).siblings().toggle(300);
	});
	


	count_plus = 1;
	$("#top-heading-id").click(function () {
		
		count_plus += 1;
		
		if (count_plus == 2) {
		
			$(".top-btn-plus").show();
			$(".top-btn-minus").hide();

			$(".top-para-cls").hide(300);
		}
		if (count_plus == 3) {
			count_plus = 1;
			
			$(".top-btn-minus").show();
			$(".top-btn-plus").hide();

			$(".top-para-cls").show(300);
		}
	});
	
	count_plus_2 = 1;
	$("#top-heading-id-second").click(function () {

		count_plus_2 += 1;

		if (count_plus_2 == 2) {

			$(".top-btn-plus-second").show();
			$(".top-btn-minus-second").hide();

			$(".top-para-cls-second").hide(300);
		}
		if (count_plus_2 == 3) {
			count_plus_2 = 1;

			$(".top-btn-minus-second").show();
			$(".top-btn-plus-second").hide();

			$(".top-para-cls-second").show(300);
		}
	});


	$('.lead_form_scroll').on('click', function(e){
		var scrollTopStoppingPoint = 100;
		$('html, body').animate({ scrollTop: ($('#lead_form').offset().top - scrollTopStoppingPoint) }, 'slow');
		return false;
	});

});






