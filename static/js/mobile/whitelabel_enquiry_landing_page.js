$(function () {
	//  <!-- plus minus button of the points -->
	$(document).ready(function () {
		$('#whitelabel_enquiry_form').submit(function (e) {
			e.preventDefault();
			let postData = {
				name: $('#full_name').val(),
				email: $('#email').val(),
				phone: $('#phone_no').val(),
				ins_name: $('#ins_name').val(),
				ticket_code: 1
			};
			// console.log($('#full_name').val());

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
          		</ul>`;
			postData.msg = fresh_desk_msg;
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
				$('#whitelabel_enquiry_form')[0].reset();
			});

		});		
		
		count_plus_minus = 1;
		$(".first-hid").click(function () {
			count_plus_minus += 1;
			if (count_plus_minus == 2) {
				
				$(".first-hidden").hide(100);
				$(".show").hide();
				$(".hidden").show();
				
				
			}
			if (count_plus_minus == 3) {
				count_plus_minus = 1;
				
				$(".first-hidden").show(100);
				$(".show").show();
				$(".hidden").hide();
			}
		});

		count_plus_minus_new_third = 1;
		$(".third-new-hid").click(function () {
			count_plus_minus_new_third += 1;
			if (count_plus_minus_new_third == 2) {
				$(".third-new-hidden").show(100);
				$(".third-new-show").hide(100);

				$(".third-new-hidden-btn").show();
				$(".third-new-show-btn").hide();

			}
			if (count_plus_minus_new_third == 3) {
				count_plus_minus_new_third = 1;
				$(".third-new-hidden").hide(100);
				$(".third-new-show").show(100);

				$(".third-new-hidden-btn").hide();
				$(".third-new-show-btn").show();
			}
		});

		
		count_plus_minus_second = 1;
		$(".second-hid").click(function () {
			count_plus_minus_second += 1;
			if (count_plus_minus_second == 2) {
				$(".second-hidden").show(100);
				$(".second-show").hide(100);

				$(".second-hidden-btn").show();
				$(".second-show-btn").hide();
				
			}
			if (count_plus_minus_second == 3) {
				count_plus_minus_second = 1;
				$(".second-hidden").hide(100);
				$(".second-show").show(100);
				
				$(".second-hidden-btn").hide();
				$(".second-show-btn").show();
			}
		});
		count_plus_minus_third = 1;
		$(".third-hid").click(function () {
			count_plus_minus_third += 1;
			if (count_plus_minus_third == 2) {
				$(".third-hidden").show(100);
				$(".third-show").hide(100);
				
				$(".third-hidden-btn").show();
				$(".third-show-btn").hide();
			}
			if (count_plus_minus_third == 3) {
				count_plus_minus_third = 1;
				$(".third-hidden").hide(100);
				$(".third-show").show(100);
				$(".third-hidden-btn").hide();
				$(".third-show-btn").show();
			}
		});
		count_plus_minus_fourth = 1;
		$(".fourth-hid").click(function () {
			count_plus_minus_fourth += 1;
			if (count_plus_minus_fourth == 2) {
				$(".fourth-hidden").show(100);
				$(".fourth-show").hide(100);
				$(".fourth-hidden-btn").show();
				$(".fourth-show-btn").hide();
			}
			if (count_plus_minus_fourth == 3) {
				count_plus_minus_fourth = 1;
				$(".fourth-hidden").hide(100);
				$(".fourth-show").show(100);
				$(".fourth-hidden-btn").hide();
				$(".fourth-show-btn").show();
			}
		});

		count_plus_minus_new_to = 1;
		$(".second-new-to-show-div").click(function () {
			count_plus_minus_new_to += 1;
			if (count_plus_minus_new_to == 2) {
				$(".second-new-to-hidden").show(100);
				// $(".fourth-show").hide(100);
				$(".second-new-to-hidden-btn").show();
				$(".second-new-to-show-btn").hide();
			}
			if (count_plus_minus_new_to == 3) {
				count_plus_minus_new_to = 1;
				$(".second-new-to-hidden").hide(100);
				// $(".fourth-show").show(100);
				$(".second-new-to-hidden-btn").hide();
				$(".second-new-to-show-btn").show();
			}
		});


	});
	// <!-- plus minus button END -->
	// <!--slide botton slick js  -->
	$(".carousel").slick({
		slidesToShow: 3,
		slidesToScroll: 1,
		autoplay: true,
		autoplaySpeed: 2000,
		nextArrow: $(".right"),
		prevArrow: $(".left"),
	});
	// <!--slide botton slick js END -->
	var count = 1;
	$("#right").click(function () {
		count = count + 1;
		$("#img1").toggle();
		$("#img2").toggle();
		$("#img3").toggle();
		$("#img-1").toggle();
		$("#img-2").toggle();
		$("#img-3").toggle();
		if (count == 1) {
			$("#img1").is(":visible");
			$("#img2").hide();
			$("#img3").hide();
			$("#img-2").is(":visible");
			$("#img-1").hide();
			$("#img-3").hide();
		}
		if (count == 2) {
			$("#img2").is(":visible");
			$("#img1").hide();
			$("#img3").hide();
			$("#img-3").is(":visible");
			$("#img-1").hide();
			$("#img-2").hide();
		}
		if (count == 3) {
			$("#img3").is(":visible");
			$("#img1").hide();
			$("#img2").hide();
			$("#img-1").is(":visible");
			$("#img-2").hide();
			$("#img-3").hide();
		}
		if (count > 3) {
			count = 1;
			$("#img1").is(":visible");
			$("#img2").hide();
			$("#img3").hide();
			$("#img-2").is(":visible");
			$("#img-1").hide();
			$("#img-3").hide();
		}
	});
	$("#left").click(function () {
		console.log("left before", count);
		count = count - 1;
		console.log("left after", count);
		$("#img1").toggle();
		$("#img2").toggle();
		$("#img3").toggle();
		$("#img-1").toggle();
		$("#img-2").toggle();
		$("#img-3").toggle();
		if (count == 1) {
			$("#img1").is(":visible");
			$("#img2").hide();
			$("#img3").hide();
			$("#img-2").is(":visible");
			$("#img-1").hide();
			$("#img-3").hide();
		}
		if (count == 2) {
			$("#img2").is(":visible");
			$("#img1").hide();
			$("#img3").hide();
			$("#img-3").is(":visible");
			$("#img-1").hide();
			$("#img-2").hide();
		}
		if (count < 1) {
			count = 3;
			$("#img3").is(":visible");
			$("#img1").hide();
			$("#img2").hide();
			$("#img-1").is(":visible");
			$("#img-2").hide();
			$("#img-3").hide();
		}
	});
	
	$("#btn-top").click(function () {
		$(".show-top").show();
		$(".hidden-top").hide();
	});
	$("#side-bar-btn").click(function () {
		$(".side-bar-right").toggleClass('side-bar-right-view');
		$(".faded-div").show();
	});
	$(".faded-div").click(function () {
		$(".side-bar-right").toggleClass('side-bar-right-view');
		$(".faded-div").hide();
    });

    count = 1;
    count_2 = 1;
    count_3 = 1;
    $("#foot-first").click(function () {
        count += 1;
        if (count == 2) {
            $(".foot-hidden").slideDown();
            
            $(".foot-arrow-hidden").show();
            $(".foot-arrow-show").hide();

        }
        if (count == 3) {
            count = 1;
            $(".foot-hidden").slideUp();
            $(".foot-arrow-hidden").hide();
            $(".foot-arrow-show").show();
        }
    });

    $("#foot-second").click(function () {
        count_2 += 1;
        if (count_2 == 2) {
            $(".foot-second-hidden").slideDown();
            
            $(".foot-second-arrow-hidden").show();
            $(".foot-second-arrow-show").hide();

        }
        if (count_2 == 3) {
            count_2 = 1;
            $(".foot-second-hidden").slideUp();
            $(".foot-second-arrow-hidden").hide();
            $(".foot-second-arrow-show").show();
        }
    });


    $("#foot-third").click(function () {
        count_3 += 1;
        if (count_3 == 2) {

            $(".foot-third-hidden").slideDown();
            $(".foot-third-arrow-hidden").show();
            $(".foot-third-arrow-show").hide();


        }
        if (count_3 == 3) {
            count_3 = 1;
            $(".foot-third-hidden").slideUp();
            $(".foot-third-arrow-hidden").hide();
            $(".foot-third-arrow-show").show();
        }
	});
	
	$("#search-top").click(function () {
		$(".show-top").hide();
		$(".hidden-top").show();
	});

	$('.lead_form_scroll').on('click', function(e){
		var scrollTopStoppingPoint = 100;
		$('html, body').animate({ scrollTop: ($('#lead_form').offset().top - scrollTopStoppingPoint) }, 'slow');
		return false;
    });
	
	var modal = ""
        if(document.getElementById('more_examModal')) {
            modal = document.getElementById('more_examModal');
            window.addEventListener('click', function(event) {
                if (event.target == modal) {
                    modal.style.display = "none";
                }
            }, {passive: false});
            window.addEventListener('touchend', function(event) {
                if (event.target == modal) {
                    modal.style.display = "none";
                }
            }, {passive: false});
        }

        // Get the button that opens the modal
        var btn = "";
        if(document.getElementById("ex_exams")){
        btn = document.getElementById("ex_exams");
        btn.onclick = function() {
                modal.style.display = "block";
                $("#mobQ_mobSidenav").css('width', '0');
            // $(".mobQS_closebtn").css('right', '');
            $('.menu_overlay').css('display', 'none');
            }
        }

        // Get the <span> element that closes the modal
        var span = "";
        if(document.getElementsByClassName("exam_popupclose")[0]){
            span = document.getElementsByClassName("exam_popupclose")[0];
            span.onclick = function() {
                    modal.style.display = "none";
                }
        }

        $(".Ts_more_sublist").hide();
        $(".Ts_more_exm_name").show();
        
        $('.Ts_more_exm_name').click(function(){
            $( this ).find(".Ts_more_sublist").slideToggle();
            $( this ).children('a').toggleClass('active');
        });
        $('.TSMoB_PromoMmodal').css('display', 'block');
        $("#mob_ts_mobNob").click( function () {
            $("#mob_ts_mobNob_modal").toggle();
        });
});