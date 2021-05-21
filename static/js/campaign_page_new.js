let app = angular.module('TestSeries', []);
(function () {
    app.controller('CampaignLandingPageController', ['$scope', '$http', '$interval', '$timeout', function ($scope, $http, $interval, $timeout) {
        $scope.language = {'selection': '1' };
		$scope.rating = 0;
        $scope.changeLang = function (){
            $.cookie("lang",$scope.language.selection,{path:"/"});
            location.reload();
            getVernacularTextContent($scope.language.selection);
        };
		$scope.testCategory = {
			'sectionalTest': {'test': 0, 'question': 0}, 
			'mockTest': {'test': 0, 'question': 0},
			'advancedTest': {'test': 0, 'question': 0}
		};
		$scope.checkbox = {
			'test': true,
			'book': true,
			'pi': true
		};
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
		let set_timer = () => {
			let idleTimer = $interval(() => {
				$timeout(() =>{
					$('.mascot-small-window').css('display', 'none');
				}, 3000);
				$('.mascot-small-window').css('display', 'block');
				$scope.dynamicName = nameArray[generateRandomNumberInRange(0,nameArray.length - 1)];
				$scope.purchasedTimeMascot = generateRandomNumberInRange(10, 15);
			}, 60000);
		}
		set_timer();
		//To quote the random user count but always greater than 16
		const nameArray = ['Aravinda Garg', 'Jitender Muthu', 'Sanjeet Ghosh', 'Shripati Zacharia', 'Sangeeta Bawa', 'Radharani Basu', 'Anuja Mangal', 'Dhruva Dara', 'Damodara Rajalu', 'Leela Puri', 'Shiva Zacharia', 'Sunitha Seth', 'Suresh Grover', 'Dipali Khatri', 'Rajendra Sharma', 'Variya Ray', 'Swarna Bakshi', 'Gita Thakur', 'Shanmouga Garg', 'Ilanila Chawla', 'Perumal Patel', 'Surendra Chawla', 'Neela Bakshi', 'Ritika Goswami', 'Upasana Mallick', 'Vasuda Deol', 'Parveti Laghari', 'Dhananjay Dalal', 'Brijesh Anand', 'Gobind Rao', 'Aseem Ganguly', 'Naouman Dixit', 'Jyoti Basu', 'Karna Bhatt', 'Partha Rao'];
		const generateRandomNumberInRange = (start=0, end=0) => {
			let randNum = Math.floor((Math.random() * (end - start)) + start);
			return randNum;
		};
		
		//sticky position of the bottom buy button
		$(window).scroll(function (event) {
			let scroll = $(window).scrollTop();
			let scrollHeight = $('body').prop('scrollHeight');
			let windowHeight = $(window).height();
			if(($('.two-crore-aspirants')[0].getBoundingClientRect().bottom < windowHeight - 50) && (scrollHeight - 1.5 * windowHeight) >= scroll) {
				$('.purchase_info').css({'position': 'fixed', 'bottom': 0});
			} else {
				$('.purchase_info').css('position', 'static');
			}
		});
		$scope.book_details = null;
		$scope.vernacularStaticTextContent = null;
		const book_img_domain = 'https://testseriesbooksproject.edugorilla.com';
        const url_all_params = new URLSearchParams(window.location.search);
        const url_param = {
			exam_id: url_all_params.get('exam_id') ? parseInt(url_all_params.get('exam_id')) : null,
			utm_source: url_all_params.get('utm_source'),
			campaign_name: url_all_params.get('campaign_name')
		}
		if(url_param.exam_id) {
			let selection_rating_data = getSelectionsAndRating(url_param.exam_id, url_all_params.get('text4'));
			$scope.rating = selection_rating_data.rating;
			$scope.total_selections = selection_rating_data.total_selections;
			// Percent rating for stars fill
			$('.test-ratings').css("width", `${$scope.rating * 20}%`);
			$('#rating_user_count').html(`${selection_rating_data.rating_user_count}&nbsp;`);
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
						$scope.countTest($scope.test_series_data);
						$scope.total_tests = 0;
						$scope.test_series_data.forEach(function (tests) {
							$scope.total_tests += tests[1]
						})
						//initializing selected package in the order details form
						$scope.onClickTestCheckbox();
					}
					$scope.onSelectTsPack = () => {
						$scope.selected_package.ts_package.pack = data.result.data.package_ts.filter((data) => data[5] === parseInt($scope.selected_package.ts_package.id))[0];
						$scope.checkbox.test = true;
					}
					$scope.onSelectBook = () => {
						$scope.selected_package.book.pack = data.result.data.book_details.filter((data) => data[0] === parseInt($scope.selected_package.book.id))[0];
						$scope.checkbox.book = true;
					}
					$scope.onSelectPiPack = () => {
						$scope.selected_package.pi_package.pack = data.result.data.package_pi.filter((data) => data[0] === parseInt($scope.selected_package.pi_package.id))[0];
						$scope.checkbox.pi = true;
					}
					if(data.result.data.package_pi) {
						//filtering the required package that has to be displayed on main page
						$scope.package.pi_package = data.result.data.package_pi[0];
						//initializing selected package in the order details form
						$scope.onClickPiCheckbox();
					}
					if(data.result.data.book_details) {
						//filtering the required package that has to be displayed on main page
						$scope.book_details = data.result.data.book_details[0];
						//initializing selected package in the order details form
						$scope.onClickBookCheckbox();
						$timeout(()=>{
							let bookRating = ((url_param.exam_id / 10 ** url_param.exam_id.toString().length) + 4.5).toFixed(1);
							bookRating = bookRating > 4.9 ? 4.9 : bookRating;
							bookRating = bookRating < 4.6 ? 4.6 : bookRating; 
							$('.flipkart-stars-active').css("width", `${bookRating * 20}%`);
							$('.amazon-stars-active').css("width", `${bookRating * 20}%`);
							//Book rating between 4.6 to 4.9
							$('.flipkart-rating-number').html(bookRating);
							$('.amazon-rating-number').html(bookRating);
						}, 100);
					}
					if ($scope.book_details !== null) {
						$scope.book_img_url = `${book_img_domain}/${JSON.parse($scope.book_details[3]).cover_page_minified_image_path}`;
					}
					$scope.l2_name = data.result.data.l2_name;
					getVernacularTextContent(getLanguageCode());
                }
            });
        }
				
		// This section provides the count-down clock
		$scope.closing_date = url_all_params.get('closing_date');
		let countDownDate = null;
		let presentDate = new Date().getTime();
		let cookies = $.cookie();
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
			$.cookie('countDownDate', countDownDate);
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
			$.cookie('countDownDate', countDownDate);
		}
		if(remaining_offer_days <= 0) {
			$("#display_days").css('display', 'none');
			$(".offer_time_remains_cover").css('width', '50%');
		}

		let offer_time = $interval(function() {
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
				$interval.cancel(offer_time);
				$('.close-offer-section').trigger('click');
				remaining_offer_days = 0;
				remaining_offer_hours = 0;
				remaining_offer_minutes = 0;
				remaining_offer_seconds = 0;
				// Delete cookie for closing_date
				$.cookie("countDownDate", null, { path: '/' });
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
			$.cookie('fomoCountDownDate', fomoCountDownDate);
		}
		
		let fomoDateDiff = fomoCountDownDate - presentDate;
		if (fomoDateDiff <= 0) {
			fomoCountDownDate = presentDate + 2700000;
			$.cookie('fomoCountDownDate', fomoCountDownDate);
		}
		let remaining_fomo_offer_minutes = Math.floor((fomoDateDiff % (1000 * 60 * 60)) / (1000 * 60));
		let remaining_fomo_offer_seconds = Math.floor((fomoDateDiff % (1000 * 60)) / 1000);

		let fomo_offer_time = $interval(function() {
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
				$('.close-offer-section').trigger('click');
				$interval.cancel(fomo_offer_time);
				remaining_fomo_offer_minutes = 0;
				remaining_fomo_offer_seconds = 0;
				$.cookie("fomoCountDownDate", null, { path: '/' });
			}
			remaining_fomo_offer_minutes = remaining_fomo_offer_minutes <= 9 ? `0${remaining_fomo_offer_minutes}` : remaining_fomo_offer_minutes;
			remaining_fomo_offer_seconds = remaining_fomo_offer_seconds <= 9 ? `0${remaining_fomo_offer_seconds}` : remaining_fomo_offer_seconds;
			$(".remaining_fomo_offer_minutes").html(remaining_fomo_offer_minutes);
			$(".remaining_fomo_offer_seconds").html(remaining_fomo_offer_seconds);
		}, 1000);

		//To quote the random user count but always greater than 16
		$scope.randomUserCount = generateRandomNumberInRange(16, 26);
		//Live Sessions Count should be between 3 to 8
		$scope.mockSessionsCount = generateRandomNumberInRange(3,8);
		//Random Mock Interviewws conducted from 350 to 970
		$scope.mockInterviewsConducted = Math.floor(url_param.exam_id / (10* url_param.exam_id.toString().length)) + 350;
		//Dynamic User names while user is active on the page_data
		$scope.dynamicName = nameArray[generateRandomNumberInRange(0,nameArray.length - 1)];
		//Dynamic number of minutes before the user has subscribed the package
		$scope.purchasedTimeMascot = generateRandomNumberInRange(10, 15);

		$scope.userlocation = "";
		let locationBasedMessage = async () => {
			let query_parameters = {};
			query_parameters['format'] = 'json';
			let fieldParams = {};
			fieldParams['fields'] = 'country,region,regionName,city,zip';
			try {
				await $http({ method:'GET', url: `http://ip-api.com/json/`, params: fieldParams}).then((response) => {
					$scope.userlocation = response.data.city;
				});
			} catch (error) {
				return error;				
			}	
		}
		locationBasedMessage();

		$scope.countTest = (data) => {
			let sectionalTestData = data.filter(test => test[3] === "Sectional Test");
			sectionalTestData.forEach((value, _) => {
				$scope.testCategory.sectionalTest.test += value[1];
				$scope.testCategory.sectionalTest.question += value[2];
			});
			let mockTestData = data.filter(test => test[3] === "Mock Test");
			mockTestData.forEach((value, _) => {
				$scope.testCategory.mockTest.test += value[1];
				$scope.testCategory.mockTest.question += value[2];
			});
			let advancedTestData = data.filter(test => (test[3] !== "Mock Test" && test[3] !== "Sectional Test"));
			advancedTestData.forEach((value, _) => {
				$scope.testCategory.advancedTest.test += value[1];
				$scope.testCategory.advancedTest.question += value[2];
			});
			$scope.currentAffairsData = data.filter(test => test[3] === "Current Affairs").length > 0;
		}

		$scope.onClickTestCheckbox = () => {
			if(!$scope.checkbox.test) {
				$scope.selected_package.ts_package.id = null;
				$scope.selected_package.ts_package.pack = null;
			} else {
				$scope.selected_package.ts_package.id = $scope.package.ts_package[5];
				$scope.selected_package.ts_package.pack = $scope.package.ts_package;
			}
			$scope.checkTotalPrice();
		};
		$scope.onClickBookCheckbox = () => {
			if(!$scope.checkbox.book) {
				$scope.selected_package.book.id = null;
				$scope.selected_package.book.pack = null;
			} else {
				$scope.selected_package.book.id = $scope.book_details[0];
				$scope.selected_package.book.pack = $scope.book_details;
			}
			$scope.checkTotalPrice();
		};
		$scope.onClickPiCheckbox = () => {
			if(!$scope.checkbox.pi) {
				$scope.selected_package.pi_package.id = null;
				$scope.selected_package.pi_package.pack = null;
			} else {
				$scope.selected_package.pi_package.id = $scope.package.pi_package[0];
				$scope.selected_package.pi_package.pack = $scope.package.pi_package;
			}
			$scope.checkTotalPrice();
		};

		if($scope.book_details !== null) {
			$scope.book_img_url = `${book_img_domain}/${JSON.parse($scope.book_details[3]).cover_page_minified_image_path}`;
		}

		$('.close-offer-section').click( _ => {
			$('.offer-section').css('display', 'none');
		});

		$('.open-coupon-popover').click((event) => {
			event.preventDefault();
			enableCouponField();
			$('.apply-coupon-popover').css('display', 'flex');
			$('body').css('overflow', 'hidden');
			$('.top-container').css('background-color','rgb(0,0,0,0.5)');
			$(document).keyup(function(e) {
				if (e.key === "Escape") {closeCouponPopover();}
		   	});
			$('.remove-coupon-popover').click(() => {
				closeCouponPopover();
			});
		});
		let timer = null;
		let closeCouponPopover = () => {
			$('.apply-coupon-popover').css('display', 'none');
			$('body').css('overflow', 'visible');
			if(timer !== null){
				$timeout.cancel(timer);
			}
		}

		$('.checkout-button').click((event) => {
			event.preventDefault();
			$('.main-container').css('display', 'none');
			$('.payment-container').css('display', 'flex');
			$('.navbar').attr('style', 'display: none !important');
			window.history.pushState({urlPath:'/checkout'}, 'Checkout', '/checkout');
			$scope.dynamicName = nameArray[generateRandomNumberInRange(0,nameArray.length - 1)];
		});

		$(window).on('popstate',(event) => {
			$('.main-container').css('display', 'block');
			$('.payment-container').css('display', 'none');
			$('.navbar').attr('style', 'display: static');
			$('.payment-menu-2').addClass('inactive-choice');
			$('.payment-menu-2').removeClass('active-choice');
			$('.payment-menu-1').addClass('active-choice');
			$('.payment-menu-1').removeClass('inactive-choice');
		});
		
		const disableCouponField = () => {
			$("#coupon-text-input").prop('disabled', true);
			$("#coupon_button").prop('disabled', true);
			$('#invalid_coupon').text('');
		}
		const enableCouponField = () => {
			$('#coupon-text-input').val('');
			$("#coupon-text-input").prop('disabled', false);
			$("#coupon_button").prop('disabled', false);
			$('#invalid_coupon').text('');
			if($scope.coupon_code !== null) {
				$('#coupon-text-input').val($scope.coupon_code);
			}
		}
		$('#coupon-button').click((event) => {
			let couponText = $('#coupon-text-input').val();
			$scope.applyCoupon(couponText);
			$scope.coupon_discount = 0;
		});
		
		$scope.applyCoupon = (coupon_code) => {
			$('#coupon-text-input').val(coupon_code);
			$scope.coupon_code = null;
			$scope.coupon_discount = 0;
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
					timer = $timeout(closeCouponPopover, 500);
					$('.open-coupon-popover').html(' Coupon Applied. Apply another?');
					$scope.checkTotalPrice();
					$('#coupon-text-input').val($scope.coupon_code);
				}
				else {
					$scope.coupon_loading = false;
					enableCouponField();
					$('#invalid_coupon').text('Invalid Coupon');
					$('.open-coupon-popover').html(' Have a coupon code?');
				}	
			},
	        function(error) {
				$scope.coupon_loading = false;
				console.log("Something went wrong! Please try again later!", error);
			});
			$scope.coupon_code = coupon_code;
		};

		$scope.checkTotalPrice = () => {
			let totalDisplayPrice = 0;
			if($scope.selected_package.ts_package.id !== null) {
				totalDisplayPrice += $scope.selected_package.ts_package.pack[2];
			}
			if($scope.selected_package.book.id !== null) {
				totalDisplayPrice += $scope.selected_package.book.pack[2];
			}
			if($scope.selected_package.pi_package.id !== null) {
				totalDisplayPrice += $scope.selected_package.pi_package.pack[2];
			}
			if ($scope.coupon_discount && totalDisplayPrice>0) {
				totalDisplayPrice -= $scope.coupon_discount;			
			}
			return totalDisplayPrice;
		};

		$scope.authenticateUser = () => {
			let formData = new FormData();
			let name = $('#name').val();
			let phone_no = $('#phone-number').val();
			let timer;
			formData.append('name', name);
			formData.append('phone', phone_no);
			let req = {
				method: 'POST',
				url: '/api/v1/auth/otp_login_signup?action=without_otp',
				data: formData,
				headers: { 'Content-Type': undefined},
				transformRequest: angular.identity
			};

			$http(req).then(function (response) {
				if (response.data.status) {
					$scope.razorpay_st1();
					$('.alert').html("Proceeding to Payment");
					$('.payment-menu-1').addClass('inactive-choice');
					$('.payment-menu-1').removeClass('active-choice');
					$('.payment-menu-2').addClass('active-choice');
					$('.payment-menu-2').removeClass('inactive-choice');
				} else {
					$('.alert').html(response.data.msg).css('color', '#57bd69');
				}
			},
	        function(error) {
				console.log("Something went wrong! Please try again later!", error);
			});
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


		$scope.razorpay_st1 = () => {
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
						location.href = `/payment/success?exam_id=${url_param.exam_id}&q=` + response.data.result.data.uri;
					}
				} else {
					$scope.payment_loading = false;
				}
			},
			function (error) {
				$scope.payment_loading = false;
			});
		};

		const getVernacularTextContent = (lang_code) => {
            let json_file_path= 'static/json/final_static_text_json/campaign_page_'+lang_code+'.json'
            $http.get(json_file_path).then(function Success(response) {
				$scope.vernacularStaticTextContent = response.data;
				$timeout(() => {
					$('.testimonial-slide-list').not('.slick-initialized').slick({
						dots: true,
						arrows: false,
						adaptiveHeight: true,
						speed: 300,
						slidesToShow: 2,
						slidesToScroll: 1,
						autoplay: true,
						autoplaySpeed: 2000,
						responsive: [
							{
								breakpoint: 768,
								settings: {
								slidesToShow: 1,
								slidesToScroll: 1,
								dots: true
								}
							}
						]
					});
				}, 1000);
			},
            function Error(response) {
                if (response.status == 404) {
                    getVernacularTextContent("1")
                }
			});
		}
		const getLanguageCode = () => {
			let languageCode = $.cookie("lang");
			$scope.language.selection = languageCode;
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode;
		};
    }]);
})(angular);