jQuery(document).ready(function($) {
	// Adding offer ribbon image
	let current_month = new Date().getMonth() + 1;
	$('#ribbon_img_container').html(`<img src="/static/images/whitelabel_enquiry_landing_page/ribbon/${current_month}.png" class="img-fluid top-ribbon" style="position: absolute;" alt="whitelabel"/>`);
	// MEGA MENU SCRIPT START
	generateMenu();
    function generateMenu() {
		let check_menu_url = '/api/v1/generic_handler?action=get_exam_menu_json_url';
		$.get(check_menu_url,  function(response){
			let data = response.result.data;
			
			if(response.status){
				let json_menu_url = response.result.data.exam_menu_url;
				$.get( json_menu_url, function( response ) {
					let html = generateHTMLforMenu(response);
					$('.TsH_rgtMenu_link').prepend(html);
                    initilizeMenuHoverJs();
				
				})
				.fail(function() {
    				console.log("Something went wrong. Please try again later!");
  				});
			}
		})
	}

	function generateHTMLforMenu(exam_data) {
            let html = '',
                main_menu_html = '',
                sub_menu_html = '',
                l0_count = 0;
			if (Object.entries(exam_data).length > 0) {
				for (let [l0_id, l0_exam] of Object.entries(exam_data)) {
					l0_count += 1;
                    main_menu_html += `
                        <li class="main-li test">
                            <span class="exam-img"><img src="${l0_exam[1]}" width="23" height="22"></span>
                            <a href="${generateExamLink(0, l0_id, l0_exam[0])}" target="_self" class="nav-child main-exam showSingle" title="${l0_exam[0]}">${l0_exam[0]}</a>
                            <span class="exam-icon"><i class="fa fa-chevron-right grater-than" aria-hidden="true"></i></span>
                        </li>
                    `;
                    let temp_submenu_html = '';
                    for (let [l1_id, l1_exam] of Object.entries(l0_exam[2])) {
                        temp_submenu_html += `
                            <li>
                                <a href="${generateExamLink(1, l1_id, l1_exam[0])}" target="_self" class="nav-child side-main">
                                    <span class="l1_name" title="${l1_exam[0]}">${l1_exam[0]}</span>
                                    <span class="l1_arrow"> <i class="fa fa-chevron-right grater-than-2" aria-hidden="true"></i></span>
                                </a>
                            </li>
                        `;
                        for (let l2_exam of l1_exam[1]) {
                            temp_submenu_html += `
                                <li>
                                    <a href="${generateExamLink(2, l2_exam[0], l2_exam[1])}" target="_self" class="side-not-main" title="${l2_exam[1]}">${l2_exam[1]}</a>
                                </li>
                            `;
                        }
                    }
                    sub_menu_html += `
                        <ul class="targetDiv hide-div div${l0_count}">
                            ${temp_submenu_html}
                        </ul>
                    `;
				}
				html = `
                    <li class="dropdown menu-large">
                        <a class="dropdown-toggle exam-head" data-toggle="dropdown"> Exams
                            <span style="padding-left: 5px;">
                                <i class="fa fa-chevron-right fa-rotate-90" aria-hidden="true" style="font-size: 10px;"></i>
                            </span>
                        </a>
						<ul class="dropdown-menu megamenu row menu-drop width_control" style="overflow: hidden; display: none; opacity: 1; 
							margin: 0; position: absolute; font-size: 14px;">
                            <li class="col-xs-3 col-3 menu_lo_list">
                                <ul>
                                    ${main_menu_html}
                                </ul>
                            </li>
                            <div class="col-xs-9 col-9 child_exam_div">
                                <li class="child_exams">
                                    ${sub_menu_html}
                                </li>
                            </div>
                        </ul>
                    </li>
                `;
			}
            return html;
		}
		
		function generateExamLink(exam_level, exam_id, exam_name) {
            function seo_transform(name) {
                // Keeping only alphabets, numbers and space
                let t1 = name.split('').filter(function(ch){
                    if (ch.match(/^[0-9A-Za-z/ ]$/)) {
                        return ch;
                    }
                }).join('');

                // Remove consecutive space
                let t2 = t1.replace(/\s+/g, ' ');
                // (Converting space and '/' to '-') and (Converting overall to lowercase)
                let t3 = t2.replace(/\s/g, '-').replace(/\//g, '-');
                return t3;
            }

            let url = '';
            if (exam_level == 0) {
                url = `/exams/${seo_transform(exam_name)}/${exam_id}`;
            }
            else if(exam_level == 1){
                url = `/ecatalog/${exam_id}/${seo_transform(exam_name)}`;
            }
            else {
                url = `/tests/${exam_id}/${seo_transform(exam_name)}`;
            }
            return url.toLowerCase();
		}
		
		function initilizeMenuHoverJs() {
            let count = 0;
            $(".dropdown").hover(function() {
                $('.dropdown-menu', this).stop().fadeIn("fast");
                if (count === 0){
                    $('.div1').show();
                    $('.main-li:first').addClass('menu_selected');
                }
                count = count + 1
            },
            function() {
                $('.dropdown-menu', this).stop().fadeOut("fast");
            });

            $('.showSingle').hover(function() {
                $('.main-li').removeClass('menu_selected');
                $(this).parent().addClass('menu_selected');
                $('.targetDiv').hide();
                $('.div'+($(this).parent().index()+1)).show();
            });
		}
		// MEGA MENU SCRIPT END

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






