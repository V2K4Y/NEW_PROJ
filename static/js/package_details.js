(function(){
	var paymentapp = angular.module("paymentApp", []);
	paymentapp.controller('paymentCtrl', ['$scope', '$sce', '$http', '$window', function($scope, $sce, $http, $window){
		$scope.toTrustedHTML = function(html) {
			return $sce.trustAsHtml(html);
		}
		
		$scope.product = [];
		$scope.load = function () {
			get_product_details();
		}
		var get_product_details = function () {
			$http({method:'GET', url:'/api/v1' + location.pathname, headers:{'Content-Type':'application/json'}}).then(function(response){
				if (response.status == 200) {
					$scope.product = JSON.parse(JSON.stringify(response.data));
				}
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		}
		$scope.pack_discount = function (price, orig_price) {
			return Math.round(((orig_price-price)/orig_price)*100);
		}
	}]);
})(angular);