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
            return min + " " + $rootScope.vernacularStaticTextContent['classAssistant'][3] + " " + ((sec > 0) ? sec + " " + $rootScope.vernacularStaticTextContent['classAssistant'][4] : "");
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
        $scope.user_data;
        $scope.root_user_data;
        $scope.updated_image;
        $scope.boughtPackages = [];
        $scope.attemptedExams = [];
        $scope.subTestList = [];
        $scope.showSubTest = [];
        $scope.userData = {};
        $scope.statesList = [];
        $scope.cityList = [];
        $scope.purchasedPackages = [];
        $scope.cityID = 0;
        $scope.stateID = "";
        $scope.freeTests = [];
        $scope.freeMockTests = [];
        $scope.noOfPackagesBought = 0;
        $scope.selectedFilters = [];
        $scope.upcomingTests = [];
        $scope.startDate;
        $scope.endDate;
        $scope.days = [];
        $scope.hours = [];
        $scope.mins = [];
        $scope.timer;
        $scope.secs = [];
        $scope.__freeMockTests = [];
        $scope.toFilt = true;
        $scope.liveData = {};
        $scope.page = 1;
        $scope.trendingEx = [];
        $scope.showCity = [];
        $scope.langData = [];
        $scope.profileUPdateResult = "";
        $scope.is_success = false;
        $scope.users_test_report_download = false;
        $scope.ajaxLoading = true;
        $scope.toLoad = true; 
        $scope.disallowReattempt = false;
        $rootScope.vernacularStaticTextContent = null;
        $scope.other_user_email = '';
        // $scope.upcomingTestsStruct = [[]];
        $scope.msg_for_chnage = "";
        $scope.add_phone_no_error = "";
        $scope.alloted_coupon_data = null;
        $scope.show_refer_and_earn = false;
        $scope.currency_symbol = '₹';
        $scope.city_required_msg = false;
        $scope.username_required_msg = false;
        $scope.expireMsg = [];
        $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';

        $('body').on('language_set', function() {
            getVernacularTextContent(getLanguageCode());
            $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
        });
        $('body').on('client_features_status_created', function() {
            $scope.currency_symbol = getCurrencySymbol();
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
            $scope.content_exam_or_course = $scope.ft_active_creator_mode ? `${$rootScope.vernacularStaticTextContent['exam_text'][5]}` : `${$rootScope.vernacularStaticTextContent['exam_text'][4]}`;
        });
        $scope.load = function(){
            $scope.currency_symbol = getCurrencySymbol();
            showReferAndEarn();
            getVernacularTextContent(getLanguageCode())
            $scope.getLangs();
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
            // $scope.ajaxLoading = true;
            $scope.getAttemptedExams(0);
            // $scope.getUserTransactions();
            // $scope.getFreeMockTests('/static/json/states.json');
            // if($scope.cityList != null && $scope.statesList != null)
            $scope.getProfileCard();
            
            $scope.getSchedule();
            $scope.getLiveData();
            let url_all_params = new URLSearchParams(window.location.search);
            let url_get_section = url_all_params.get('type');
            // Execute required angular function as per selected section on page onload
            if (url_get_section === 'package_info_section') {
                $scope.getUserTransactions();
            } else if (url_get_section === 'my_account_info_section') {
                $scope.getCitiesStates();
                $scope.hideShowChange();
            } else if (url_get_section === 'refer_and_earn_section') {
                $scope.hideShowChange();
            }
            $scope.content_exam_or_course = $scope.ft_active_creator_mode ? `${$rootScope.vernacularStaticTextContent['exam_text'][5]}` : `${$rootScope.vernacularStaticTextContent['exam_text'][4]}`;
        }
        $scope.loader = function(){
            $scope.rot_v = $scope.rot_s= 0;
            $scope.msg_for_chnage = $scope.add_phone_no_error = $scope.otp_input =  "";
            $scope.timer_2 = '(60)';
            if ($scope.interval_count) {
                $interval.cancel($scope.interval_count);
            }
        }

        // Function used to update content Exam to Course for selected string
        $scope.updateStringContentExamToCourse = function(content) {
            if ($scope.ft_active_creator_mode && typeof(content) == 'string') {
                return updateContentExamToCourse(content, getLanguageCode());
            } else {
                return content;
            }
        }
       
        $scope.getTimer = function(startDate, index){
            $scope.timer = $interval(function(){
                if($scope.startDate != null){

                    var dateDiff = new Date(startDate) - new Date();
                    option_date = {day: 'numeric', month: '2-digit', year: 'numeric', hour:'numeric', minute:'numeric', hour12: true};
                    
                    $scope.days[index] = (parseInt(dateDiff/(1000 * 3600 * 24)) >= 0)?parseInt(dateDiff/(1000 * 3600 * 24)):0;
                    $scope.hours[index] = (parseInt((dateDiff%(1000 * 3600 * 24))/(1000 * 3600)) >= 0)?parseInt((dateDiff%(1000 * 3600 * 24))/(1000 * 3600)):0;
                    $scope.mins[index] = (parseInt(((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))/(1000 * 60)) >= 0)?parseInt(((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))/(1000 * 60)):0;
                    $scope.secs[index] = (parseInt((((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))%(1000 * 60))/1000) >= 0)?parseInt((((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))%(1000 * 60))/1000):0;
                    // console.log($scope.days + ':' + $scope.hours + ':'+$scope.mins+':'+$scope.secs);
                }
            }, 1000);
        }
        $scope.get_Date = function(date){
            var d = new Date(date);
            var option_date = {hour: 'numeric',minute: 'numeric', year: '2-digit', month: 'short', day: 'numeric', hour12: true};
            var return_str = d.toLocaleTimeString('en-IN', option_date);
            return return_str.split(',')[0];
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
                    /* if (!reload_) {
                        $scope.ajaxLoading$scope = true;
                        $scope.getAttemptedExams(1, '/api/v1/mytests/attempted
                        ?page=1');
                    } */
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.getLangs = function(){
            url = '/static/json/languages_map.json';
            var req = {
                method: 'GET',
                url: url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                $scope.langData = response.data;
            }, function(error){});
        }

        $scope.getLiveData = function(){
            var req = {
                method: 'GET',
                url: '/api/v2/userprofile?action=live_data',
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                $scope.liveData = response.data.result.data;
                if ('trending_l2s' in response.data.result.data) {
                    $scope.trendingEx = JSON.parse(response.data.result.data.trending_l2s);
                }
            }, function(error){});
        }
        $scope.parseYourJSON = function (arg) {
            // console.log(arg);
            return JSON.parse(arg);
        }
        $scope.getAttemptedExams = function(page) {
            $scope.ajaxLoading = true;
            $scope.page += page;
            if($scope.page > 1 && $scope.toLoad)
                var url = '/api/v2/userprofile?action=mytest&page='+$scope.page ;
            else
                var url = '/api/v2/userprofile?action=mytest';
            var req = {
                method: 'GET',
                url: url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.status) {
                    if($scope.page < 2){
                        $scope.disallowReattempt = response.data.result.data.disallow_reattempt;
                        $scope.boughtPackages = response.data.result.data.bought[1];
                        $scope.attemptedExams = [...response.data.result.data.attempted[1]];}
                        if($scope.attemptedExams.length < 10)
                            $scope.toLoad = false;
                    // $scope.noOfPackagesBought = ($scope.boughtPackages.length() > 10)?$scope.boughtPackages.length():'0'+$scope.boughtPackages.length();
                    else{
                        if(response.data.result.data.length > 0)
                            $scope.attemptedExams.push(...response.data.result.data);
                        if(response.data.result.data.length < 10)
                            $scope.toLoad = false;
                    }

                    console.log($scope.attemptedExams);
                    if($scope.page < 2){ 
                        $scope.freeMockTests = response.data.result.data.free_tests;
                        $scope.__freeMockTests = [...$scope.freeMockTests];
                    }
                    // console.log($scope.freeMockTests);
                    $scope.ajaxLoading = false;
                }
                // console.log($scope.boughtPackages.length());
                
            },
            function(error){
                console.log(error);
            });
        }
        $scope.subTestDetails = function(test_id, showSubTest, i){
            $scope.ajaxLoading = true;
            var index_id = $scope.showSubTest.findIndex(function(element, index, array){
                return element == true;
            });
            if($scope.subTestList[test_id] != null){
                // console.log(t_index +' '+ test_id);
                $scope.showSubTest[i] = !$scope.showSubTest[i];
                if(index_id > -1 && index_id != i){
                    $scope.showSubTest[index_id] = false;
                }
                
                return;
            }
            
            var req = {
                method: 'GET',
                url: "/api/v1/mytests/transaction_details?tid="+test_id,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.status){
                    if(response.data.result.data[0][2][1] != "Expired"){
                        $scope.subTestList[test_id] = response.data.result.data[1];
                        $scope.showSubTest[i] = !$scope.showSubTest[i]; 
                        // console.log($scope.subTestList);
                    } else {
                        $scope.expireMsg[i] = `${$rootScope.vernacularStaticTextContent['exam_text'][6]}`;
                    }
                }
                $scope.ajaxLoading = false;
            }, 
            function(error){
                console.log(error);
            });
           
            if(index_id > -1 && index_id != i)
                $scope.showSubTest[index_id] = false;
        }
        
        $scope.getStrDate = function (dateStr) {
            if(!dateStr) return;
            dateStr = dateStr.replace(" ", "T"); // iPhone support
            var d = new Date(dateStr);
            var option_date = {hour: 'numeric',minute: 'numeric', year: '2-digit', month: 'short', day: 'numeric', hour12: true};
            var return_str = d.toLocaleTimeString('en-IN', option_date);
            return return_str.replace(',', ' at');
        };

        $scope.getProfileCard = function(){
            $scope.ajaxLoading = true;
            var req = {
                method: 'GET',
                url: '/api/v2/userprofile?action=myaccount',
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.status){
                    $scope.users_test_report_download = $scope.userData.user_test_report_download_option;
                    $scope.userData = response.data.result.data;
                    $scope.userName = $scope.userData.name;
                    $scope.updated_image = $scope.userData.profile_image;
                    $scope.referral_code = $scope.userData.referral_code;
                    if ($scope.userData.alloted_coupon_data) {
                        $scope.alloted_coupon_data = $scope.userData.alloted_coupon_data;
                    }
                    let url_params = new URLSearchParams(window.location.search);
                    if (url_params.get('email') && url_params.get('email') !== $scope.userData.email) {
                        $scope.other_user_email = url_params.get('email');
                        $('#login_modal').modal('show');
                    }
                    $scope.getCitiesStates();
                    // $scope.getCitiesStates();
                }
                $scope.ajaxLoading = false;
                
            }, function(error){
                console.log(error);
            });
        }

        $scope.getCitiesStates = function(){
            var cityReq = {
                method: 'GET',
                url: '/static/json/cities.json',
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            var stateReq = {
                method: 'GET',
                url: '/static/json/states.json',
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(stateReq).then(function(response){ 
                $scope.statesList = response.data;
                $scope.stateID = $scope.findCityStateID($scope.userData.address.split(', ')[1], 'state');    
                // $scope.stateID = $scope.userData.address.split(', ')[1];    
                console.log($scope.stateID);
                $http(cityReq).then(function(response){ 
                    $scope.cityList = response.data;
                    $scope.showCity = [...$scope.cityList];
                    // $scope.cityID = $scope.findCityStateID($scope.userData.address.split(',')[0], 'city');
                    $scope.cityID = $scope.userData.address.split(',')[0];
                });
            });
            
            
        }

        $scope.findCityStateID = function(name, s) {
            if( s == "state" ) {
                if(typeof $scope.statesList != 'undefined') {
                    for(var i = 0; i < $scope.statesList.length; i++) {
                       
                        if(name == $scope.statesList[i].name) {
                            return $scope.statesList[i].id;
                        }
                    }
                }
            } else {
                if(typeof $scope.cityList != 'undefined' ) {
                    // console.log(typeof $scope.cityList);
                    for(var i = 0; i < $scope.cityList.length; i++) {
                        if(name == $scope.cityList[i].name) {
                            return $scope.cityList[i].id;
                        }
                    }
                }
            }            
        }

         // This function will calculate the expiry date & remaining time of the package
        function calculatePackageExpiryNremainingTime(purchased_date, validity) {
            let option_date = {day: 'numeric', month: '2-digit', year: 'numeric'};
            let start_date = new Date(purchased_date);
            start_date = start_date.toLocaleTimeString('en-IN', option_date);

            let date = new Date(purchased_date);
            let remaining_time = new Date() - date;
            date.setDate(date.getDate() + validity);
            let period = date.toLocaleTimeString('en-IN', option_date);
            let expiry_date = period.split(',')[0];
            purchased_date = start_date;
            remaining_time = parseInt(remaining_time/(1000 * 3600 * 24));
            remaining_time = validity - remaining_time;
            return [purchased_date, expiry_date, remaining_time];
        }
        $scope.detectBookOrderStatus = function(data) {
            //console.log(data)
            let book_order_status_data = {
                "0": "Order Processed",
                "1": "Invoice Sent",
                "2": "Book Printed",
                "3": "Book Picked",
                "4": "Book Shipped",
                "5": "Book Delivered"
            };
            let book_status = "Pending";
            if (data) {
                let data_keys = Object.keys(data);
                let sorted_keys = data_keys.sort((a,b) => b-a);
                book_status = book_order_status_data[sorted_keys[0]];
            }
            return book_status;
          };
        $scope.getUserTransactions = function(url) {
            if($scope.purchasedPackages.length > 0) return;
            $scope.ajaxLoading = true;
            $http({method: 'GET', url: '/api/v3/userprofile?action=packageinfo', headers: { 'Content-Type': 'application/json' }}).then(function(response){
                let package_data = response.data.result.data;
                
                for (let i=0; i<package_data.length; i++) {
                    let ts_data = {},
                        book_data = {},
                        mi_data = {},
                        erp_data = null;
                    if (package_data[i].ts_pack_id && !package_data[i].book_id && !package_data[i].mi_id) {
                        let [purchase_date, expiry_date, remaining_time] = calculatePackageExpiryNremainingTime(package_data[i].purchased_date, package_data[i].validity);
                        ts_data = {
                            'pack_name': package_data[i].pack_name,
                            'price': package_data[i].price,
                            'purchased_date': purchase_date,
                            'total_tests': package_data[i].total_tests,
                            'txnid': package_data[i].txnid,
                            'validity': package_data[i].validity,
                            'expiry_date': expiry_date,
                            'remaining_time': remaining_time
                        };
                    }
                    else {
                        let extra_order_data = JSON.parse(package_data[i].extra_order_data);
                        let packages_price = extra_order_data.packages_price;
                        if (package_data[i].ts_pack_id) {
                            let [purchase_date, expiry_date, remaining_time] = calculatePackageExpiryNremainingTime(package_data[i].purchased_date, package_data[i].validity);
                            ts_data = {
                                'pack_name': package_data[i].pack_name,
                                'price': packages_price.ts,
                                'purchased_date': purchase_date,
                                'total_tests': package_data[i].total_tests,
                                'txnid': package_data[i].txnid,
                                'validity': package_data[i].validity,
                                'expiry_date': expiry_date,
                                'remaining_time': remaining_time
                            };
                        }
                        if (package_data[i].book_id) {
                            let book_shipping_info = extra_order_data.shipping_info;
                            let order_status_book_history = package_data[i].order_status_book_history ? JSON.parse(package_data[i].order_status_book_history) : null;
                            book_data = {
                                'book_title': package_data[i].book_title,
                                'price': packages_price.book,
                                'book_shipping_info': book_shipping_info,
                                'order_status_book_history': order_status_book_history,
                                'book_order_info': extra_order_data.book_order_info
                            };

                        }
                        if (package_data[i].mi_id) {
                            let pi_session_info = extra_order_data.pi_session_info;
                            let pi_section_fresh = null;
                            if (pi_session_info) {
                                pi_section_fresh = [];
                                for (let[key,value] of Object.entries(pi_session_info)) {
                                    pi_section_fresh.push([`Session ${key}`, value]);
                                }
                            }
                            mi_data = {
                                'name': 'Mock Interviews',
                                'price': packages_price.pi,
                                'pi_session_info': pi_section_fresh
                            };
                        }
                    }
                    if ('erpsf' in packages_price && packages_price.erpsf) {
                        let purchase_date = calculatePackageExpiryNremainingTime(package_data[i].purchased_date);
                        erp_data = {
                            'pack_name': packages_price.erp_pack_name || "School Fee",
                            'price': package_data[i].price,
                            'txnid': package_data[i].txnid,
                            'purchased_date': purchase_date
                        };
                    }
                    $scope.purchasedPackages.push({
                        'ts': ts_data,
                        'book': book_data,
                        'mi': mi_data,
                        'ts_pack_id': package_data[i].ts_pack_id,
                        'book_id': package_data[i].book_id,
                        'mi_id': package_data[i].mi_id,
                        'erp_data': erp_data
                    });
                }
                
                $scope.ajaxLoading = false;             
            }, 
            function(error){
                console.log(error);
            });
        }
        $scope.getFreeMockTests = function(url){
            $http({method: 'GET', url: url, headers: { 'Content-Type': 'application/json' }}).then(function(response){
                $scope.freeMockTests = [
                    {
                        "L0":   "SSC",
                        "name": "Civil Services",
                        "no": "100",
                        "marks": "30",
                        "time": "3600",
                        "id":   ""    
                    },
                    {
                        "L0":   "SSC",
                        "name": "Mega Package",
                        "no": "100",
                        "marks": "30",
                        "time": "3600",
                        "id":   ""   
                    }
                ];
            }, 
            function(error){
                console.log(error);
            });
        }
        $scope.filterTests = function(course){
            if($scope.selectedFilters.length == 0 && $scope.toFilt){
                $scope.__freeMockTests = [];
                $scope.toFilt = false;
            }
            var index_id = $scope.selectedFilters.findIndex(function(element, index, array){
                return element == course;
            });
            if(index_id == -1){
                $scope.selectedFilters.push(course);
                var i = $scope.freeMockTests.findIndex(function(element, index, array){
                    if(element[1] == course[0]){
                        $scope.__freeMockTests.push(array[index]);
                    }
                }); 
            }
            else{
                var _i = [];
                // if(!$scope.__freeMockTests){
                    var i = $scope.__freeMockTests.findIndex(function(element, index, array){
                        if(array[index][1] == $scope.selectedFilters[index_id][0]){
                           
                            _i.push(index);
                        }
                    });
                    
                    for(var x = _i.length - 1; x >= 0 ; x--){
                        $scope.__freeMockTests.splice(_i[x], 1);
                    }
                    $scope.selectedFilters.splice(index_id, 1);
                    if($scope.selectedFilters.length == 0){
                        $scope.__freeMockTests = [...$scope.freeMockTests];
                        $scope.toFilt = true;
                    }
                // }
            }
        }

        $scope.getSchedule = function() {
            var req = {
                method: 'POST',
                url: "/api/v1/classroomAssistance",
                data: {},
                headers: {
                    'Content-Type': 'application/json'
                }
            }
            $http(req).then(function(response){
                $scope.upcomingTests = refreshData(response.data.result.data);
                
                for(var i = 0; i < $scope.upcomingTests.length; i++){
                    $scope.getTimer($scope.upcomingTests[i][3], i);
                }
                // $scope.ajaxLoading = false;
                // $scope.startDate = new Date($scope.upcomingTests[1][3]);
                // $scope.endDate = new Date($scope.upcomingTests[1][4]);

            },            
            function(error){
                console.log(error);
            });
            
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
        //update profile data
        $scope.update_data = function (event) {
            if (event.target.form[0].files[0] && event.target.form[0].files[0].size > 512000) {
                return $scope.profileUPdateResult = $rootScope.vernacularStaticTextContent['rem_text'][1];
            }
            // $scope.ajaxLoading = true;
            $scope.profileUPdateResult = "";
            var coi_ids = [];
           /*  for (var i=0; i<$scope.COI.length; i++) {
                coi_ids.push($scope.COI[i][0]);
            } */
            if (!$scope.userName || $scope.userName === 'undefined' || $scope.userName === 'null') {
                $scope.profileUPdateResult = $rootScope.vernacularStaticTextContent['alert_message'][1];
                $scope.is_success = false;
                $scope.username_required_msg = true;
                $timeout(function () {
                    $scope.username_required_msg = false;
                    $scope.profileUPdateResult = "";
                }, 1500);
                $scope.ajaxLoading = false;
                return;
            }
            if (!$scope.cityID || $scope.cityID === 'undefined' || $scope.cityID === 'null') {
                $scope.profileUPdateResult = $rootScope.vernacularStaticTextContent['alert_message'][1];
                $scope.is_success = false;
                $scope.city_required_msg = true;
                $timeout(function () {
                    $scope.city_required_msg = false;
                    $scope.profileUPdateResult = "";
                }, 1500);
                $scope.ajaxLoading = false;
                return;
            }
            let payload = new FormData();
            ((event.target.form[0].files.length > 0) ? payload.append('profile_pic', event.target.form[0].files[0]) : "");
            payload.append('name', $scope.userName);
            payload.append('city', $scope.cityID);
            payload.append('state', $scope.stateID.name);
            payload.append('coi', coi_ids);
            $http({method:'POST',url:'/api/v1/profile/profileupdate',data:payload,headers:{ 'Content-Type': undefined }}).then(function (response) {
				data = response.data;
				if (data.status) {
                    // Remove cookie of profile image
                    $.removeCookie('profile_img_url', { path: '/' });
					if (data.result.data == 1) {
						$scope.ajaxLoading = false;
						$scope.profileUPdateResult = $rootScope.vernacularStaticTextContent['alert_message'][0];
						$scope.is_success = true;
					}
					else {
						$scope.profileUPdateResult = $rootScope.vernacularStaticTextContent['alert_message'][1];
						$scope.is_success = false;
					}
				}
				else {
					$scope.profileUPdateResult = data.msg;
				}
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        //upload and show changed profile image
		$scope.upload_image = function (event) {
            var fileType = event.target.files[0].type;
            if (fileType == 'image/jpeg' || fileType == 'image/png') {
                if (event.target.files[0].size > 500000) {
                    document.getElementById('file-upload').value='';
                    alert($rootScope.vernacularStaticTextContent['rem_text'][2]);
                    return false;
                }
            }
            else {
                document.getElementById('file-upload').value='';
                alert($rootScope.vernacularStaticTextContent['form_text'][11]);
                return false;
            }
            var file = event.target.files[0];
            var reader = new FileReader();
            reader.onload = function (e) {
                $scope.$apply(function() {
                    $scope.updated_image = e.target.result;
                });
            };
            reader.readAsDataURL(file);
        }
        
        $scope.loadCities = function(selected_state_id){
            $scope.ajaxLoading = true;
            $scope.showCity = [];
            for (var i = 0; i < $scope.cityList.length; i++) {
                if (selected_state_id) {
                    if (selected_state_id == $scope.cityList[i].state_id) {
                    $scope.showCity.push($scope.cityList[i]);
                }
            }
        }
            $scope.ajaxLoading = false;
        }

        // Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/user_profile_'+lang_code+'.json'
			$http.get(json_file_path).then(function Success(response) {
				$rootScope.vernacularStaticTextContent = response.data;
			},
			function Error(response) {
				if (response.status == 404) {
					getVernacularTextContent("1")
				}
			});
		}

		// initialize language code
		function getLanguageCode() {
			var languageCode = $.cookie("lang") || getDefaultLang();
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode
        }
        
        $scope.hideShowChange = function () {
        	let phone = $scope.userData.phone;
            
            if (phone == null || !phone) {
                $("#phone_change_id").show();
            }
            if (phone) {
                if (phone.substring(0, 3) == "000") {
                    $("#phone_change_id").show();
                }
            }
        }
        
        $scope.showPopUp = function (val){
            $("#Usr_changePswd").css("display", "block");
            
            if (val == 1) {
                $scope.msg_for_chnage = $rootScope.vernacularStaticTextContent['form_text'][0];
                $("#change_password_form").show();
                $("#verify_otp, #change_number_form").hide();
            }
            else if (val == 2) {
                $scope.msg_for_chnage = $rootScope.vernacularStaticTextContent['my_account'][19];
                $("#change_number_form").show();
                $("#change_password_form, #verify_otp").hide();
            }
        }

        $scope.addPhoneNo = function(step, new_phone_no, otp=null) {
            
            function checkPhoneNoValid(phone_no) {
				if (phone_no) {
					if(phone_no.length == 10) {
						return true;
					}
				}
				return false;
            }
            $scope.rot_v = 1;
            
            if (step == 0) {
                let isnum = /^\d+$/

                if (!isnum.test(new_phone_no)) {
                    $scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['error_message'][4];
                    return;
                }
                if (checkPhoneNoValid(new_phone_no)) {
                    $http({
                        method: 'POST',
                        url: '/api/v1/add_phone_no?action=send_otp',
                        data: {
                            'phone_no': new_phone_no
                        },
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    }).then(function (response) {
                        if (response.data.status) {
                            set_timer(60);
                            $scope.msg_for_chnage = $rootScope.vernacularStaticTextContent['form_text'][4];
                            $("#change_number_form").hide();
                            $("#verify_otp").show();
                        }
                        $scope.add_phone_no_error = response.data.msg;
                        $scope.rot_v = 0;
                    },
                        function (error) {
                            console.log("Something went wrong! Please try again later!");
                        });
                }
            }
            if (step == 1){
                $scope.rot_s = 1;
                if (checkPhoneNoValid(new_phone_no) && otp) {
					$http({
						method: 'POST',
						url: '/api/v1/add_phone_no?action=verify_otp',
						data: {
							'phone_no': new_phone_no,
							'otp': otp
						},
						headers: {
							'Content-Type': 'application/json'
						}
                    })
                    .then(function(response) {
						if (response.data.status) {
							$scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['alert_message'][0];
                            location.reload();
                        }
						else {
							$scope.add_phone_no_error = response.data.msg;
                        }
                        $scope.rot_s = 0;
						
					},
					function(error) {
						console.log("Something went wrong! Please try again later!");
					});
				}
            }
        };

        $scope.generateReferralCode = function() {
            let url = "/api/v2/userprofile?action=generate_referral_code";
            $.get(url, function(response){
                if (response.status) {
                    $scope.referral_code = response.result.data;
                    $('#generate_referral_code').remove();
                    $('#referral_code').removeAttr('class');
                    $('#user_referral_code').html($scope.referral_code);
                }
            });
        };

        function showReferAndEarn() {
			let url = '/api/v1/generic_handler?action=refer_and_earn_feature_status';
			$.get(url, function(response) {
				if (response.status) {
					if(response.result.data){
						$scope.show_refer_and_earn = true;
					}
				}
			}).fail(function () {
				alert("Server side error");
			});
		}

        let set_timer = function(net_time) {
            $scope.interval_count = $interval(function() {
                if (net_time < 1) {
                    $interval.cancel($scope.interval_count);
                }
                $scope.timer_2 = "("+net_time+")";
                net_time --;
            }, 1000);
        }
    }]);
})(angular);