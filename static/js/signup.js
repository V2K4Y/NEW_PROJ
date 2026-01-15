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
		$scope.customFields = {};
		$scope.vernacularStaticTextContent = null
		$scope.show_refer_and_earn = false;
		$scope.signup_form_fields = {};
		$scope.location_fields_data = {};
		$scope.default_fields = {};
		$scope.element_width = 0;
		$scope.country_code = '';
		$scope.is_international = false;
		$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
		//Checking if the client is priveleged client or not
		$scope.is_priveledged_client = WHITELABEL_PRIVILEDGE_CLIENT;
		$('body').on('client_features_status_created', function() {
            $scope.setCountryCode();
			$scope.ft_active_creator_mode = checkCreatorModeStatus();
        });
		$('body').on('language_set', function() {
			getVernacularTextContent(getLanguageCode());
			$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
		});
		// Determine if footer should be hidden for specific clients
		const hide_email_section_for_clients = ['resojhansi.com'].includes($scope.hostName);
        $scope.hide_text = ["app.onlinepcmb.com", "testseries.iitianschoice.com", "testseries.gameacademy.in"].includes($scope.hostName);
        $scope.custom_vernacular_text = "testseries.ugcnetcoaching.in" === $scope.hostName;
		$scope.login_signup_image_style = {}
		$scope.load = function(){
			$scope.ft_active_creator_mode = checkCreatorModeStatus();
			getBackgroundImage();
			showReferAndEarn();
			function delete_cookie(name) {
                document.cookie = name +'=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
            }
			getVernacularTextContent(getLanguageCode());
			delete_cookie('gram_hatt_special_user');
			let client_features_value = getLocalStorageByName('client_features_status');
			let api_response_data = JSON.parse(client_features_value);
			if (api_response_data['ft_allow_sso']) {
				$('.sso_block').show();
			}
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
			let client_features_value = localStorage.getItem('client_features_status');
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
				$('.iti__country-list').css("text-align", "right");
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

		$scope.getSignupFormFieldsData = function (response) {
			$scope.signup_ng_model_mapping = {};
			let temp = [];
			$scope.signup_form_fields = JSON.parse(response.result.data.signup_form_fields);
			$scope.$apply(function() {
				$scope.signup_form_fields.forEach(function (signup_field) {
					if (['full_name', 'email', 'phone', 'password'].includes(signup_field[0]) || (['country', 'state', 'district', 'city'].includes(signup_field[0]) && signup_field[2] == 'default_dropdown')) {
						$scope.default_fields[signup_field[0]] = signup_field;
					} else {
						temp.push(signup_field);
					}
					$scope.signup_ng_model_mapping[signup_field[0]] = null;
				});
				if ('phone' in $scope.default_fields) {
					$scope.setCountryCode();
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

		function getBackgroundImage() {
			let url = '/api/v1/generic_handler?action=get_login_singup_image_url';
			let decide_margin = $scope.textDirectionCSS === 'rtl' ? "margin-left" : "margin-right";
			$.get(url, function(response) {
				if (response.status) {
					$scope.login_signup_image_style = {
						"width": "100%",
						"background": `url('${response.result.data}') no-repeat center`,
						"background-position": "center center",
						"background-size": "contain",
						decide_margin: "-10px"
					}
				} else {
                    $('#background_img').addClass('ts_lg_leftPart');
					if ($scope.textDirectionCSS === 'rtl') {
						$('#background_img').attr("style", "margin-left: -10px !important; margin-right: 0 !important;");
					}
                }
			}).fail(function () {
				alert("Server side error");
			});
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

		$scope.setWidth = function () {
			$scope.element_width = document.querySelector(`input[name='full_name']`).offsetWidth;
		}

		$scope.applyReferralCode = function() {
			$('#apply_referral_code').prop('disabled', true);
			let url = '/api/v2/auth/signup/st1?action=verify_referrer_code';
			let referrer_code = $("input[name=referrer_code]").val();
			if (referrer_code.length != 10){
				$('#apply_referral_code').prop('disabled', false);
				$("#referral_code_message").text('Invalid Referral Code!');
				$("#referral_code_message").css('color', 'red');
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

		function setTaglineHeadingTextOnBackgroundImage() {
            let url = '/signup?action=get_login_singup_features&version=1';
            $.get(url, function(response) {
				if (response.status) {
					$scope.getSignupFormFieldsData(response);
					response_data = response.result.data.tag_line ? JSON.parse(response.result.data.tag_line) : {};
					$scope.verificationType = response.result.data['enabled_sms_provider'];
                    if ('tag_line' in response_data){
                        $('#tag_line').html(response_data['tag_line']);
                    } else {
                        $('#tag_line').html(`${$scope.vernacularStaticTextContent['para_text_1'][0]}`);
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
					$('#tag_line').html(`${$scope.vernacularStaticTextContent['para_text_1'][0]}`);
					$('#heading_1').html($scope.vernacularStaticTextContent['hello']);
					$('#heading_2').html($scope.vernacularStaticTextContent['fill_details']);
					removeBaseLoader();
				}
			});
        }

		function userAllSignUpDetails() {
			let signup_data = {
				'full_name':$scope.full_name,
				'phone':$scope.phone_no,
				'email':$scope.email,
				'password':$scope.password,
				'conf_pass':$scope.confirm_password,
				'state':$scope.state,
			};
			if ($scope.country_code && $scope.country_code !== '91') {
				signup_data['country_code'] = $scope.country_code;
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
			if (($scope.password == $scope.confirm_password) && ($scope.email != '')) {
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

		$scope.signupVerifyMobileOtp = function () {
			let otp =  $(".mobile_verification_code").val();
			$('#varify_otp_btn').prop('disabled', true);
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
					let req = {method:'POST',url:"/api/v1/auth/login", data:{"username": $scope.phone_no,"password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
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

		$scope.signup = function () {
			$scope.signup_ = 1;
			$scope.phone_no = $("#phone_no").val();
			
			let country_data = $scope.intl_tel_input.getSelectedCountryData();
			$scope.country_code = country_data.dialCode;
			if ($scope.default_fields['phone'][3] && $scope.verificationType === 1 && $scope.country_code === '91') {
				$scope.signupVerifyMobile().then(function () {
					$scope.signup_ = 0;
				});
			} else {
				if ($scope.default_fields['email'][3] && $scope.verificationType === 2 && !hide_email_section_for_clients) {
					$scope.signupVerifyEmail().then(function () {
						$scope.signup_ = 0;
					});
				} else if ($scope.default_fields['email'][3] && $scope.verificationType === 3) {
					$scope.signupWithoutVerification().then(function () {
						$scope.signup_ = 0;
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
			for (var i = 0; i < $scope.allCities.length; i++) {
				if (state.id == $scope.allCities[i].state_id) {
					$scope.showCities.push($scope.allCities[i]);
				}
			}
			$scope.loadDistricts(state);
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
			return enable_signup;
		}

		// In case if user is in between the non-login payment state, and wants to go-back to signin, and continue with non-login signin cycle
		$scope.createLogin = function () {
            var url = "/login"
            next = getUrlArgument("next");
            if (next != "") {
                url = "/login" + "?next=" + encodeURIComponent(next)
            }
            return url;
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
				setTaglineHeadingTextOnBackgroundImage();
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