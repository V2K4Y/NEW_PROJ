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
			},
			pi_package: {
				id: null,
				pack: null,
			}
		}
		$scope.bundle_package = null;
		$scope.rating = null;
		$scope.form_type = 'signin';
		$scope.loggedin = false;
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
		let user_profile_data = null;
		let mi_pack_name = "Mock Interviews"
		const book_img_domain = 'https://testseriesbooksproject.edugorilla.com';
		const url_all_params = new URLSearchParams(window.location.search);
		const url_param = {
			exam_id: url_all_params.get('exam_id') ? parseInt(url_all_params.get('exam_id')) : null,
			utm_source: url_all_params.get('utm_source'),
			campaign_name: url_all_params.get('campaign_name')
		}
		$scope.urlText = {
			text1: url_all_params.get('text1'),
			text2: url_all_params.get('text2'),
			text3: url_all_params.get('text3'),
			text4: url_all_params.get('text4')
		}
		$scope.closing_date = url_all_params.get('closing_date');
		$scope.vernacularStaticTextContent = null;
		$scope.total_selections = null;
		//check if the traffic is coming from Safari Browser or not. Logic - Serve webp to browsers other than Safari to increase page performance
		$scope.is_safari = (navigator.vendor === 'Apple Computer, Inc.');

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
		if(url_param.exam_id) {
			let selection_rating_data = getSelectionsAndRating(url_param.exam_id, url_all_params.get('text4'));
			$scope.rating = selection_rating_data.rating;
			$scope.total_selections = selection_rating_data.total_selections;
			// Percent rating for stars fill
			$('.stars-active').css("width", `${$scope.rating * 20}%`);
			$('#rating_user_count').html(`${selection_rating_data.rating_user_count}&nbsp;`);
			CUSTOM_MOENGAGE_NAMESPACE.selection_rating = {'selection': $scope.total_selections, 'rating': $scope.rating}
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
			let query_parameters = {};
			query_parameters['action'] = 'get_details';
			if(url_param.exam_id !== null) {
				query_parameters['exam_id'] = url_param.exam_id;
			} else {
				console.log('You do not have l2 id!');
			}

			$http({ method:'GET', url: '/succeed-in/api', params: query_parameters}).then((response) => {
				let data = response.data;
				if(data.status) {
					$scope.bundle_package = data.result.data;
					if(data.result.data.package_ts) {
						//filtering the required package that has to be displayed on main page
						$scope.package.ts_package = data.result.data.package_ts[0];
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
						$scope.package.pi_package = data.result.data.package_pi[0];
						//initializing selected package in the order details form
						$scope.selected_package.pi_package.id = $scope.package.pi_package[0];
						$scope.selected_package.pi_package.pack = $scope.package.pi_package;
					}
					if(data.result.data.book_details) {
						//filtering the required package that has to be displayed on main page
						$scope.book_details = data.result.data.book_details[0];
						//initializing selected package in the order details form
						$scope.selected_package.book.id = $scope.book_details[0];
						$scope.selected_package.book.pack = $scope.book_details;
					}
					$scope.l2_name = data.result.data.l2_name;
					// Trigger user visit moengage event after all package data update
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserVisit();
					getVernacularTextContent(getLanguageCode());
					if($(window).width() < 500 ) {
						setTimeout(() => {
							$('.mt_card').css("width", '260px')
							$(".ts_box").css("width", 260 * $(".ts_box").children().length + 'px');
						}, 500)
					}
					$scope.onSelectTsPack = () => {
						$scope.selected_package.ts_package.pack = data.result.data.package_ts.filter((data) => data[5] === parseInt($scope.selected_package.ts_package.id))[0];
						removeCoupon();
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
					}
					$scope.onSelectBook = () => {
						$scope.selected_package.book.pack = data.result.data.book_details.filter((data) => data[0] === parseInt($scope.selected_package.book.id))[0];
						removeCoupon();
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
					}
					$scope.onSelectPiPack = () => {
						$scope.selected_package.pi_package.pack = data.result.data.package_pi.filter((data) => data[0] === parseInt($scope.selected_package.pi_package.id))[0];
						removeCoupon();
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
					}
					$scope.on_checked_ts = () => {
						removeCoupon();
						if(is_ts_checked()) {
							$('#ts_checked').css('border','1px solid #2ab381');
							$('#fomo_ts_pack').css('display','unset');
							$scope.selected_package.ts_package.id = $scope.selected_package.ts_package.pack[5];
						} else {
							$('#ts_checked').css('border','1px solid #d6d5d5');
							$('#fomo_ts_pack').css('display','none');
							$scope.selected_package.ts_package.id = null;
						}
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
					}
					$scope.on_checked_book = () => {
						removeCoupon();
						if(is_book_checked()) {
							$('#book_checked').css('border','1px solid #2ab381');
							$('#fomo_book_pack').css('display','unset');
							$scope.selected_package.book.id = $scope.selected_package.book.pack[0];
						} else {
							$('#book_checked').css('border','1px solid #d6d5d5');
							$('#fomo_book_pack').css('display','none');
							$scope.selected_package.book.id = null;
						}
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
					}
					$scope.on_checked_pi = () => {
						removeCoupon();
						if(is_pi_checked()) {
							$('#pi_checked').css('border','1px solid #2ab381');
							$('#fomo_pi_pack').css('display','unset');
							$scope.selected_package.pi_package.id = $scope.selected_package.pi_package.pack[0];
						} else {
							$('#pi_checked').css('border','1px solid #d6d5d5');
							$('#fomo_pi_pack').css('display','none');
							$scope.selected_package.pi_package.id = null;
						}
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
					}
					$scope.is_all_pack_checked = () => {
						if(!is_ts_checked() && !is_book_checked() && !is_pi_checked()) {
							$('#checkout_button').prop('disabled', true);
							removeCoupon();
							disableCouponField();
							return true;
						} else {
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
						$scope.book_img_url = `${book_img_domain}/${JSON.parse($scope.book_details[3]).cover_page_minified_image_path}`;
					} 
					if($scope.package.ts_package) {
						$("#ts_quiz_section_mb").css('width', '570px');
					}
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!", error);
			});
		}
		$scope.goBackToOrderDetails = () => {
			if($scope.book_details) {
			$scope.shipping_details_form = false;
			$scope.loggedin = true;
			$scope.orderSummaryForm = true;
			} else {
				$scope.razorpay_st1();
			}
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
			}
			if($scope.selected_package.pi_package.id !== null) {
				payment_details_arg['pi_package_id'] = $scope.selected_package.pi_package.id;
			}
			if($scope.coupon_code !== null) {
				payment_details_arg['coupon_code'] = $scope.coupon_code;
			}
			return payment_details_arg;
		}

		const getSelectedPackageName = () => {
			let selected_package_name = [];
			if($scope.selected_package.ts_package.id !== null) {
				selected_package_name.push($scope.selected_package.ts_package.pack[0]);
			}
			if($scope.selected_package.book.id !== null) {
				selected_package_name.push($scope.selected_package.book.pack[1] + ' Book');
			}
			if($scope.selected_package.pi_package.id !== null) {
				selected_package_name.push(mi_pack_name);
			}
			return selected_package_name.join(" + ");
		}

		$scope.razorpay_st1 = () => {
			CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentInitiation($scope.coupon_code);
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
								CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentComplete("dismissed", $scope.coupon_code);
							}
						}
					};
					let rzp1 = new Razorpay(options);
					rzp1.open();
					$scope.payment_loading = false;
				} else {
					CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentComplete(response.msg, $scope.coupon_code);
				}
			},
			function (err) {
				$('#page_body').css('filter', 'none');
				CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentComplete(err, $scope.coupon_code);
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
						let dynamic_paymentcomplete = CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentComplete(null, $scope.coupon_code);
						dynamic_paymentcomplete.then(function() {
							location.href = '/payment/success?q=' + response.data.result.data.uri;
						});
					}
				} else {
					CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentComplete(response.msg, $scope.coupon_code);
					$scope.payment_loading = false;
				}
				$('#page_body').css('filter', 'none');
			},
			function (error) {
				$('#page_body').css('filter', 'none');
				CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentComplete(error, $scope.coupon_code);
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
        // get language code
		const getLanguageCode = () => {
			var languageCode = $.cookie("lang");
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode
		};
		
		function getLanguageName() {
			return $("#langSwitcher option:selected").text();
		}
		function isMobile() {
			let check = false;
			// For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
			(function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
			return check;
		}
		const getCookie = (key) => {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
		}
		if(getCookie('eg_user')) {
			$scope.loggedin = true;
			$scope.orderSummaryForm = true;
		}

		const openOrderSummaryForm = () => {
			CUSTOM_MOENGAGE_NAMESPACE.moengageAddToCart($scope.coupon_code);
			$scope.loggedin = true;
			$scope.orderSummaryForm = true;
			// Here used apply to make sure changed state is showing in UI
			$scope.$apply()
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
                else {
                    $scope.msg_invalid_mobile_number = response.data.msg;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!", error);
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
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='otp', error_msg=null, auth_type="login");
					sendMoengageUserAttributesWithProfileData();
					openOrderSummaryForm();
                }
                else {
					$scope.msg_wrong_otp = response.data.msg;
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='otp', error_msg=response.data.msg, auth_type="login");
                }
            },
            function(error) {
				console.log("Something went wrong! Please try again later!", error);
				CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='otp', error_msg=error, auth_type="login");
            });
        }

		const onSignIn = (googleUser) => {
			let profile = googleUser.getBasicProfile();
			let url = "/api/v2/auth/loginsignup/fb/go/st1";
			let auth2 = gapi.auth2.getAuthInstance();
			auth2.signOut();
			$.post(url, {
				from: 'google',
				idToken: googleUser.getAuthResponse().id_token,
				name: profile.getName(),
				email: profile.getEmail()
			},(response) => {
				let auth_type = response.result.data.type;
				if(response.status) {
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='google', error_msg=null, auth_type);
					sendMoengageUserAttributesWithProfileData();
					openOrderSummaryForm();
				}
				else {
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='google', error_msg=response.msg, auth_type);
				}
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
				console.log("Something went wrong! Please try again later!", error);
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
			if($scope.selected_package.ts_package.id) {
				discount += $scope.selected_package.ts_package.pack[3] - $scope.selected_package.ts_package.pack[2];
			}
			if($scope.selected_package.book.id) {
				discount += $scope.selected_package.book.pack[4] - $scope.selected_package.book.pack[2];
			}
			if($scope.selected_package.pi_package.id) {
				discount += $scope.selected_package.pi_package.pack[3] - $scope.selected_package.pi_package.pack[2];
			}
			return discount;
		}
		$scope.getTotalAmount = () => {
			let selected_packs_price = 0;
			let coupon_discount = 0;
			if($scope.selected_package.ts_package.id) {
				selected_packs_price += $scope.selected_package.ts_package.pack[2];
			}
			if($scope.selected_package.book.id) {
				selected_packs_price += $scope.selected_package.book.pack[2];
			}
			if($scope.selected_package.pi_package.id) {
				selected_packs_price += $scope.selected_package.pi_package.pack[2];
			}
			if($scope.coupon_discount) {
				coupon_discount = $scope.coupon_discount;
			}
			return selected_packs_price - coupon_discount;
		}

		$scope.moengage_buy_now = function() {
			CUSTOM_MOENGAGE_NAMESPACE.moengageBuyNow();
			// User clicked on the ‘BUY_NOW’ button. 
			if(getCookie('eg_user')) {
				CUSTOM_MOENGAGE_NAMESPACE.moengageCampaignUserSignedin(error_msg=null);
				CUSTOM_MOENGAGE_NAMESPACE.moengageAddToCart();
			}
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
						let data = JSON.parse(xhttp.responseText);
						auth_type = data.result.data.type;
						CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='facebook', error_msg=null, auth_type);
						sendMoengageUserAttributesWithProfileData();
						openOrderSummaryForm();
					} else {
						CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='facebook', error_msg='Something Went Wrong', auth_type);
					}
				};
				xhttp.open("POST", url, true);
				xhttp.setRequestHeader('Content-type', 'application/x-www-form-urlencoded');
				xhttp.send(data);
			});
		}
		const sendMoengageUserAttributesWithProfileData = () => {
            if (!user_profile_data) {
                $.get("/api/v2/mytests/profilecard", function(response) {
					if (response.status) {
						user_profile_data = response.result.data;
						CUSTOM_MOENGAGE_NAMESPACE.sendMoengageUserAttributes(user_profile_data.name, user_profile_data.email, user_profile_data.phone_no, user_profile_data.address, user_profile_data.user_id);
					}
                });
            }
            else {
				CUSTOM_MOENGAGE_NAMESPACE.sendMoengageUserAttributes(user_profile_data.name, user_profile_data.email, user_profile_data.phone_no, user_profile_data.address, user_profile_data.user_id);
            }
        }
		window.onSignIn = onSignIn;
		window.fbLogin = fbLogin;
		
		CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction = function(error_msg=null) {
			// Prepare Ds to send for moengage attributes
            return {
				'type': error_msg !== null ? "success" : "failed",
				'custom_platform': isMobile() ? "mweb" : "web",
				'utm_source': url_param.utm_source,
				'error_msg': error_msg !== null ? error_msg : null,
				'selected_language': getLanguageName(),
				'campaign_name': url_param.campaign_name,
            }
		};

		CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterPackageFunction = function() {
			return {
				'exam_id': url_param.exam_id,
                'exam_name': $scope.l2_name,
                'ts_pack_id': $scope.selected_package.ts_package.id,
                'ts_validity': $scope.selected_package.ts_package.id !== null ? $scope.selected_package.ts_package.pack[4] : null,
                'ts_pack_name': $scope.selected_package.ts_package.pack !== null ? $scope.selected_package.ts_package.pack[0] : null,
                'mi_pack_id': $scope.selected_package.pi_package.id,
				'mi_pack_session': $scope.selected_package.pi_package.id !== null ? $scope.selected_package.pi_package.pack[1] : null,
                'mi_pack_name': mi_pack_name,
                'book_pack_id': $scope.selected_package.book.id,
				'book_name': $scope.selected_package.book.id ? $scope.selected_package.book.pack[1] : null,
                'amount': $scope.getTotalAmount(),
				'package_name': getSelectedPackageName()
            }
		}
	}]);
})(angular);
