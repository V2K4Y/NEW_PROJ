(function () {

    var UserProfile = angular.module('UserProfileApp', ['ngAnimate']);

    UserProfile.config(['$locationProvider', function ($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);

    UserProfile.run(['$rootScope', '$sce', function ($rootScope, $sce) {
        $rootScope.toTrustedHTML = function (html) {
            return $sce.trustAsHtml(html);
        }

        $rootScope.min_converter = function (sec_) {
            var min = Math.floor(sec_ / 60);
            var sec = Math.floor(sec_ - (min * 60));
            return min + " Min " + ((sec > 0) ? sec + " Sec" : "");
        }
    }]);

    UserProfile.filter("ucwords", function () {
        return function (input) {
            if (input) {
                input = input.replace("_", " ");
                input = input.toLowerCase().replace(/\b[a-z]/g, function (letter) {
                    return letter.toUpperCase();
                });
            }
            return input;
        }
    });

    UserProfile.controller('UserProfileCtrl', ['$scope', '$sce', '$http', '$window', function ($scope, $sce, $http, $window) {

        $scope.updated_image = "";
        $scope.bought_test = 0;
        $scope.user_data = $scope.test_details = {};
        $scope.show_test_data = [];
        $scope.moreValue = $scope.profile_edit = $scope.ajaxLoading = false;
        $scope.active_data = "attempted";
        $scope.allStates = $scope.allCities = $scope.showCities = [];

        $window.onload = function () {
            $scope.get_user_details("GET", "/api/v1/mytests/profilecard");
        }

        $scope.get_user_details = function (req_method, req_url) {
            var req = {
                method: req_method,
                url: req_url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };

            $http(req).then(function (response) {
                if (response.status == 200) {
                    $scope.user_data = JSON.parse(JSON.stringify(response.data));
                    $scope.updated_image = $scope.user_data.profile_image;
                    $scope.get_test_details($scope.user_data.user_id, 'attempted', '/api/v1/mytests/attempted');
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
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

            $http(req).then(function (response) {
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
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.get_the_tets = function (test_type) {
            $scope.ajaxLoading = false;
            $scope.bought_test = (test_type == 'bought') ? 1 : 0;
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

        $scope.show_all_data = function () {
            $scope.moreValue = true;
        }

        $scope.upload_image = function (event) {
            var file = event.target.files[0];
            var reader = new FileReader();
            reader.onload = function (e) {
                $scope.$apply(function() {
                    $scope.updated_image = e.target.result;
                });
            };
            reader.readAsDataURL(file);
        }
        $scope.update_data = function (event) {
            var data = {
                "pfofile_pic" : event.target.files[0],
                "name" : $scope.u_name,
                "address" : $scope.city + ", " + $scope.state,
                "coi": $scope.COI,
                "pass": $scope.u_password,
                "c_pass": $scope.u_c_password
            };
            $http({method:'POST',url:'/<change>',data:data,headers:{'Content-Type': 'application/json'}}).then(function (response) {
                if (response.status == 200) {
                    $scope.get_user_details("GET", "/api/v1/mytests/profilecard");
                    console.log("profile updated!");
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.show_test_model = function () {
            var loc = $scope.user_data.address.split(",");
            $scope.state = loc[0];
            $scope.city = loc[1];
            $scope.get_states_cities('states');
        }
        $scope.get_states_cities = function (arg) {
            var req = {method:"GET",url:"/static/json/"+((arg == 'states') ? "states": "cities") + '.json',headers:{'Content-Type':'application/json'}};
            $http(req).then(function(response) {
                if (response.status == 200) {
                    if (arg == "states") {
                        $scope.allStates = JSON.parse(JSON.stringify(response.data));
                        $scope.get_states_cities('cities');
                    }
                    else {
                        $scope.allCities = JSON.parse(JSON.stringify(response.data));   
                    }
                    $scope.ep = 1;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.loadCities = function(state){
            $scope.showCities = [];
            for (var i = 0; i < $scope.allCities.length; i++) {
                if (state.id == $scope.allCities[i].state_id) {
                    $scope.showCities.push($scope.allCities[i]);
                }
            }
        }
    }]);
})(angular);