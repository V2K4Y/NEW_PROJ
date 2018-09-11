(function() {

var AllTest = angular.module('AllTestApp', []);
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
AllTest.controller('AllTestCtrl', ['$scope', '$http', '$window', '$location', '$anchorScroll', function($scope, $http, $window, $location, $anchorScroll){
    $scope.test_data = $scope.show_l1_data = $scope.show_l2_data = {};
    $scope.ajaxLoading = $scope.l1 = $scope.l2 = $scope.moblist = false;
    $scope.update_conf = true;
    var id_s = 0;
    var id_p = 0;
    $scope.show_id = "";
    $scope.load = function() {
        $scope.all_test_details("GET", "/api/v1/ecatalog/L0", "all", 0, 0);
    }
    $scope.goToUnlock = function (_hash) {
        $location.hash(_hash);
        $anchorScroll();
    }
    $scope.all_test_details = function (req_method, req_url, sub_data, l1_index_id, l2_index_id) {
        $scope.ajaxLoading = true;
        $http({method:req_method,url:req_url,headers:{'Content-Type':'application/json'}}).then(function(response){
            if (response.status == 200) {
                var n_data = response.data;
                if (sub_data == 'all') {
                    $scope.test_data = n_data;
                    $scope.show_l1_data = $scope.test_data.L0[0];
                    if($location.search().pid != $scope.show_l1_data.id) {
                        $scope.toggle_div($scope.show_l1_data.id);
                    }
                    $scope.l1 = true;
                }
                else if(sub_data == 'l1') {
                    $scope.test_data.L0[l1_index_id].L1 = n_data;
                    $scope.show_l1_data = $scope.test_data.L0[l1_index_id];
                    $scope.toggle_div($scope.show_l1_data.id);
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
        },
        function(error) {
            console.log("Something went wrong! Please try again later!");
        });
    }
    $scope.get_l1_tests = function (_id, url) {
        $scope.goToUnlock(_id.toString());
        $scope.l1 = true;
        $scope.l2 = false;
        var index_id = $scope.test_data.L0.findIndex(a_key => a_key.id === Number(_id));
        if (index_id > -1) {
            if ($scope.test_data.L0[index_id].L1.length > 0) {
                $scope.show_l1_data = $scope.test_data.L0[index_id];
                $scope.toggle_div($scope.show_l1_data.id);
                if ($location.search().pid && $location.search().id && id_s == 0) {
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
        $scope.goToUnlock(p_id.toString());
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
    $scope.re_si = function () {
        $window.location.href = '/signup';
    }

    $scope.toggle_div = function (_id) {
        if ($scope.show_id == _id) {
            $scope.show_id = null;
        }
        else {
            $scope.show_id = _id;
        }
    }  
}]);
})(angular);