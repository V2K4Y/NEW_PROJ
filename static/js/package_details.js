(function(){
	
	TestSeries.controller('paymentCtrl', ['$scope', '$sce', '$http', '$window', '$rootScope', function($scope, $sce, $http, $window, $rootScope){
		$scope.toTrustedHTML = function(html) {
			return $sce.trustAsHtml(html);
		}
		
		$scope.product = [];
		$scope.totalPrice = 0;
		$scope.couponApplied = false;
		$scope.couponResponse = {};
		$scope.couponID = null;
		$scope.coupon_code = null;
		$scope.couponLoading = false;
		$scope.couponError = "";
		$scope.load = function () {
			get_product_details();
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
	}]);
})(angular);