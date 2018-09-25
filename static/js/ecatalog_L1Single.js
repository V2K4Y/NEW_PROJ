(function() {
var SinglePage = angular.module('SingleApp', []);

SinglePage.controller('SingleCtrl', ['$scope', '$http', function($scope, $http){
	$scope.allData = [];
	$scope.showData = {};
	$scope.currentIndex = 0;
	$scope.ajaxLoading = true;

	$scope.load = function () {
		$scope.getData();
	}
	$scope.getData = function () {
		var req = {
			method: 'GET',
			url: '/api/v1/ecatalog/L2/'+location.pathname.split('/')[2],
			headers: {'Content-Type' : 'application/json'}
		};
		$http(req).then(function (response) {
			if (response.status == 200) {
				$scope.allData = JSON.parse(JSON.stringify(response.data));
				$scope.showData = $scope.allData[0];
				$scope.ajaxLoading = false;
			}
		},
		function(error) {
            console.log("Something went wrong! Please try again later!");
        });
	}
	$scope.changeData = function (indexId) {
		$scope.showData = $scope.allData[indexId];
		$scope.currentIndex = indexId;
	}
}]);
})(angular);