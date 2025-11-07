(function() {

TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
	$scope.allData = [];
	$scope.showData = {};
	$scope.currentIndex = 0;
	$scope.whitelabel_priviledge_client = WHITELABEL_PRIVILEDGE_CLIENT;
	$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
	$scope.lang_code = getLanguageCode();

	$scope.load = function () {
		$scope.getData();
		getHomeText();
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
				$scope.showData = $scope.allData[0];
				removeBaseLoader();
				!window.HIDE_FOOTER_FOR_CLIENT ? angular.element('footer').slideDown(500) : '';
			}
		},
		function(error) {
            console.log("Something went wrong! Please try again later!");
        });
	}
	// initialize language code
	function getLanguageCode() {
		let languageCode = $.cookie("lang") || getDefaultLang();
		if (!languageCode) {
			languageCode = "1";
		}
		return languageCode;
	}

	function getHomeText() {
		let home_text = {"1":"Home","2":"होम","14":"Inicio","15":"الرئيسية"};
		$('#home_text a').text(home_text[getLanguageCode()]);
	}
	$scope.changeData = function (indexId) {
		$scope.showData = $scope.allData[indexId];
		$scope.currentIndex = indexId;
	}
}]);
})(angular);