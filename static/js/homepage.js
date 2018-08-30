(function() {

var AllTest = angular.module('AllTestApp', ['ngAnimate']);

AllTest.config(['$locationProvider',function($locationProvider) {
	$locationProvider.html5Mode(true);
}]);

AllTest.run(['$rootScope', '$sce', function($rootScope, $sce) {
    $rootScope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}

	$rootScope.min_converter = function(sec_) {
		var min = Math.floor(sec_/60);
		var sec = Math.floor(sec_ - (min*60));
		return min + " Min " + ((sec>0) ? sec + " Sec": "");
	}
}]);

AllTest.filter("ucwords", function () {
    return function (input){
        if(input) {
        	input = input.replace("_", " ");
        	input = input.toLowerCase().replace(/\b[a-z]/g, function(letter) {
            	return letter.toUpperCase();
        	});
        }
        return input; 
    }    
});

AllTest.controller('AllTestCtrl', ['$scope', '$http', '$window', '$location', function($scope, $http, $window, $location){
    $scope.test_data = $scope.show_data = {};
    $scope.ajaxLoading = false;
    $scope.update_conf = true;
    var id_s = 0;
    $scope.load = function() {
        $scope.all_test_details("GET", "/api/v1/ecatalog/L1", false, 0);
    }
    $scope.all_test_details = function (req_method, req_url, sub_data, index_id) {
        var req = {
            method: req_method,
            url: req_url,
            headers: {
                'Content-Type': 'application/json'
            }
        };
        $http(req).then( function (response) {
            if (response.status == 200) {
                if (!sub_data) {
                    $scope.test_data = JSON.parse(JSON.stringify(response.data));
                    $scope.show_data = $scope.test_data.L1[0];
                }
                else {
                    $scope.test_data.L1[index_id].L2 = JSON.parse(JSON.stringify(response.data));
                    $scope.show_data = $scope.test_data.L1[index_id];
                }
                $scope.ajaxLoading = $scope.update_conf = false;
                if ($location.search().id && id_s == 0) {
                    id_s = 1;
                    $scope.get_test_data($location.search().id, "");
                }
            }
        },
        function(error) {
            console.log("Something went wrong! Please try again later!");
        });
    }

    $scope.get_test_data = function (sub_id, url) {
        $scope.ajaxLoading = false;
        var index_id = $scope.test_data.L1.findIndex(a_key => a_key.id === Number(sub_id));
        if (index_id > -1) {
            if ($scope.test_data.L1[index_id].L2.length > 0) {
                $scope.show_data = $scope.test_data.L1[index_id];
            }
            else {
                if (url == "") {
                    url = $scope.test_data.L1[index_id].url;
                }
                $scope.ajaxLoading = true;
                $scope.all_test_details("GET", url, true, index_id);
            }
        }
    }

    $scope.class_name = function (sub_name) {
        if ($scope.show_data.name == sub_name) {
            return "active";
        }
    }
}]);
})(angular);