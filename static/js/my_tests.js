(function () {

    TestSeries.config(['$locationProvider', function ($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);

    TestSeries.run(['$rootScope', '$sce', function ($rootScope, $sce) {
        $rootScope.toTrustedHTML = function (html) {
            return $sce.trustAsHtml(html);
        }

        $rootScope.min_converter = function (sec_) {
            var min = Math.floor(sec_ / 60);
            var sec = Math.floor(sec_ - (min * 60));
            return min + " Min " + ((sec > 0) ? sec + " Sec" : "");
        }
    }]);

    TestSeries.filter("ucwords", function () {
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

    TestSeries.controller('UserProfileCtrl', ['$scope', '$sce', '$http', '$window', '$location', '$rootScope', function ($scope, $sce, $http, $window, $location, $rootScope) {

        $scope.updated_image = $scope.u_name = "";
        $scope.blank_msg = "No Data";
        $scope.bought_test = 0;
        var id_s = 0;
        $scope.user_data = $scope.test_details = {};
        $scope.show_test_data = $scope.COI = [];
        $scope.moreValue = $scope.profile_edit = $scope.update_conf = false;
        $scope.ajaxLoading = true;
        $scope.active_data = "attempted";
        $scope.allStates = $scope.allCities = $scope.showCities = $scope.showCOI = [];
        $scope.subLoad = "";
        $scope.closeAnother = null;
        $scope.msg = "Your package has been expired!";
        $scope.offline_purchases_status = ["Pending", "Dispatched", "Confirmed", "Canceled"];

        $scope.load = function () {
            $scope.get_user_details("GET", "/api/v1/mytests/profilecard", false);
        }

        $scope.get_user_details = function (req_method, req_url, reload_) {
            var req = {
                method: req_method,
                url: req_url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };

            $http(req).then(function (response) {
                if (response.data.status) {
                    $scope.user_data = response.data.result.data;
                    $rootScope.root_user_data = response.data.result.user;
                    $scope.updated_image = $scope.user_data.profile_image;
                    if (!reload_) {
                        $scope.get_test_details($scope.user_data.user_id, 'attempted', '/api/v1/mytests/attempted');
                    }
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
                if (response.data.status) {
                    $scope.test_details = response.data.result.data;
                    if ($scope.test_details.attempted[1].length > 0) {
                        $scope.show_test_data = $scope.test_details.attempted;
                    }
                    $scope.ajaxLoading = false;
                    if ($location.search().type && id_s == 0) {
                        id_s = 1;
                        $scope.get_the_tets($location.search().type);
                    }
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.get_the_tets = function (test_type) {
            $scope.bought_test = (test_type == 'bought') ? 1 : (test_type == 'offline_purchases') ? 2 : 0;
            $scope.show_test_data = $scope.test_details[test_type];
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
            $scope.update_conf = true;
            var coi_ids = [];
            for (var i=0; i<$scope.COI.length; i++) {
                coi_ids.push($scope.COI[i][0]);
            }
            var payload = new FormData();
            ((event.target.form[0].files.length > 0) ? payload.append('profile_pic', event.target.form[0].files[0]) : "");
            payload.append('name', $scope.u_name);
            payload.append('city', $scope.city.name);
            payload.append('state', $scope.state.name)
            payload.append('coi', coi_ids);
            if ($scope.u_password && $scope.u_c_password && $scope.old_password) {
                payload.append('pass', $scope.u_password);
                payload.append('c_pass', $scope.u_c_password);
                payload.append('old_pass', $scope.old_password);
            }
            $http({method:'POST',url:'/api/v1/mytests/profileupdate',data:payload,headers:{ 'Content-Type': undefined }}).then(function (response) {
                if (response.data.status) {
                    $scope.get_user_details("GET", "/api/v1/mytests/profilecard", true);
                    $scope.update_conf = false;
                    $scope.ep = 0;

                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.show_test_model = function () {
            var loc = $scope.user_data.address.split(",");
            $scope.state = loc[1];
            $scope.city = loc[0];
            $scope.u_name = $scope.user_data.name;
            $scope.get_states_cities('states');
        }
        $scope.get_states_cities = function (arg) {
            if ($scope.allStates.length == 0 || $scope.allCities.length == 0) {
                var req = {
                    method: "GET",
                    url: "/static/json/" + ((arg == 'states') ? "states" : "cities") + ".json",
                    headers: {'Content-Type': 'application/json'}
                };
                $http(req).then(function (response) {
                        if (response.status == 200) {
                            if (arg == "states") {
                                $scope.allStates = JSON.parse(JSON.stringify(response.data));
                                get_state_city_id($scope.state.trim(), "state");
                                $scope.get_states_cities('cities');
                            }
                            else {
                                $scope.allCities = JSON.parse(JSON.stringify(response.data));
                                get_state_city_id($scope.city.trim(), "city");
                                get_COI();
                            }
                            $scope.ep = 1;
                        }
                        },
                    function (error) {
                        console.log("Something went wrong! Please try again later!");
                    });
            }
            else {
                get_state_city_id($scope.state.trim(), "state");
                get_state_city_id($scope.city.trim(), "city");
                $scope.ep = 1;
            }
        }
        $scope.loadCities = function(state){
            $scope.showCities = [];
            for (var i = 0; i < $scope.allCities.length; i++) {
                if (state.id == $scope.allCities[i].state_id) {
                    $scope.showCities.push($scope.allCities[i]);
                }
            }
        }

        var get_state_city_id = function (arg, type) {
            if (type == "state") {
                for (var i = 0; i < $scope.allStates.length; i++) {
                    if (arg === $scope.allStates[i].name.trim()) {
                        $scope.state = $scope.allStates[i];
                        break;
                    }
                }
            }
            else {
                $scope.loadCities($scope.state);
                for (var i = 0; i < $scope.allCities.length; i++) {
                    if (arg == $scope.allCities[i].name.trim()) {
                        $scope.city = $scope.allCities[i];
                        break;
                    }
                }
            }
        }

        var get_COI = function () {
            $http({method:'GET',url:'/api/v1/auth/signup/getL1',headers:{'Content-Type':'application/json'}}).then(function(response){
                if (response.data.status) {
                    $scope.showCOI = response.data.result.data;
                    for (var i = 0; i < $scope.user_data.coi.length; i++) {
                        for (var j = 0; j < $scope.showCOI.length; j++) {
                            if ($scope.user_data.coi[i] == $scope.showCOI[j][1]) {
                               $scope.COI.push($scope.showCOI[j]);
                               break;
                            }
                        }
                    }
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.clear_pass = function () {
            $scope.old_password = $scope.u_password = $scope.u_c_password = null;
        }
        $scope.getPackModel = function (tid, index_id, event) {
            var fetchTarget = true;
            var clickType = true;
            if( (event.target.localName == 'i' || event.target.localName == 'ins') || $scope.closeAnother) {
                clickType = false;
            }
            if( (event.target.localName == 'i' || event.target.localName == 'ins') && (event.currentTarget.localName != 'span') ) {
                fetchTarget = false;
            }
            if(event.target.parentElement.parentElement.id == 'TSpackage_modal') {
                fetchTarget = false;
            }

            if ($scope.test_details.bought[1][index_id][2].length == 0 && fetchTarget) {
                var req = {
                    method: 'GET',
                    url: '/api/v1/mytests/transaction_details?tid=' + tid,
                    headers: {
                        'Content-Type' : 'application/json'
                    }                
                };
                $http(req).then(function (response) {
                    if(response.data.status) {
                        var data = response.data.result.data;
                        if(data[0][2][1] == "Expired" && clickType) {
                            $rootScope.setAlertBoxTimeout(data[0][2][1], $scope.msg);
                        }
                        $scope.test_details.bought[1][index_id][2] = data[0];
                        $scope.test_details.bought[1][index_id][3] = data[1];
                        $scope.show_test_data = $scope.test_details.bought;
                    }
                });
            }
            else if ($scope.test_details.bought[1][index_id][2].length > 0 && $scope.test_details.bought[1][index_id][3].length == 0 && clickType) {
                $rootScope.setAlertBoxTimeout($scope.test_details.bought[1][index_id][2][2][1], $scope.msg);
            }
        }
        $scope.changePackModel = function (arg, event, index_id) {
            if( (event.target.localName == 'i' || event.target.localName == 'ins') && (event.currentTarget.localName != 'span') ) {
                return arg; 
            }
            else {
                if(event.target.id != 'TSpackage_modal' && event.target.parentElement.parentElement.id != 'TSpackage_modal' && event.target.parentElement.parentElement.parentElement.id != 'TSpackage_modal') {
                    if ($scope.closeAnother == index_id) {
                        $scope.closeAnother = null;
                    }
                    else {
                        $scope.closeAnother = index_id;
                    }
                    return !arg;
                }
                else {
                    return arg;
                }
            }
        }
        $scope.nonDevReadableDateTime = function(date) {
            var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
            return new Date(date).toLocaleDateString("en-US", options);
        }
    }]);
})(angular);