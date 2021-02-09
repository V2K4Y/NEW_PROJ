(function () {
	TestSeries.config(['$locationProvider',function($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);
	TestSeries.controller('CampaignLandingPageController', ['$scope','$http', function($scope, $http) {
		$scope.package = {
			ts_package: {
				id: null,
				pack: null
			},
			pi_package: {
				id: null,
				pack: null
			}
		};
		$scope.bundle_package = null;
		$scope.form_type = 'signin';
		$scope.loggedin = false;
		$scope.login_loading = false;
		$scope.shipping_details_form = false;
		$scope.selected_package = {
			ts_package: {
				id: null,
				pack: null
			},
			book: {
				id: null,
				pack: null
			},
			pi_package: {
				id: null,
				pack: null
			}
		}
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
				purchase_header_scroll_diff_mob = (-1)*purchase_header_scroll_diff_mob;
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
		$scope.book_details = null;
		$scope.l2_name = null;
		$scope.test_series_data = [];
		let book_img_domain = 'https://testseriesbooksproject.edugorilla.com';
		const urlParams = new URLSearchParams(window.location.search);
		const exam_id = urlParams.get('exam_id');
		const ts_pack_id = urlParams.get('ts_pack_id');
		const book_id = urlParams.get('book_id');
		const pi_pack_id = urlParams.get('pi_pack_id');
		$scope.closing_date = urlParams.get('closing_date');
		let query_parameters = {};
		query_parameters['action'] = 'get_details';
		$scope.vernacularStaticTextContent = null;
		if($scope.closing_date !== null) {
			//offer remaining time details
			let countDownDate = $scope.closing_date * 1000;
			let presentDate = new Date().getTime();
			let dateDiff = countDownDate - presentDate;
			let remaining_offer_days = Math.floor(dateDiff / (1000 * 60 * 60 * 24));
			let remaining_offer_hours = Math.floor((dateDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
			let remaining_offer_minutes = Math.floor((dateDiff % (1000 * 60 * 60)) / (1000 * 60));
			let remaining_offer_seconds = Math.floor((dateDiff % (1000 * 60)) / 1000);

			let offer_time = setInterval(function() {
				presentDate = new Date().getTime();
				dateDiff = countDownDate - presentDate;
				if(remaining_offer_days <= 0) {
					remaining_offer_days = 0;
				} else {
					remaining_offer_days = Math.floor(dateDiff / (1000 * 60 * 60 * 24));
				}
				if(remaining_offer_hours <= 0) {
					remaining_offer_hours = 0;
				} else {
					remaining_offer_hours = Math.floor((dateDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
				}
				if(remaining_offer_minutes <= 0) {
					remaining_offer_minutes = 0;
				} else {
					remaining_offer_minutes = Math.floor((dateDiff % (1000 * 60 * 60)) / (1000 * 60));
				}
				if(remaining_offer_seconds <= 0) {
					remaining_offer_seconds = 0;
				} else {
					remaining_offer_seconds = Math.floor((dateDiff % (1000 * 60)) / 1000);
				}
				$(".remaining_offer_days")[0].innerText = remaining_offer_days;
				$(".remaining_offer_hours")[0].innerText = remaining_offer_hours;
				$(".remaining_offer_minutes")[0].innerText = remaining_offer_minutes;
				$(".remaining_offer_seconds")[0].innerText = remaining_offer_seconds;
				if (dateDiff < 0) {
					clearInterval(offer_time);
				}
			}, 1000);
		}
		function shake() {
			$('#animate-shake').css({
				"backface-visibility": "hidden",
				"animation": "shake",
				"animation-duration": "1s",
				"animation-iteration-count": "infinite",
				"animation-timing-function": "linear"
			})
		}
		function stopShake() {
			$('#animate-shake').css("animation", "none");
		}
		setInterval(function() {
			if(!$('#animate-shake').is(":hover")) {
				shake();
			}
			setTimeout(function() {
				stopShake()
			},1000)
		}, 3000)
		if(exam_id !== null) {
			query_parameters['exam_id'] = exam_id;
		} else {
			console.log('You do not have l2 id!');
		}
		if(ts_pack_id !== null) {
			query_parameters['ts_pack_id'] = ts_pack_id;
		}
		if(book_id !== null) {
			query_parameters['book_id'] = book_id;
		}
		if(pi_pack_id !== null) {
			query_parameters['pi_pack_id'] = pi_pack_id;
		}
		$scope.loadData = function () {
			$http({ method:'GET', url: '/succeed-in/api', params: query_parameters}).then(function(response) {
				let data = response.data;
				if(data.status) {
					$(document).prop('title', `Complete Success Package for : ${data.result.data.l2_name}: Test Series + Books + Mock Interviews`);
					$scope.bundle_package = data.result.data;
					if(data.result.data.package_ts) {
						//filtering the required package that has to be displayed on main page
						$scope.package.ts_package = data.result.data.package_ts.filter((data) => data[5] === parseInt(ts_pack_id))[0];
						$scope.test_series_data = data.result.data.l3_data;
						//initializing selected package in the order details form
						$scope.selected_package.ts_package.id = $scope.package.ts_package[5];
						$scope.selected_package.ts_package.pack = $scope.package.ts_package;
					}
					if(data.result.data.package_pi) {
						//filtering the required package that has to be displayed on main page
						$scope.package.pi_package = data.result.data.package_pi.filter((data) => data[0] === parseInt(pi_pack_id))[0];
						//initializing selected package in the order details form
						$scope.selected_package.pi_package.id = $scope.package.pi_package[0];
						$scope.selected_package.pi_package.pack = $scope.package.pi_package;
					}
					if(data.result.data.book_details) {
						//$scope.book_details = data.result.data.book_details[0];
						//filtering the required package that has to be displayed on main page
						$scope.book_details = data.result.data.book_details.filter((data) => data[0] === parseInt(book_id))[0];
						//initializing selected package in the order details form
						$scope.selected_package.book.id = $scope.book_details[0];
						$scope.selected_package.book.pack = $scope.book_details;
					}
					$scope.moengage_user_visit();
					$scope.l2_name = data.result.data.l2_name;
					if($(window).width() < 500 ) {
						setTimeout(function() {
							$('.mt_card').css("width", '260px')
							$(".ts_box").css("width", 260 * $(".ts_box").children().length + 'px');
						}, 500)
					}
					$scope.onSelectTsPack = function() {
						$scope.selected_package.ts_package.pack = data.result.data.package_ts.filter((data) => data[5] === parseInt($scope.selected_package.ts_package.id))[0];
						$scope.moengage_add_to_cart();
					}
					$scope.onSelectBook = function() {
						$scope.selected_package.book.pack = data.result.data.book_details.filter((data) => data[0] === parseInt($scope.selected_package.book.id))[0];
						$scope.moengage_add_to_cart();
					}
					$scope.onSelectPiPack = function() {
						$scope.selected_package.pi_package.pack = data.result.data.package_pi.filter((data) => data[0] === parseInt($scope.selected_package.pi_package.id))[0];
						$scope.moengage_add_to_cart();
					}
					let mock_test_count = 0;
					let previous_year_paper = 0;
					let sectionl_test_count = 0;
					let current_affairs_count = 0;
					let topic_wise_test_count = 0;
					data.result.data.l3_data.map((data) => {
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
					setTimeout(function () {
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
					if($scope.book_details !== null) {
						$scope.book_img_url = `${book_img_domain}/${JSON.parse($scope.book_details[3]).cover_page_image}`;
						//$scope.book_img_url = "https://testseriesbooksproject.edugorilla.com/static/created_images/TISS-NET2021/CompletePreparation/First/front_cover_images2020-12-26%2016-04-31-307694.png";
					}
				} else {
					console.log(data.msg)
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		}
		$scope.goBackToOrderDetails = function() {
			if($scope.book_details) {
			$scope.shipping_details_form = false;
			$scope.loggedin = true;
			$scope.orderSummaryForm = true;
			} else {
				$scope.razorpay_st1();
			}
		}
		$scope.openShippingDetailsForm = function() {
			$scope.moengage_checkout();
			if(!$scope.book_details) {
				$scope.razorpay_st1();
			} else {
				get_user_data();
				$scope.shipping_details_form = true;
				$scope.orderSummaryForm = false;
			}
		}
		const get_payment_details_argument = function() {
			let payment_details_arg = {};
			payment_details_arg['gateway_type'] = "razor";
			if($scope.selected_package.ts_package !== null) {
				payment_details_arg['pack_id'] = $scope.selected_package.ts_package.id;
			}
			if($scope.selected_package.book !== null) {
				payment_details_arg['book_id'] = $scope.selected_package.book.id;
				payment_details_arg['shipping_details'] = $scope.shipping_details;
			}
			if($scope.selected_package.pi_package !== null) {
				payment_details_arg['pi_package_id'] = $scope.selected_package.pi_package.id;
			}
			if($scope.coupon_code !== null) {
				payment_details_arg['coupon_code'] = $scope.coupon_code;
			}
			return payment_details_arg;
		}
		$scope.razorpay_st1 = function () {
			$scope.payment_loading = true;
			var req = {
				method: 'POST',
				url: '/payment',
				data: get_payment_details_argument(),
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			}
			$http(req).then(function(response) {
				if(response.data.status) {
					let data = response.data.result.data;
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
						'handler': razorpay_response
					};
					let rzp1 = new Razorpay(options);
					rzp1.open();
					$scope.payment_loading = false;
				}
			},
			function (err) {
				$scope.moengage_payment_failure();
				console.log('Something went wrong! Please try again later!');
				$scope.payment_loading = false;
			});
		};
		var razorpay_response = function (result) {
			var req = {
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
			$http(req).then(function(response) {
				if(response.data.status) {
					if(response.data.result.data.status == 1) {
						$scope.moengage_payment_complete();
						location.href = '/payment/success?q=' + response.data.result.data.uri;
					}
				} else {
					console.log('Something went wrong! Please try again later!');
					$scope.moengage_payment_failure();
					$scope.payment_loading = false;
				}
			},
			function (error) {
				console.log('Something went wrong! Please try again later!');
				$scope.moengage_payment_failure();
				$scope.payment_loading = false;
			});
		};
		// Get text data for different languages from json file to use on page
        function getVernacularTextContent(lang_code) {
            let json_file_path= 'static/json/final_static_text_json/campaign_page_'+lang_code+'.json'
            $http.get(json_file_path).then(function Success(response) {
				$scope.vernacularStaticTextContent = response.data;
            },
            function Error(response) {
                if (response.status == 404) {
                    getVernacularTextContent("1")
                }
			});
			$(document).ready(function(){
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
				})
			})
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
		function getLanguageCode() {
			var languageCode = $.cookie("lang");
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode
		};
		getVernacularTextContent(getLanguageCode());

		$scope.selectAuthorization = function(choice) {
			if(choice === 'signin') {
				$scope.form_type = 'signin';
			}
			if(choice === 'signup') {
				$scope.form_type = 'signup';
			}
		}
		function getCookie(key) {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
		}
		if(getCookie('eg_user')) {
			$scope.loggedin = true;
			if($scope.loggedin) {
				$scope.orderSummaryForm = true;
			}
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
		$scope.login = function() {
			$scope.login_loading = true;
			var req = {method:'POST', url:"/api/v1/auth/login", data:$scope.signin_details, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
			$http(req).then(function(response) {
				if(response.data.status) {
					if(response.data.result.data == 1) {
						$scope.moengage_user_authorization(auth_type='signin', source='edugorilla', error= null);
						notify_mo_engage_user_login_signup(auth_type='login', "edugorilla", true);
						$scope.loggedin = true;
						$scope.orderSummaryForm = true;
						$scope.login_loading = false;
					}
					else {
						$scope.login_loading = false;
						$scope.moengage_user_authorization(auth_type='signin', source='edugorilla', error= response.data.msg);
						//alert(response.data.msg);
					}
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
				$scope.login_loading = false;
				$scope.moengage_user_authorization(auth_type='signin', source='edugorilla', error= error);
			});
		};
		$scope.signup = function() {
			$scope.login_loading = true;
			var req = {method: 'POST',url: "/api/v2/auth/signup/st1", data:$scope.signup_details, headers:{'Content-Type':'application/x-www-form-urlencoded'}};
			$http(req).then(function(response) {
				if (response.data.status) {
					let data = response.data.result;
					if (data.data == 1) {
						$scope.signin_details = {
							username: $scope.signup_details.email,
							password: $scope.signup_details.password
						}
						notify_mo_engage_user_login_signup(auth_type='signup', "edugorilla", true);
						$scope.moengage_user_authorization(auth_type='signup', source='edugorilla', error= null);
						$scope.login();
						$scope.login_loading = false;
					}
				}
				else {
					$scope.login_loading = false;
					$scope.moengage_user_authorization(auth_type='signin', source='edugorilla', error= response.data.msg);
					//alert(response.data.msg);
				}
			},
			function(error){
				console.log("Something went wrong! Please try again later!!!");
				$scope.login_loading = false;
				$scope.moengage_user_authorization(auth_type='signin', source='edugorilla', error= error);
			});
		};
		$scope.applyCoupon = function (coupon_code) {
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
					$("#coupon_input").prop('disabled', true);
					$("#coupon_button").prop('disabled', true);
				}
				else {
					$scope.coupon_loading = false;
					//alert('coupon failed!')
				}	
			},
	        function(error) {
				$scope.coupon_loading = false;
				console.log("Something went wrong! Please try again later!");
			});
			$scope.coupon_code = coupon_code;
		};
		$scope.getTotalAmount = function () {
			let ts_pack_price = 0;
			let book_price = 0;
			let pi_pack_price = 0;
			let coupon_discount = 0;
			if($scope.selected_package.ts_package.pack) {
				ts_pack_price = $scope.selected_package.ts_package.pack[2];
			}
			if($scope.selected_package.book.pack) {
				book_price = $scope.selected_package.book.pack[2];
			}
			if($scope.selected_package.pi_package.pack) {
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
				} else {
					console.log(response.data.msg);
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
		// User has visited marketing page (event should fire when page is loaded)
		$scope.moengage_user_visit = function () {
			Moengage.track_event('on_dynamic_page', {
				'exam_id': exam_id,
				'ts_pack_id': ts_pack_id,
				'ts_validity': get_moengage_ts_validity(),
				'book_pack_id': book_id,
				'pi_pack_id': pi_pack_id,
				'pi_session':get_moengage_pi_session(),
				'source': get_user_device_source()
			});
		}
		$scope.moengage_user_authorization = function(auth_type, source, error) {
			let event_type = null;
			if(auth_type === 'signin') event_type = 'dynamic_sign_in';
			if(auth_type === 'signup') event_type = 'dynamic_signup';
			Moengage.track_event(event_type, {
				'exam_id': exam_id,
				'type': error === null ? 'success' : 'failed',
				'source': source,
				'error': error
			});
		}
		// User clicked on the ‘BUY_NOW’ button. 
		$scope.moengage_buy_now = function() {
			if(getCookie('eg_user')) {
				Moengage.track_event('dynamic_signed_in', {
					'exam_id': exam_id,
					'type': 'success',
					'source': 'source',
					'error': 'error'
				});
			}
			let moengage_details = get_moengage_details();
			moengage_details['amount'] = $scope.getTotalAmount();
			Moengage.track_event('dynamic_buy_now', moengage_details);
		}

		// Visited ‘Add_To_Cart’ screen & can edit his/her cart content. Track the last edits done by the users.
		$scope.moengage_add_to_cart = function() {
			let moengage_details = get_moengage_details();
			moengage_details['amount'] = $scope.getTotalAmount();
			Moengage.track_event('dynamic_addtocart', moengage_details);
		}

		// Click on the ‘Checkout’ button. This will be marked as ‘payment_initate’. Note- This method is called in openShippingDetailsForm() method.
		$scope.moengage_checkout = function() {
			let moengage_details = get_moengage_details();
			moengage_details['amount'] = $scope.getTotalAmount();
			Moengage.track_event('dynamic_checkout', moengage_details);
		}

		// User has completed the payment. This will be marked as ‘payement_complete’.
		$scope.moengage_payment_complete = function() {
			let moengage_details = get_moengage_details();
			moengage_details['coupon_code'] = $scope.coupon_code;
			moengage_details['amount'] = $scope.getTotalAmount();
			moengage_details['payment_gateway'] = 'razorpay';
			Moengage.track_event('dynamic_paymentcomplete', moengage_details);
		}

		// User payment is cancelled or failed. This will be marked as ‘payement_failure’.
		$scope.moengage_payment_failure = function() {
			let moengage_details = get_moengage_details();
			moengage_details['coupon_code'] = $scope.coupon_code;
			moengage_details['amount'] = $scope.getTotalAmount();
			moengage_details['payment_gateway'] = 'razorpay';
			Moengage.track_event('dynamic_paymentfailure', moengage_details);
		}

		let get_moengage_details = () => {
			let moengage_details = {
				'exam_id': exam_id,
				'exam_name': $scope.l2_name,
				'ts_pack_id': ts_pack_id,
				'ts_validity': get_moengage_ts_validity(),
				'book_pack_id': book_id,
				'pi_pack_id': pi_pack_id,
				'pi_session':get_moengage_pi_session(),
			}
			return moengage_details;
		}
	}]);
})(angular);
