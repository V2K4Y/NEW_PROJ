(function() {

	TestSeries.controller('signupCtrl', ['$scope', '$http', '$interval', '$window', '$timeout', '$location', function($scope, $http, $interval, $window, $timeout, $location){
		$scope.signup_process = 0;
		$scope.rr = $scope.r_diss = $scope.otp_ = $scope.signup_ = $scope.signupfinal_ = 0;
		$scope.timer = 60;
		$scope.otp_data = {};
		$scope.verified_data = {};
		$scope.wrong_otp = $scope.resend_msg = "";
		$scope.showCities = $scope.allStates = $scope.allCities = $scope.all_districts = [];
		$scope.hostName = $location.host();
		$scope.vernacularStaticTextContent = null;
		$scope.show_refer_and_earn = false;
		$scope.signup_form_fields = {};
		$scope.default_fields = {};
		$scope.element_width = 0;
		$scope.country_code = '';
		$scope.is_international = false;
		$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
		// Determine if footer should be hidden for specific clients
		const hide_email_section_for_clients = ['resojhansi.com'].includes($scope.hostName);
		//Checking if the client is priveleged client or not
		$scope.is_priveledged_client = WHITELABEL_PRIVILEDGE_CLIENT;
		$('body').on('client_features_status_created', function () {
			$scope.setCountryCode();
			$scope.ft_active_creator_mode = checkCreatorModeStatus();
		});
		$('body').on('language_set', function() {
            getVernacularTextContent(getLanguageCode());
			$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
        });
		$scope.load = function() {
			function delete_cookie(name) {
                document.cookie = name +'=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
            }
			// $scope.currency_symbol = getCurrencySymbol();
			getVernacularTextContent(getLanguageCode());
			$scope.ft_active_creator_mode = checkCreatorModeStatus();
			delete_cookie('gram_hatt_special_user');
			showReferAndEarn();
			client_features_value = localStorage.getItem('client_features_status');
			$scope.is_international = client_features_value !== null && JSON.parse(client_features_value).hasOwnProperty('currency_symbol');
			// When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
			function getCookie(key) {
				let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
				return keyValue ? keyValue[2].replace(/"/g, '') : null;
			}
			$scope.cookie_for_iPhone = getCookie("pextn");
			if ($scope.cookie_for_iPhone !== null) {
				window.addEventListener('message', function (e) {
					// Below event is relevant for listening to message events coming for iOS
					if (e.data.if_action === 'signup_otp_verification_back_clicked') {
						// Hide in general both the verification phases
						$(".Ts_email_verification").hide();
						$(".Ts_mobile_verification").hide();
						// Show the signup form
						$(".Ts_loginPage").show();
						// Manually trigger changed in form's state which will inturn trigger "enableSignupButton" for signup button to look enabled
						$scope.$apply();
					} else if (e.data.if_action === 'ios_app_build_version_and_google_config_client_id') {
						// Event received from React to check whether to show Apple and Google Social Login in app or not.
						// Array includes the client portals who don't want Apple Login in their portal.
                        const hide_apple_login_for_client = ["studententrance.com"].includes(window.location.host);
                        $scope.$apply(() => {
                            // Will show Apple Login only if app is updated and 'hide_apple_login_for_client' value is false.
                            $scope.is_apple_login_allowed = $scope.cookie_for_iPhone === '1' && e.data.if_data.is_app_updated && !hide_apple_login_for_client;
							// Will show google login only either if client id stored in DB and client id configured in XCode are same or if priviledged client.
                            const gcid = e.data.if_data.eg_google_client_id;
                            const db_gcid = $('.db_google_client_id').text().trim();
                            $scope.is_google_login_allowed = (gcid && db_gcid && gcid === db_gcid) || WHITELABEL_PRIVILEDGE_CLIENT;
                        });
						// Send msg to parent that login page laoded.
						let msg_parent = {
							'if_action': 'signup_page_loaded',
							'if_data': getUrlArgument("next")
						}
						parent.postMessage(msg_parent, "*");
                    }
				});
			}
			setTimeout(() => {
				let client_features_value = localStorage.getItem('client_features_status');
				let api_response_data = JSON.parse(client_features_value);
				if (api_response_data['ft_allow_sso']) {
					$('.sso_block').show();
				}
			}, 0)
		}

		// Function used to update content Exam to Course for selected string
        $scope.updateStringContentExamToCourse = function(content) {
            if ($scope.ft_active_creator_mode && typeof(content) == 'string') {
                return updateContentExamToCourse(content, getLanguageCode());
            } else {
                return content;
            }
        }

		$scope.setCountryCode = function () {
			client_features_value = localStorage.getItem('client_features_status');
			$scope.is_international = client_features_value !== null && JSON.parse(client_features_value).hasOwnProperty('currency_symbol');
			$scope.phone_no_input = $("#phone_no")[0];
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
			if ($scope.textDirectionCSS === 'rtl') {
				$('.iti--allow-dropdown .iti__flag-container').css({"right": 0, "left": "auto"});
				$('#phone_no').css({"padding-right": $('.iti__flag-container').length > 0 ? "40px" : "12px"});
			}

			$scope.phone_no_input.addEventListener("countrychange", function () {
				$scope.phoneValidate();
			});

			// Phone number validate
			$scope.phoneValidate = function () {
				$scope.invalid_phone_msg = '';
				$scope.phone_no_input.value = $scope.phone_no_input.value.trim();
				if ($scope.phone_no_input.value) {
					if (!$scope.intl_tel_input.isValidNumber()) {
						$scope.invalid_phone_msg = $scope.vernacularStaticTextContent['validation_text'][2];
					}
				}
			}
		}

		$scope.get_states_cities_districts = function (arg) {
			let req = {method:"GET",url:"/static/json/" + arg + '.json',headers:{'Content-Type':'application/json'}};
			$http(req).then(function(response) {
				if (arg == "countries") {
					$scope.allCountries = JSON.parse(JSON.stringify(response.data));
				}
				if (arg == "states") {
					$scope.allStates = JSON.parse(JSON.stringify(response.data));
					$scope.get_states_cities_districts('cities');
					$scope.get_states_cities_districts('districts');
				} else if (arg == "cities") {
					$scope.allCities = JSON.parse(JSON.stringify(response.data));
				} else {
					$scope.all_districts = JSON.parse(JSON.stringify(response.data));
				}
			},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
		}
		var set_timer = function(net_time) {
			var interval_count = $interval(function() {
				if (net_time < 1) {
					$interval.cancel(interval_count);
					$scope.r_diss = 0;
				}
				$scope.timer = net_time;
				net_time --;
			}, 1000);
		}
		$scope.signupWithoutVerification = function () {
			$scope.otp_data.error = "";
			let signup_data = userAllSignUpDetails();
			if ($scope.password == $scope.confirm_password) {
				var req = {method: 'POST',url: "/api/v2/auth/signup/st1",data:signup_data,headers:{'Content-Type':'application/x-www-form-urlencoded'}};
				let promise = $http(req).then(function(response) {
					if (response.data.status) {
						$scope.otp_data = response.data.result;
						if ($scope.otp_data.data == 1) {
							if (typeof ga != "undefined") { // checks to call ga event only if available to prevent errors
								if (ga.getAll().length > 0 && typeof ga.getAll()[0].send != "undefined") {
									ga.getAll()[0].send('event', 'Sign up Form', 'Signup', 'Lead'); // Calling ga event tracking as signup is successful
								}
							}
							let req = {method:'POST',url:"/api/v1/auth/login", data:{"username": $scope.phone_no || $scope.email,"password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
							$http(req).then(function(response) {
								let auth_type = "signup";
								if (response.data.status) {
									notify_mo_engage_user_login_signup(auth_type, "edugorilla", true);
								}
								else {
									notify_mo_engage_user_login_signup(auth_type, "edugorilla", false, response.data.msg);
								}
							},
							function(error) {
								console.log("Something went wrong in auto login after signup! Please try again later!");
							});
						}
					}
					else {
						$scope.otp_data.error = response.data.msg;
						$scope.signup_ = 0;
					}
				},
	            function(error) {
	                console.log("Something went wrong! Please try again later!");
	            });
			return promise;
			}
		}

		$scope.setWidth = function () {
			$scope.text_element_width  = $scope.element_width = document.querySelector(`input[name='full_name']`).offsetWidth;
			if ($scope.cookie_for_iPhone || /^((?!chrome|android).)*safari/i.test(navigator.userAgent)) {
				$scope.text_element_width += 16;
			}
		}

		$scope.getSignupFormFieldsData = function (response) {
			$scope.signup_ng_model_mapping = {};
			let temp = [];
			$scope.signup_form_fields = JSON.parse(response.result.data.signup_form_fields);
			$scope.$apply(function() {
				$scope.signup_form_fields.forEach(function(signup_field) {
					if (['full_name', 'email', 'phone', 'password'].includes(signup_field[0]) || (['country', 'state', 'district', 'city'].includes(signup_field[0]) && signup_field[2] == 'default_dropdown')) {
						$scope.default_fields[signup_field[0]] = signup_field;
					} else {
						temp.push(signup_field);
					}
					$scope.signup_ng_model_mapping[signup_field[0]] = null;
				});
				if ('phone' in $scope.default_fields) {
					$scope.setCountryCode();
					if ($scope.cookie_for_iPhone === '1') {
						// If opened in iPhone and app is not live(i.e not installed from app store) then we will make the phone number field optional as it causes the app rejection
						if (getUrlArgument('is_app_live') === "false") {
							$scope.default_fields.phone[3] = false;
						}
					}
				}
				$scope.signup_form_fields = temp;
				removeBaseLoader();
			});
			if ('state' in $scope.default_fields || 'district' in $scope.default_fields || 'city' in $scope.default_fields) {
				$scope.get_states_cities_districts('states');
			} else if ('country' in $scope.default_fields) {
				$scope.get_states_cities_districts('countries');
			}
			// Hide email fields for client signup form on page laod time
			if (hide_email_section_for_clients) {
				const email_field = document.getElementById("email_field");
				if (email_field) {
					email_field.remove();
				}
			}
		}

		function userAllSignUpDetails() {
			let signup_data = {
				'full_name':$scope.full_name,
				'phone':$scope.phone_no,
				'email':$scope.email,
				'password':$scope.password,
				'conf_pass':$scope.confirm_password
			};
			if ($scope.country_code && $scope.country_code !== '91') {
				signup_data['country_code'] = $scope.country_code
			}
			let custom_fields_data = {};
			if ('country' in $scope.default_fields) {
				custom_fields_data['country'] = $scope.country.text;
			}
			if ('state' in $scope.default_fields && $scope.state) {
				custom_fields_data['state'] = $scope.state.name;
			}
			if ('city' in $scope.default_fields && $scope.city) {
				custom_fields_data['city'] = $scope.city.name;
			}
			if ('district' in $scope.default_fields && $scope.district) {
				custom_fields_data['district'] = $scope.district;
			}
			if ($scope.show_refer_and_earn) {
				custom_fields_data['referrer_code'] = $("input[name=referrer_code]").val();
			}
			if ($scope.signup_form_fields.length) {
				$scope.signup_form_fields.forEach(function(signup_field) {
					let value = $scope.signup_ng_model_mapping[signup_field[0]];
					custom_fields_data[signup_field[0]] = value;
					if (value === 'option_other_as_text_field') {
						custom_fields_data[signup_field[0]] = $(`#custom_${signup_field[0]}`).val();
					}
				});
			}
			if (Object.keys(custom_fields_data).length) {
				signup_data.custom_fields = custom_fields_data;
			}
			Object.keys(signup_data).forEach(function(key) {
				if (!signup_data[key]) {
					delete signup_data[key];
				}
			});
			if ('custom_fields' in signup_data) {
				Object.keys(signup_data.custom_fields).forEach(function(key) {
					if (!signup_data.custom_fields[key]) {
						delete signup_data.custom_fields[key];
					}
					if ($scope.signup_form_fields[2] === 'date') {	// If only the type is date do convert it to date convention
						let date = new Date(signup_data.custom_fields[key]);
						if (!isNaN(date) && date.toString() !== "Invalid Date") {
							let isoDate = date.toISOString().split('T')[0];
							date = new Date(isoDate);
							signup_data.custom_fields[key] = date.toLocaleDateString('en-GB');
						}
					}
				});
			}
			return signup_data;
		}

		$scope.signupVerifyEmail = function () {
			if ($scope.password == $scope.confirm_password) {
				let signup_data = userAllSignUpDetails();
				let formData = new FormData();
				$.each(signup_data, function(key, value) {
					if (key == "custom_fields"){
						formData.append(key, JSON.stringify(value));
					}
					else{
						formData.append(key, value);
					}
				});
				let req = {method:'POST', url:"/api/v2/auth/signup/st1?action=signup_verify_email", data:formData, headers:{'Content-Type': undefined }};
				let promise = $http(req).then(function(response) {
					if (response.data.status) {
						$(".Ts_email_verification").show();
						$(".Ts_loginPage").hide()
					}
					else {
						$scope.otp_data.error = response.data.msg;
					}
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
				return promise;
			}
		}

		$scope.signupVerifyEmailOtp = function () {
			$('#email_otp_varify_btn').prop('disabled', true);
			if ($scope.cookie_for_iPhone !== null) {
				let msg_parent = {
					'if_action': 'signup_otp_submit'
				}
				parent.postMessage(msg_parent, "*");
			}
			let otp =  $(".email_verification_code").val();
			let login_data = {
				"password": $scope.password,
				"username": $scope.email
			}
			let formData = new FormData();
			formData.append('otp', otp)
			let req = {method: 'POST', url: "/api/v2/auth/signup/st1?action=signup_verify_email_otp", data:formData, headers:{'Content-Type': undefined }};
			$http(req).then(function(response) {
				if (response.data.status) {
					let req = {method:'POST',url:"/api/v1/auth/login", data:login_data, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
					$http(req).then(function(response) {
						let auth_type = "signup";
						if (response.data.status) {
							notify_mo_engage_user_login_signup(auth_type, "edugorilla", true);
						}
						else {
							notify_mo_engage_user_login_signup(auth_type, "edugorilla", false, response.data.msg);
						}
					},
					function(error) {
						console.log("Something went wrong in auto login after signup! Please try again later!");
						$('#email_otp_varify_btn').prop('disabled', false);
					});
				}
				else {
					$scope.wrong_otp = "Invalid OTP!";
					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'signup_otp_submit_invalid_response'
						}
						parent.postMessage(msg_parent, "*");
					}
					$('#email_otp_varify_btn').prop('disabled', false);
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
				$('#email_otp_varify_btn').prop('disabled', false);
			});
		}

		$scope.signupVerifyMobile = function () {
			if ($scope.password == $scope.confirm_password) {
				let signup_data = userAllSignUpDetails();
				let formData = new FormData();
				$.each(signup_data, function(key, value) {
					if (key == "custom_fields"){
						formData.append(key, JSON.stringify(value));
					}
					else{
						formData.append(key, value);
					}
				});
				let req = {method:'POST', url:"/api/v2/auth/signup/st1?action=signup_verify_mobile", data:formData, headers:{'Content-Type': undefined }};
				let promise = $http(req).then(function(response) {
					if (response.data.status) {
						$(".Ts_mobile_verification").show();
						$(".Ts_loginPage").hide();
					}
					else {
						$scope.otp_data.error = response.data.msg;
					}
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
				return promise;
			}
		}

		$scope.signupVerifyMobileOtp = function () {
			$('#varify_otp_btn').prop('disabled', true);
			if ($scope.cookie_for_iPhone !== null) {
				let msg_parent = {
					'if_action': 'signup_otp_submit'
				}
				parent.postMessage(msg_parent, "*");
			}
			let otp =  $(".mobile_verification_code").val();
			let formData = new FormData();
			formData.append('otp', otp)
			let req = {method: 'POST', url: "/api/v2/auth/signup/st1?action=signup_verify_mobile_otp", data:formData, headers:{'Content-Type': undefined }};
			$http(req).then(function(response) {
				if (response.data.status) {
					login_data = {
						"username": $scope.phone_no || $scope.email,
						"password": $scope.password
					}
					// Login after OTP verification
					let req = {method:'POST',url:"/api/v1/auth/login", data:login_data, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
					$http(req).then(function(response) {
						let auth_type = "signup";
						if (response.data.status) {
							notify_mo_engage_user_login_signup(auth_type, "edugorilla", true);
						}
						else {
							notify_mo_engage_user_login_signup(auth_type, "edugorilla", false, response.data.msg);
						}
					},
					function(error) {
						console.log("Something went wrong in auto login after signup! Please try again later!");
						$('#varify_otp_btn').prop('disabled', false);
					});
				}
				else {
					$scope.wrong_otp = "Invalid OTP!";
					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'signup_otp_submit_invalid_response'
						}
						parent.postMessage(msg_parent, "*");
					}
					$('#varify_otp_btn').prop('disabled', false);
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
				$('#varify_otp_btn').prop('disabled', false);
			});
		}

		$scope.verify_otp = function() {
			$scope.otp_ = 1;
			let req = {method: 'POST',url: "/api/v1/auth/signup/st2",data: {"otp": $scope.otp,"phone": $scope.phone_no},headers: {'Content-Type': 'application/x-www-form-urlencoded'}};
			$http(req).then(function(response){
				$scope.otp_ = 0;
				if (response.data.status) {
					if(location.host == 'testseries.edugorilla.com') {
						fbq('track', 'CompleteRegistration');
					}
					// $scope.signup_process = 2;
					let req = {method:'POST',url:"/api/v1/auth/login", data:{"username": $scope.phone_no || $scope.email, "password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
					$http(req).then(function(response) {
						if (response.data.status) {
							$window.location.href = getUrlArgument("next");
						}
					},
					function(error) {
						console.log("Something went wrong in auto login after signup! Please try again later!");
					});
				}
				else {
					$scope.wrong_otp = "Invalid OTP!";
				}
			},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
		}

		$scope.resend_otp = function () {
			$scope.rr = $scope.r_diss = 1;
			$scope.resend_msg = "";
			let req = {method:'POST',url:"/api/v1/auth/signup/resendotp",data:{"phone":$scope.phone_no},headers:{'Content-Type':'application/x-www-form-urlencoded'}};
			$http(req).then(function(response){
				$scope.rr = 0;
				if (response.data.status) {
					$scope.resend_msg = "Success.";
					set_timer(60);
				}
				else {
					$scope.resend_msg = "Something went wrong!";
				}
			},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
		}

		$scope.iosGoogleLogin = function() {
			let msg_parent = {
				'if_action': 'ios_google_login_clicked'
			}
			parent.postMessage(msg_parent, "*");
		}

		$scope.iosAppleLogin = function() {
            let msg_parent = {
                'if_action': 'ios_apple_login_clicked'
            }
            parent.postMessage(msg_parent, "*");
        }

		$scope.signup = function () {
			$scope.signup_ = 1;
			$scope.phone_no = $("#phone_no").val();
			
			let country_data = $scope.intl_tel_input.getSelectedCountryData();
			$scope.country_code = country_data.dialCode;
		
			if ($scope.default_fields['phone'][3] && $scope.verificationType === 1 && $scope.country_code === '91') {
				if ($scope.cookie_for_iPhone !== null) {
					let msg_parent = {
						'if_action': 'signup_otp_verification_page_loading'
					}
					parent.postMessage(msg_parent, "*");
				}
				$scope.signupVerifyMobile().then(function () {
					$scope.signup_ = 0;
					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'signup_otp_verification_page_loaded'
						}
						parent.postMessage(msg_parent, "*");
					}
				});
			} else {
				if ($scope.default_fields['email'][3] && $scope.verificationType === 2 && !hide_email_section_for_clients) {
					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'signup_otp_verification_page_loading'
						}
						parent.postMessage(msg_parent, "*");
					}
					$scope.signupVerifyEmail().then(function () {
						$scope.signup_ = 0;
						if ($scope.cookie_for_iPhone !== null) {
							let msg_parent = {
								'if_action': 'signup_otp_verification_page_loaded'
							}
							parent.postMessage(msg_parent, "*");
						}
					});
				} else {
					// Disable email requirement
					if ($scope.default_fields['email']) {
						$scope.default_fields['email'][3] = false;
					}
					// Clear email model
					$scope.email = "";
					$scope.signupWithoutVerification().then(function () {
						$scope.signup_ = 0;
					});
				}
			}
		}

		$scope.applyReferralCode = function() {
			$('#apply_referral_code').prop('disabled', true);
			let url = '/api/v2/auth/signup/st1?action=verify_referrer_code';
			let referrer_code = $("input[name=referrer_code]").val();
			if (referrer_code.length != 10){
				$('#apply_referral_code').prop('disabled', false);
				$("#referral_code_message").text('Invalid Referral Code!');
				return false;
			}
			let data = {
				'referrer_code': referrer_code
			};
			$.post(url, data, function(response){
				if (!response.status){
					$('#apply_referral_code').prop('disabled', false);
				}
				$("#referral_code_message").css('color', `${response.status ? 'green' : 'red'}`);
				$("#referral_code_message").text(response.msg);
			}).fail(function () {
				$('#apply_referral_code').prop('disabled', false);
				alert("Server side error");
			});
		}

		$scope.clearErrorText = function() {
			if ($("input[name=referrer_code]").val().length === 0) {
				$("#referral_code_message").text('');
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

		$scope.loadCities = function(state){
			$scope.showCities = [];
			if (state) {
				for (let i = 0; i < $scope.allCities.length; i++) {
					if (state.id == $scope.allCities[i].state_id) {
						$scope.showCities.push($scope.allCities[i]);
					}
				}
				$scope.loadDistricts(state)
			} else {
				$scope.showCities.push($scope.allCities)
			}
		}

		$scope.loadDistricts = function(state){
			$scope.show_districts = [];
			for (let idx = 0; idx < $scope.all_districts.length; idx++) {
				if (state.id == $scope.all_districts[idx].state_id) {
					$scope.show_districts = $scope.all_districts[idx].districts;
				}
			}
		}

		// function for check all required fields are properly filled or not and password and confirm_password are same to enable the signup button  
		$scope.enableSignupButton = function(){
			let enable_signup = false;
			if ('phone' in $scope.default_fields && $scope.phone_no) {
				if (!$scope.is_international && $scope.phone_no.length !== 10) {
					return false;
				} else if (!$scope.intl_tel_input.isValidNumber() && $scope.is_international) {
					return false;
				} else {
					enable_signup = true;
				}
			}
			if ($scope.signup_ === 1){
				return false;
			}
			
			if ($scope.password && $scope.confirm_password) {
				if ($scope.password === $scope.confirm_password){
					enable_signup = true;
				} else {
					return false;
				}
			}
			$(':input[required]:visible').each(function(){
				if(!$(this).val().trim()) {
					enable_signup = false;
				}
			});
			$('.dropdown_select[required]:visible').each(function(){
				if($(this).val() !== "option_other_as_text_field") {
					$('.other_option_div').css('display', 'none');
				}
			})
			return enable_signup;
		}

		// In case if user is in between the non-login payment state, and wants to go-back to signin, and continue with non-login signin cycle
		$scope.createLogin = function () {
            var url = "/login"
            next = getUrlArgument("next");
            if (next != "") {
                url = "/login" + "?next=" + encodeURIComponent(next)
            }
            if ($scope.cookie_for_iPhone === '1') {
                // Send the app live status in login page url in case of iOS
                const is_app_live = getUrlArgument('is_app_live');
                url += next != "" ? `&is_app_live=${is_app_live}` : `?is_app_live=${is_app_live}`;
            }
            return url;
        }

		$scope.loginIphone = function () {
            let msg_parent = {
                'if_action': 'goto_login_page'
            }
            parent.postMessage(msg_parent, "*");
            window.location = $scope.createLogin();
        }

		$scope.openIphoneURL = function (url) {
			let msg_parent = {
                'if_action': 'signup_page_open_url',
				'if_data': url
            }
            parent.postMessage(msg_parent, "*");
		}

		$scope.togglePass = false;
        $scope.togglePassword = function () {
            $scope.togglePass = !$scope.togglePass;
        }

		$scope.toggle_confirm_pass = false;
        $scope.toggleConfirmPassword = function () {
            $scope.toggle_confirm_pass = !$scope.toggle_confirm_pass;
        }

		// Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/sign_up_'+lang_code+'.json'
			$http.get(json_file_path).then(function Success(response) {
				$scope.vernacularStaticTextContent = response.data;
				setHeadingsText();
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

		function showReferAndEarn() {
			let url = '/api/v1/generic_handler?action=refer_and_earn_feature_status';
			$.get(url, function(response) {
				if (response.status) {
					if(response.result.data){
						$scope.show_refer_and_earn = true;
					}
				}
			}).fail(function () {
				alert("Server side error");
			});
		}

		function setHeadingsText() {
            let url = '/signup?action=get_login_singup_features&version=1';
            $.get(url, function(response) {
				if (response.status) {
					$scope.getSignupFormFieldsData(response);
                    response_data = response.result.data.tag_line ? JSON.parse(response.result.data.tag_line) : {};
					$scope.verificationType = response.result.data['enabled_sms_provider'];
					// If SMS provider is enabled and the device is iPhone, then we strictly consider that SMS provider is not enbaled,
					// because our current vendors are unable to send SMS to international phone numbers, due to which users will not be able to signup.
					if ($scope.cookie_for_iPhone !== null && $scope.enabled_sms_provider && $scope.is_international) {
						$scope.enabled_sms_provider = false;
					}
                    if ('heading_1' in response_data){
                        $('#heading_1').html(response_data['heading_1']);
                    } else {
                        $('#heading_1').html($scope.vernacularStaticTextContent['hello']);
                    }
                    if ('heading_2' in response_data){
                        $('#heading_2').html(response_data['heading_2']);
                    } else {
                        $('#heading_2').html($scope.vernacularStaticTextContent['fill_details']);
                    }
				} else {
                    $('#heading_1').html($scope.vernacularStaticTextContent['hello']);
					$('#heading_2').html($scope.vernacularStaticTextContent['fill_details']);
					removeBaseLoader();
				}
				if ($scope.cookie_for_iPhone !== null) {
					let msg_parent = {
						'if_action': 'get_ios_app_build_version_and_google_config_client_id'
					}
					parent.postMessage(msg_parent, "*");
				}
			});
		}

		if(window.location.host === 'testportal.geoias.com') {
			$scope.signup_button_style = {
				"background": "#00AFEF",
				"border": "1px solid #00AFEF !important;"
			}
		}
	}]);
})(angular);
