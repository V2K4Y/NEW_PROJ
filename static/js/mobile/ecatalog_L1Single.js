(function() {

TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
	$scope.allData = [];
	$scope.ajaxLoading = true;
	$scope.whitelabel_priviledge_client = WHITELABEL_PRIVILEDGE_CLIENT;
	$scope.show_post_exam_requirements_button = false;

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
			data = response.data;
			if (data.status) {
				$scope.allData = data.result.data;
				$rootScope.root_user_data = data.result.user;
				$scope.ajaxLoading = false;
				$scope.show_post_exam_requirements_button = true;
				angular.element('footer').slideDown(500);
			}
		},
		function(error) {
            console.log("Something went wrong! Please try again later!");
        });
	}
}]);
})(angular);