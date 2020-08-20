(function(){
	var paymentapp = angular.module("paymentApp", []);
	paymentapp.controller('paymentCtrl', ['$scope', '$sce', '$http', '$window', function($scope, $sce, $http, $window){
		$scope.toTrustedHTML = function(html) {
			return $sce.trustAsHtml(html);
		}
		
		$scope.product = [];
		$scope.load = function () {
			get_product_details();
			if($scope.product[7]){
				$("#error_modal").modal();
			}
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