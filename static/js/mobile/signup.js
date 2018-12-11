(function() {
	
	TestSeries.controller('signupCtrl', ['$scope', '$http', '$interval', '$window', '$timeout', function($scope, $http, $interval, $window, $timeout){
		$scope.signup_process = 0;
		$scope.rr = $scope.r_diss = $scope.otp_ = $scope.signup_ = $scope.signupfinal_ = 0;
		$scope.timer = 60;
		$scope.otp_data = {};
		$scope.verified_data = {};
		var phone_no = "";
		$scope.wrong_otp = $scope.resend_msg = "";
		$scope.showCities = $scope.allStates = $scope.allCities = $scope.showCOI = [];
		$scope.go_fb_login = 1;
		$scope.go_fb_login_error = "";
		$scope.phoneVerifyProgress = false;
		$scope.go_fb_login_error_otp = "";
		$scope.resent_fb_go = false;
		$scope.resend_fb_go_msg = "";
		$scope.fb_go_otp_verified = false;

		$scope.load = function(){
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
			$scope.signup_ = 1;
			phone_no = $scope.phone_no;
			var signup_data = {'full_name':$scope.full_name,'phone':$scope.phone_no,'email':$scope.email,'password':$scope.password,'conf_pass':$scope.confirm_password};
			if ($scope.password == $scope.confirm_password) {
				var req = {method: 'POST',url: "/api/v1/auth/signup/st1",data:signup_data,headers:{'Content-Type':'application/x-www-form-urlencoded'}};
				$http(req).then(function(response) {
					$scope.signup_ = 0;
					if (response.status == 200) {
						$scope.otp_data = JSON.parse(JSON.stringify(response.data));
						if ($scope.otp_data.status == true) {
							$scope.signup_process = 1;
							set_timer(60);
						}
					}
				},
	            function(error) {
	                console.log("Something went wrong! Please try again later!");
	            });
			}
		}

		$scope.verify_otp = function() {
			$scope.otp_ = 1;
			var req = {method: 'POST',url: "/api/v1/auth/signup/st2",data: {"otp": $scope.otp,"phone": phone_no},headers: {'Content-Type': 'application/x-www-form-urlencoded'}};
			$http(req).then(function(response){
				if (response.status == 200) {
					$scope.otp_ = 0;
					if (response.data == 1) {
						$scope.signup_process = 2;
					}
					else {
						$scope.wrong_otp = "Invalid OTP!";
					}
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
				if (response.status == 200) {
					if (response.data == 1) {
						$scope.resend_msg = "Success.";
						set_timer(60);
					}
					else {
						$scope.resend_msg = "Something went wrong!";
					}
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
		$scope.signup_last = function () {
			var coi_ids = [];
			for (var i = 0; i < $scope.COI.length; i++) {
				coi_ids.push($scope.COI[i][0]);
			}			
			$scope.signupfinal_ = 1;
			var signup_data = {'state':$scope.state.name, 'city':$scope.city.name, 'state':$scope.state.name, 'qualification':$scope.qualification, 'coi':coi_ids};
			if ($scope.terms_condition == true) {
				var req = {method: 'POST',url: "/api/v1/auth/signup/st3",data:signup_data,headers:{'Content-Type':'application/json'}};
				$http(req).then(function(response){
					$scope.signupfinal_ = 0;
					if (response.status == 200) {
						if (response.data == 1) {
							var req = {method:'POST',url:"/api/v1/auth/login", data:{"username": $scope.email,"password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
							$http(req).then(function(response) {
								if (response.status == 200) {
									if (response.data == 1) {
										$window.location.href = getUrlArgument("next");
									}
								}
							},
							function(error) {
								console.log("Something went wrong in auto login after signup! Please try again later!");
							});
						}
					}
				},
	            function(error) {
	                console.log("Something went wrong! Please try again later!");
	            });
			}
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
				if (response.status == 200) {
					$scope.showCOI = JSON.parse(JSON.stringify(response.data));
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
		
		$scope.verify_go_fb_phone = function (phone_no) {
			var token = document.getElementById('temp').value;
			if(phone_no && token) {
				$scope.go_fb_login_error = "";
				$scope.go_fb_login_error_otp = "";
				$scope.phoneVerifyProgress = true;
				var req = {
					method: 'POST',
					url: '/api/v1/auth/loginsignup/fb/go/st2',
					data: {
						'phone_no': phone_no,
						'token': token
					},
					headers: {
						'Content-Type':'application/json'
					}
				};
				$http(req).then(function (response){
					var data = JSON.parse(JSON.stringify(response.data));
					if (data.status) {
						$scope.go_fb_login = 2;
						$scope.token_re = token;
						$scope.fb_go_phone_no_re = phone_no;
					}
					else {
						$scope.go_fb_login_error = data.error;
					}
					$scope.phoneVerifyProgress = false;
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
			}
		}

		$scope.otp_verify_fb_go_user = function (otp, phone, token) {
			if (otp && phone && token) {
				$scope.go_fb_login_error_otp = "";
				$scope.fb_go_otp_verified = true;
				$scope.resend_fb_go_msg = "";
				var req = {
					method: 'POST',
					url: '/api/v1/auth/loginsignup/fb/go/st3',
					data: {
						'otp': otp,
						'phone_no': phone,
						'token': token
					},
					headers: {
						'Content-Type':'application/json'
					}
				};
				$http(req).then(function(response){
					if(response.data==1){
						$scope.go_fb_login = 3;
						$timeout(function(){
							next = getUrlArgument("next");
							if (next) {
								window.location.href = getUrlArgument("next");
							}
							else {
								window.location.href = '/';
							}
						}, 2000);
					}
					else {
						$scope.go_fb_login_error_otp = "Invalid OTP!";
					}
					$scope.fb_go_otp_verified = false;
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
			}
		}

		$scope.resend_otp_go_fb = function (phone_no, token) {
			if(phone_no && token) {
				$scope.resent_fb_go = true;
				$scope.resend_fb_go_msg = "";
				$scope.go_fb_login_error_otp = "";
				var req = {
					method: 'POST',
					url: '/api/v1/auth/loginsignup/fb/go/st2',
					data: {
						'phone_no': phone_no,
						'token': token
					},
					headers: {
						'Content-Type':'application/json'
					}
				};
				$http(req).then(function (response){
					var data = JSON.parse(JSON.stringify(response.data));
					if(data.status) {
						$scope.resent_fb_go = false;
						$scope.resend_fb_go_msg = "success";
					}
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
			}
		}
	}]);
})(angular);