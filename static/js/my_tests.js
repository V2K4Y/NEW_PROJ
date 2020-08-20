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

    TestSeries.filter('range', function() {
        return function(input, total) {
          total = parseInt(total);
          for (var i=0; i<total; i++)
            input.push(i);
          return input;
        };
      });

    TestSeries.controller('UserProfileCtrl', ['$scope', '$sce', '$http', '$window', '$location', '$rootScope', '$interval', function ($scope, $sce, $http, $window, $location, $rootScope, $interval) {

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
        $scope.intervalStatus = false;
        $scope.offline_purchases_status = ["Pending", "Dispatched", "Confirmed", "Canceled"];
        $scope.page_no_attempted = 1;
        $scope.vernacularStaticTextContent = null;

        $scope.load = function () {
            getVernacularTextContent(getLanguageCode())
            $scope.get_user_details("GET", "/api/v1/mytests/profilecard", false);
            $scope.calenderINIT();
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
                        $scope.get_test_details($scope.user_data.user_id, 'attempted', '/api/v1/mytests/attempted?page=1');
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
                    var rawData = response.data.result.data;
                    Object.keys(rawData).sort().forEach(function(key) {
                        $scope.test_details[key] = rawData[key];
                    });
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

        $scope.calenderINIT = function (dMonth=null, dYear=null) {
            $(".cal_loader").fadeIn();
            $scope.notificationData = [];
            $scope.singleDayNotifications = [];
            $scope.calMonths = [
                ['January', 31],
                ['February', 28],
                ['March', 31],
                ['April', 30],
                ['May', 31],
                ['June', 30],
                ['July', 31],
                ['August', 31],
                ['September', 30],
                ['October', 31],
                ['November', 30],
                ['December', 31]
            ];
            var date = new Date();
            $scope.currentYear = dYear ? dYear : date.getFullYear();
            $scope.currentMonth = dMonth ? dMonth : date.toLocaleString('en-us',{month:'long'});
            $scope.currentMonthIndex = $scope.calMonths.findIndex(a_key => a_key[0] == $scope.currentMonth);
            $scope.currentDay = "";
            if($scope.checkLeapYear($scope.currentYear)) {
                $scope.calMonths[1][1] = 29;
            }
            var req = {
                method: 'POST',
                url: '/api/v1/classroomAssistance',
                data: {
                    'period': add_zero_infront($scope.currentMonthIndex+1) + ':' + $scope.currentYear,
                },
                headers: {
                    'Content-Type' : 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.data.status){
                    if (response.data.result.data) {
                        $scope.notificationData = refreshData(response.data.result.data);
                    }
                    $(".cal_loader").fadeOut();
                }
            },
            function(error){
                console.log('Something went wrong! Please try again later!');
            });
        }
        $scope.getSingleDayData = function(date) {
            if($scope.checkData(date)) {
                $(".TsC_eventShow").slideDown('500');
                $(".TsC_calndrShow").slideUp('500');
                $scope.singleDayNotifications = [];
                $scope.notificationData.forEach(function(data, index){
                    if (new Date(data[3]).getDate() == date) {
                        $scope.singleDayNotifications.push(data);
                    }
                });
                $scope.currentDay = date;
                if(!$scope.intervalStatus) {
                    $scope.upcomingTimer();
                }
            }
        }
        $scope.checkLeapYear = function (year) {
            return (year % 100 === 0) ? (year % 400 === 0) : (year % 4 === 0);
        }
        $scope.dataDiffrence = function (start, end) {
            var todayDate = new Date();
            var startDate = new Date(start);
            var endDate = new Date(end);
            if (endDate.getTime() - todayDate.getTime() < 0) {
                return 'Expired';
            }
            else if (todayDate.getTime() - startDate.getTime() >= 0) {
                return 'Ongoing';
            }
            else {
                return 'Upcoming';
            }
        }
        var add_zero_infront = function (arg) {
            return arg < 10 ? '0'+arg: arg;
        }
        var timeTOclock = function (time) {
            time = parseInt(time/1000);
            var hour = parseInt(time/3600);
            var sec_left = time - hour * 3600;
            var min = parseInt(sec_left/60);
            var sec = sec_left - min * 60;
            return add_zero_infront(hour) + ':' + add_zero_infront(min) + ':' + add_zero_infront(sec);
        }
        $scope.upcomingTimer = function (index) {
            $scope.timerTime = []
            $scope.intervalStatus = true;
            $interval(function(){
                if($scope.singleDayNotifications.length > 0) {
                    for (var i=0; i<$scope.singleDayNotifications.length; i++) {
                        $scope.timerTime[i] = timeTOclock(new Date($scope.singleDayNotifications[i][3]).getTime() - new Date().getTime());
                    }
                }
            },1000);
        }
        $scope.hideNotifications = function () {
            $(".TsC_eventShow").slideUp('500');
            $(".TsC_calndrShow").slideDown('500');
        }
        $scope.checkData = function (date) {
            var index = $scope.notificationData.findIndex(a_key => new Date(a_key[3]).getDate() == date);
            return index > -1;
        }
        var refreshData = function(data) {
            parent = [];
            Array.prototype.groupBy = function(prop) {
                return this.reduce(function(groups, item) {
                    const val = item[prop]
                    groups[val] = groups[val] || []
                    groups[val].push(item)
                    return groups
                }, {});
            }
            result = Object.values(data.groupBy(0));
            result.forEach(function(d, index){
                parent[index] = [d[0][0], d[0][1], d[0][2], d[0][3], d[0][4]];
                parent[index][5] = [];
                d.forEach(function (dd, index1) {
                    parent[index][5].push([dd[5], dd[6]]);
                });
            });
            return parent;
        }
        $scope.expandTab = function (event){
            var thiss = event.currentTarget;
            var this_parent = $(thiss).parent();
            var this_children = $(thiss).children();
            var current_height = this_parent[0].clientHeight;
            var scroll_height = this_parent[0].scrollHeight;
            if(current_height < scroll_height) {
                this_parent.animate({'max-height':scroll_height});
                setTimeout(function(){
                    this_children.removeClass('fa-angle-down');
                    this_children.addClass('fa-angle-up');
                }, 500);
            }
            else {
                this_parent.animate({'max-height':'139px'});
                setTimeout(function(){
                    this_children.addClass('fa-angle-down');
                    this_children.removeClass('fa-angle-up');
                }, 500);
            }
        };
        $scope.nonDevReadableDateTime = function(date) {
            var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
            return new Date(date).toLocaleDateString("en-US", options);
        };
        $scope.getStrDate = function (dateStr) {
            if(!dateStr) return;
            dateStr = dateStr.replace(" ", "T"); // iPhone support
            var d = new Date(dateStr);
            var option_date = {hour: 'numeric',minute: 'numeric', year: '2-digit', month: 'short', day: 'numeric', hour12: true};
            var return_str = d.toLocaleTimeString('en-IN', option_date);
            return return_str.replace(',', ' at');
        };
        $scope.loadMoreTests = function (page_no) {
            $scope.page_no_attempted = page_no;
            $http.get('/api/v1/mytests/attempted?page='+page_no).then(function(response) {
                $scope.test_details.attempted[1].push(...response.data.result.data);
            });
        };
        $scope.getOnlyDateMonth = function(d) {
            var date = new Date(d);
            var options = {day: 'numeric', month: 'short'};
            return date.toLocaleString('en-IN', options);
        };

        // Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/my_tests_'+lang_code+'.json'
			$http.get(json_file_path).then(function Success(response) {
				$scope.vernacularStaticTextContent = response.data;
			},
			function Error(response) {
				if (response.status == 404) {
					getVernacularTextContent("1")
				}
			});
		}

		// initialize language code
		function getLanguageCode() {
			var languageCode = $.cookie("lang");
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode
		}
    }]);
})(angular);