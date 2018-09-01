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
    $scope.test_data = $scope.show_l1_data = $scope.show_l2_data = {};
    $scope.ajaxLoading = $scope.l1 = $scope.l2 = false;
    $scope.update_conf = true;
    var id_s = id_p = 0;
    $scope.load = function() {
        $scope.all_test_details("GET", "/api/v1/ecatalog/L0", "all", 0, 0);
    }
    $scope.all_test_details = function (req_method, req_url, sub_data, l1_index_id, l2_index_id) {
        $scope.ajaxLoading = true;
        $http({method:req_method,url:req_url,headers:{'Content-Type':'application/json'}}).then(function(response){
            if (response.status == 200) {
                var n_data = response.data;
                if (sub_data == 'all') {
                    $scope.test_data = n_data;
                    $scope.show_l1_data = $scope.test_data.L0[0];
                    $scope.l1 = true;
                }
                else if(sub_data == 'l1') {
                    $scope.test_data.L0[l1_index_id].L1 = n_data;
                    $scope.show_l1_data = $scope.test_data.L0[l1_index_id];

                    if ($location.search().id && id_s == 0 && id_p == 1) {
                        id_s = 1;
                        $scope.get_l2_tests($location.search().pid, $location.search().id, "");
                    }  
                }
                else if (sub_data == 'l2') {
                    $scope.test_data.L0[l1_index_id].L1[l2_index_id].L2 = n_data;
                    $scope.show_l2_data = $scope.test_data.L0[l1_index_id].L1[l2_index_id];
                }
                if ($location.search().pid && id_p == 0) {
                    id_p = 1;
                    $scope.get_l1_tests($location.search().pid, "");
                }
                $scope.ajaxLoading = $scope.update_conf = false;
            }
        });
    }
    $scope.get_l1_tests = function (_id, url) {
        $scope.l1 = true;
        $scope.l2 = false;
        var index_id = $scope.test_data.L0.findIndex(a_key => a_key.id === Number(_id));
        if (index_id > -1) {
            if ($scope.test_data.L0[index_id].L1.length > 0) {
                $scope.show_l1_data = $scope.test_data.L0[index_id];
                if ($location.search().id && id_s == 0) {
                    id_s = 1;
                    $scope.get_l2_tests($location.search().pid, $location.search().id, "");
                }
            }
            else {
                if (url) {
                    $scope.all_test_details("GET", url, 'l1', index_id, 0);
                }
                else {
                    url = $scope.test_data.L0[index_id].url;
                    if (url) {
                        $scope.all_test_details("GET", url, 'l1', index_id, 0);
                    }
                }
            }
        }
    }
    $scope.get_l2_tests = function (p_id, _id, url) {
        $scope.l2 = true;
        $scope.l1 = false;
        var p_index_id = $scope.test_data.L0.findIndex(a_key => a_key.id === Number(p_id));
        var index_id = $scope.test_data.L0[p_index_id].L1.findIndex(a_key => a_key.id === Number(_id));
        if (index_id > -1) {
            if ($scope.test_data.L0[p_index_id].L1[index_id].L2.length > 0) {
                $scope.show_l2_data = $scope.test_data.L0[p_index_id].L1[index_id];
            }
            else {
                if (url) {
                    $scope.all_test_details("GET", url, 'l2', p_index_id, index_id);
                }
                else {
                    url = $scope.test_data.L0[p_index_id].L1[index_id].url;
                    if (url) {
                        $scope.all_test_details("GET", url, 'l2', p_index_id, index_id);
                    }
                }
            }
        }
    }
    $scope.show_l1 = function () {
        $scope.l1 = true;
        $scope.l2 = false;
    }
    $scope.class_name = function (_id) {
        if ($scope.show_l1_data.id == _id) {
            return "active";
        }
    }
    
}]);


// AllTest.controller('AllTestCtrl', ['$scope', '$http', '$window', '$location', function($scope, $http, $window, $location){
//     $scope.test_data = $scope.show_data = {};
//     $scope.ajaxLoading = false;
//     $scope.update_conf = true;
//     var id_s = 0;
//     $scope.load = function() {
//         $scope.all_test_details("GET", "/api/v1/ecatalog/L1", false, 0);
//     }
//     $scope.all_test_details = function (req_method, req_url, sub_data, index_id, p_index_id) {
//         var req = {
//             method: req_method,
//             url: req_url,
//             headers: {
//                 'Content-Type': 'application/json'
//             }
//         };
//         $http(req).then( function (response) {
//             if (response.status == 200) {
//                 if (!sub_data) {
//                     $scope.test_data = JSON.parse(JSON.stringify(response.data));
//                     $scope.show_data = $scope.test_data.L0[0];
//                 }
//                 else {
//                     $scope.test_data.L0[p_index_id].L1[index_id].L2 = JSON.parse(JSON.stringify(response.data));
//                     $scope.show_data = $scope.test_data.L0[p_index_id];
//                 }
//                 $scope.ajaxLoading = $scope.update_conf = false;
//                 if ($location.search().id && id_s == 0) {
//                     id_s = 1;
//                     $scope.get_test_data($location.search().id, "");
//                 }
//             }
//             console.log($scope.test_data);
//         },
//         function(error) {
//             console.log("Something went wrong! Please try again later!");
//         });
//     }

//     $scope.get_test_data = function (sub_id, url, p_id) {
//         $scope.ajaxLoading = false;
//         var p_index_id = $scope.test_data.L0.findIndex(a_key => a_key.id === Number(p_id));
//         var index_id = $scope.test_data.L0[p_index_id].L1.findIndex(a_key => a_key.id === Number(sub_id));
//         if (index_id > -1) {
//             if ($scope.test_data.L0[p_index_id].L1[index_id].L2.length > 0) {
//                 $scope.show_data = $scope.test_data.L0[p_index_id].L1[index_id];
//             }
//             else {
//                 if (url == "") {
//                     url = $scope.test_data.L0[p_index_id].L1[index_id].url;
//                 }
//                 $scope.ajaxLoading = true;
//                 $scope.all_test_details("GET", url, true, index_id, p_index_id);
//             }
//         }
//     }

//     $scope.class_name = function (index_no,sub_name) {
//         if ($scope.show_data.L1[.name == sub_name) {
//             return "active";
//         }
//     }
// }]);
})(angular);