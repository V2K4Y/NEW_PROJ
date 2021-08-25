let app = angular.module('TestSeries', []);
(function () {
    app.controller('CampaignLandingPageController', ['$scope', '$http', '$interval', '$timeout', function ($scope, $http, $interval, $timeout) {
        $scope.language = {'selection': 1 };
		$scope.rating = 0;
		let testimonialSelection = [];
		let testimonialName = 'testimonial_data';
		$scope.testimonial = [];
        $scope.changeLang = function (){
			setCookie('lang', $scope.language.selection);
            location.reload();
            getVernacularTextContent($scope.language.selection);
        };
		let exitIntentCouponCode = 'LEARN30';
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
			let popUpTime = 15000;
			$interval(() => {
				let idleInterval = $timeout(() => {
					$('.mascot-small-window').css('display', 'block');
				}, popUpTime-3000);
				$('.mascot-small-window').css('display', 'none');
				$scope.dynamicName = nameArray[generateRandomNumberInRange(0,nameArray.length - 1)];
				$scope.purchasedTimeMascot = generateRandomNumberInRange(10, 15);
			}, popUpTime);
		}
		set_timer();
		//To quote the random user count but always greater than 16
		const nameArray = ['Aravinda', 'Jitender', 'Sanjeet', 'Shripati', 'Sangeeta', 'Radharani', 'Anuja', 'Dhruva', 'Damodara', 'Leela', 'Shiva', 'Sunitha', 'Suresh', 'Dipali', 'Rajendra', 'Variya', 'Swarna', 'Gita', 'Shanmouga', 'Ilanila', 'Perumal', 'Surendra', 'Neela', 'Ritika', 'Upasana', 'Vasuda', 'Parvati', 'Dhananjay', 'Brijesh', 'Gobind', 'Aseem', 'Naouman', 'Jyoti', 'Karna', 'Partha'];
		const generateRandomNumberInRange = (start=0, end=0) => {
			let randNum = Math.floor((Math.random() * (end - start)) + start);
			return randNum;
		};
		$scope.finalBundleData = [];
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
			CUSTOM_MOENGAGE_NAMESPACE.selection_rating = {'selection': $scope.total_selections, 'rating': $scope.rating}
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
						$scope.L2_data = JSON.parse(data.result.data.package_ts[0][1]).descendents;
						$scope.test_series_data = data.result.data.l3_data;
						$scope.countTest($scope.test_series_data);
						$scope.total_tests = 0;
						$scope.test_series_data.forEach(function (tests) {
							$scope.total_tests += tests[1]
						});
						testimonialSelection.push('test');
						//initializing selected package in the order details form
						$scope.onClickTestCheckbox();
					}
					$scope.onSelectTsPack = () => {
						$scope.selected_package.ts_package.pack = data.result.data.package_ts.filter((data) => data[5] === parseInt($scope.selected_package.ts_package.id))[0];
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
						$scope.checkbox.test = true;
					}
					$scope.onSelectBook = () => {
						$scope.selected_package.book.pack = data.result.data.book_details.filter((data) => data[0] === parseInt($scope.selected_package.book.id))[0];
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
						$scope.checkbox.book = true;
					}
					$scope.onSelectPiPack = () => {
						$scope.selected_package.pi_package.pack = data.result.data.package_pi.filter((data) => data[0] === parseInt($scope.selected_package.pi_package.id))[0];
						CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
						$scope.checkbox.pi = true;
					}
					if(data.result.data.package_pi) {
						//filtering the required package that has to be displayed on main page
						$scope.package.pi_package = data.result.data.package_pi[0];
						testimonialSelection.push('pi');
						//initializing selected package in the order details form
						$scope.onClickPiCheckbox();
					}
					if(data.result.data.book_details) {
						//filtering the required package that has to be displayed on main page
						$scope.book_details = data.result.data.book_details[0];
						testimonialSelection.push('book');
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
					// Trigger user visit moengage event after all package data update
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserVisit();
					getVernacularTextContent(getLanguageCode());
					getTestimonialScript();
					Object.entries($scope.L2_data).map((value, key) => {
						Object.keys(value[1]).forEach((item, index) => $scope.finalBundleData.push(item));
					});
                }
            });
        }

		const getTestimonialScript = () => {
			if(testimonialSelection.indexOf('test')>=0)
			{
				testimonialName+='_test';
				if(testimonialSelection.indexOf('book')>=0){
					testimonialName+='_book';
				}
				if(testimonialSelection.indexOf('pi')>=0){
					testimonialName+='_pi';
				}
			}
		};
				
		$('.bundle-left-scroll').click((event) => {
			$('#scroll-container')[0].scrollBy(-100, 0);
		});
		$('.bundle-right-scroll').click((event) => {
			$('#scroll-container')[0].scrollBy(100, 0);
		});
		// This section provides the count-down clock
		$scope.closing_date = url_all_params.get('closing_date');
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
			setCookie('countDownDate', countDownDate);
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
			setCookie('countDownDate', countDownDate);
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
				$('.offer-section').css('display', 'none');
				remaining_offer_days = 0;
				remaining_offer_hours = 0;
				remaining_offer_minutes = 0;
				remaining_offer_seconds = 0;
				// Delete cookie for closing_date
				setCookie('countDownDate', undefined, true);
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
			setCookie('fomoCountDownDate', fomoCountDownDate);
		}
		
		let fomoDateDiff = fomoCountDownDate - presentDate;
		if (fomoDateDiff <= 0) {
			fomoCountDownDate = presentDate + 2700000;
			setCookie('fomoCountDownDate', fomoCountDownDate);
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
				$interval.cancel(fomo_offer_time);
				$('.offer-section').css('display', 'none');
				remaining_fomo_offer_minutes = 0;
				remaining_fomo_offer_seconds = 0;
				setCookie('fomoCountDownDate', undefined, true);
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
		};

		function setCookie (c_name, value, expires = false) {
			if(expires) {
				document.cookie =  `${c_name}=${value}; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
			} else {
				document.cookie =  `${c_name}=${value};path=/`;
			}
		}

		//To quote the random user count but always greater than 16
		$scope.randomUserCount = generateRandomNumberInRange(16, 26);
		//Live Sessions Count should be between 3 to 8
		$scope.mockSessionsCount = "0" + generateRandomNumberInRange(3,8);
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
				await $http({ method:'GET', url: `https://ip-api.com/json/`, params: fieldParams}).then((response) => {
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
			CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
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
			CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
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
			CUSTOM_MOENGAGE_NAMESPACE.moengagePackageOnChange($scope.coupon_code);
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
			CUSTOM_MOENGAGE_NAMESPACE.moengageAddToCart($scope.coupon_code);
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

		//Showing pop-up user intent to exit or waiting for 45s in mobile view
		$(document).on('mouseleave', leaveFromTop);

		function leaveFromTop(e){
			if( e.clientY < 0 && window.location.pathname === "/newb2c" ) // less than 60px is close enough to the top
				showExitPopUp();
		}

		let idleTime = 0, idleInterval="";
		$(document).ready(() => {
			if(isMobile()) {
				const timerIncrement = () => {
					idleTime++;
					if(idleTime >= 20) {
						showExitPopUp();
					}
				}
				idleInterval = $interval(timerIncrement, 1000);
				$(this).mousemove( (e) => {
					idleTime = 0;
				});
			}
		});
		const showExitPopUp = () => {
			$('.user-persuasion-container').css('display', 'flex');
			$interval.cancel(idleInterval);
		}
		$scope.exitScreenClick = (event) => {
			$scope.applyCoupon(exitIntentCouponCode);
			let name = $('#name-pop').val();
			let phone = $('#phone-number-pop').val();
			let email = $('#email-pop').val();
			$scope.authenticateUser(name, phone, email);
		}
		$scope.unlockCheckoutButton = (event) => {
			let name = $('#name').val();
			let phone = $('#phone-number').val();
			$scope.authenticateUser(name, phone);
		}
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

		$scope.authenticateUser = (name, phone, email='') => {
			let formData = new FormData();
			formData.append('name', name);
			formData.append('phone', phone);
			if(email !== '') formData.append('email', email);
			let req = {
				method: 'POST',
				url: '/api/v1/auth/otp_login_signup?action=without_otp',
				data: formData,
				headers: { 'Content-Type': undefined},
				transformRequest: angular.identity
			};

			$http(req).then(function (response) {
				if (response.data.status) {
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='without_otp', error_msg=null, auth_type="login");
					$scope.razorpay_st1();
					$('.alert').html("Proceeding to Payment");
					$('.payment-menu-1').addClass('inactive-choice');
					$('.payment-menu-1').removeClass('active-choice');
					$('.payment-menu-2').addClass('active-choice');
					$('.payment-menu-2').removeClass('inactive-choice');
				} else {
					CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='otp', error_msg=response.data.msg, auth_type="login");
					$('.alert').html(response.data.msg).css('color', '#57bd69');
				}
			},
	        function(error) {
				console.log("Something went wrong! Please try again later!", error);
				CUSTOM_MOENGAGE_NAMESPACE.moengageUserLoginSignup(source='otp', error_msg=error, auth_type="login");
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
			},
			function (error) {
				CUSTOM_MOENGAGE_NAMESPACE.moengagePaymentComplete(error, $scope.coupon_code);
				$scope.payment_loading = false;
			});
		};
		$scope.testimonialFullTextArray = [];
		const getVernacularTextContent = (lang_code) => {
            let json_file_path= 'static/json/final_static_text_json/campaign_page_'+lang_code+'.json'
            $http.get(json_file_path).then(function Success(response) {
				$scope.vernacularStaticTextContent = response.data;
				$scope.testimonialArray = response.data[testimonialName];
				//Calculating the full text required to display in the testimonials
				if (testimonialName === 'testimonial_data_test') {
					$scope.testimonialFullTextArray[0] = $scope.testimonialArray[0][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][1] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][2] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][3];
					$scope.testimonialFullTextArray[1] = $scope.l2_name + ' ' + $scope.testimonialArray[1][0];
					$scope.testimonialFullTextArray[2] = $scope.testimonialArray[2][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[2][1];
					$scope.testimonialFullTextArray[3] = $scope.testimonialArray[3][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[3][1];
				}
				else if (testimonialName === 'testimonial_data_test_book') {
					$scope.testimonialFullTextArray[0] = $scope.testimonialArray[0][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][1] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][2];
					$scope.testimonialFullTextArray[1] = $scope.testimonialArray[1][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[1][1];
					$scope.testimonialFullTextArray[2] = $scope.l2_name + ' ' + $scope.testimonialArray[2][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[2][1] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[2][2];
					$scope.testimonialFullTextArray[3] = $scope.testimonialArray[3][0];
				}
				else if (testimonialName === 'testimonial_data_test_pi') {
					$scope.testimonialFullTextArray[0] = $scope.testimonialArray[0][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][1] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][2];
					$scope.testimonialFullTextArray[1] = $scope.testimonialArray[1][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[1][1];
					$scope.testimonialFullTextArray[2] = $scope.testimonialArray[2][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[2][1];
					$scope.testimonialFullTextArray[3] = $scope.testimonialArray[3][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[3][1];
				}
				else if (testimonialName === 'testimonial_data_test_book_pi') {
					$scope.testimonialFullTextArray[0] = $scope.testimonialArray[0][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][1] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[0][2];
					$scope.testimonialFullTextArray[1] = $scope.testimonialArray[1][0];
					$scope.testimonialFullTextArray[2] = $scope.testimonialArray[2][0] + ' ' + $scope.l2_name + ' ' + $scope.testimonialArray[2][1];
					$scope.testimonialFullTextArray[3] = $scope.testimonialArray[3][0];
				}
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
			let languageCode = getCookies().lang;
			$scope.language.selection = languageCode;
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode;
		};

		let mi_pack_name = "Mock Interviews";
		function getLanguageName() {
			return getCookies().lang === 1 ? "English" : "Hindi";
		}
		function isMobile() {
			let check = false;
			// For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
			(function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
			return check;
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
		getSelectedPackageName();
		CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction = function(is_success=true) {
			// Prepare Ds to send for moengage attributes
            return {
				'type': is_success ? "success" : "failed",
				'custom_platform': isMobile() ? "mweb" : "web",
				'utm_source': url_param.utm_source,
				'error_msg': null,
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
				'book_name': $scope.selected_package.book.pack ? $scope.selected_package.book.pack[1] : null,
                'amount': $scope.checkTotalPrice(),
				'package_name': getSelectedPackageName()
            }
		}
    }]);
})(angular);