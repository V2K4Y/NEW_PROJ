(function() {

    var UserProfile = angular.module('UserProfileApp', ['ngAnimate']);
    
    UserProfile.config(['$locationProvider',function($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);
    
    UserProfile.run(['$rootScope', '$sce', function($rootScope, $sce) {
        $rootScope.toTrustedHTML = function(html) {
            return $sce.trustAsHtml(html);
        }
    
        $rootScope.min_converter = function(sec_) {
            var min = Math.floor(sec_/60);
            var sec = Math.floor(sec_ - (min*60));
            return min + " Min " + ((sec>0) ? sec + " Sec": "");
        }
    }]);
    
    UserProfile.filter("ucwords", function () {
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
    
    UserProfile.controller('UserProfileCtrl', ['$scope', '$sce', '$http', '$window', function($scope, $sce, $http, $window){
    
        $scope.user_data = $scope.test_details = {};
        $scope.show_test_data = [];
        $scope.moreValue = $scope.profile_edit = $scope.ajaxLoading = false;
        $scope.active_data = "attempted";
    
        $window.onload = function() {
            $scope.get_user_details("GET", "/get_user_details");
        }
    
        $scope.get_user_details = function(req_method, req_url) {
            var req = {
                method: req_method,
                url: req_url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
    
            $http(req).then(function(response) {
                if (response.status == 200) {
                    $scope.user_data = JSON.parse(JSON.stringify(response.data));
                    $scope.get_test_details($scope.user_data.user_id, 'attempted', '/get_data_all');
                }
            });
        }
    
        $scope.get_test_details = function (user_id, type, req_url) {
            var req = {
                method: 'GET',
                url: req_url,
                data: {
                    'user_id': user_id,
                    'type': type
                },
                headers: {
                    'Content-Type': 'application/json'
                }
            };
    
            $http(req).then(function(response) {
                if (response.status == 200) {
                    if (type == 'attempted') {
                        $scope.test_details = JSON.parse(JSON.stringify(response.data));
                        $scope.show_test_data = $scope.test_details.attempted;
                    }
                    else {
                        $scope.test_details[type] = JSON.parse(JSON.stringify(response.data));
                        $scope.show_test_data = $scope.test_details[type];
                    }
                    $scope.ajaxLoading = false;
                }
            });
        }
    
        $scope.get_the_tets = function (test_type) {
            if (test_type == 'attempted') {
                $scope.show_test_data = $scope.test_details.attempted;
            }
            else { 
                if ($scope.test_details[test_type].length > 0) {
                    $scope.show_test_data = $scope.test_details[test_type];
                }
                else {
                    $scope.ajaxLoading = true;
                    $scope.get_test_details($scope.user_data.user_id, test_type, '/get_data_all/1');
                }
            }
            $scope.moreValue = false;
            $scope.active_data = test_type;
        }
    
        $scope.show_all_data =function() {
            $scope.moreValue = true;
        }
    }]);
    })(angular);