var notify_mo_engage_user_login_signup;
(function() {
	
	TestSeries.controller('signupCtrl', ['$scope', '$http', '$interval', '$window', '$timeout', '$location', function($scope, $http, $interval, $window, $timeout, $location){
		$scope.signup_process = 0;
		$scope.rr = $scope.r_diss = $scope.otp_ = $scope.signup_ = $scope.signupfinal_ = 0;
		$scope.timer = 60;
		$scope.otp_data = {};
		$scope.verified_data = {};
		var phone_no = "";
		$scope.wrong_otp = $scope.resend_msg = "";
		$scope.showCities = $scope.allStates = $scope.allCities = $scope.showCOI = [];
		$scope.hostName = $location.host();
		$scope.vernacularStaticTextContent = null

		$scope.load = function(){
			getVernacularTextContent(getLanguageCode())
			$scope.get_states_cities('states');
		}
		$scope.get_states_cities = function (arg) {
			var req = {method:"GET",url:"/static/json/" + ((arg == 'states') ? "states": "cities") + '.json',headers:{'Content-Type':'application/json'}};
			$http(req).then(function(response) {
				if (arg == "states") {
					$scope.allStates = JSON.parse(JSON.stringify(response.data));
					$scope.get_states_cities('cities');
				}
				else {
					$scope.allCities = JSON.parse(JSON.stringify(response.data));
					$scope.get_COI();	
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
		$scope.signup = function () {
			$scope.otp_data.error = "";
			$scope.signup_ = 1;
			phone_no = $scope.phone_no;
			var signup_data = {
				'full_name':$scope.full_name,
				'phone':$scope.phone_no,
				'email':$scope.email,
				'password':$scope.password,
				'conf_pass':$scope.confirm_password
			};
			if ($scope.coaching_branch && $scope.school_college_name && $scope.course_enrolled_for && $scope.qualification) {
				$scope.customFields = {
					coaching_branch: ($scope.coaching_branch == 'Other') ? $scope.custom_coaching_branch : $scope.coaching_branch,
					school_college_name: $scope.school_college_name,
					course_enrolled_for: $scope.course_enrolled_for,
					qualification: $scope.qualification
				}
				signup_data.custom_fields = $scope.customFields;
			}
			var signup_data = {'full_name':$scope.full_name,'phone':$scope.phone_no,'email':$scope.email,'password':$scope.password,'conf_pass':$scope.confirm_password};
			if ($scope.hostName == 'recruitment.edugorilla.com') {
				signup_data.clg_name = $scope.clg_name ? $scope.clg_name : '';
				signup_data.job_profile = $scope.job_profile ? $scope.job_profile : '';
				signup_data.emp_type = $scope.emp_type ? $scope.emp_type : '';
			}
			if ($scope.password == $scope.confirm_password) {
				var req = {method: 'POST',url: "/api/v2/auth/signup/st1",data:signup_data,headers:{'Content-Type':'application/x-www-form-urlencoded'}};
				$http(req).then(function(response) {
					$scope.signup_ = 0;
					if (response.data.status) {
						$scope.otp_data = response.data.result;
						if ($scope.otp_data.data == 1) {
							if (typeof ga != "undefined") { // checks to call ga event only if available to prevent errors
								if (ga.getAll().length > 0 && typeof ga.getAll()[0].send != "undefined") {
									ga.getAll()[0].send('event', 'Sign up Form', 'Signup', 'Lead'); // Calling ga event tracking as signup is successful
								}
							}
							var req = {method:'POST',url:"/api/v1/auth/login", data:{"username": phone_no,"password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
							$http(req).then(function(response) {
								if (response.data.status) {
									notify_mo_engage_user_login_signup("edugorilla", "signup");
								}
							},
							function(error) {
								console.log("Something went wrong in auto login after signup! Please try again later!");
							});
						}
					}
					else {
						$scope.otp_data.error = response.data.msg;
					}
				},
	            function(error) {
	                console.log("Something went wrong! Please try again later!");
	            });
			}
		}

		notify_mo_engage_user_login_signup = function(source="edugorilla", event="Signup_Web"){
            // source can also be equal to "google","facebook" this is used to differentiate the type of login
            // NOTE : This function is also used in response of google and facebook login so on removing this function keep in mind to remove from there as well.
            $.get("/api/v2/mytests/profilecard", function(response){
                if (response.status) {
                    try {
                        Moengage.add_user_name(response.result.data.name);
                        Moengage.add_email(response.result.data.email);
                        Moengage.add_mobile(response.result.data.phone_no);
                        Moengage.add_user_attribute("address", response.result.data.address);
                        Moengage.add_unique_user_id(response.result.data.user_id);
                        Moengage.track_event(event, {
                            "source": source
                        });
                    } catch(err) {
                        console.log("Moengage Error : " + err)
                    }
					if (source == 'google' || source == 'facebook') {
						Moengage.track_event('Social_Signup_Web', {
							"source": source,
							"username": response.result.data.name,
							"email": response.result.data.email,
							"mobile": response.result.data.phone_no,
							"address": response.result.data.address
						});
					}
                }
                setTimeout(function() {
                    window.location.href = getUrlArgument("next");
                }, 500); // Timeout to let the above moengage request complete.
            }).fail(function() {
                console.log("Something went wrong! Please try again later!");
            });
        }

		$scope.verify_otp = function() {
			$scope.otp_ = 1;
			var req = {method: 'POST',url: "/api/v1/auth/signup/st2",data: {"otp": $scope.otp,"phone": phone_no},headers: {'Content-Type': 'application/x-www-form-urlencoded'}};
			$http(req).then(function(response){
				$scope.otp_ = 0;
				if (response.data.status) {
					if(location.host == 'testseries.edugorilla.com') {
						fbq('track', 'CompleteRegistration');
					}
					// $scope.signup_process = 2;
					var req = {method:'POST',url:"/api/v1/auth/login", data:{"username": phone_no,"password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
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
			var req = {method:'POST',url:"/api/v1/auth/signup/resendotp",data:{"phone":phone_no},headers:{'Content-Type':'application/x-www-form-urlencoded'}};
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
		}

		$scope.get_COI = function () {
			$http({method:'GET',url:'/api/v1/auth/signup/getL1',headers:{'Content-Type':'application/json'}}).then(function(response){
				if (response.data.status) {
					$scope.showCOI = response.data.result.data;
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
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

		// Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/sign_up_'+lang_code+'.json'
			$http.get(json_file_path).then(function Success(response) {
				$scope.vernacularStaticTextContent = response.data;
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
	}]);
})(angular);