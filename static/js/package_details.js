(function(){
	
	TestSeries.controller('paymentCtrl', ['$scope', '$sce', '$http', '$window', '$rootScope', '$interval', '$timeout', function($scope, $sce, $http, $window, $rootScope, $interval, $timeout){
		$scope.toTrustedHTML = function(html) {
			return $sce.trustAsHtml(html);
		}
		function getCookie(key) {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
        }
		$scope.product = [];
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
		$scope.load = function () {
			if(getCookie('eg_user')) {
				$scope.loggedin = true;
			}
			get_product_details();
			$interval(function () {
				var hiddenFieldForLogin = $("#hiddenFieldForLogin").val();
				if (hiddenFieldForLogin == 1) {
					$scope.loggedin = true;
				}
			},1000);
		}
		var get_product_details = function () {
			$http({method:'GET', url:'/api/v1' + location.pathname, headers:{'Content-Type':'application/json'}}).then(function(response){
				if (response.data.status) {
					$scope.product = response.data.result.data;
					$rootScope.root_user_data = response.data.result.user;
					$scope.totalPrice = $scope.product[2];
				}
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		}
		$scope.pack_discount = function (price, orig_price) {
			return Math.round(((orig_price-price)/orig_price)*100);
		}
		$scope.applyCoupon = function (couponCode) {
			$scope.couponLoading = true;
			$scope.couponError = "";
			var req = {
				method: 'POST',
				url: '/api/v1/couponApplyAjax',
				data: {
					'pack_id': location.pathname.split('/')[3],
					'coupon': couponCode
				},
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then(function (response) {
				if (response.data.status) {
					var data = response.data.result.data;
					$scope.couponResponse.status = true;
					$scope.couponResponse.discount = data.discount;
					$scope.totalPrice = parseFloat(($scope.product[2] - $scope.couponResponse.discount).toFixed(2));
					$scope.couponID = $scope.couponResponse.id;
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
		}
		$scope.removeCoupon = function () {
			$scope.couponResponse = {};
			$scope.totalPrice = $scope.product[2];
			$scope.couponApplied = false;
			$scope.coupon_code = null;
			$scope.couponID = null;
			$scope.couponError = "";
		}
		$scope.login = function(username, password) {
			$scope.loginMSG = "Please Wait...";
			$(".login_signup_msg").css('border-color', 'lightgreen');
			$(".login_signup_msg").css('background-color', 'lightgreen');
			var f_data = {"username": username,"password": password};
			var req = {method:'POST',url:"/api/v1/auth/login",data:f_data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
			$http(req).then(function(response){
				if(response.data.status) {
					if(response.data.result.data == 1) {
						$scope.loginMSG = "Login Successfull";
						$(".loginbtn").hide();
						$(".signupbtn").hide();
						$(".myaccountbtn").show();
						$scope.loggedin = true;
					}
					else {
						$scope.loginMSG = "Wrong credentials!";
						$(".login_signup_msg").css('border-color', 'lightsalmon');
						$(".login_signup_msg").css('background-color', 'lightsalmon');
					}
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		}
		$scope.signup = function(name, email, phone_no) {
			$(".signupLoadingPay").show();
			$scope.signupERROR = "";
			UNI_phone_no = phone_no.toString();
			var signup_data = {'full_name':name,'phone':phone_no.toString(),'email':email};
			var req = {method: 'POST',url: "/api/v1/auth/signup/st1",data:signup_data,headers:{'Content-Type':'application/x-www-form-urlencoded'}};
			$http(req).then(function(response){
				if (response.data.status) {
					$scope.otp_data = response.data.result;
					if ($scope.otp_data.data == 1) {
						$scope.signup_process = 1;
						set_timer(60);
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
		}
		$scope.verifyOTP = function (OTP_1, OTP_2, OTP_3, OTP_4, OTP_5, OTP_6) {
			$(".signupLoadingPay").show();
			var OTP = OTP_1+OTP_2+OTP_3+OTP_4+OTP_5+OTP_6;
			var req = {method: 'POST',url: "/api/v1/auth/signup/st2",data: {"otp": OTP,"phone": UNI_phone_no},headers: {'Content-Type': 'application/x-www-form-urlencoded'}};

			$http(req).then(function (response){
				if (response.data.status) {
					$scope.verifyMSG = "<p class='text-success'>Success!</p>";
					$timeout(function(){
						$(".loginbtn").hide();
						$(".signupbtn").hide();
						$(".myaccountbtn").show();
						$scope.loggedin = true;
					}, 1500);
				}
				else {
					$scope.verifyMSG = "<p class='text-danger'>Invalid OTP!</p>";
				}
				$timeout(function(){
					$scope.verifyMSG = "";
				}, 2000);
				$(".signupLoadingPay").hide();
			},
			function () {
				console.log('Something went wrong! Please try again later!');
			});
		}
		$scope.resendOTP = function () {
			var req = {method: 'POST',url: "/api/v1/auth/signup/resendotp",data: {"phone": UNI_phone_no},headers: {'Content-Type': 'application/x-www-form-urlencoded'}};

			$http(req).then(function (response){
				if (response.data.status) {
					$scope.resendMSG = "<p class='text-success'>Success!</p>";
				}
				else {
					$scope.resendMSG = "<p class='text-danger'>Failed!</p>";
				}
				$timeout(function(){
					$scope.resendMSG = "";
				}, 3000);
			},
			function () {
				console.log('Something went wrong! Please try again later!');
			});
		}
		function set_timer(time) {
			var resendTimer = $interval(function(){
				time--;
				$scope.resendTime = time;
				if (time < 1) {
					$interval.cancel(resendTimer);
				}
			},1000);
		}
		$scope.razorpay_st1 = function () {
			$("#signupLoadingPayment").show();
			var pack_id = $("#pack_id").val();
			var coupon_code = $("#coupon_code").val();
			var req = {
				method: 'POST',
				url: '/payment',
				data: {
					'coupon_code': coupon_code,
					'pack_id': pack_id,
					'gateway_type': 'razorpay'
				},
				headers: {'Content-Type': 'application/x-www-form-urlencoded'}
			}
			$http(req).then(function(response){
				if(response.data.status){
					$("#signupLoadingPayment").hide();
					var data = response.data.result.data;
					var options = {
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
						'handler': razorpay_response
					}
					var rzp1 = new Razorpay(options);
					rzp1.open();
				}
			},
			function () {
				console.log('Something went wrong! Please try again later!');
			});
		}
		var razorpay_response = function (result) {
			console.log(result);
			var req = {
				method: 'POST',
				url: '/payment/success_handler',
				data: {
					'gateway_type': 'razorpay',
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
			$http(req).then(function(response){
				if(response.data.status) {
					if(response.data.result.data == 1) {
						location.href = '/payment/success';
					}
				}
			},
			function (error) {
				console.log('Something went wrong! Please try again later!');
			});
		}
	}]);
})(angular);