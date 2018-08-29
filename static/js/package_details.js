(function(){
	var paymentapp = angular.module("paymentApp", []);
	paymentapp.controller('paymentCtrl', ['$scope', '$http', '$window', function($scope, $http, $window){
		$scope.product = [];
		$window.onload = function () {
			get_product_details();
		}
		var get_product_details = function () {
			$http({method:'GET', url:'/api/v1' + location.pathname, headers:{'Content-Type':'application/json'}}).then(function(response){
				if (response.status == 200) {
					$scope.product = JSON.parse(JSON.stringify(response.data));
				}
			});
		}
	}]);
})(angular);