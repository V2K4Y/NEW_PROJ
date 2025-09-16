(function(){
	TestSeries.config(['$locationProvider',function($locationProvider) {
        $locationProvider.html5Mode(true);
	}]);
	// Filter to show the package price per month
	TestSeries.filter('packagePrice',['$rootScope', function($rootScope) {
		return function(pack_price, duration, month_string=true) {
			if (!pack_price) return '';
			let pack_price_with_currency = Math.round(parseFloat(pack_price) / Math.round((parseInt(duration)/30)));
			return month_string ? `${pack_price_with_currency}/${$rootScope.vernacularStaticTextContent['order_summary_text'][12]}` : pack_price_with_currency;
		};
	}]);
	TestSeries.filter('calMonths',['$rootScope', function($rootScope) {
		return function(days, month_string=true) {
			if (!days) return '';
			let months = parseInt(parseInt(days)/30);
			return month_string ? `x ${months}` : `${$rootScope.vernacularStaticTextContent['order_summary_text'][0]}: ${months} ${months > 1 ? $rootScope.vernacularStaticTextContent['order_summary_text'][13] : $rootScope.vernacularStaticTextContent['order_summary_text'][12]}`;
		};
	}]);
	TestSeries.controller('paymentCtrl', ['$scope', '$sce', '$http', '$rootScope', '$interval', '$timeout', '$location', '$window', function($scope, $sce, $http, $rootScope, $interval, $timeout, $location, $window){
		// We are using a convention of taking package values as null when they are not available. After fetching the packages, those which are not available will be equated to null.
		$('body').on('client_features_status_created', function() {
			$scope.currency_symbol = getCurrencySymbol();
		});
		$scope.package = {
			ts_package: null,
			book_package: null,
			pi_package: null,
			erpsf_package: null
		};
		$scope.totalPrice = 0;
		$scope.couponApplied = false;
		$scope.couponResponse = {};
		$scope.couponID = null;
		$scope.coupon_code = null;
		$scope.couponLoading = false;
		$scope.couponError = "";
		$scope.loggedin = false;
		$scope.loginMSG = "";
		$scope.signup_process = 0;
		var UNI_phone_no = "";
		$scope.resendTime = 60;
		$scope.resendMSG = "";
		$scope.verifyMSG = "";
		$scope.signupERROR = "";
		$scope.payment_data = {};
		$scope.allSTATES = [];
		$scope.offlineTXNID = "";
		$scope.user_data = {};
		$scope.productDescription = "";
		$scope.productDescriptionText = "";
		$scope.productDescriptionMobile = "";
		$scope.togglePass = false;
		$scope.globalPassword = "";
		$scope.invalidPhoneNo = false;
		$scope.add_new_phone_no_steps = 1;
		$scope.add_new_phone_no_ongoing = false;
		$scope.add_phone_no_error = null;
		$scope.resend_otp_time = 60;
		$scope.default_currency_symbol = '₹';
		$rootScope.vernacularStaticTextContent = null;
		$scope.paypal_script_loaded = false;
		$scope.paypal_order_id = null;
		$scope.ios_final_amount_delta = $scope.ios_final_amount_delta_before_coupon_discount = 0;
		$scope.wl_name_brand = $('#wl_name_brand').val();
		$scope.is_stripe = false;
		$scope.disable_phone_submit_button = true;
		$scope.shippingDetails = {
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
		$scope.billingDetails = {
			name: "",
			address: "",
			city: "",
			state: "",
			pincode: "",
			country: null
		};
		$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
		$scope.is_shipping_details_form_required = false;
		$scope.toTrustedHTML = function(html) {
			return $sce.trustAsHtml(html);
		};
		// When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
		function getCookie(key) {
			let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
			return keyValue ? keyValue[2].replace(/"/g, '') : null;
		}
		$scope.cookie_for_iPhone = getCookie("pextn");
		// Get app opened by apple user or not from local storage. If key is not found, then we assume it to be opened by normal user
		const is_app_opened_by_apple_user = localStorage.getItem("is_app_opened_by_apple_user");
		$scope.is_app_opened_by_apple_user = is_app_opened_by_apple_user !== null ? is_app_opened_by_apple_user : false;
		// If value is 2 then that means it's opened in iOS mWeb, so set the value to false so that UI will be same as mWeb
		if ($scope.cookie_for_iPhone === '2') {
			$scope.cookie_for_iPhone = false;
		}
		$('body').on('language_set', function() {
			$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
            getVernacularTextContent(getLanguageCode());
        });
		$scope.load = function () {
			$scope.currency_symbol = getCurrencySymbol();
			$scope.setCountryCode();
			getVernacularTextContent(getLanguageCode())
			// paypal.Buttons({
			// 	createOrder: paypalCreateOrder,
			// 	onApprove: paypalDoPayment
			// }).render('#paypal-button-container');
			if(getCookie('eg_user')) {
				$scope.loggedin = true;
			}
			get_product_details();
			var gtagFired = false;
			$interval(function () {
				var hiddenFieldForLogin = $("#hiddenFieldForLogin").val();
				if (hiddenFieldForLogin == 1) {
					$scope.loggedin = true;
				}
				if($scope.loggedin && !gtagFired && location.host == 'testseries.oswalpublishers.com') {
					gtag('event', 'Logged In', {
						'send_to': 'UA-107318607-1',
						'event_category': 'Logged In',
						'event_action': 'Added to cart'
					});
					gtagFired = true;
				}
			},1000);
			if ((!$scope.loggedin && $scope.cookie_for_iPhone !== null) || ($scope.is_app_opened_by_apple_user && localStorage.getItem('is_guest_login_for_apple'))) {
				// Ask user whether to login before purchase or not only if argument 'open_login_modal' and 'proceed_purchase_without_login' are false.
				// Need to check 'proceed_purchase_without_login' argument as control came here when key 'is_guest_login_for_apple' is present in local storage also, so that it will not ask again for login or guest purchase again. 
				if ($scope.is_app_opened_by_apple_user && getUrlArgument('open_login_modal') === 'false' && getUrlArgument('proceed_purchase_without_login') === 'false' ) {
					let msg_parent = {
						'if_action': 'ask_user_for_login_or_proceed_as_guest',
					}
					parent.postMessage(msg_parent, "*");
					return;
				}
				if (!$scope.cookie_for_iPhone || !$scope.is_app_opened_by_apple_user || getUrlArgument('open_login_modal') === 'true') {
					// Control came here only if iOS app is live, opened in mWeb, and url argument 'open_login_modal' is true.
					// If user is not logged in, then it will redirect the user to the login page and once login then will open the cart page.
					let url = `${window.location.origin}/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
					window.location.href = url;
				}
			} else {
				$scope.get_user_data();
			}
			getAllStates();	
			// Add event listener for paypal script ready
			$('body').on('paypal_script_ready', function (event) {
				$scope.createPaypalButton();
			});
			// In case of iOS, we need to add event listener to listen to events coming from inapp purchase flow
			if ($scope.cookie_for_iPhone !== null) {
				window.addEventListener('message', function (e) {
					// Send the same event back to ReactJS. Unfortunately we had to write things this way in order to get control back inside ReactJS from Javascript.
					if (e.data.if_action === 'apple_pay_purchase_status') {
						// Update parent about payment status
						let msg_parent = {
							'if_action': e.data.if_action,
							'if_data': e.data.if_data
						}
						parent.postMessage(msg_parent, "*");
					}
				});
			}
		};
		const urlParams = new URLSearchParams(window.location.search);
		const exam_id = urlParams.get('id');
		const ts_pack_id = urlParams.get('ts_pack_id');
		const book_pack_id = urlParams.get('book_pack_id');
		const pi_pack_id = urlParams.get('pi_pack_id');
		const ebco_id = urlParams.get('ebco_id');
		const vdco_id = urlParams.get('vdco_id');
		const lcco_id = urlParams.get('lcco_id');
		const erpsf_id = urlParams.get('erpsf_id');
		let ts_pack_price = 0;
		let book_pack_price = 0;
		let pi_pack_price = 0;
		let ebco_pack_price = 0;
		let vdco_pack_price = 0;
		let lcco_pack_price = 0;
		let erpsf_price = 0;
		let final_package_name = '';
		let no_of_items = 0;
		if(book_pack_id === null) {
			$scope.is_shipping_details_form_required = true;
		}
		let payment_details = {};
		$scope.is_v2_url = location.pathname.split('/')[3] === '0';
		$scope.toggleTsDetails = function () {
			$(".tsPay_profSetOpenNext").slideToggle();
			$('.DBArrow').toggleClass('fa fa-angle-down fa fa-angle-up');
		}
		$scope.check_source_homepage = getUrlArgument("source") === 'homepage_banner';
		const l2_id = new URL(window.location.href).searchParams.get('l2_id');
		let l2_page_url = `/tests/${l2_id}/id?pextn=1&old_mweb_page=1&show_packages=1`
		$scope.backToL2Page = function () {
			let msg_parent = {
				'if_action': 'open_l2_page'
			}
			parent.postMessage(msg_parent, "*");
			location.href = l2_page_url;
		}

		let get_product_details = function () {
			let query_parameters = {};
			$scope.package.book_package = null;
			$scope.package.pi_package = null;
			$scope.package.erpsf_package = null;
			if($scope.is_v2_url) {
				if(ts_pack_id !== null) {
					query_parameters['ts_pack_id'] = ts_pack_id;
				}
				if(book_pack_id !== null) {
					query_parameters['book_id'] = book_pack_id;
				}
				if(pi_pack_id !== null) {
					query_parameters['pi_pack_id'] = pi_pack_id;
				}
				if(ebco_id !== null) {
					query_parameters['ebco_id'] = ebco_id;
				}
				if(vdco_id !== null) {
					query_parameters['vdco_id'] = vdco_id;
				}
				if(lcco_id !== null) {
					query_parameters['lcco_id'] = lcco_id;
				}
				if(erpsf_id !== null) {
					query_parameters['erpsf_id'] = erpsf_id;
				}
				url = "/api/v2" + location.pathname;
			} else {
				url = '/api/v1' + location.pathname;
				$scope.package.book_package = null;
				$scope.package.pi_package = null;
				$scope.package.ebco_package = null;
				$scope.package.vdco_package = null;
				$scope.package.lcco_package = null;
				$scope.package.erpsf_package = null;
			}
			$http({method:'GET', url: url, headers:{'Content-Type':'application/json'}, params: query_parameters}).then(function(response) {
				if (response.data.status) {
					if($scope.is_v2_url) {
						const { package_ts, book_details, package_pi, live_class_course_details, video_course_details, ebook_course_details, erpsf_package, payment_gateway_data, ios_final_amount_delta } = response.data.result.data;
						$scope.package.ts_package = package_ts;
						$scope.package.book_package = book_details;
						$scope.package.pi_package = package_pi;
						$scope.package.ebco_package = ebook_course_details;
						$scope.package.vdco_package = video_course_details;
						$scope.package.lcco_package = live_class_course_details;
						$scope.package.erpsf_package = erpsf_package;
						$scope.payment_gateway_data = payment_gateway_data;
						// Update "$scope.ios_final_amount_delta" global variable in case we receive a value from API
						if (ios_final_amount_delta) {
							$scope.ios_final_amount_delta = ios_final_amount_delta;
						}
						$scope.payment_gateway_data_true_count = Object.values($scope.payment_gateway_data).filter(value => value === true).length;
						let isPackAvailable = function(pack) {
							if(pack === undefined || pack === '' || pack === null || pack.length === 0) {
								return false;
							}
							return true;
						}
						if(isPackAvailable(package_ts)) {
							ts_pack_price = $scope.package.ts_package[2];
						} else {
							$scope.package.ts_package = null;
						}
						if(isPackAvailable(book_details)) {
							book_pack_price = $scope.package.book_package[2];
						} else {
							$scope.package.book_package = null;
						}
						if(isPackAvailable(package_pi)) {
							pi_pack_price = $scope.package.pi_package[2];
						} else {
							$scope.package.pi_package = null;
						}
						if(isPackAvailable(ebook_course_details)) {
							ebco_pack_price = $scope.package.ebco_package[4];
						} else {
							$scope.package.ebco_package = null;
						}
						if(isPackAvailable(live_class_course_details)) {
							lcco_pack_price = $scope.package.lcco_package[5];
						} else {
							$scope.package.lcco_package = null;
						}
						if (isPackAvailable(erpsf_package)) {
							erpsf_price = $scope.package.erpsf_package[2];
						} else {
							$scope.package.erpsf_package = null;
						}
						if(isPackAvailable(video_course_details)) {
							vdco_pack_price = $scope.package.vdco_package[4];
						} else {
							$scope.package.vdco_package = null;
						}
						if ($scope.payment_gateway_data && $scope.payment_gateway_data.stripe) {
							$scope.is_stripe = true;
						}
					} else {
						$scope.package.ts_package = response.data.result.data;
						ts_pack_price =  response.data.result.data[2];
						if ($scope.package.ts_package && $scope.package.ts_package[6].stripe) {
							$scope.is_stripe = true;
						}
					}
					if ($scope.is_stripe) {
						$.get('/static/json/countries.json').then(function(resp) {
							if(resp) {
								$scope.all_countries = resp;
							} else {
								console.log("Something went wrong! Please try again later!!");
							}
						});
					}
					if ($('#wl_client_id').val() == 1) $scope.get_product_category_details();
					$rootScope.root_user_data = response.data.result.user;
					$scope.totalPrice = $scope.getTotalPackPrice() + $scope.ios_final_amount_delta;
					let final_package_name_parts = [];	// In this variable, we store the all those package names which were selected by the user.
					if($scope.package.ts_package !== null) {
						final_package_name_parts.push($scope.package.ts_package[0]);
						analyticsProductData = {
							'id': $scope.package.ts_package[5],
							'name': $scope.package.ts_package[0],
							'original_price' : $scope.package.ts_package[2],
							'price' : $scope.package.ts_package[2], // This price can change if coupon code is applied
							'brand': 'EG_Test series',
							'variant': $scope.package.ts_package[4],
							'position': 1, // It defines on which position does the product comes in when searched, and as the position is not measurable for this page setting the default position as 1
							'quantity': 1
						};
					    // Added product detail in a global variable for E-Commerce Analytics Tracking
						triggerECommerceTracking('view');
						triggerMoenageTracking('click_offer_package');
						$scope.refreshDESC($scope.package.ts_package[0], $scope.package.ts_package[1]);
						//if this package is purchased earlier by user and it is currently active
						if($scope.package.ts_package[7]){
							$("#error_modal").modal();
						}
				    
						// if coupon code presents in query string then call 'applyCoupon()'
						var couponQuery = $location.search();
						if (couponQuery.q) {
							$scope.applyCoupon(atob(couponQuery.q));
						}
						Moengage.add_user_attribute("last_exam_package_viewed_id", analyticsProductData['id']);
						Moengage.add_user_attribute("last_exam_package_viewed_name", analyticsProductData['name']);
						Moengage.add_user_attribute("last_exam_package_viewed_url", window.location.href);
					}
					if($scope.package.book_package !== null) {
						final_package_name_parts.push(`${$scope.package.book_package[1]} Book`);
					}
					if($scope.package.pi_package !== null) {
						final_package_name_parts.push('Personal Interview Pack');
					}
					if($scope.package.erpsf_package !== null) {
						final_package_name_parts.push('Fees');
					}
					
					no_of_items = final_package_name_parts.length;
					final_package_name = final_package_name_parts.join(', ');	// Here we concat all the selected package name
					fbq('track', 'AddToCart', {
						content_name: final_package_name,
						num_items: no_of_items,
						content_ids: [exam_id],
						content_type: no_of_items > 1 ? 'products' : 'product',
						value: ($scope.totalPrice * 100) / 118,		// Here we are calculating this because we want to send the total price after excluding the GST. 
						currency: 'INR'
					});
				
					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'cart_page_loaded'
						}
						parent.postMessage(msg_parent, "*");
					}
					removeBaseLoader();
				} else {
					console.log(response.data.msg);
					removeBaseLoader();
				}
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		};
		$scope.getTotalPackPrice = function () {
			return ts_pack_price + book_pack_price + pi_pack_price + lcco_pack_price + vdco_pack_price + erpsf_price + ebco_pack_price;
		}
		$scope.pack_discount = function (price, orig_price) {
			return Math.round(((orig_price-price)/orig_price)*100);
		};
		$scope.applyCoupon = function (couponCode) {
			let data = {};
			let url = "";
			if($scope.is_v2_url) {
				let ts_package_id = null;
				let book_id = null;
				let pi_package_id = null;
				let ebco_id = null;
				let lcco_id = null;
				let vdco_id = null;
				if($scope.package.book_package !== null) {
					book_id = $scope.package.book_package[0];
				}
				if($scope.package.pi_package !== null) {
					pi_package_id = $scope.package.pi_package[0];
				}
				if($scope.package.ts_package !== null) {
					ts_package_id = $scope.package.ts_package[5];
				}
				if($scope.package.ebco_package !== null) {
					ebco_id = $scope.package.ebco_package[0];
				}
				if($scope.package.lcco_package !== null) {
					lcco_id = $scope.package.lcco_package[0];
				}
				if($scope.package.vdco_package !== null) {
					vdco_id = $scope.package.vdco_package[0];
				}
				data = {
					'ts_package_id': ts_package_id,
					'book_id': book_id,
					'pi_package_id': pi_package_id,
					'ebco_id': ebco_id,
					'vdco_id': vdco_id,
					'lcco_id': lcco_id,
					'coupon': couponCode
				};
				url = '/api/v2/couponApplyAjax';
			} else {
				data = {
					'pack_id': $scope.package.ts_package[5],
					'coupon': couponCode
				};
				url = '/api/v1/couponApplyAjax';
			}
			$scope.couponLoading = true;
			$scope.couponError = "";
			let req = {
				method: 'POST',
				url: url,
				data: data,
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then(function (response) {
				if (response.data.status) {
					var data = response.data.result.data;
					$scope.couponResponse.status = true;
					$scope.couponResponse.discount = data.discount;
					if (data.ios_final_amount_delta) {
						// We are saving the original value in "ios_final_amount_delta_before_coupon_discount", so that if coupon is removed, we can restore back its value.
						$scope.ios_final_amount_delta_before_coupon_discount = $scope.ios_final_amount_delta;
						$scope.ios_final_amount_delta = data.ios_final_amount_delta;
					} 
					$scope.totalPrice = $scope.getTotalPackPrice() + $scope.ios_final_amount_delta - parseFloat(($scope.couponResponse.discount).toFixed(2));
					$scope.couponID = $scope.couponResponse.id;
					analyticsProductData['coupon'] = couponCode; // Adding coupon code on E-Commerce analytics data
					analyticsProductData['price'] = $scope.totalPrice;
					$scope.couponResponse.discount = parseFloat($scope.couponResponse.discount.toFixed(2));
				}
				else {
					$scope.couponResponse.status = false;
					$scope.couponError = response.data.msg;
				}
				$scope.coupon_code = couponCode;
				$scope.couponApplied = true;
				$scope.couponLoading = false;
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		};
		$scope.removeCoupon = function () {
			if($scope.package.ts_package === null) {
				return;
			}
			$scope.couponResponse = {};
			$scope.ios_final_amount_delta = $scope.ios_final_amount_delta_before_coupon_discount;
			$scope.totalPrice = $scope.getTotalPackPrice() + $scope.ios_final_amount_delta;
			$scope.couponApplied = false;
			$scope.coupon_code = null;
			$scope.couponID = null;
			$scope.couponError = "";
			analyticsProductData['coupon'] = ""; // removed coupon code
			analyticsProductData['price'] = ts_pack_price;
		};
		$scope.addCommaInPrice = function (price) {
			if(price === undefined){
				return;
			}
			if ($scope.currency_symbol === '₹') {
				return (price).toLocaleString('en-IN');
			} else {
				return (price).toLocaleString('en-US');
			}
		}
		$scope.login = function(username, password) {
			$scope.loginMSG = $rootScope.vernacularStaticTextContent['msg_text'][0];
			$(".login_signup_msg").css('border-color', 'lightgreen');
			$(".login_signup_msg").css('background-color', 'lightgreen');
			var f_data = {"username": username,"password": password};
			var req = {method:'POST',url:"/api/v1/auth/login",data:f_data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
			$http(req).then(function(response) {
				if(response.data.status) {
					if(response.data.result.data == 1) {
						$scope.loginMSG = $rootScope.vernacularStaticTextContent['msg_text'][1];
						$(".loginbtn").hide();
						$(".signupbtn").hide();
						$(".myaccountbtn").show();
						$scope.loggedin = true;
						location.reload();
					} else if(response.data.result.data == 3) {
						$scope.loginMSG = $rootScope.vernacularStaticTextContent['already_logged_in'];
						$(".login_signup_msg").css('border-color', 'lightsalmon');
						$(".login_signup_msg").css('background-color', 'lightsalmon');
					}
					else {
						$scope.loginMSG = $rootScope.vernacularStaticTextContent['msg_text'][2];
						$(".login_signup_msg").css('border-color', 'lightsalmon');
						$(".login_signup_msg").css('background-color', 'lightsalmon');
					}
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		};
		$scope.signup = function(name, email, password, phone_no) {
			$(".signupLoadingPay").show();
			$scope.signupERROR = "";
			UNI_phone_no = phone_no.toString();
			$scope.globalPassword = password.toString();
			var signup_data = {'full_name':name,'phone':phone_no.toString(),'email':email, 'password': password.toString()};
			var req = {method: 'POST',url: "/api/v2/auth/signup/st1",data:signup_data,headers:{'Content-Type':'application/x-www-form-urlencoded'}};
			$http(req).then(function(response){
				if (response.data.status) {
					$scope.otp_data = response.data.result;
					if ($scope.otp_data.data == 1) {
						$scope.login(UNI_phone_no, $scope.globalPassword);
					}
				}
				else {
					$scope.signupERROR = response.data.msg;
				}
				$(".signupLoadingPay").hide();
			},
			function(){
				console.log("Something went wrong! Please try again later!!!");
			});
		};
		$scope.verifyOTP = function (OTP_1, OTP_2, OTP_3, OTP_4, OTP_5, OTP_6) {
			$(".signupLoadingPay").show();
			var OTP = OTP_1+OTP_2+OTP_3+OTP_4+OTP_5+OTP_6;
			var req = {method: 'POST',url: "/api/v1/auth/signup/st2",data: {"otp": OTP,"phone": UNI_phone_no},headers: {'Content-Type': 'application/x-www-form-urlencoded'}};

			$http(req).then(function (response){
				if (response.data.status) {
					$scope.login(UNI_phone_no, $scope.globalPassword);
				}
				else {
					$scope.verifyMSG = `<p class='text-danger'>${$rootScope.vernacularStaticTextContent['msg_text'][3]}</p>`;
				}
				$timeout(function(){
					$scope.verifyMSG = "";
				}, 2000);
				$(".signupLoadingPay").hide();
			},
			function () {
				console.log('Something went wrong! Please try again later!');
			});
		};
		$scope.resendOTP = function () {
			var req = {method: 'POST',url: "/api/v1/auth/signup/resendotp",data: {"phone": UNI_phone_no},headers: {'Content-Type': 'application/x-www-form-urlencoded'}};

			$http(req).then(function (response){
				if (response.data.status) {
					$scope.resendMSG = `<p class='text-success'>${$rootScope.vernacularStaticTextContent['msg_text'][4]}</p>`;
				}
				else {
					$scope.resendMSG = `<p class='text-danger'>${$rootScope.vernacularStaticTextContent['msg_text'][5]}</p>`;
				}
				$timeout(function(){
					$scope.resendMSG = "";
				}, 3000);
			},
			function () {
				console.log('Something went wrong! Please try again later!');
			});
		};
		function set_timer(time) {
			var resendTimer = $interval(function(){
				time--;
				$scope.resendTime = time;
				if (time < 1) {
					$interval.cancel(resendTimer);
				}
			},1000);
		}
		const get_payment_details_argument = function() {
			let payment_details_arg = {};
			if($scope.is_v2_url) {
				let coupon_code = $("#coupon_code").val();
				if(coupon_code !== '') {
					payment_details_arg['coupon_code'] = coupon_code;
				}
				if($scope.package.ts_package !== null) {
					payment_details_arg['pack_id'] = $scope.package.ts_package[5];
				}
				if($scope.package.book_package !== null) {
					payment_details_arg['book_id'] = $scope.package.book_package[0];
					payment_details_arg['shipping_details'] = $scope.shippingDetails;
				}
				if($scope.package.pi_package !== null) {
					payment_details_arg['pi_package_id'] = $scope.package.pi_package[0];
				}
				if($scope.package.ebco_package !== null) {
					payment_details_arg['ebco_id'] = $scope.package.ebco_package[0];
				}
				if($scope.package.vdco_package !== null) {
					payment_details_arg['vdco_id'] = $scope.package.vdco_package[0];
				}
				if($scope.package.lcco_package !== null) {
					payment_details_arg['lcco_id'] = $scope.package.lcco_package[0];
				}
				if($scope.package.erpsf_package !== null) {
					payment_details_arg['erpsf_id'] = $scope.package.erpsf_package[0];
				}
			} else {
				payment_details_arg['pack_id'] = $("#pack_id").val();
				payment_details_arg['coupon_code'] = $("#coupon_code").val();
			}
			return payment_details_arg;
		}
		$scope.send_payment = function (arg) {
			gateway_type = arg;
			fbq('track', 'InitiateCheckout');
			if($scope.package.ts_package !== null) {
				triggerECommerceTracking('checkout', gateway_type);
				triggerMoenageTracking('payment_initiation', gateway_type);
			}
			if ($scope.cookie_for_iPhone !== null) {
				$("#ajaxLoadingSignUpBase").show();
			} else {
				$("#signupLoadingPayment").show();
			}
			payment_details = get_payment_details_argument();
			payment_details['gateway_type'] = gateway_type;
			var req = {
				method: 'POST',
				url: '/payment?version=2',
				data: payment_details,
				headers: {
					'Content-Type': 'application/x-www-form-urlencoded'
				}
			};
			$http(req).then(function(response) {
				if (response.data.status) {
					let payment_data = response.data.result.data;
					let payment_form_html = "";
					if(gateway_type == 'payu') {
						payment_form_html = `
						<form action=${payment_data.PAYU_GATEWAY_URL} method="post" name="payment_form" style="display: none;">
							<input type="hidden" name="key" value="${payment_data.key}" />
							<input type="hidden" name="hash" value="${payment_data.hash}" />
							<input type="hidden" name="txnid" value="${payment_data.txnid}" />
							<input type="hidden" name="amount" value="${payment_data.amount}" />
							<input type="hidden" name="firstname" value="${payment_data.firstname}" />
							<input type="hidden" name="email" value="${payment_data.email}" />
							<input type="hidden" name="phone" value="${payment_data.phone}" />
							<input type="hidden" name="productinfo" value="${payment_data.productinfo}" />
							<input type="hidden" name="surl" value="${payment_data.surl}" />
							<input type="hidden" name="furl" value="${payment_data.furl}" />
							<input type="hidden" name="service_provider" value="${payment_data.service_provider}" />
						</form>
						`;
					}
					else if(gateway_type == 'paytm') {
						payment_form_html = `
						<form action="${payment_data.paytm_gateway_url}" method="post" name="payment_form" style="display: none;">
							<input type="hidden" name="MID" value="${payment_data.MID}" />
							<input type="hidden" name="ORDER_ID" value="${payment_data.ORDER_ID}" />
							<input type="hidden" name="CUST_ID" value="${payment_data.CUST_ID}" />
							<input type="hidden" name="TXN_AMOUNT" value="${payment_data.TXN_AMOUNT}" />
							<input type="hidden" name="CHANNEL_ID" value="${payment_data.CHANNEL_ID}" />
							<input type="hidden" name="WEBSITE" value="${payment_data.WEBSITE}" />
							<input type="hidden" name="INDUSTRY_TYPE_ID" value="${payment_data.INDUSTRY_TYPE_ID}" />
							<input type="hidden" name="MOBILE_NO" value="${payment_data.MOBILE_NO}" />
							<input type="hidden" name="EMAIL" value="${payment_data.EMAIL}" />
							<input type="hidden" name="MERC_UNQ_REF" value="${payment_data.MERC_UNQ_REF}" />
							<input type="hidden" name="CALLBACK_URL" value="${payment_data.CALLBACK_URL}" />
							<input type="hidden" name="CHECKSUMHASH" value="${payment_data.CHECKSUMHASH}" />
						</form>
						`;
						// Send message to parent to hide the paytm back button to iOS mweb and Android web view case
						let msg_parent = {
							'if_action': 'paytm_case_iframe'
						}
						parent.postMessage(msg_parent, "*");
					}
					else if(gateway_type == 'mobik') {
						payment_form_html = `
						<form action="${payment_data.mobikwik_gateway_url}" method="post" name="payment_form" style="display: none;">
							<input type="hidden" name="amount" value="${payment_data.amount}" />
							<input type="hidden" name="buyerEmail" value="${payment_data.buyerEmail}" />
							<input type="hidden" name="currency" value="${payment_data.currency}" />
							<input type="hidden" name="merchantIdentifier" value="${payment_data.merchantIdentifier}" />
							<input type="hidden" name="orderId" value="${payment_data.orderId}" />
							<input type="hidden" name="returnUrl" value="${payment_data.returnUrl}" />
							<input type="hidden" name="checksum" value="${payment_data.checksum}" />
						</form>
						`;
					}
					$("#payment_form_id").html(payment_form_html);
					/* ******* FB Pixel Tracking For Initiate Checkout ******* */
					fbq('track', 'InitiateCheckout', {
						num_items: no_of_items,
						content_ids: [exam_id],
						order_id: $scope.eg_order_id,
						content_name: final_package_name,
						content_type: final_package_name,
						value: ($scope.totalPrice*100)/118,		// Here we are calculating this because we want to send the total price after excluding the GST. 
						currency: 'INR'
					});
					document.payment_form.submit();
				}
				if ($scope.cookie_for_iPhone !== null) {
					$("#ajaxLoadingSignUpBase").hide();
				} else {
					$("#signupLoadingPayment").hide();
				}
			},
			function(){
				console.log('Something went wrong! Please try again later!');
			});
		};

		$scope.createPaypalButton = function() {
			let allowed_payment_option = [paypal.FUNDING.CARD];   // Refer https://developer.paypal.com/sdk/js/reference/#link-funding for all payment option available
			allowed_payment_option.forEach(function(fundingSource) {
				paypal.Buttons({
					style: {
						layout: 'vertical',
						shape:  'pill',
						label:  'buynow',
						height : 45
					},
					createOrder: paypalCreateOrder,
					onApprove: paypalDoPayment,
					fundingSource: fundingSource
				}).render('#paypal-button-container');
			});
			$(`#paypl_modal`).modal({backdrop: 'static', keyboard: false});
			$scope.paypal_order_id = $scope.paypal_order_id;
		}

		$scope.send_paypal = function () {
			$('#paypal-button-container').html('');
			let gateway_type = 'paypl';
			fbq('track', 'InitiateCheckout');
			if($scope.package.ts_package !== null) {
				triggerECommerceTracking('checkout', gateway_type);
				triggerMoenageTracking('payment_initiation', gateway_type);
			}
			$("#signupLoadingPayment").show();
			let payment_details = get_payment_details_argument();
			payment_details['gateway_type'] = gateway_type;
			let req = {
				method: 'POST',
				url: '/payment?version=2',
				data: payment_details,
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			};
			$http(req).then(function(response) {
				$("#signupLoadingPayment").hide();
				let payment_data = response.data;
				if (payment_data.status){
					if(!$scope.paypal_script_loaded) {
						let paypal_script = `https://www.paypal.com/sdk/js?client-id=${payment_data.result.data.client_id}&components=buttons&currency=${payment_data.result.data.currency_code}`;
						let script = document.createElement('script');
						script.setAttribute('src', paypal_script);
						script.onload = () => { 
							$('body').trigger('paypal_script_ready');
							$scope.paypal_script_loaded = true;
							$scope.paypal_order_id = payment_data.result.data.orderId;
						}
						document.head.appendChild(script);
					} else {
						$scope.paypal_order_id = payment_data.result.data.orderId;
						$scope.createPaypalButton();
					}
				} else {
					console.log('Something went wrong! Please try again later!');
				}
			},
			function(){
				console.log('Something went wrong! Please try again later!');
			});
		}

		function paypalCreateOrder(data, actions) {
			return $scope.paypal_order_id;
		}

		function paypalDoPayment(data, actions) {
			$("#signupLoadingPayment").show();
			let req = {
				method: 'POST',
				url: '/payment/gateways/paypal',
				data: {'order_id': data.orderID},
				headers: {'Content-Type': 'application/json'}
			};
			$http(req).then(function(response) {
				if(response.data.status) {
					$("#signupLoadingPayment").hide();
					if(response.data.result.data.status == 1) {
						location.href = `/payment/success?exam_id=${exam_id}&q=${response.data.result.data.uri}`;
					}
				} else {
					console.log('Something went wrong! Please try again later!');
				}
			},
			function (error) {
				console.log('Something went wrong! Please try again later!');
			});
		}

		function getUrlSearchParameter(param) {
			let vars = {};
			let queryString = window.location.search;
			queryString.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m, key, value) {
				vars[key] = value;
			});
			if (param in vars) {
				return decodeURIComponent(vars[param]);
			}
			return "";
		}

		$scope.send_inapp_applepay = function() {
			// Update iPhone that button has been clicked
			let msg_parent = {
				'if_action': 'apple_pay_button_clicked_step_1',
			}
			parent.postMessage(msg_parent, "*");
			// Send API call to server to initiate the payment pre-process
			payment_details = get_payment_details_argument();
			payment_details['gateway_type'] = 'apple';
			if ($scope.cookie_for_iPhone === '1' && $scope.is_app_opened_by_apple_user) {
				payment_details['is_payment_initiated_by_apple_team'] = true;
				const ios_version_code = getUrlSearchParameter('ios_version_code');
				// In some cases, ios_version_code value is undefined so handling it explicitly here to avoid error on server side
				if (ios_version_code && ios_version_code !== 'undefined') {
					payment_details['ios_version_code'] = ios_version_code;
				}
			}
			let req = {
				method: 'POST',
				url: '/payment',
				data: payment_details,
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			};
			$http(req).then(function(response) {
				if (response.data.status) {
					// Update iPhone about the payment pre-process status in case of success
					let msg_parent = {
						'if_action': 'apple_pay_button_clicked_step_2',
						'if_data': {
							'product_iap_reporting_id': response.data.result.data.product_iap_reporting_id,
							'txnid': response.data.result.data.txnid,
							'amount': response.data.result.data.amount,
						}
					}
					parent.postMessage(msg_parent, "*");
				} else {
					// In case of error send the error message
					let msg_parent = {
						'if_action': 'apple_pay_button_clicked_step_1_error',
						'if_data': response.data.msg
					}
					parent.postMessage(msg_parent, "*");
				}
			},
			function () {
				console.log('Something went wrong! Please try again later!');
			});
		};

		$scope.send_stripe = function () {
			// As stripe does not offer built-in support for Hindi as a language option for the payment card that's why we are checking only for spanish language.
			let language_codes = {
				"1" : "en",
				"14": "es"
			}
			let lang_code = language_codes[getLanguageCode()] ? language_codes[getLanguageCode()] : "en";
			$("#stripe_address_modal, .modal-backdrop").hide();
			$("#signupLoadingPayment").show();
			let payment_details = get_payment_details_argument();
			payment_details['gateway_type'] = 'stripe';
			payment_details['billing_details'] = $scope.billingDetails;
			let req = {
				method: 'POST',
				url: '/payment',
				data: payment_details,
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			}
			$http(req).then(function(response){
				if(response.data.status){
					let data = response.data.result.data;
					let stripe = Stripe(data.publishable_key, {locale: lang_code});
					let elements = stripe.elements({
						clientSecret: data.client_secret,
					  });
					let payment_element = elements.create('payment', {
						fields: {
							billingDetails: {address: {country: 'never'}}
						}
					});
					payment_element.mount('#payment-element');
					$("#signupLoadingPayment, #error_alert").hide();
					$(`#stripe_modal`).modal({backdrop: 'static', keyboard: false});
					$('#stripe_pay_button').click(function() {
						stripe.confirmPayment({
							elements,
							redirect: 'if_required',
							confirmParams: {
								payment_method_data: {
									billing_details: {address : {country: $scope.billingDetails.country}}
								}
							}
						}).then(function(result) {
							if(!result.error) {
								$scope.stripe_post_payment(data.payment_intent_id);
							} else {
								$('#error_alert').show();
								$('#error_alert').text(result.error.message);
							}
						});
					});
				} else {
					alert("Something went wrong!");
				}
			}).finally(function() {
				$("#signupLoadingPayment").hide();
			});
		}

		$scope.stripe_post_payment = function(payment_intent_id) {
			$('#stripe_modal, .modal-backdrop').hide();
			$("#signupLoadingPayment").show();
			let req = {
				method: 'POST',
				url: '/payment/gateways/stripe',
				data: {'payment_intent_id': payment_intent_id},
				headers: {'Content-Type': 'application/json'}
			};
			$http(req).then(function (response) {
				if(response.data.status) {
					$("#signupLoadingPayment").hide();
					window.location.href = "/payment/success";
				} else {
					console.log('Something went wrong! Please try again later!');
				}
			}, function (error) {
				console.log('Something went wrong! Please try again later!');
			});
		}

		$scope.send_phonepe = function() {
			$("#signupLoadingPayment").show();
			let payment_details = get_payment_details_argument();
			payment_details['gateway_type'] = 'phonepe';
			let req = {
				method: 'POST',
				url: '/payment',
				data: payment_details,
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			}
			$http(req).then(function(response){
				if (response.data.status) {
					location.href = response.data.result.data.redirect_url;
				} else {
					alert("Something went wrong!");
				}
			},function() {
				console.log('Something went wrong! Please try again later!');
			})
			.finally(function() {
				$("#signupLoadingPayment").hide();
			});
		}

		$scope.razorpay_st1 = function () {
			if($scope.package.ts_package !== null) {
				triggerECommerceTracking('checkout', 'razor');
				triggerMoenageTracking('payment_initiation', 'razor');
			}
			if ($scope.cookie_for_iPhone !== null) {
				$("#ajaxLoadingSignUpBase").show();
			} else {
				$("#signupLoadingPayment").show();
			}
			payment_details = get_payment_details_argument();
			payment_details['gateway_type'] = 'razor';
			var req = {
				method: 'POST',
				url: '/payment',
				data: payment_details,
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			}
			$http(req).then(function(response){
				if(response.data.status){
					if ($scope.cookie_for_iPhone !== null) {
						$("#ajaxLoadingSignUpBase").hide();
					} else {
						$("#signupLoadingPayment").hide();
					}
					let data = response.data.result.data;
					$scope.eg_order_id = data.order_id;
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
					if($scope.cookie_for_iPhone !== null){
						options['modal'] = {
							"ondismiss": function() {
								//Showing header for iframe(cart page) in iPhone using postMessages
								let msg_parent = {
									'if_action': 'razorpay_payment_modal_closed'
								}
								parent.postMessage(msg_parent, "*");
							}
						}
					}
					// Disabling UPI payment for testseries.marvelprofs.com, onlinetest123.com
					let upi_payment_disable_ids = ["279", "335"];
					let wl_client_id = $('#wl_client_id').val();
					if (upi_payment_disable_ids.includes(wl_client_id)) {
						options.method = {
							'upi': false
						};
					}
					let rzp1 = new Razorpay(options);
					rzp1.open();
					//Showing header for iframe(test report) in iPhone using postMessages
					if($scope.cookie_for_iPhone !== null){
						let msg_parent = {
							'if_action': 'razorpay_payment_modal_open'
						}
						parent.postMessage(msg_parent, "*");
					}
					/* ******* FB Pixel Tracking For Initiate Checkout ******* */
					fbq('track', 'InitiateCheckout', {
						num_items: no_of_items,
						content_ids: [exam_id],
						order_id: $scope.eg_order_id,
						content_name: final_package_name,
						value: ($scope.totalPrice*100)/118,		// Here we are calculating this because we want to send the total price after excluding the GST. 
						currency: 'INR'
					});
				} else {
					alert("Something went wrong!");
				}
			},
			function () {
				console.log('Something went wrong! Please try again later!');
			}).finally(function (){
				$("#signupLoadingPayment").hide();
			});
		};
		var razorpay_response = function (result) {
			$("#signupLoadingPayment").show();
			if ($scope.cookie_for_iPhone !== null) {
				let msg_parent = {
					'if_action': 'razorpay_payment_response_handler_called'
				}
				parent.postMessage(msg_parent, "*");
			}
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
					$("#signupLoadingPayment").hide();
					if(response.data.result.data.status == 1) {
						location.href = `/payment/success?exam_id=${exam_id}&q=${response.data.result.data.uri}`;
					}
				} else {
					console.log('Something went wrong! Please try again later!');
				}
			},
			function (error) {
				console.log('Something went wrong! Please try again later!');
			});
		};
		$scope.unlock_full_coupon = function () {
			var coupon_code = $("#coupon_code").val();
			var product_id = $("#pack_id").val();
			if (product_id == '') {
				product_id = null
			}
			let urlParams = new URLSearchParams(window.location.search);

			var req = {
                method: 'POST',
                url: '/payment',
                data: {
                    'coupon_code': coupon_code,
                    'pack_id': product_id,
                    'gateway_type': 'razor',
                    'lcco_id': urlParams.get('lcco_id'),
                    'vdco_id': urlParams.get('vdco_id'),
                    'ebco_id': urlParams.get('ebco_id'),
                },
                headers :{
                    'Content-Type': 'application/json'
                }
            }
            $http(req).then(function(response) {
                if(response.data.status) {
                    var paymentResponseData = response.data.result.data;
                    var payment_html_code = `
                        <form method="POST" action="${paymentResponseData.surl}" name="activation_code_payment_form">
                            <input type="hidden" name="txnid" value="${paymentResponseData.txnid}">
                            <input type="hidden" name="status" value="success">
                            <input type="hidden" name="amount" value="${paymentResponseData.amount}">
                        </form>
                    `;
                    $("#activation_code_payment_form_div").html(payment_html_code);
                    document.activation_code_payment_form.submit();
                }
            },
            function(){
                console.log("Something went wrong! Please try again later!");
            });
		}
		var getAllStates = function() {
			$http({method:"GET",url:'/static/json/states.json'}).then(function(response) {
				if(response.data.status) {
					$scope.allSTATES = response.data;
				} else {
					console.log("Something went wrong! Please try again later!!");
				}
			},
			function(){
				console.log("Something went wrong! Please try again later!!");
			});
		};
		$scope.init_COD = function(user_name, user_email, user_address, user_city, user_pincode, user_state, user_phone) {
			fbq('track', 'InitiateCheckout');
			$("#signupLoadingPayment").show();
			var pack_id = $("#pack_id").val();
			var coupon_code = $("#coupon_code").val();
			var codDetails = {
				'name': user_name,
				'email': user_email,
				'address': user_address,
				'city': user_city,
				'pincode': user_pincode,
				'state': user_state.name,
				'phone': user_phone
			};
			var req = {
				method: 'POST',
				url: '/payment/gateways/offline_mode',
				data: {
					'pack_id': pack_id,
					'coupon_code': coupon_code,
					'cod_data': codDetails,
					'pay_type': 'COD'
				}
			};
			$http(req).then(function(response) {
				setTimeout(function() {
				if(response.data.status) {
					$scope.offlineTXNID = response.data.result.data.txnid;
					$(".offline_payment").slideUp();
					$(".offline_conf").show();
				}
				$("#signupLoadingPayment").hide();
			}, 1000);
			},
			function(){
				console.log("Something went wrong! Please try again later!");
			})
		};
		$scope.add_shipping_address = function() {
			let { name, email, phone, address, city, state, pincode, landmark, alternate_phone } = $scope.shippingDetails;
			empty_details = []
			if (!name) empty_details.push('Name');			
			if (!address) empty_details.push('Address');
			if (!city) empty_details.push('City');
			if (!state) empty_details.push('State');
			if (!landmark) empty_details.push('Landmark');
			// Prevent store empty fields to submit.
			if (empty_details.length !== 0) {
				return alert(`${empty_details.length > 1 ? $rootScope.vernacularStaticTextContent['msg_text'][7] : $rootScope.vernacularStaticTextContent['msg_text'][6]} ${empty_details.join(', ')}.`);
			}
			$scope.shippingDetails = {
				name: name,
				email: email,
				phone: phone,
				address: address,
				city: city,
				state: state,
				pincode: pincode,
				landmark: landmark,
				alternate_phone: alternate_phone
			};
			$scope.is_shipping_details_form_required = true;
		}
		$scope.get_user_data = function() {
			$http({
				method: 'GET',
				url: '/api/v2/mytests/profilecard'
			}).then(function(response) {
				if(response.data.status) {
					const { name, phone_no, address, email } = response.data.result.data
					$scope.shippingDetails = {
						name: name,
						email: email,
						phone: phone_no,
						city: address.split(', ')[0],
						state: address.split(', ')[1],
					};
					// Will not show the phone number modal if ios app is opened by apple user
					if (!phone_no && !$scope.is_app_opened_by_apple_user) {
						$scope.invalidPhoneNo = true;
						angular.element('#add_phone_no_modal').show();
					}
				} else {
					console.log(response.data.msg);
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		};
		$scope.get_product_category_details = function() {
			if($scope.package.ts_package === null) {
				return;
			}
			let product_id = $scope.package.ts_package[5];
			let url = `/api/v1/generic_handler?action=get_package_category_details&package_id=${product_id}`;
			$http.get(url).then(function(response) {
				if (response.data.status) {
					let data = response.data.result.data;
					vizLayer = {
						type: 'product_page',
						pid: product_id,
						pname: $scope.package.ts_package[0],
						lp : location.href,
						availability: 'instock',
						currency: 'INR',
						newprice: $scope.package.ts_package[2],
						oldprice: $scope.package.ts_package[3],
						catid: data.l0_id,
						catname: data.l0_name,
						subcatid: data.l1_id,
						subcatname: data.l1_name,
						subsubcatid: data.l2_id,
						subsubcatname: data.l2_name,
						pdesc: JSON.parse($scope.package.ts_package[1]).description,
						brand: $('#wl_name_brand').val()
					};
					try {
						pixel.parse('product_page');
					} catch (e) {}
				} else {
					console.log(response.data.msg);
				}
			});
		};
		$scope.refreshDESC = function (typee, rawDatas) {
			if (!rawDatas) return;
			var data = JSON.parse(rawDatas);
			$scope.productDescriptionText = data.description;
			var rawData = data.descendents;
			var html = '';
			var htmlM = '';
			for (var [key, value] of Object.entries(rawData)) {
				html += `<li class="tsUn_ExamHover"> <span class="pkgTopic" title="${key}"> ${key}</span>`;
				htmlM += `<li class="pay_ExamHover tsPay_profSetClose">
					<span title="${key}"><i class="fa fa-check-circle"></i>${key} <i class="ts_Mob_plus fa-plus fa" aria-hidden="true"></i> </span>`;
					html += `<div class="tsUn_Hoverblock">
						<ul class="tsUn_allExam">`;
					htmlM += `<div class="pay_Bundle_Hoverblock tsPay_profSetOpen" style="display: none;">
					<ul class="Hover_allExam">`;
					for (var [key1, value1] of Object.entries(value)) {
						html += `<li>${key1}</li>`;
						htmlM += `<li title="${key1}"><span>${key1}</span></li>`;
					}
					html += `</ul></div>`;
					htmlM += `</ul></div>`;
				html += `</li>`;
				htmlM += `</li>`;
			}
			$scope.productDescription = html;
			$scope.productDescriptionMobile = htmlM;
			$timeout(function() {
				$(".tsPay_profSetClose").click(function () {
					$(this).children().last().slideToggle();
					$(this).children().first().children().last().toggleClass('fa-plus fa-minus');
				});
			}, 500);
		};
		$scope.passToggle = function () {
			$scope.togglePass = !$scope.togglePass;
		}

		$scope.setCountryCode = function () {
			$scope.phone_no_input = $("#new_phone_no")[0];
			let client_features_value = localStorage.getItem('client_features_status');
			$scope.is_international = client_features_value !== null && JSON.parse(client_features_value).hasOwnProperty('currency_symbol');
			// Initialise plugin
			if (!$scope.is_international) {
				$scope.intl_tel_input = $window.intlTelInput($scope.phone_no_input, {
					onlyCountries: ["IN"],
					allowDropdown: false,
					autoPlaceholder: "off",
					utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.18/js/utils.min.js"
				  });
				  $('.iti__flag-container').remove();
			} else {
				$scope.intl_tel_input = $window.intlTelInput($scope.phone_no_input, {
					initialCountry: "auto",
					autoPlaceholder: "off",
					geoIpLookup: function (callback) {
						$.get('https://ipinfo.io', function () { }, "jsonp").always(function (resp) {
							let countryCode = (resp && resp.country) ? resp.country : "IN";
								callback(countryCode);
						});
					},
					utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.18/js/utils.min.js"
				});
			}

			$scope.phone_no_input.addEventListener("countrychange", function () {
					$scope.phoneValidate();
			});
			// Phone number validate
			$scope.phoneValidate = function () {
				$scope.invalid_phone_msg = '';
				$scope.phone_no_input.value = $scope.phone_no_input.value.trim();
				if ($scope.phone_no_input.value) {
					if ($scope.intl_tel_input && !$scope.intl_tel_input.isValidNumber()) {
						$scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['msg_text'][8];
						$scope.disable_phone_submit_button = true;
					} else if ($scope.intl_tel_input) {
						$scope.add_phone_no_error = '';
						$scope.disable_phone_submit_button = false;
					}
				}
			}
		}
		

		$scope.addPhoneNo = function(step, otp=null) {
			let new_phone_no = $('#new_phone_no').val();
			let country_code = '';
			if ($scope.is_international) {
				let country_data = $scope.intl_tel_input.getSelectedCountryData();
				country_code = country_data.dialCode;
			}
			function checkPhoneNoValid(phone_no) {
				if (phone_no) {
					if(phone_no.length > 3 && phone_no.length < 14) {
						return true;
					}
				}
				return false;
			}
			$scope.add_new_phone_no_ongoing = true;
			$scope.add_phone_no_error = null;
			if (step == 0 || step == 1) {
				if (step == 0) {
					$('#resend_otp_btn').button('sending');
				}
				else {
					$('#add_phone_btn').button('loading');
				}
				let post_data = {
					'phone_no': new_phone_no
				};
				if (country_code && parseInt(country_code) !== 91) {
					post_data['country_code'] = country_code;
				}
				
				if (checkPhoneNoValid(new_phone_no)) {
					$http({
						method: 'POST',
						url: '/api/v1/add_phone_no?action=update_phone_no_without_otp',
						data: post_data,
						headers: {
							'Content-Type': 'application/json'
						}
					}).then(function(response) {
						if(response.data.status) {
							$scope.add_new_phone_no_steps = 3;
							location.reload();
						}
						else {
							$scope.add_phone_no_error = response.data.msg;
						}
						if (step == 0) {
							$('#resend_otp_btn').button('reset');
						}
						else {
							$('#add_phone_btn').button('reset');
						}
						$scope.add_new_phone_no_ongoing = false;
					},
					function(error) {
						console.log("Something went wrong! Please try again later!");
					});
				}
			}
			else if(step == 2) {
				$('#add_phone_btn').button('verifying');
				if (checkPhoneNoValid(new_phone_no) && otp) {
					$http({
						method: 'POST',
						url: '/api/v1/add_phone_no?action=verify_otp',
						data: {
							'phone_no': new_phone_no,
							'otp': otp
						},
						headers: {
							'Content-Type': 'application/json'
						}
					}).then(function(response) {
						if(response.data.status) {
							$scope.add_new_phone_no_steps = 3;
							location.reload();
						}
						else {
							$scope.add_phone_no_error = response.data.msg;
						}
						$scope.add_new_phone_no_ongoing = false;
					},
					function(error) {
						console.log("Something went wrong! Please try again later!");
					});
				}
			}
		};
		function resendOTPclock() {
			$scope.resend_otp_time = 60;
			var id = setInterval(function(){
				if ($scope.resend_otp_time <= 1) {
					clearInterval(id);
				}
				$scope.resend_otp_time --;
			}, 1000);
		}

		// Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/package_details_'+lang_code+'.json'
			$http.get(json_file_path).then(function Success(response) {
				$rootScope.vernacularStaticTextContent = response.data;
			},
			function Error(response) {
				if (response.status == 404) {
					getVernacularTextContent("1")
				}
			});
		}

		// initialize language code
		function getLanguageCode() {
			var languageCode = $.cookie("lang") || getDefaultLang();
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode
		}

		if(window.location.host === 'testportal.geoias.com') {
			$scope.signup_button_style = {
				"background": "#00AFEF",
				"border": "1px solid #00AFEF !important;"
			}
		}
	}]);
})(angular);
var vizLayer;
var analyticsProductData = {};
async function triggerECommerceTracking(tracking_option="view", extra_param="") { // Purpose of making this function async is that it loads ec google analytics plugin and blocks the code below it, So calling it in async with main function
	// extra_param is used for tracking payment gateway
	if (!WHITELABEL_PRIVILEDGE_CLIENT || typeof gtag != "function") { // Tracking is only supposed to happen for our site, additional test to check whether gtag(google analytics) is used or not
		return;
	}
	if (SEO_GOOGLE_ANALYTICS_ID === null) {
		return;
	}
	// Add to Cart
	if (tracking_option == "view") {
		gtag('event', 'page_view', {
			items: [
				analyticsProductData
			]
		});

		gtag('event', 'click', {
			items: [
				analyticsProductData
			],
			event_category: 'Button',
			event_label: 'Add to Cart'
		});
	}
	else if (tracking_option == "checkout") {
		if (extra_param) {
			gtag('event', 'checkout', {
				items: [
					analyticsProductData
				],
				option: extra_param // Payment Gateway
			});
		}
		else {
			gtag('event', 'checkout', {
				items: [
					analyticsProductData
				]
			});
		}
	}
}

// function to decode and get query argument in url based on key, if present
function getUrlArgument(arg) {
	var vars = {};
	var parts = window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
		vars[key] = value;
	});
	if (arg in vars) {
		return decodeURIComponent(vars[arg]);
	}
	return "";
}

async function triggerMoenageTracking(event, extra_param="") {
	let source = getUrlArgument("source");
	let event_param = {
		'Package_Id' : analyticsProductData['id'],
		'Pakage_Name' : analyticsProductData['name'],
		'Package_Value' : analyticsProductData['original_price'],
		'Package_Validity' : analyticsProductData['variant'],
	};

	if (source == "homepage_banner") {
		event_param['View_Offer'] = 'Banner';
	}
	else if (source == "exam") {
		event_param['View_Offer'] = 'Exam';
		event_param['Parent_L2_value'] = getUrlArgument('id');
	}
	else {
		event_param['View_Offer'] = 'Other';
	}
	try {
		Moengage.track_event(event, event_param);
	} catch(err) {
		console.log("Moengage Error : " + err)
	}
}
