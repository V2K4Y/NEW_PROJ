(function() {
    TestSeries.controller('loginCtrl', ['$scope', '$http', '$window', '$interval', '$timeout', function($scope, $http, $window, $interval, $timeout){
        $scope.go_fb_login = 1;
		$scope.go_fb_login_error = "";
		$scope.phoneVerifyProgress = false;
		$scope.go_fb_login_error_otp = "";
		$scope.resent_fb_go = false;
		$scope.resend_fb_go_msg = "";
		$scope.fb_go_otp_verified = false;
        $scope.load = function () {
            $scope.loadder();
        }
        $scope.loadder = function () {
            $scope.logedin = $scope.fp = $scope.rot = $scope.rot_r = $scope.rot_v = $scope.sl = $scope.ph = 0;
            $scope.timer = '(60)';
            $scope.s = $scope.wrong_otp = '';
            $scope.o_data = {};
            var phone = 0;
            if ($scope.interval_count) {
                $interval.cancel($scope.interval_count);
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
        $scope.signin = function(formName) {
            if($scope.sl == 0) {
                $scope.sl = 1;
                $scope.logedin = 0;
                var f_data = {"username": formName.$$element[0][0].value,"password": formName.$$element[0][1].value};
                var req = {method:'POST',url:"/api/v1/auth/login",data:f_data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
                $http(req).then(function(response){
                    $scope.sl = 0;
                    if (response.status == 200) {
                        if (response.data == 1) {
                            $scope.logedin = 1;
                            $window.location.href = getUrlArgument("next");
                        }
                        else {
                            $scope.logedin = 2;
                        }
                    }
                },
                function(error) {
                    console.log("Something went wrong! Please try again later!");
                });
            }
            else {
                return false;
            }
        }
        $scope.send_otp = function (){
            phone = $scope.phone_no;
            $scope.rot = 1;
            $scope.s = '';
            var req = {method:'POST',url:'/api/v1/auth/forgotpasswordst1',data:{'phone':phone},headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
            $http(req).then(function (response) {
                if (response.status == 200) {
                    $scope.o_data = JSON.parse(JSON.stringify(response.data));
                    if ($scope.o_data.status) {
                        $scope.ph = 1;
                        set_timer(60);
                    }
                    $scope.rot = 0;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        var set_timer = function(net_time) {
            console.log(net_time);
            $scope.interval_count = $interval(function() {
                if (net_time < 1) {
                    $interval.cancel($scope.interval_count);
                }
                $scope.timer = "("+net_time+")";
                net_time --;
            }, 1000);
        }
        $scope.verify_otp = function (){
            $scope.rot_v = 1; $scope.s = $scope.wrong_otp = '';
            var req = {method:'POST',url:'/api/v1/auth/forgotpasswordst2',data:{'phone':phone,'otp':$scope.otp},headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
            $http(req).then(function (response) {
                if (response.status == 200) {
                    if (response.data == 1) {
                        $scope.ph = 2;
                    }
                    else {
                        $scope.wrong_otp = "Invalid OTP!!";
                    }
                    $scope.rot_v = 0;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.resend_otp = function (){
            $scope.rot_r = 1; $scope.s = $scope.wrong_otp = '';
            var req = {method:'POST',url:'/api/v1/auth/forgotpasswordst1',data:{'phone':phone},headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
            $http(req).then(function (response) {
                if (response.status == 200) {
                    if (response.data.status) {
                        $scope.s = "Success";
                        set_timer(60);
                    }
                    $scope.rot_r = 0;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.createSignup = function () {
            var url = "/signup"
            next = getUrlArgument("next");
            if (next != "") {
                url = "/signup" + "?next=" + encodeURIComponent(next)
            }
            return url;
        }

        $scope.togglePass = false;
        $scope.togglePassword = function () {
            $scope.togglePass = !$scope.togglePass;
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