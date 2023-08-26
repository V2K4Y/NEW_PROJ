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
		//Checking if the client is priveleged client or not
		$scope.is_priveledged_client = WHITELABEL_PRIVILEDGE_CLIENT;
		$scope.client_configurations = {
			"whitelabel_privilage_client": $scope.hostName === "testseries.edugorilla.com",
			"enabled_exam_campuscredentials": $scope.hostName === "exam.campuscredentials.com",
			"enabled_testguruonline": $scope.hostName === "testguruonline.com",
			"enabled_dpsfarrukhabad": $scope.hostName === "elearn.dpsfarrukhabad.org",
			"enabled_eepltest": $scope.hostName === "eepltest.in",
			"enabled_dishahub": $scope.hostName === "dishahub.com",
			"enabled_gyanubhav": $scope.hostName === "gyanubhav.in",
			"enabled_mymaxacademy": $scope.hostName === "mymaxacademy.com",
			"enabled_preparationexams":$scope.hostName === "preparationexams.com",
			"enable_mocktest247": $scope.hostName === "mocktest247.com",
			"enabled_educompusoft":  $scope.hostName === "educompusoft.com",
			"enabled_learnica": $scope.hostName === "learnica.co.in",
			"enable_ugcnettbr_talentblazer": $scope.hostName === "ugcnettbr.talentblazer.in",
			"enable_testseries_collegedunia": $scope.hostName === "testseries.collegedunia.com",
			"enabled_ambitiousbaba": $scope.hostName === "exam.ambitiousbaba.com",
			"enabled_pathprism": $scope.hostName === "pathprism.in",
			"enabled_examgoogle": $scope.hostName === "examgoogle.in",
			"enabled_iamnotfailed": $scope.hostName === "iamnotfailed.com",
			"enabled_myprepxl": $scope.hostName === "myprepxl.com",
			"enabled_gbrl_co_in": $scope.hostName === "gbrl.co.in",
			"enabled_pariksharthi": $scope.hostName === "pariksharthi.live",
			"enabled_competitionskul": $scope.hostName === "competitionskul.co.in",
			"enabled_loganpluspoint": $scope.hostName === "loganpluspoint.in",
			"enabled_testyourstats": $scope.hostName === "testyourstats.in",
			"enabled_questofeducation": $scope.hostName === "questofeducation.com",
			"enabled_fleamartedutest": $scope.hostName === "fleamartedutest.com",
			"enabled_we4uindia": $scope.hostName === "we4uindia.com",
			"enabled_ceqt": $scope.hostName === "ceqt.in",
			"enabled_acadole": $scope.hostName === "acadole.com",
			"enabled_thegenius": $scope.hostName === "thegenius.co.in",
			"enabled_skillio": $scope.hostName === "skillio.online",
			"enable_shikshaprapti": $scope.hostName === "shikshaprapti.com",
			"enable_assamtest": $scope.hostName === "test.assamtest.in",
			"enable_dishaayodhyaonline": $scope.hostName === "dishaayodhyaonline.com",
			"enable_booksmyexams": $scope.hostName === "booksmyexams.com",
			"enabled_rightexams": $scope.hostName === "rightexams.com",
			"enabled_knowup": $scope.hostName === "knowup.in",
			"enabled_xtremstudy": $scope.hostName === "xtremstudy.com",
			"enabled_testseries_ambitiousedu": $scope.hostName === "testseries.ambitiousedu.in",
			"enabled_courses_bankwhizz": $scope.hostName === "courses.bankwhizz.com",
			"enabled_testupacademy": $scope.hostName === "testupacademy.com",
			"enabled_jeeneetcareerkick": $scope.hostName === "jeeneetcareerkick.in",
			"enabled_cellularacademy": $scope.hostName === "cellularacademy.com",
			"enabled_tarkashonline": $scope.hostName === "tarkash.online",
			"enabled_learning_careerved": $scope.hostName === "learning.careerved.com"
		}	
		$('body').on('client_features_status_created', function () {
			$scope.getCurencySymbol();
		});

		$scope.getCurencySymbol = function () {
			let features_cookie = $.cookie('client_features_status');
			if (features_cookie != null) {
				let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
				$scope.currency_symbol = 'currency_symbol' in features_cookie_data ? features_cookie_data['currency_symbol'] : '₹';
			}
		}

		$scope.load = function() {
			function delete_cookie(name) {
                document.cookie = name +'=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
            }
			$scope.getCurencySymbol();
			$scope.getSignupFormFieldsData();
			getVernacularTextContent(getLanguageCode());
			$scope.get_states_cities_districts('countries');
			delete_cookie('gram_hatt_special_user');
			showReferAndEarn();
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
					}
				});
			}
		}

		$scope.setCountryCode = function () {
			$scope.phone_no_input = $("#phone_no")[0];
			// Initialise plugin
			if ($scope.currency_symbol === '₹') {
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
					if (!$scope.intl_tel_input.isValidNumber()) {
						$scope.invalid_phone_msg = $scope.vernacularStaticTextContent['validation_text'][2];
					}
				}
				// We hide '+' symbol from international phone input.
				$scope.phone_no = $scope.intl_tel_input.getNumber().toString().substring(1);
				if ($scope.phone_no.toString().substring(0, 2) === '91') {
					// If selected country is India then we only save phone number without country code.
					$scope.phone_no = $scope.phone_no.toString().substring(2);
				}
			}
		}

		$scope.get_states_cities_districts = function (arg) {
			let req = {method:"GET",url:"/static/json/" + arg + '.json',headers:{'Content-Type':'application/json'}};
			$http(req).then(function(response) {
				if (arg == "countries") {
					$scope.allCountries = JSON.parse(JSON.stringify(response.data));
					$scope.get_states_cities_districts('states');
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
							let req = {method:'POST',url:"/api/v1/auth/login", data:{"username": $scope.phone_no,"password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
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

		$scope.getSignupFormFieldsData = function () {
			let url = '/signup?action=get_login_singup_features';
			$.get(url, function(response) {
				if (response.status) {
					$scope.signup_ng_model_mapping = {};
					let temp = [];
					$scope.signup_form_fields = JSON.parse(response.result.data.signup_form_fields);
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
					}
					$scope.signup_form_fields = temp;
				}
			}).fail(function () {
				alert("Server side error");
			});
		}

		function userAllSignUpDetails() {
			let signup_data = {
				'full_name':$scope.full_name,
				'phone':$scope.phone_no,
				'email':$scope.email,
				'password':$scope.password,
				'conf_pass':$scope.confirm_password
			};
			let custom_fields_data = {};
			if ($scope.coaching_name && $scope.school_college_name && $scope.course_enrolled_for && $scope.qualification) {
				custom_fields_data = {
					coaching_name: ($scope.coaching_name == 'Other') ? $scope.custom_coaching_name : $scope.coaching_name,
					school_college_name: $scope.school_college_name,
					course_enrolled_for: $scope.course_enrolled_for,
					qualification: $scope.qualification
				}
				signup_data.custom_fields = custom_fields_data
			}
			if($scope.client_configurations.enabled_exam_campuscredentials) {
				custom_fields_data = {
					school_college_name: $scope.school_college_name != 'other' ? $scope.school_college_name : $scope.custom_college_name
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.class_name && $scope.coaching_name && $scope.father_name && $scope.dob) {
				custom_fields_data = {
					class_name: ($scope.class_name == 'Other') ? $scope.custom_class_name : $scope.class_name,
					coaching_name: $scope.coaching_name,
					father_name: $scope.father_name,
					dob: $scope.dob.toISOString().split('T')[0]
				}
				signup_data.custom_fields = custom_fields_data
			}
			if ($scope.client_configurations.enabled_testguruonline){
				custom_fields_data = {
					district: $("#district_name option:selected").text(),
					state: $("#state_name option:selected").text()
				}
				signup_data.custom_fields = custom_fields_data
			}
			if ($scope.hostName == 'recruitment.edugorilla.com') {
				signup_data.clg_name = $scope.clg_name ? $scope.clg_name : '';
				signup_data.job_profile = $scope.job_profile ? $scope.job_profile : '';
				signup_data.emp_type = $scope.emp_type ? $scope.emp_type : '';
			}
			if ($scope.client_configurations.enabled_dpsfarrukhabad) {
				custom_fields_data = {
					father_name: $scope.father_name,
					mother_name: $scope.mother_name,
					class_name: $scope.class_name
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if($scope.client_configurations.enabled_eepltest) {
				custom_fields_data = {
					referral_code: $scope.referral_code
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_ceqt) {
				custom_fields_data = {
					school_college_name: $scope.school_college_name
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_acadole) {
				custom_fields_data = {
					partner_code: $scope.partner_code,
					promoter_code: $scope.promoter_code
				};
				signup_data.custom_fields = custom_fields_data
			}
			if ($scope.referrer_code){
				custom_fields_data = {
					referrer_code: $scope.referrer_code
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if($scope.client_configurations.enabled_dishahub) {
				custom_fields_data = {
					school_college_name: $scope.school_college_name,
					state: $("select[name=state] option:selected").text()
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if($scope.client_configurations.enabled_gyanubhav) {
				custom_fields_data = {
					certificate_no: $scope.certificate_no
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_preparationexams) {
				custom_fields_data = {
					city: $("select[name=city] option:selected").text(),
					state: $("select[name=state] option:selected").text()
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_thegenius){
				custom_fields_data = {
					district: $("#district_name option:selected").text(),
					state: $("#state_name option:selected").text(),
					pincode: $scope.pincode
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if($scope.client_configurations.enabled_educompusoft) {
				custom_fields_data = {
					coaching_name: $scope.coaching_name
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_learnica) {
				custom_fields_data = {
					class_name: $scope.class_name
				}
				signup_data.custom_fields = custom_fields_data;
			}	
			if ($scope.client_configurations.enable_ugcnettbr_talentblazer) {
				custom_fields_data = {
					state: $("select[name=state] option:selected").text()
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_iamnotfailed) {
				custom_fields_data = {
					father_name: $scope.father_name,
					mother_name: $scope.mother_name,
					qualification: $scope.qualification,
					experience: $scope.experience,
					parents_occupation: $scope.parents_occupation
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_ambitiousbaba) {
				custom_fields_data = {
					exam_category: $scope.exam_category
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_myprepxl) {
				custom_fields_data = {
					state: $scope.state,
					city: $scope.city,
					year_of_passing: $scope.year_of_passing,
					stream_of_12th: $scope.stream_of_12th
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_gbrl_co_in) {
				custom_fields_data = {
					student_serial_number: $scope.student_serial_number,
					parent_type: $scope.parent_type,
					parent_name: $scope.parent_name,
					address: $scope.address,
					fees: $scope.fees,
					fee_receipt_number: $scope.fee_receipt_number
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_we4uindia) {
				custom_fields_data = {
					city: $("select[name=city] option:selected").text(),
					qualification: $scope.qualification,
					adhaar_or_pan: $scope.adhaar_or_pan
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_skillio) {
				custom_fields_data = {
					school_college_name: $scope.school_college_name,
					branch : $scope.branch,
					state : $("#state_name option:selected").text(),
					pincode : $scope.pincode
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enable_dishaayodhyaonline) {
				custom_fields_data = {
					father_name: $scope.father_name,
					class_name : $scope.class_name
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enable_booksmyexams) {
				custom_fields_data = {
					school_college_name: $scope.school_college_name
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_rightexams){
				custom_fields_data = {
					state: $("#state_name option:selected").text(),
					city: $("select[name=city] option:selected").text(),
					preference: $scope.preference === 'Other' ? $scope.custom_preference : $scope.preference
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_knowup){
				custom_fields_data = {
					school_college_name: $scope.custom_college_name
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_testseries_ambitiousedu) {
				custom_fields_data = {
					course_enrolled_for: $scope.course_enrolled_for
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_testupacademy) {
				custom_fields_data = {
					coaching_code: $scope.coaching_code
				};
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_jeeneetcareerkick) {
				custom_fields_data = {
					class_name: ($scope.class_name === 'Other') ? $scope.custom_class_name : $scope.class_name
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_cellularacademy) {
				custom_fields_data = {
					dob: $scope.dob.toISOString().split('T')[0],
					qualification: $scope.qualification,
					location: $scope.location
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_tarkashonline) {
				custom_fields_data = {
					coaching_name: $scope.coaching_name,
					pincode : $scope.pincode
				}
				signup_data.custom_fields = custom_fields_data;
			}
			if ($scope.client_configurations.enabled_learning_careerved){
				custom_fields_data = {
					state: $("#state_name option:selected").text(),
					city: $("select[name=city] option:selected").text(),
				}
				signup_data.custom_fields = custom_fields_data;
			}
			
			if ('country' in $scope.default_fields) {
				custom_fields_data['country'] = $scope.country.text;
			}
			if ('state' in $scope.default_fields) {
				custom_fields_data['state'] = $scope.state.name;
			}
			if ('city' in $scope.default_fields) {
				custom_fields_data['city'] = $scope.city.name;
			}
			if ('district' in $scope.default_fields) {
				custom_fields_data['district'] = $scope.district;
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
			signup_data.custom_fields = custom_fields_data;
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
					let date = new Date(signup_data.custom_fields[key]);
					if (!isNaN(date) && date.toString() !== "Invalid Date") {
						let isoDate = date.toISOString().split('T')[0];
						date = new Date(isoDate);
						signup_data.custom_fields[key] = date.toLocaleDateString('en-GB');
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
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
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
						"username": $scope.phone_no,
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
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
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

		$scope.iosGoogleLogin = function() {
			let msg_parent = {
				'if_action': 'ios_google_login_clicked'
			}
			parent.postMessage(msg_parent, "*");
		}

		$scope.signup = function () {
			$scope.signup_ = 1;
			if ($scope.enabled_sms_provider) {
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
				if ($scope.email != '' && $scope.email != undefined && !$scope.client_configurations.enable_testseries_collegedunia && !$scope.client_configurations.enabled_pathprism && !$scope.client_configurations.enabled_examgoogle && !$scope.client_configurations.enabled_pariksharthi &&  !$scope.client_configurations.enable_shikshaprapti && !$scope.client_configurations.enable_assamtest && !$scope.client_configurations.enabled_xtremstudy && !$scope.client_configurations.enabled_courses_bankwhizz) {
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
			let enable_signup = true;
			$(':input[required]:visible').each(function(){
				if(!$(this).val()) {
					enable_signup = false;
					return false;
				}
			});
			if ('phone' in $scope.default_fields && !$scope.hostName === 'recruitment.edugorilla.com') {
				if (!$scope.intl_tel_input.isValidNumber()) {
					enable_signup = false;
				}
			}
			if ($scope.signup_ === 1){
				enable_signup = false
			}
			if ($scope.password !== $scope.confirm_password){
				enable_signup = false
			}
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
			var languageCode = $.cookie("lang");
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
            let url = '/signup?action=get_login_singup_features';
            $.get(url, function(response) {
				if (response.status) {
                    response_data = response.result.data.tag_line ? JSON.parse(response.result.data.tag_line) : {};
					$scope.enabled_sms_provider = response.result.data['enabled_sms_provider'];
					// If SMS provider is enabled and the device is iPhone, then we strictly consider that SMS provider is not enbaled,
					// because our current vendors are unable to send SMS to international phone numbers, due to which users will not be able to signup.
					if ($scope.cookie_for_iPhone !== null && $scope.enabled_sms_provider) {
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
				}
				if ($scope.cookie_for_iPhone !== null) {
					let msg_parent = {
						'if_action': 'signup_page_loaded',
						'if_data': getUrlArgument("next")
					}
					// Calling with timeout as there was slight jerking effect coming
					setTimeout(() => { parent.postMessage(msg_parent, "*"); }, 700);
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
