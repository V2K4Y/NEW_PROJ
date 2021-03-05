(function () {
	TestSeries.config(['$locationProvider',function($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);
	TestSeries.controller('CampaignLandingPageController', ['$scope','$http', '$interval', function($scope, $http, $interval) {
		$scope.package = {
			ts_package: null,
			pi_package: null
		};
		$scope.selected_package = {
			ts_package: {
				id: null,
				pack: null
			},
			book: {
				id: null,
				pack: null,
				checked:true
			},
			pi_package: {
				id: null,
				pack: null,
				checked:true
			}
		}
		$scope.bundle_package = null;
		$scope.form_type = 'signin';
		$scope.loggedin = false;
		$scope.login_loading = false;
		$scope.shipping_details_form = false;
		$scope.shipping_details = {
			name: "",
			email: "",
			phone: "",
			address: "",
			city: "",
			state: "",
			pincode: "",
			landmark: "",
			alternate_phone: ""
		};
		$scope.payment_loading = false;
		$scope.coupon_code = null;
		$scope.coupon_discount = null;
		$scope.coupon_loading = false;
		$scope.coupon_applied = false;
		$scope.book_details = null;
		$scope.l2_name = null;
		$scope.test_series_data = [];
		const book_img_domain = 'https://testseriesbooksproject.edugorilla.com';
		const urlParams = new URLSearchParams(window.location.search);
		const urlParam = {
			exam_id: urlParams.get('exam_id'),
			ts_pack_id: urlParams.get('ts_pack_id'),
			book_id: urlParams.get('book_id'),
			pi_pack_id: urlParams.get('pi_pack_id'),
			utm_source: urlParams.get('utm_source')
		}
		$scope.urlText = {
			text1: urlParams.get('text1'),
			text2: urlParams.get('text2'),
			text3: urlParams.get('text3'),
			text4: urlParams.get('text4')
		}
		$scope.closing_date = urlParams.get('closing_date');
		$scope.vernacularStaticTextContent = null;
		$scope.selection_text = null;
		
		// for desktop sticky buy button
		$(".Ts_headerFull_W").css("display", "none");
		$("#desktopBannerWrapped").css("display","none");
		$(window).scroll(function() {
			let purchase_header_height = $(".sub_header").height();
			let purchase_header_scroll_diff = $(".sub_header").position().top - window.visualViewport.pageTop - 100;
			purchase_header_scroll_diff = (-1)*purchase_header_scroll_diff;
			if(purchase_header_scroll_diff >= purchase_header_height) {
				$(".purchase_info_cover").css("display", "contents");
				$(".purchase_info").css("position", "fixed");
			}else {
				$(".purchase_info_cover").css("display", "none");
			}
			if($(window).width() < 500) {
				let purchase_header_height_mob = $(".sub_header_mob").height();
				let purchase_header_scroll_diff_mob = $(".sub_header_mob").position().top - window.visualViewport.pageTop - 150;
				purchase_header_scroll_diff_mob = (-1) * purchase_header_scroll_diff_mob;
				if(purchase_header_scroll_diff_mob >= purchase_header_height_mob) {
					$(".purchase_info_cover_mob").css({
						"display": "block",
						"position": "fixed"
					});
				}else {
					$(".purchase_info_cover_mob").css("display", "none");
				}
			}
		});

		// This section shows rating caluclated on base of exam_id
		if(urlParam.exam_id) {
			// The logic followed here is that we reduce the exam id to less than 1 by dividing it.
			// Then we add 4 to the number, if the final rating is less than 4.2 then we take 4.2 as rating
			let random_rating = (urlParam.exam_id / 10 ** urlParam.exam_id.toString().length) + 4;
			let min_rating_value = 4.83;
			if(random_rating < min_rating_value) {
				random_rating = min_rating_value;
			}
			// Get ratings user count
			let rating_user_count = parseInt(random_rating * 100 + 100);
			$scope.selection_text = /((\d)+ Selections)/.exec(urlParams.get('text4')) != null ? /((\d)+ Selections)/.exec(urlParams.get('text4'))[0] : `${Math.round(rating_user_count * 1.5)} Selections`;
			// Get percent rating for stars fill
			let rating_in_percent = random_rating * 20;
			$('.stars-active').css("width", `${rating_in_percent}%`);
			$('#rating_numeric').html(round2DecimalPlaces(random_rating));
			$('#rating_user_count').html(`${rating_user_count}&nbsp;`);
		}
		
		// This section provides the count-down clock
		let countDownDate = null;
		let presentDate = new Date().getTime();
		let cookies = getCookies();
		if($scope.closing_date !== null) {
			//offer remaining time details
			countDownDate = $scope.closing_date * 1000;
		} else if('countDownDate' in cookies){
			// If closing_date is not passed in URL we check if the value is present in cookies set earlier by us
			countDownDate = parseInt(cookies['countDownDate']);
		} else {
			// If neither closing_date is passed in cookies and nor is it present in cookies we add 3 hour 30 min to current time and start timer
			// Also store the countDownDate value in cookies, so that if user reloads the page, it will start from the same time.
			countDownDate = presentDate + 12602000;
			document.cookie = `countDownDate= ${countDownDate}`;
		}
		let dateDiff = countDownDate - presentDate;
		let remaining_offer_days = Math.floor(dateDiff / (1000 * 60 * 60 * 24));
		let remaining_offer_hours = Math.floor((dateDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
		let remaining_offer_minutes = Math.floor((dateDiff % (1000 * 60 * 60)) / (1000 * 60));
		let remaining_offer_seconds = Math.floor((dateDiff % (1000 * 60)) / 1000);
		if (dateDiff <= 0) {
			// We add 3 hour 30 min to current time
			// Also store the countDownDate value in cookies, so that if user open the page and cookie is expired, it will start.
			countDownDate = presentDate + 12602000;
			document.cookie = `countDownDate= ${countDownDate}`;
		}
		if(remaining_offer_days <= 0) {
			$("#display_days").css('display', 'none');
			$(".offer_time_remains_cover").css('width', '50%');
		}

		let offer_time = setInterval(function() {
			presentDate = new Date().getTime();
			dateDiff = countDownDate - presentDate;
			// Time calculations for days, hours, minutes and seconds
			if(remaining_offer_days <= 0) {
				remaining_offer_days = 0;
			} else {
				remaining_offer_days = Math.floor(dateDiff / (1000 * 60 * 60 * 24));
			}
			if(remaining_offer_hours < 0) {
				remaining_offer_hours = 0;
			} else {
				remaining_offer_hours = Math.floor((dateDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
			}
			if(remaining_offer_minutes < 0) {
				remaining_offer_minutes = 0;
			} else {
				remaining_offer_minutes = Math.floor((dateDiff % (1000 * 60 * 60)) / (1000 * 60));
			}
			if(remaining_offer_seconds < 0) {
				remaining_offer_seconds = 0;
			} else {
				remaining_offer_seconds = Math.floor((dateDiff % (1000 * 60)) / 1000);
			}
			if (dateDiff < 0) {
				clearInterval(offer_time);
				remaining_offer_days = 0;
				remaining_offer_hours = 0;
				remaining_offer_minutes = 0;
				remaining_offer_seconds = 0;
				// Delte cookie for closing_date
				document.cookie = "countDownDate=; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
			}
			remaining_offer_days = remaining_offer_days <= 9 ? `0${remaining_offer_days}` : remaining_offer_days;
			remaining_offer_hours = remaining_offer_hours <= 9 ? `0${remaining_offer_hours}` : remaining_offer_hours;
			remaining_offer_minutes = remaining_offer_minutes <= 9 ? `0${remaining_offer_minutes}` : remaining_offer_minutes;
			remaining_offer_seconds = remaining_offer_seconds <= 9 ? `0${remaining_offer_seconds}` : remaining_offer_seconds;
			$(".remaining_offer_days")[0].innerText = remaining_offer_days;
			$(".remaining_offer_hours")[0].innerText = remaining_offer_hours;
			$(".remaining_offer_minutes")[0].innerText = remaining_offer_minutes;
			$(".remaining_offer_seconds")[0].innerText = remaining_offer_seconds;
		}, 1000);

		if('fomoCountDownDate' in cookies) {
			// We check if the value is present in cookies set earlier by us
			fomoCountDownDate = parseInt(cookies['fomoCountDownDate']);
		} else {
			// If not present in cookies we add 45 min to current time and start timer
			// Also store the fomoCountDownDate value in cookies, so that if user reloads the page, it will start from the same time.
			fomoCountDownDate = presentDate + 2700000;
			document.cookie = `fomoCountDownDate= ${fomoCountDownDate}`;
		}
		
		let fomoDateDiff = fomoCountDownDate - presentDate;
		if (fomoDateDiff <= 0) {
			fomoCountDownDate = presentDate + 2700000;
			document.cookie = `fomoCountDownDate= ${fomoCountDownDate}`;
		}
		let remaining_fomo_offer_minutes = Math.floor((fomoDateDiff % (1000 * 60 * 60)) / (1000 * 60));
		let remaining_fomo_offer_seconds = Math.floor((fomoDateDiff % (1000 * 60)) / 1000);

		let fomo_offer_time = setInterval(function() {
			presentDate = new Date().getTime();
			fomoDateDiff = fomoCountDownDate - presentDate;
			// Time calculations for days, hours, minutes and seconds
			if(remaining_fomo_offer_minutes < 0) {
				remaining_fomo_offer_minutes = 0;
			} else {
				remaining_fomo_offer_minutes = Math.floor((fomoDateDiff % (1000 * 60 * 60)) / (1000 * 60));
			}
			if(remaining_fomo_offer_seconds < 0) {
				remaining_fomo_offer_seconds = 0;
			} else {
				remaining_fomo_offer_seconds = Math.floor((fomoDateDiff % (1000 * 60)) / 1000);
			}
			if (fomoDateDiff < 0) {
				// Hide the "fomo" timer
				$('#fomo_ts_pack').css('display','none');
				$('#fomo_book_pack').css('display','none');
				$('#fomo_pi_pack').css('display','none');
				clearInterval(fomo_offer_time);
				remaining_fomo_offer_minutes = 0;
				remaining_fomo_offer_seconds = 0;
				document.cookie = "fomoCountDownDate=; expires=Thu, 01 Jan 1970 00:00:00 UTC;";
			}
			remaining_fomo_offer_minutes = remaining_fomo_offer_minutes <= 9 ? `0${remaining_fomo_offer_minutes}` : remaining_fomo_offer_minutes;
			remaining_fomo_offer_seconds = remaining_fomo_offer_seconds <= 9 ? `0${remaining_fomo_offer_seconds}` : remaining_fomo_offer_seconds;
			$(".remaining_fomo_offer_minutes").html(remaining_fomo_offer_minutes);
			$(".remaining_fomo_offer_seconds").html(remaining_fomo_offer_seconds);
		}, 1000);

		function getCookies() {
			let pairs = document.cookie.split(";");
			let cookies = {};
			for (let i = 0; i < pairs.length; i++) {
				let pair = pairs[i].split("=");
				cname = (pair[0] + '').trim();
				cvalue = unescape(pair[1]).replace(/['"]+/g, '');
				cvalue = cvalue.replace('\\054', ',');
				cookies[cname] = cvalue;
			}
			return cookies;
		}

		//For Buy Now Shake Animation
		const shake = () => {
			$('#animate-shake').css({
				"backface-visibility": "hidden",
				"animation": "shake",
				"animation-duration": "1s",
				"animation-iteration-count": "infinite",
				"animation-timing-function": "linear"
			})
		}
		const stopShake = () => {
			$('#animate-shake').css("animation", "none");
		}
		setInterval(() => {
			if(!$('#animate-shake').is(":hover")) {
				shake();
			}
			setTimeout(() => {
				stopShake();
			},1000)
		}, 3000);

        let query_parameters = {};
		query_parameters['action'] = 'get_details';
		if(urlParam.exam_id !== null) {
			query_parameters['exam_id'] = urlParam.exam_id;
		} else {
			console.log('You do not have l2 id!');
		}
		if(urlParam.ts_pack_id !== null) {
			query_parameters['ts_pack_id'] = urlParam.ts_pack_id;
		}
		if(urlParam.book_id !== null) {
			query_parameters['book_id'] = urlParam.book_id;
		}
		if(urlParam.pi_pack_id !== null) {
			query_parameters['pi_pack_id'] = urlParam.pi_pack_id;
		}
		const is_ts_checked = () => {
			return $('#ts_checked :checkbox').prop("checked");
		}
		const is_book_checked = () => {
			return $('#book_checked :checkbox').prop("checked");
		}
		const is_pi_checked = () => {
			return $('#pi_checked :checkbox').prop("checked");
		}
		$scope.loadData = () => {
			$http({ method:'GET', url: '/succeed-in/api', params: query_parameters}).then((response) => {
				let data = response.data;
				if(data.status) {
					$scope.bundle_package = data.result.data;
					if(data.result.data.package_ts) {
						//filtering the required package that has to be displayed on main page
						$scope.package.ts_package = data.result.data.package_ts.filter((data) => data[5] === parseInt(urlParam.ts_pack_id))[0];
						$scope.test_series_data = data.result.data.l3_data;
						$scope.total_tests = 0
						$scope.test_series_data.forEach(function (tests) {
							$scope.total_tests += tests[1]
						})
						//initializing selected package in the order details form
						$scope.selected_package.ts_package.id = $scope.package.ts_package[5];
						$scope.selected_package.ts_package.pack = $scope.package.ts_package;
					}
					if(data.result.data.package_pi) {
						//filtering the required package that has to be displayed on main page
						$scope.package.pi_package = data.result.data.package_pi.filter((data) => data[0] === parseInt(urlParam.pi_pack_id))[0];
						//initializing selected package in the order details form
						$scope.selected_package.pi_package.id = $scope.package.pi_package[0];
						$scope.selected_package.pi_package.pack = $scope.package.pi_package;
					}
					if(data.result.data.book_details) {
						//filtering the required package that has to be displayed on main page
						$scope.book_details = data.result.data.book_details.filter((data) => data[0] === parseInt(urlParam.book_id))[0];
						//initializing selected package in the order details form
						$scope.selected_package.book.id = $scope.book_details[0];
						$scope.selected_package.book.pack = $scope.book_details;
					}
					moengage_user_visit();
					$scope.l2_name = data.result.data.l2_name;
					if($(window).width() < 500 ) {
						setTimeout(() => {
							$('.mt_card').css("width", '260px')
							$(".ts_box").css("width", 260 * $(".ts_box").children().length + 'px');
						}, 500)
					}
					$scope.onSelectTsPack = () => {
						$scope.selected_package.ts_package.pack = data.result.data.package_ts.filter((data) => data[5] === parseInt($scope.selected_package.ts_package.id))[0];
						moengage_package_onchange();
						removeCoupon();
					}
					$scope.onSelectBook = () => {
						$scope.selected_package.book.pack = data.result.data.book_details.filter((data) => data[0] === parseInt($scope.selected_package.book.id))[0];
						moengage_package_onchange();
						removeCoupon();
					}
					$scope.onSelectPiPack = () => {
						$scope.selected_package.pi_package.pack = data.result.data.package_pi.filter((data) => data[0] === parseInt($scope.selected_package.pi_package.id))[0];
						moengage_package_onchange();
						removeCoupon();
					}
					$scope.on_checked_ts = () => {
						removeCoupon();
						if(is_ts_checked()) {
							$scope.selected_package.ts_package.id = $scope.selected_package.ts_package.pack[5];
							$('#ts_checked').css('border','1px solid #2ab381');
							$('#fomo_ts_pack').css('display','unset');
						}else {
							$('#ts_checked').css('border','1px solid #d6d5d5');
							$('#fomo_ts_pack').css('display','none');
						}
					}
					$scope.on_checked_book = () => {
						removeCoupon();
						if(is_book_checked()) {
							$scope.selected_package.book.id = $scope.selected_package.book.pack[0];
							$('#book_checked').css('border','1px solid #2ab381');
							$('#fomo_book_pack').css('display','unset');
						}else {
							$('#book_checked').css('border','1px solid #d6d5d5');
							$('#fomo_book_pack').css('display','none');
						}
					}
					$scope.on_checked_pi = () => {
						removeCoupon();
						if(is_pi_checked()) {
							$scope.selected_package.pi_package.id = $scope.selected_package.pi_package.pack[0];
							$('#pi_checked').css('border','1px solid #2ab381');
							$('#fomo_pi_pack').css('display','unset');
						}else {
							$('#pi_checked').css('border','1px solid #d6d5d5');
							$('#fomo_pi_pack').css('display','none');
						}
					}
					$scope.is_all_pack_checked = () => {
						if(!is_ts_checked() && !is_book_checked() && !is_pi_checked()) {
							$('#checkout_button').prop('disabled', true);
							removeCoupon();
							disableCouponField();
							return true;
						}else {
							$('#checkout_button').prop('disabled', false);
							return false;
						}
					}
					let mock_test_count = 0;
					let previous_year_paper = 0;
					let sectionl_test_count = 0;
					let current_affairs_count = 0;
					let topic_wise_test_count = 0;
					data.result.data.l3_data.forEach((data) => {
						if(data[3] === 'Previous Year Paper') {
							previous_year_paper += data[1];
						}
						if(data[3] === 'Mock Test') {
							mock_test_count += data[1];
						}
						if(data[3] === 'Sectional Test') {
							sectionl_test_count += data[1];
						}
						if(data[3] === 'Current Affairs') {
							current_affairs_count += data[1];
						}
						if(data[3] === 'Topic-Wise Test') {
							topic_wise_test_count += data[1];
						}
					});
					$scope.mock_test_count = mock_test_count;
					$scope.previous_year_paper = previous_year_paper;
					$scope.sectional_test_count = sectionl_test_count;
					$scope.current_affairs_count = current_affairs_count;
					$scope.topic_wise_test_count = topic_wise_test_count;
					if($scope.book_details !== null) {
						$scope.book_img_url = `${book_img_domain}/${JSON.parse($scope.book_details[3]).cover_page_image}`;
					} 
					if($scope.package.ts_package) {
						$("#ts_quiz_section_mb").css('width', '570px');
					}
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		}
		$scope.goBackToOrderDetails = () => {
			if($scope.book_details) {
			$scope.shipping_details_form = false;
			$scope.loggedin = true;
			$scope.orderSummaryForm = true;
			} else {
				razorpay_st1();
			}
		}
		const final_package_data = () => {
			if(!is_ts_checked()) {
				$scope.selected_package.ts_package.id = null;
			}
			if(!is_book_checked()) {
				$scope.selected_package.book.id = null;
			}
			if(!is_pi_checked()) {
				$scope.selected_package.pi_package.id = null;
			}
		}
		$scope.checkout = () => {
			final_package_data();
			moengage_checkout();
			razorpay_st1();
			// if($scope.selected_package.book.id === null) {
			// 	razorpay_st1();
			// } else {
			// 	get_user_data();
			// 	$scope.shipping_details_form = true;
			// 	$scope.orderSummaryForm = false;
			// }
		}
		$scope.get_discount_percent = (original_price, discounted_price) => {
			let discount = original_price - discounted_price;
			let discount_percent = (discount / original_price) * 100;
			return discount_percent.toFixed(2).split('.')[0];
		}
		const get_payment_details_argument = () => {
			let payment_details_arg = {};
			payment_details_arg['gateway_type'] = "razor";
			if($scope.selected_package.ts_package.id !== null) {
				payment_details_arg['pack_id'] = $scope.selected_package.ts_package.id;
			}
			if($scope.selected_package.book.id !== null) {
				payment_details_arg['book_id'] = $scope.selected_package.book.id;
				//payment_details_arg['shipping_details'] = $scope.shipping_details;
			}
			if($scope.selected_package.pi_package.id !== null) {
				payment_details_arg['pi_package_id'] = $scope.selected_package.pi_package.id;
			}
			if($scope.coupon_code !== null) {
				payment_details_arg['coupon_code'] = $scope.coupon_code;
			}
			return payment_details_arg;
		}
		$scope.proceed_payment = () => {
			moengage_proceed();
			razorpay_st1();
		}

		function round2DecimalPlaces(value) { 
			return Number(Math.round(value+'e2')+'e-2'); 
		}

		const razorpay_st1 = () => {
			$scope.payment_loading = true;
			var req = {
				method: 'POST',
				url: '/payment',
				data: get_payment_details_argument(),
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			}
			$http(req).then((response) => {
				if(response.data.status) {
					let data = response.data.result.data;
					// If razor pay modal open then blur the background with transition
					$('#page_body').css({
						"-webkit-filter": "blur(30px)",
						"-webkit-transition": "all 0.40s ease-in",
						"transition": "all 0.40s ease-in",
						"visibility": "visible"
					});
					let options = {
						'key': data.key,
						'amount': data.amount,
						'name': data.name,
						'description': data.description,
						'order_id': data.order_id,
						'prefill': {
							'name': data.prefil.name,
							'email': data.prefil.email,
							'contact': data.prefil.phone
						},
						'notes': data.notes,
						'handler': razorpay_response,
						"modal": {
							"ondismiss": function(){
								$('#page_body').css('filter', 'none');
							}
						}
					};
					let rzp1 = new Razorpay(options);
					rzp1.open();
					$scope.payment_loading = false;
				}
			},
			function (err) {
				$('#page_body').css('filter', 'none');
				moengage_payment_failure();
				console.log('Something went wrong! Please try again later!');
				$scope.payment_loading = false;
			});
		};
		let razorpay_response = (result) => {
			let req = {
				method: 'POST',
				url: '/payment/gateways/razor',
				data: {
					'gateway_type': 'razor',
					'data':{
						'order_id': result.razorpay_order_id,
						'payment_id': result.razorpay_payment_id,
						'signature': result.razorpay_signature
					}
				},
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then((response) => {
				if(response.data.status) {
					if(response.data.result.data.status == 1) {
						let dynamic_paymentcomplete = moengage_payment_complete();
						dynamic_paymentcomplete.then(function() {
							location.href = '/payment/success?q=' + response.data.result.data.uri;
						});
					}
				} else {
					moengage_payment_failure();
					$scope.payment_loading = false;
				}
				$('#page_body').css('filter', 'none');
			},
			function (error) {
				$('#page_body').css('filter', 'none');
				moengage_payment_failure();
				$scope.payment_loading = false;
			});
		};
		// Get text data for different languages from json file to use on page
        const getVernacularTextContent = (lang_code) => {
            let json_file_path= 'static/json/final_static_text_json/campaign_page_'+lang_code+'.json'
            $http.get(json_file_path).then(function Success(response) {
				$scope.vernacularStaticTextContent = response.data;
            },
            function Error(response) {
                if (response.status == 404) {
                    getVernacularTextContent("1")
                }
			});
			//slider animations inside the window.onLoad folder
			$(window).on('load', () => {
				$("#testimonial_autoscroll_x").slick({
					autoplay: true,
    				autoplaySpeed: 2000,
					infinite: true,
					dots: true,
					slidesToShow: 2,
					slidesToScroll: 2,
					arrows: false,
					responsive: [
						{
						  breakpoint: 800,
						  settings: {
							slidesToShow: 2,
							slidesToScroll: 1
						  }
						},
						{
							breakpoint: 500,
							settings: {
							  slidesToShow: 1,
							  slidesToScroll: 1
							}
						},
					]
				});
				setTimeout(() => {
					$(".ts_slider").slick({
						autoplay: true,
						autoplaySpeed: 1000,
						infinite: true,
						dots: true,
						slidesToShow: 3,
						slidesToScroll: 1,
						responsive: [
							{
							  breakpoint: 800,
							  settings: {
								slidesToShow: 2,
								slidesToScroll: 2
							  }
							}
						]
					})
					$('.slick-prev').css({
						'background': '#bcbcbc',
						'border-radius': '50%'
					});
					$('.slick-next').css({
						'background': '#bcbcbc',
						'border-radius':'50%'
					});
				}, 500);
			});
		}
		if($.cookie("lang") === "2") {
			$('#first_banner_text').css({"transform": "translate(80px, -10px)"});
			$('#banner_text_2_crore').css({"font-size": "20px"});
			$('#banner_text_2_crore_mob').css({
				"font-size": "15px",
   				"transform": "translateX(27px)"
			});
		}
        // initialize language code
		const getLanguageCode = () => {
			var languageCode = $.cookie("lang");
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode
		};
		getVernacularTextContent(getLanguageCode());
		$scope.selectAuthorization = (choice) => {
			if(choice === 'signin') {
				$scope.form_type = 'signin';
			}
			if(choice === 'signup') {
				$scope.form_type = 'signup';
			}
		}
		const getCookie = (key) => {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
		}
		if(getCookie('eg_user')) {
			$scope.loggedin = true;
			if($scope.loggedin) {
				$scope.orderSummaryForm = true;
			}
		}
		const open_order_summary_form = () => {
			moengage_addtocart();
			$scope.loggedin = true;
			$scope.orderSummaryForm = true;
			$scope.login_loading = false;
			$scope.$apply();
		}
		$scope.signin_details = {
			username: null,
			password: null,
		};
		$scope.signup_details = {
			full_name: null,
			phone: null,
			email: null,
			password: null
		}
		$scope.login_with_otp_step = 1;
		$scope.send_otp = function (){
			$scope.msg_invalid_mobile_number = '';
			$scope.msg_login_with_otp_mobile_hint = '';
			let formData = new FormData();
			let phone_no = $("#phone_no").val();
			formData.append('phone', phone_no);
			let url = '/api/v1/auth/otp_login_signup?action=send_otp';
			$http({
				url: url,
				method: 'POST',
				data: formData,
				headers: { 'Content-Type': undefined},
				transformRequest: angular.identity
			}).then(function (response) {
				if (response.data.status) {
					if (response.data.result.data == 1) {
						$scope.login_with_otp_step = 2;
						set_timer(60);
						$("#exam_prep").hide().slideUp(2000);
						$scope.msg_login_with_otp_mobile_hint = `Verification code (OTP) sent to: ${phone_no}`;
						$("#otp_mobile").show();
                    }
                }
                else{
                    $scope.msg_invalid_mobile_number = response.data.msg;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        let set_timer = function(net_time) {
            $scope.interval_count = $interval(function() {
                if (net_time < 1) {
                    $interval.cancel($scope.interval_count);
                }
                $scope.timer = "("+net_time+")";
                net_time --;
            }, 1000);
        }
        $scope.verify_otp = function (){
            $scope.msg_wrong_otp = '';
			let formData = new FormData();
			formData.append('otp', $("#verify_otp").val());
			let url = '/api/v1/auth/otp_login_signup?action=verify_otp';
            $http({
				url: url,
				method: 'POST',
				data: formData,
				headers: { 'Content-Type': undefined},
				transformRequest: angular.identity
            }).then(function (response) {
                if (response.data.status) {
					moengage_user_authorization(auth_type='signin', source='edugorilla', error= null);
					moengage_user_info(auth_type='login', "edugorilla", true);
					open_order_summary_form();
                }
                else {
                    $scope.msg_wrong_otp = "Invalid OTP!!";
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

		$scope.signup = function() {
			$scope.login_loading = true;
			let req = { method: 'POST', url: "/api/v2/auth/signup/st1", data:$scope.signup_details, headers:{'Content-Type':'application/x-www-form-urlencoded'}};
			$http(req).then(function(response) {
				if (response.data.status) {
					let data = response.data.result;
					if (data.data == 1) {
						$scope.signin_details = {
							username: $scope.signup_details.email,
							password: $scope.signup_details.password
						}
						moengage_user_info(auth_type='signup', "edugorilla", true);
						moengage_user_authorization(auth_type='signup', source='edugorilla', error= null);
						$scope.login();
						$scope.login_loading = false;
					}
				}
				else {
					$scope.login_loading = false;
					moengage_user_authorization(auth_type='signin', source='edugorilla', error= response.data.msg);
					alert(response.data.msg);
				}
			},
			function(error){
				console.log("Something went wrong! Please try again later!!!");
				$scope.login_loading = false;
				moengage_user_authorization(auth_type='signin', source='edugorilla', error= error);
			});
		}
		const onSignIn = (googleUser) => {
			let profile = googleUser.getBasicProfile();
			let url = "/api/v2/auth/loginsignup/fb/go/st1";
			let auth2 = gapi.auth2.getAuthInstance();
			auth2.signOut();
			const req = {
				method: 'POST', 
				url: url,
				data: {
					from: 'google',
					idToken: googleUser.getAuthResponse().id_token,
					name: profile.getName(),
					email: profile.getEmail()
				}
			};
			$.post(url, {
				from: 'google',
				idToken: googleUser.getAuthResponse().id_token,
				name: profile.getName(),
				email: profile.getEmail()
			},(response) => {
				let auth_type = response.result.data.type;
				if(response.status) {
					moengage_user_info(auth_type, "google", true);
					open_order_summary_form();
				}
				$scope.loggedin = true;
				$scope.orderSummaryForm = true;
			});
		}
		const disableCouponField = () => {
			$("#coupon_input").prop('disabled', true);
			$("#coupon_button").prop('disabled', true);
			$('#invalid_coupon').text('');
		}
		const enableCouponField = () => {
			$("#coupon_input").prop('disabled', false);
			$("#coupon_button").prop('disabled', false);
			$('#invalid_coupon').text('');
		}
		$scope.applyCoupon = (coupon_code) => {
			final_package_data();
			$scope.coupon_code = null;
			$scope.coupon_discount = null;
			$scope.coupon_applied = false;
			$scope.coupon_loading = true;
			let coupon_arguments = {
				'ts_package_id': $scope.selected_package.ts_package.id,
				'book_id': $scope.selected_package.book.id,
				'pi_package_id': $scope.selected_package.pi_package.id,
				'coupon': coupon_code
			};
			let req = {
				method: 'POST',
				url: '/api/v2/couponApplyAjax',
				data: coupon_arguments,
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then(function (response) {
				if (response.data.status) {
					$scope.coupon_discount = response.data.result.data.discount;
					$scope.coupon_loading = false;
					$scope.coupon_applied = true;
					disableCouponField();
					
				}
				else {
					$scope.coupon_loading = false;
					enableCouponField();
					$('#invalid_coupon').text('Invalid Coupon');
				}	
			},
	        function(error) {
				$scope.coupon_loading = false;
				console.log("Something went wrong! Please try again later!");
			});
			$scope.coupon_code = coupon_code;
		};
		const removeCoupon = () => {
			$scope.coupon_discount = null;
			$scope.coupon_applied = false;
			$scope.coupon_code = null;
			enableCouponField();
		}
		$scope.getPackDiscount = () => {
			let discount = 0;
			if($scope.selected_package.ts_package.pack && is_ts_checked()) {
				discount += $scope.selected_package.ts_package.pack[3] - $scope.selected_package.ts_package.pack[2];
			}
			if($scope.selected_package.book.pack && is_book_checked()) {
				discount += $scope.selected_package.book.pack[4] - $scope.selected_package.book.pack[2];
			}
			if($scope.selected_package.pi_package.pack && is_pi_checked()) {
				discount += $scope.selected_package.pi_package.pack[3] - $scope.selected_package.pi_package.pack[2];
			}
			return discount;
		}
		$scope.getTotalAmount = () => {
			let ts_pack_price = 0;
			let book_price = 0;
			let pi_pack_price = 0;
			let coupon_discount = 0;
			if($scope.selected_package.ts_package.pack && is_ts_checked()) {
				ts_pack_price = $scope.selected_package.ts_package.pack[2];
			}
			if($scope.selected_package.book.pack && is_book_checked()) {
				book_price = $scope.selected_package.book.pack[2];
			}
			if($scope.selected_package.pi_package.pack && is_pi_checked()) {
				pi_pack_price = $scope.selected_package.pi_package.pack[2];
			}
			if($scope.coupon_discount) {
				coupon_discount = $scope.coupon_discount;
			}
			return ts_pack_price + book_price + pi_pack_price - coupon_discount;
		}
		const get_user_data = function() {
			$http({
				method: 'GET',
				url: '/api/v2/mytests/profilecard'
			}).then(function(response) {
				if(response.data.status) {
					const { name, phone_no, address, email } = response.data.result.data;
					$scope.shipping_details['name'] = name;
					$scope.shipping_details['email'] = email;
					$scope.shipping_details['phone'] = phone_no;
					$scope.shipping_details['city'] = address.split(', ')[0];
					$scope.shipping_details['state'] = address.split(', ')[1];
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		};

		// MoEngage Event Triggering
		const get_moengage_ts_validity = () => {
			let ts_validity = null;
			if($scope.selected_package.ts_package.id !== null) {
				ts_validity = $scope.selected_package.ts_package.pack[4];
			}
			return ts_validity;
		}
		const get_moengage_pi_session = () => {
			let pi_session = null;
			if($scope.selected_package.pi_package.id !== null) {
				pi_session = $scope.selected_package.pi_package.pack[1];
			}
			return pi_session;
		}
		const get_user_device_source = () => {
			let source = 'desktop';
			if($(window).width() < 500) {
				source = 'mobile';
			}
			return source;
		}
		const get_moengage_details = () => {
			let moengage_details = {
				'exam_id': urlParam.exam_id,
				'exam_name': $scope.l2_name,
				'ts_pack_id': urlParam.ts_pack_id,
				'ts_validity': get_moengage_ts_validity(),
				'book_pack_id': urlParam.book_id,
				'pi_pack_id': urlParam.pi_pack_id,
				'pi_session':get_moengage_pi_session(),
				'utm_source': urlParam.utm_source,
				'amount': $scope.getTotalAmount(),
				'platform': get_user_device_source()
			}
			return moengage_details;
		}
		// User has visited marketing page (event should fire when page is loaded)
		const moengage_user_visit = () => {
			let moengage_details = get_moengage_details(); 
			Moengage.track_event('on_dynamic_page', moengage_details);
		}
		const moengage_user_authorization = (auth_type, source, error) => {
			let event_type = null;
			if(auth_type === 'signin') event_type = 'dynamic_sign_in';
			if(auth_type === 'signup') event_type = 'dynamic_signup';
			Moengage.track_event(event_type, {
				'exam_id': urlParam.exam_id,
				'type': error === null ? 'success' : 'failed',
				'source': source,
				'error': error
			});
		}
		
		// It is triggered when user is signed in
		const moengage_user_signedin = () => {
			Moengage.track_event('dynamic_signed_in', {
				'exam_id': urlParam.exam_id,
				'type': 'success',
				'platform': get_user_device_source(),
				'error': 'error'
			});
		}
		// User clicked on the ‘BUY_NOW’ button. 
		$scope.moengage_buy_now = function() {
			if(getCookie('eg_user')) {
				moengage_user_signedin();
			}
			let moengage_details = get_moengage_details();
			Moengage.track_event('dynamic_buy_now', moengage_details);
		}
		
		// It will be triggered when a user has successfully signed-in/logged-in/signed-up & he clicks on ‘buy now’ button.
		const moengage_addtocart = () => {
			let moengage_details = get_moengage_details();
			Moengage.track_event('dynamic_addtocart', moengage_details);
		}

		// If any edits are done on the ‘add_to_cart’ screen by the user.
		const moengage_package_onchange = () => {
			let moengage_details = get_moengage_details();
			Moengage.track_event('dynamic_package_changed', moengage_details);
		}

		// Clicked on the ‘Proceed’ button after filling up the shipping details.. This will be marked as ‘payment_initate’.
		const moengage_proceed = () => {
			let moengage_details = get_moengage_details();
			Moengage.track_event('dynamic_proceed', moengage_details);
		}

		// Click on the ‘Checkout’ button. This will be marked as ‘payment_initate’.
		const moengage_checkout = () => {
			let moengage_details = get_moengage_details();
			Moengage.track_event('dynamic_checkout', moengage_details);
		}

		// User has completed the payment. This will be marked as ‘payement_complete’.
		const moengage_payment_complete = () => {
			let moengage_details = get_moengage_details();
			moengage_details['coupon_code'] = $scope.coupon_code;
			moengage_details['payment_gateway'] = 'razorpay';
			return Moengage.track_event('dynamic_paymentcomplete', moengage_details);
		}

		// User payment is cancelled or failed. This will be marked as ‘payement_failure’.
		const moengage_payment_failure = () => {
			let moengage_details = get_moengage_details();
			moengage_details['coupon_code'] = $scope.coupon_code;
			moengage_details['payment_gateway'] = 'razorpay';
			Moengage.track_event('dynamic_paymentfailure', moengage_details);
		}

		// Triggered on successful authorization from Google/Facebook.
		const moengage_o_auth = (source, error, auth_type) => {
			let event_type = 'dynamic_signup'
			if(auth_type === 'login') {
				event_type = 'dynamic_sign_in';
			}
			Moengage.track_event(event_type, {
				"type":  error === null ? 'success' : 'failed',
				"source": source,
				"error": error,
				"exam_id": $('.exam_name_text').text()
			});
		}
		const fbLogin = () => {
			FB.getLoginStatus(function(response) {
				if (response.status !== 'connected') {
					FB.login(function (response) {
						if (response.authResponse) {
							getFbUserData(response.authResponse.accessToken);
						} else {
							console.log('User cancelled login or did not fully authorize.');
						}
					});
				}
				else {
					getFbUserData(response.authResponse.accessToken);
				}
			});
			return false;
		}
		const getFbUserData = (authToken) => {
			FB.api('/me', {locale: 'en_US', fields: 'id, first_name, last_name, email'}, function (response) {
				let data = "from=fb&id="+ response.id + "&name=" + response.first_name+' '+ response.last_name +"&email="+response.email+"&idToken="+authToken;
				let url = "/api/v2/auth/loginsignup/fb/go/st1";
				let xhttp = new XMLHttpRequest();
				xhttp.onreadystatechange = function() {
					if (this.readyState == 4 && this.status == 200) {
						let auth_type = "login";
						let data = JSON.parse(xhttp.responseText);
						moengage_o_auth(source = 'facebook', error = null, auth_type);
						auth_type = data.result.data.type;
						moengage_user_info(auth_type, "facebook", true);
						open_order_summary_form();
					}
				};
				xhttp.open("POST", url, true);
				xhttp.setRequestHeader('Content-type', 'application/x-www-form-urlencoded');
				xhttp.send(data);	
			});
		}
		const moengage_user_info = (auth_type, source, event_success, error_msg='') => {
            if (event_success) {
                $.get("/api/v2/mytests/profilecard", function(response) {
                    if (response.status) {
                        try {
                            Moengage.add_user_name(response.result.data.name);
                            Moengage.add_email(response.result.data.email);
                            Moengage.add_mobile(response.result.data.phone_no);
                            Moengage.add_user_attribute("address", response.result.data.address);
                            Moengage.add_unique_user_id(response.result.data.user_id);
                            Moengage.track_event(auth_type, {
                                'type': 'success',
                                'source': source
                            });
                        } catch(err) {
                            console.log("Moengage Error : " + err);
                        }
                    }
                }).fail(function(error) {
                    Moengage.track_event(auth_type, {
                        'type': 'failed',
                        'error': `Error HTTP Status: ${error.status}`,
                        'source': source
                    });
                });
            }
            else {
                Moengage.track_event(auth_type, {
                    'type': 'failed',
                    'error': error_msg,
                    'source': source
                });
            }
        }
		window.onSignIn = onSignIn;
		window.fbLogin = fbLogin;
	}]);
})(angular);
