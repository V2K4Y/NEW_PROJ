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

    TestSeries.controller('UserProfileCtrl', ['$scope', '$sce', '$http', '$window', '$location', '$rootScope', '$interval', '$timeout', function ($scope, $sce, $http, $window, $location, $rootScope, $interval, $timeout) {
        $scope.user_data = {};
        $scope.updated_image = "";
        $scope.boughtPackages = [];
        $scope.attemptedExams = [];
        $scope.attemptedQuizes = [];
        $scope.total_attempted_exams = 0;
        $scope.total_attempted_quizes = 0;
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
        $scope.startDate = 0;
        $scope.endDate = 0;
        $scope.days = [];
        $scope.hours = [];
        $scope.mins = [];
        $scope.timer = 0;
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
        $scope.ajaxLoading = false;
        $scope.toLoad = {'test':false,'quiz':false};
        $scope.expireMsg = [];
        $scope.old_pass = $scope.new_pass = $scope.new_conf_pass = null;
        $scope.passUpdateStr = "";
        $scope.allL0 = [];
        $scope.allL1 = [];
        $scope.allL2 = [];
        $scope.coupon_response = [];
        $scope.rmodel = false;
        $scope.rmodel_sub = 1;
        $scope.error_msg = "";
        $scope.package_id = "";
        $scope.success_coupon = "";
        $scope.btn_status = true;
        $scope.selected_pack = [];
        $scope.show_coupon_data = [];
        $scope.allL2id = [];
        $scope.coiID = {coi:[]};
        $scope.addRemCOI = [];
        $scope.show_l2 = false;
        $scope.show_l2_div = false;
        $scope.users_test_report_download = false;
        $scope.live_class_courses_enabled = false;
        $scope.show_prep = false;
        $scope.selectedL0 = 0;
        $scope.selectedTags = [];
        $scope.showFilter = true;
        $scope.disallowReattempt = false;
        $rootScope.vernacularStaticTextContent = null;
        $scope.hostName = $location.host();
        $scope.lcco_enabled = false,
        $scope.vcco_enabled = false,
        $scope.ebco_enabled = false,
        $scope.msg_for_chnage = "";
        $scope.add_phone_no_error = "";
        $scope.add_email_error = "";
        $scope.alloted_coupon_data = null;
        $scope.show_refer_and_earn = false;
        $scope.currency_symbol = '₹';
        $scope.is_international = false;
        $scope.city_required_msg = false;
        $scope.username_required_msg = false;
        $scope.other_user_email = '';
        $scope.client_without_testseries = location.host === 'www.prodigytech.in';
        $scope.language_code = '1';
        $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
        
        $('body').on('language_set', function() {
            $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
            getVernacularTextContent(getLanguageCode());
        });
        $('body').on('client_features_status_created', function() {
            $scope.updateProfileProperty();
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
            $scope.content_exam_or_course = $scope.ft_active_creator_mode ? `${$rootScope.vernacularStaticTextContent['exam_text'][5]}` : `${$rootScope.vernacularStaticTextContent['exam_text'][4]}`;
        });
        $scope.updateProfileProperty = function() {
            let features_value = localStorage.getItem('client_features_status');
            if(features_value != null) {
                let features_value_data = JSON.parse(decodeURIComponent(features_value));
                $scope.is_international = features_value_data.hasOwnProperty('currency_symbol');
                $scope.currency_symbol = $scope.is_international ? features_value_data['currency_symbol'] : '₹';
                if ('ft_ios_app_created' in  features_value_data && features_value_data['ft_ios_app_created']){
                    $('#app_url_container, #ios_app_download').show();
                    $('#ios_app_download').attr('href', features_value_data["ft_ios_app_created"]);
                }
            }
            let meta_cookie = $.cookie('client_meta');
            if(meta_cookie != null) {
                let meta_cookie_data = JSON.parse(meta_cookie);
                if ('android_main_app_url' in  meta_cookie_data && meta_cookie_data['android_main_app_url']){
                    $('#app_url_container, #android_app_download').show();
                    $('#android_app_download').attr('href', meta_cookie_data["android_main_app_url"]);
                }
            }
        }

        $scope.load = function(){
            // Call ng-click handler if present in URL (this is applicable when control comes from iPhone)
            let url_all_params = new URLSearchParams(window.location.search);
            let bottom_nav_ng_click_handler = url_all_params.get("bottom_nav_ng_click_handler");
            if(bottom_nav_ng_click_handler !== null) {
                $scope[bottom_nav_ng_click_handler]();
            }
            // Rest of the functionality
            $scope.updateProfileProperty();
            showReferAndEarn();
            getVernacularTextContent(getLanguageCode());
            $scope.language_code = getLanguageCode();
            $scope.getAttemptedExams(0);
            $scope.getLiveData();
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
            let url_get_section = url_all_params.get('type');
            // Execute required angular function as per selected section on page onload
            if (url_get_section === 'live_class_section') {
                $scope.showLiveClassCalendar();
            } else if (url_get_section === 'upcoming_exams_section') {
                $scope.getSchedule();
            } else if (url_get_section === 'package_info_section') {
                $scope.getUserTransactions();
            } else if (url_get_section === 'my_account_info_section') {
                $scope.getCitiesStates();
                $scope.hideShowChange();
            } else if (url_get_section === 'refer_and_earn_section') {
                $scope.hideShowChange();
            } else if (url_get_section === 'activation_key') {
                $scope.getActivationKeyDetails();
            } 
        }
        $scope.loader = function(){
            $scope.rot_v = $scope.rot_s = 0;
            $scope.msg_for_chnage = $scope.add_phone_no_error = $scope.add_email_error = $scope.otp_input =  "";
            $scope.timer_2 = '(60)';
            if ($scope.interval_count) {
                $interval.cancel($scope.interval_count);
            }
            $scope.resetInputFields();
        }
        $scope.resetInputFields = function () {
            // Reset the input fields
            const update_profile_input_fields =  document.querySelectorAll('.chngPswd_input input');
            if (update_profile_input_fields) {
                update_profile_input_fields.forEach(input_field => {
                    input_field.value = "";
                });
            }
        }
        // Function to handle fetching activation key details
        $scope.getActivationKeyDetails = function() {
            // Open the redeem promo popup/modal
            $scope.open_redeem_promo();
        }
        // Function to handle click events for checking coupon modal clicks
        $scope.checkCouponClick = function (event) {
            // Check if the clicked target has the class name 'TSMoB_PromoMmodal'
            if (event.target.className == 'TSMoB_PromoMmodal') {
                // If true, close the coupon modal popup
                $scope.close_rmodel_sub();
            }
        }
        $scope.open_redeem_promo = function () {
            $scope.rmodel = true;
            $scope.rmodel_sub = 1;
        }
        $scope.close_rmodel_sub = function () {
            // Reset the variables to their initial values on close modal.
            $scope.rmodel = false;
            $scope.rmodel_sub = 1;
            $scope.header_coupon_code = null;
            $scope.coupon_response = [];
            $scope.error_msg = "";
            $scope.package_id = "";
            $scope.success_coupon = "";
            $scope.btn_status = true;
            $scope.selected_pack = [];
            $scope.show_coupon_data = [];
        }
        $scope.fetchRedeemPacks = function () {
            // Function to fetch redeemable packs using the entered coupon code
            const couponCode = $scope.header_coupon_code;
            const req = {method:'POST',url:'/api/v1/packageActivationCodeAjax',data:{'coupon':couponCode.toLowerCase()},headers:{'Content-Type':'application/json'}};
                $http(req).then(function(response){
                    const data = response.data;
                    if (data.status) {
                        const req = {
                            method: 'GET',
                            url: data.result.data,
                            headers: {
                                'Cache-Control': 'no-cache',
                                'Content-Type': 'application/json'
                            }
                        };
                        $http(req).then(function(response){
                            const data_j = response.data;
                            $scope.coupon_response = data_j;
                            $scope.rmodel_sub = 2;
                            $scope.success_coupon = couponCode;
                            Moengage.track_event('successfully_added_activation_key', {
                                'coupon_code': couponCode
                            });
                        },
                        function(error) {
                            console.log("Something went wrong! Please try again later!");
                            Moengage.track_event('failed_activation_key', {
                                'coupon_code': couponCode
                            });
                        });
                    }
                    else {
                        $scope.error_msg = response.data.msg;
                        Moengage.track_event('failed_activation_key', {
                            'coupon_code': couponCode
                        });
                    }
                },
                function(error) {
                    console.log("Something went wrong! Please try again later!");
                    Moengage.track_event('failed_activation_key', {
                        'coupon_code': couponCode
                    });
                });
                Moengage.track_event('activation_key', {
                    'coupon_code': couponCode
                });
        }
        $scope.getPackCid = function(coupon_radio) {
            // Function to get and set the selected package ID and display its related coupon data
            if (!coupon_radio) {
                return;
            }
            $scope.package_id = coupon_radio;
            if ($scope.package_id) {
                $scope.btn_status = false;
                // Find the index of the selected package in the coupon_response array
                const index_id = $scope.coupon_response.findIndex(a_key => a_key[1] === $scope.package_id);
                if (index_id > -1) {
                    $scope.show_coupon_data = $scope.coupon_response[index_id][2];
                }
                else {
                    // If not found, reset the display data
                    $scope.show_coupon_data = [];
                }
            }
            // Call function to perform additional selection actions for the selected package
            $scope.selectPack(coupon_radio);
        }
        $scope.unlockCouponCode = function () {
            // Function to unlock the coupon code and track the event
            // Set the modal/subscription state to 3 (likely representing the unlocked state)
            $scope.rmodel_sub = 3;
            Moengage.track_event('unlock', {
                'coupon_code': $scope.header_coupon_code
            });
        }
        $scope.sanL2 = function (L2Data) {
            // Function to convert an array (L2Data) into a comma-separated string
            return L2Data.join(', ');
        }
        $scope.thinkAgain = function () {
            // Set the modal/subscription state to 2 (likely representing the 'Think Again' or previous step state)
            $scope.rmodel_sub=2;
        }
        $scope.selectPack = function (data) {
            const hId = 'radioH'+data;
            $scope.selected_pack[0] = document.getElementById(hId).innerText;
        }

        $scope.sendCouponConf = function() {
            // Function to send the coupon confirmation and initiate payment
            // Get the coupon code from the input field
            const coupon_code = document.getElementById('coupon_code_header').value;
            // Get the selected package ID from the input field
            const pack_id = document.getElementById('pack_id_header').value;
            const req = {
                method: 'POST',
                url: '/payment',
                data: {
                    'coupon_code': coupon_code,
                    'pack_id': pack_id,
                    'gateway_type': 'razor'
                },
                headers :{
                    'Content-Type': 'application/json'
                }
            }
            $http(req).then(function(response){
                if(response.data.status) {
                    const payment_response_data = response.data.result.data;
                    // Build the payment form HTML with hidden fields
                    const payment_html_code = `
                        <form method="POST" action="${payment_response_data.surl}" name="activation_code_success_form">
                            <input type="hidden" name="txnid" value="${payment_response_data.txnid}">
                            <input type="hidden" name="status" value="success">
                            <input type="hidden" name="amount" value="${payment_response_data.amount}">
                        </form>
                    `;
                    $("#activation_code_form_div").html(payment_html_code);
                    document.activation_code_success_form.submit();
                }
            },
            function(){
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.isLoggedIn = function () {
            return getCookie('eg_user') ? true : false;
        }

        // Function used to update content Exam to Course for selected string
        $scope.updateStringContentExamToCourse = function(content) {
            if ($scope.ft_active_creator_mode && typeof(content) == 'string') {
                return updateContentExamToCourse(content, getLanguageCode());
            } else {
                return content;
            }
        }

        let client_features_value = localStorage.getItem('client_features_status');
        if (client_features_value) {
            client_features_value = JSON.parse(client_features_value);
            if ('ft_allow_live_classes' in client_features_value) {
                $scope.lcco_enabled = true;
            }
            if ('ft_allow_video_course' in client_features_value) {
                $scope.vcco_enabled = true;
            }
            if ('ft_allow_e_library' in client_features_value) {
                $scope.ebco_enabled = true;
            }
        }

        // When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
        function getCookie(key) {
            let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2].replace(/"/g, '') : null;
        }
        $scope.cookie_for_iPhone = getCookie("pextn");

        // Created function showResultsIphoneAttemptedTest() and showResultsIphoneAttemptedQuiz() to provide reports url for iframe and open results Modal in iPhone using postMessages
		if ($scope.cookie_for_iPhone !== null) {
			$scope.iphoneReattemptTest = function (test_url) {
				let msg_parent = {
					'if_action': 'reattempt_test',
                    'if_data': test_url
				}
				parent.postMessage(msg_parent, "*");
			}
			$scope.showResultsIphoneAttemptedTest = function (test_report_url) {
				let msg_parent = {
					'if_action': 'show_test_or_quiz_result',
                    'if_data': test_report_url
				}
				parent.postMessage(msg_parent, "*");
			}
			$scope.showResultsIphoneAttemptedQuiz = function (quiz_report_url) {
				let msg_parent = {
					'if_action': 'show_test_or_quiz_result',
					'if_data': quiz_report_url
				}
				parent.postMessage(msg_parent, "*");
			}
			// Overwrite the alert functionalities as HTML native alert won't show in iPhone
			window.alert = function(msg) {
				let msg_parent = {
					'if_action': 'profile_error_dialog',
                    'if_data': msg
				}
				parent.postMessage(msg_parent, "*");
			};
		}
       
        $rootScope.$on("getUserTransactions", function(){
            $scope.getUserTransactions();
        });
        $rootScope.$on("getSchedule", function(){
            $scope.getSchedule();
        });
        $rootScope.$on("getCitiesStates", function(){
            $scope.getCitiesStates();
        });

        $scope.getTimer = function(startDate, index){
            $scope.timer = $interval(function(){
                if($scope.startDate != null){

                    var dateDiff = new Date(startDate) - new Date();
                    option_date = {day: 'numeric', month: '2-digit', year: 'numeric', hour:'numeric', minute:'numeric', hour12: true};
                    
                    $scope.days[index] = (parseInt(dateDiff/(1000 * 3600 * 24)) >= 0)?parseInt(dateDiff/(1000 * 3600 * 24)):0;
                    $scope.hours[index] = (parseInt((dateDiff%(1000 * 3600 * 24))/(1000 * 3600)) >= 0)?parseInt((dateDiff%(1000 * 3600 * 24))/(1000 * 3600)):0;
                    $scope.mins[index] = (parseInt(((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))/(1000 * 60)) >= 0)?parseInt(((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))/(1000 * 60)):0;
                    $scope.secs[index] = (parseInt((((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))%(1000 * 60))/1000) >= 0)?parseInt((((dateDiff%(1000 * 3600 * 24))%(1000 * 3600))%(1000 * 60))/1000):0;
                }
            }, 1000);
        }
        $scope.get_Date = function(date){
            var d = new Date(date);
            var option_date = {hour: 'numeric',minute: 'numeric', year: '2-digit', month: 'short', day: 'numeric', hour12: true};
            var return_str = d.toLocaleTimeString('en-IN', option_date);
            return return_str.split(',')[0];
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
        $scope.getL0 = function () {
            $('#id_modal_add_more_exams').modal();
            $('body').css('overflow-y', 'hidden');  // Hide scrolling of body
            url = '/api/v2/get_update_coi?action=get_all_l0_l1';
            let req = {
                method: 'GET',
                url: url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function (response) {
                if (response.data.status) {
                    $scope.allL0 = response.data.result.data;
                    for (let i = 0; i < $scope.allL0.length; i++) {
                        if ($scope.selectedTags[$scope.allL0[i][0]] == null)
                            $scope.selectedTags[$scope.allL0[i][0]] = 0;
                    }
                }
                // console.log($scope.selectedTags);
            }, function (error) {
                console.log('Something went wrong!!');
            });
        }
        $scope.getL1 = function(id){
            $scope.selectedL0 = id;
            url = '/api/v2/get_update_coi?action=get_l1_l2_for_l0_id&l0_id='+id;
            var req = {
                method: 'GET',
                url: url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.data.status){
                    $scope.allL1 = response.data.result.data;
                    // $scope.show_l2 = !$scope.show_l2;
                    $scope.show_l2_div = !$scope.show_l2_div;
                    $scope.show_prep = false;
                }
            }, function(error){
                console.log("Something went wrong!!");
            });
        }

        $scope.addCOI = function(id, l0){
            // console.log(l0);
            id = parseInt(id);
            var i = $scope.coiID.coi.findIndex(function(element, index, array){
                return element == id;
            });
            if(i == -1){
                $scope.coiID.coi.push(id);
                /* var l_0 = $scope.selectedTags.findIndex(function(element, index, array){
                    // console.log(index + "  " + l0);
                    return index == l0;
                }); */
                
                $scope.selectedTags[l0] += 1;
                $scope.addRemCOI[id] = true;
            }
            else{
                $scope.addRemCOI[id] = false;
                $scope.coiID.coi.splice(i, 1);
                $scope.selectedTags[l0] -= 1;
            }
            $scope.show_l2 = true;
            $scope.show_prep = false;
            // console.log($scope.selectedTags);
        }
        $scope.checkCOI = function(id){
            var i = $scope.coiID.coi.findIndex(function(element, index, array){
                return element == id;
            });
            if(i == -1)
                return false;
            else
                true; 
        }

        $scope.updateCOI = function(){
            var url = '/api/v2/get_update_coi?action=update_coi';
            var req = {
                method: 'POST',
                url: url,
                data: $scope.coiID,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.data.status){
                    $scope.show_l2 = false;
                    $scope.show_prep = true;
                    $scope.show_l2_div = false;
                //    console.log(response);
                }
            }, function(error){});
        }

        $scope.getLiveData = function(){
            var req = {
                method: 'GET',
                url: '/api/v2/live_stats?p=user_profile_stats',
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
        $scope.getAttemptedExams = function(page,section=null) {
            $scope.ajaxLoading = true;
            $scope.page += page;
            if($scope.page > 1 && $scope.toLoad[section])
                var url = '/api/v2/userprofile?action=mytest&page='+$scope.page+'&section='+section;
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
                        $scope.attemptedExams = [...response.data.result.data.attempted_test[1]];
                        $scope.attemptedQuizes = [...response.data.result.data.attempted_quiz[1]];
                        $scope.total_attempted_exams = response.data.result.data.attempted_test[2];
                        $scope.total_attempted_quizes = response.data.result.data.attempted_quiz[2];
                        if($scope.attemptedExams.length < 10 && $scope.attemptedQuizes.length < 10){
                            $scope.toLoad.quiz = false;
                            $scope.toLoad.test = false;
                        }    
                        else{ 
                            if($scope.attemptedExams.length>=10) {
                                $scope.toLoad.test = true;
                            }
                            if($scope.attemptedQuizes.length>=10){
                                $scope.toLoad.quiz = true
                            }
                        }
                    }
                    else{
                        if(response.data.result.data[0].length > 0){
                            if(response.data.result.data[1] == 'test'){
                                $scope.attemptedExams.push(...response.data.result.data[0]);
                            }
                            else{
                                $scope.attemptedQuizes.push(...response.data.result.data[0]);
                            }
                        }
                        if(response.data.result.data[0].length < 10){
                            $scope.toLoad[response.data.result.data[1]] = false;
                        }
                        else{
                            $scope.toLoad[response.data.result.data[1]] = true;
                        }
                    }

                    if($scope.page < 2){ 
                        $scope.freeMockTests = response.data.result.data.free_tests;
                        $scope.__freeMockTests = [...$scope.freeMockTests];
                    }
                    $scope.getLangs();
                    $scope.ajaxLoading = false;
                    
                    $scope.getProfileCard();
                }
                // send as postMessage total active packages  
                if($scope.hostName === "testseries.multitutor.in") {
                    window.parent.postMessage($scope.boughtPackages.length, "*");
                }
                if ($scope.cookie_for_iPhone !== null) {
                    let msg_parent = {
                        'if_action': 'page_loaded_attempted_tests'
                    }
                    parent.postMessage(msg_parent, "*");
                }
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
                $scope.ajaxLoading = false;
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
                    }
                    else{
                        $scope.expireMsg[i] = `${$rootScope.vernacularStaticTextContent['exam_text'][6]}`;
                    }
                    // console.log($scope.subTestList);
                }
            }, 
            function(error){
                console.log(error);
            });
            
            
            if(index_id > -1 && index_id != i)
                $scope.showSubTest[index_id] = false;
            $scope.ajaxLoading = false;
            
        }
        
        $scope.getStrDate = function (dateStr) {
            if(!dateStr) return;
            dateStr = dateStr.replace(" ", "T"); // iPhone support
            var d = new Date(dateStr);
            var option_date = {hour: 'numeric',minute: 'numeric', year: '2-digit', month: 'short', day: 'numeric', hour12: true};
            var return_str = d.toLocaleTimeString('en-IN', option_date);
            return return_str.replace(',', ` ${$rootScope.vernacularStaticTextContent['exam_text'][11]}`);
        };

        $scope.getProfileCard = function(callback=null) {
            // $scope.ajaxLoading = true;
            var req = {
                method: 'GET',
                url: '/api/v2/userprofile?action=myaccount',
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.status){
                    $scope.userData = response.data.result.data;
                    $rootScope.root_user_data = response.data.result.user;
                    $scope.userName = $scope.userData.name;
                    $scope.referral_code = $scope.userData.referral_code;
                    $scope.updated_image = $scope.userData.profile_image;
                    $scope.users_test_report_download = $scope.userData.user_test_report_download_option;
                    $scope.live_class_courses_enabled = $scope.userData.live_class_courses_enabled;
                    $scope.stateID = $scope.userData.address ? $scope.findCityStateID($scope.userData.address.split(', ')[1], 'state') : "";
                    $scope.cityID = $scope.userData.address ? $scope.userData.address.split(',')[0] : "";
                    $scope.loadCities($scope.stateID);
                    if ($scope.userData.alloted_coupon_data) {
                        $scope.alloted_coupon_data = $scope.userData.alloted_coupon_data;
                    }
                    for(var i = 0; i < $scope.userData.coi.length; i++){
                        $scope.coiID.coi.push($scope.userData.coi[i][0]);
                        $scope.addRemCOI[$scope.userData.coi[i][0]] = true;
                        if($scope.selectedTags[$scope.userData.coi[i][2]] == null){
                            $scope.selectedTags[$scope.userData.coi[i][2]] = 1;
                        } else{
                            $scope.selectedTags[$scope.userData.coi[i][2]] += 1;
                        }
                        // console.log($scope.selectedTags);
                    }
                    let url_params = new URLSearchParams(window.location.search);
                    if (url_params.get('email') && url_params.get('email') !== $scope.userData.email) {
                        $scope.other_user_email = url_params.get('email');
                        $('#login_modal').modal('show');
                    }
                    // console.log($scope.coiID);
                    // $scope.getCitiesStates();
                    // $scope.getCitiesStates();
                    if (callback !== null) {
                        callback();
                    }
                    removeBaseLoader();
                    if($scope.textDirectionCSS === 'rtl') changeProfilePageStyleAccordingToLang();
                    $scope.content_exam_or_course = $scope.ft_active_creator_mode ? `${$rootScope.vernacularStaticTextContent['exam_text'][5]}` : `${$rootScope.vernacularStaticTextContent['exam_text'][4]}`;
                }
                // $scope.ajaxLoading = false;
            }, function(error){
                console.log(error);
            });
        }

        $scope.remove_coi = function(id, pid){
            
            var index_id = $scope.coiID.coi.findIndex(function(element, index, array){
                return id == element;
            });
            var i = $scope.userData.coi.findIndex(function(element, index, array){
                return id == element[0];
            });
            if(index_id != -1){
                $scope.coiID.coi.splice(index_id, 1);
            }
            if(i != -1){
                $scope.userData.coi.splice(i, 1);

            }
            if($scope.selectedTags[pid] != null){
                $scope.selectedTags[pid] -= 1;
            }
            $scope.selectedFilters = [];
           
            $scope.addRemCOI[id] = false;
            var url = '/api/v2/get_update_coi?action=update_coi';
            var req = {
                method: 'POST',
                url: url,
                data: $scope.coiID,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response){
                if(response.data.status){
                    var to_rem = [];
                    for(var j = ($scope.freeMockTests.length - 1); j >= 0; j--){
                       if($scope.freeMockTests[j][1] == id){
                            to_rem.push(j);
                        }
                    }
                    $scope.__freeMockTests = [];
                    for(var j = 0; j < to_rem.length; j++){
                        // $scope.__freeMockTests.splice(to_rem[j], 1);
                        $scope.freeMockTests.splice(to_rem[j], 1);
                    }
                    // console.log($scope.freeMockTests.length);       
                    $scope.__freeMockTests = [...$scope.freeMockTests];
                   $scope.toFilt = true;
                   if($scope.coiID.coi.length == 0){
                        $('#exam_preP_Modal').show();
                        $scope.getL0();
                    }
                    // $scope.getAttemptedExams(0);
                //    console.log(response);
                }
            }, function(error){
                console.log("Something went wrong!!");
            });

        }

        $scope.getCitiesStates = function() {
            if($scope.statesList.length > 0 && $scope.cityList.length > 0)
                return;
            $scope.ajaxLoading = true;
            // The way "getCitiesStates" is called has a flaw in the way, that it relies on "getProfileCard" to be completed first before calling itself.
            // However this dependency is not getting ensured by way code is written correctly. This error doesn't show up in AngularJS because it ends up calling "getCitiesStates" twice.
            // Hence to prevent issue from coming in iphone's React, we need to call it again in a conditional way after data is loaded from "getProfileCard".
            if (!$scope.userData.address && $scope.cookie_for_iPhone !== null) {
                $scope.getProfileCard($scope.getCitiesStates);
                return;
            }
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
                $scope.stateID = $scope.userData.address ? $scope.findCityStateID($scope.userData.address.split(', ')[1], 'state') : "";
                // $scope.stateID = $scope.userData.address.split(', ')[1];
                $http(cityReq).then(function(response){ 
                    $scope.cityList = response.data;
                    $scope.showCity = [...$scope.cityList];
                    // $scope.cityID = $scope.findCityStateID($scope.userData.address.split(',')[0], 'city');
                    $scope.cityID = $scope.userData.address ? $scope.userData.address.split(',')[0] : "";
                    $scope.loadCities($scope.stateID);
                    $scope.ajaxLoading = false;
                    // This function's completion is choosen to conclude that my account page is loaded in iPhone, because the
                    // same convention is followed by AngularJS which maps "ng-click" of account page with "getCitiesStates".
                    if ($scope.cookie_for_iPhone !== null) {
                        let msg_parent = {
                            'if_action': 'page_loaded_my_account'
                        }
                        parent.postMessage(msg_parent, "*");
                    }
                });
            });
            
            
        }

        $scope.findCityStateID = function(name, s) {
            if( s == "state" ) {
                if($scope.statesList.length > 0) {
                    for(let i = 0; i < $scope.statesList.length; i++) {
                        if(name == $scope.statesList[i].name) {
                            return $scope.statesList[i].id;
                        }
                    }
                    return name;
                }
            } else {
                if($scope.cityList.length > 0) {
                    
                    for(var i = 0; i < $scope.cityList.length; i++) {
                        if(name == $scope.cityList[i].name) {
                            return $scope.cityList[i].id;
                        }
                    }
                }
            }
        }

        function getStandardDate(date) {
            // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
            // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
            // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
            // be omitted.
            date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
            return date;
        }

        // This Function will return the purchase date in a manner 
        function packagedate(purchased_date) {
            let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
            purchased_date = getStandardDate(purchased_date);
            return (new Date(purchased_date)).toLocaleDateString("en-US", options);
        }
        // This function will calculate the expiry date & remaining time of the package
        function calculatePackageExpiryNremainingTime(purchased_date, validity) {
            let option_date = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
            purchased_date = getStandardDate(purchased_date);
            let start_date = new Date(purchased_date).toLocaleDateString("en-US", option_date)
            let date = new Date(purchased_date);
            let remaining_time = new Date() - date;
            date.setDate(date.getDate() + validity);
            let expiry_date = date.toLocaleTimeString('en-US', option_date);
            purchased_date = start_date;
            remaining_time = parseInt(remaining_time / (1000 * 3600 * 24));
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
                        ebook_data = {},
                        liveclass_data = {},
                        videocourse_data = {},
                        mi_data = {};
                        erp_data = null;
                    if (package_data[i].ts_pack_id && !package_data[i].book_id && !package_data[i].mi_id && !package_data[i].ebook_course_id && !package_data[i].live_class_course_id && !package_data[i].video_course_id) {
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
                                'expiry_date': expiry_date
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
                                'book_order_info': extra_order_data.book_order_info,
                                'url': `/tests/${package_data[i].l2_id}/${seoTransform(package_data[i].book_title)}`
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
                        if (package_data[i].ebook_course_id) {
                            let purchase_date = packagedate(package_data[i].purchased_date)
                            ebook_data = {
                                'image': package_data[i].ebook_course_mobile_image,
                                'name': package_data[i].ebook_course_name,
                                'txnid': package_data[i].txnid,
                                'price': packages_price.ebco,
                                'purchased_date': purchase_date,
                                'url': `/tests/${package_data[i].l2_id}/${seoTransform(package_data[i].ebook_course_name)}?ebco_id=${package_data[i].ebook_course_id}`
                            };
                        }
                        if (package_data[i].video_course_id) {
                            let [purchase_date, expiry_date, remaining_time] = calculatePackageExpiryNremainingTime(package_data[i].purchased_date, package_data[i].video_course_validity);
                            videocourse_data = {
                                'image': package_data[i].video_course_mobile_image,
                                'name': package_data[i].video_course_name,
                                'txnid': package_data[i].txnid,
                                'price': packages_price.vdco,
                                'purchased_date': purchase_date,
                                'video_course_validity': package_data[i].video_course_validity,
                                'expiry_date': expiry_date,
                                'remaining_time': remaining_time,
                                'url': `/tests/${package_data[i].l2_id}/${seoTransform(package_data[i].video_course_name)}?vdco_id=${package_data[i].video_course_id}`
                            };
                        }
                        if (package_data[i].live_class_course_id) {
                            let purchase_date = packagedate(package_data[i].purchased_date)
                            liveclass_data = {
                                'image': package_data[i].live_class_course_mobile_image,
                                'name': package_data[i].live_class_course_name,
                                'txnid': package_data[i].txnid,
                                'price': packages_price.lcco,
                                'purchased_date': purchase_date,
                                'url': `/tests/${package_data[i].l2_id}/${seoTransform(package_data[i].live_class_course_name)}?lcco_id=${package_data[i].live_class_course_id}`
                            };
                        }
                        if ('erpsf' in packages_price && packages_price.erpsf) {
                            let purchase_date = packagedate(package_data[i].purchased_date);
                            erp_data = {
                                'pack_name': packages_price.erp_pack_name || "School Fee",
                                'price': package_data[i].price,
                                'txnid': package_data[i].txnid,
                                'purchased_date': purchase_date
                            };
                        }
                    }
                    
                    function seoTransform(str) {
                        return str.toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                    }
                    
                    if (package_data[i].pack_name != null) {
                        if ('special_package' in package_data[i] && package_data[i]['special_package'] === 'mega') {
                            package_data[i]['url'] = `/exams?type=mega&ts_pack_id=${package_data[i]['ts_pack_id']}`; 
                        } else if ('special_package' in package_data[i] && package_data[i]['special_package'] === 'premium') {
                            package_data[i]['url'] = `/exams?type=premium`; 
                        } else if (package_data[i].level_applicable === 2) {
                            package_data[i]['url'] = `/tests/${package_data[i].l2_id}/${seoTransform(package_data[i].pack_name)}`;
                        } else if (package_data[i].level_applicable === 0) {
                            package_data[i]['url'] = `/exams/${seoTransform(package_data[i].pack_name)}/${package_data[i].l0_id}`;
                        } 
                        else{
                            package_data[i]['url'] = "/exams";
                        }
                    }
                    $scope.purchasedPackages.push({
                        'ts': ts_data,
                        'book': book_data,
                        'mi': mi_data,
                        'lcco': liveclass_data,
                        'vdco': videocourse_data,
                        'ebco': ebook_data,
                        'ts_pack_id': package_data[i].ts_pack_id,
                        'book_id': package_data[i].book_id,
                        'mi_id': package_data[i].mi_id,
                        'video_course_id': package_data[i].video_course_id,
                        'live_class_course_id': package_data[i].live_class_course_id,
                        'ebook_course_id': package_data[i].ebook_course_id,
                        'erp_data': erp_data,
                        'url': package_data[i]['url']
                    });
                } 
                $scope.ajaxLoading = false;
                // This function's completion is choosen to conclude that my order history page is loaded in iPhone, because the
                // same convention is followed by AngularJS which maps "ng-click" of a order history page with "getUserTransactions".
                if ($scope.cookie_for_iPhone !== null) {
                    let msg_parent = {
                        'if_action': 'page_loaded_order_history'
                    }
                    parent.postMessage(msg_parent, "*");
                }
            }, 
            function(error){
                console.log(error);
            });
        }
        $scope.redirectToPackage = function(url) {
            window.open(url, "_parent");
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
                $scope.upcomingTests = response.data.result.data;
                for(var i = 0; i < $scope.upcomingTests.length; i++){
                    if((new Date($scope.upcomingTests[i].sch_end) - new Date()) < 0){
                        $scope.upcomingTests[i].expired = true;
                    }
                    else{
                        $scope.upcomingTests[i].expired = false;
                        $scope.getTimer($scope.upcomingTests[i].sch_start, i);
                    }
                }
                // Events to be send when opened in iPhone.
                if ($scope.cookie_for_iPhone !== null) {
                    // To update that page is loaded.
                    let msg_parent = {
                        'if_action': 'page_loaded_scheduled_exams'
                    }
                    parent.postMessage(msg_parent, "*");

                    $scope.openiOSTestApp = function (test_details) {
                        // When clicked on exams, then send event to React to open L2 Test Page.
                        let msg_parent = {
                            'if_action': 'test_attempt_link_clicked',
                            'if_data': test_details
                        }
                        parent.postMessage(msg_parent, "*");
                    }
                }
            },            
            function(error){
                console.log("Something went wrong!!!");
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
            $scope.ajaxLoading = true;
            $scope.profileUPdateResult = "";
            let coi_ids = [];
            for (let i = 0; i < $scope.coiID.coi.length; i++) {
                coi_ids.push($scope.coiID.coi[i]);
            }

            const updateProfile = (payload) => {
                $http({ method: 'POST', url: '/api/v1/profile/profileupdate', data: payload, headers: { 'Content-Type': undefined } }).then(function (response) {
                    let data = response.data;  // Use response data
                    if (data.status) {
                        // Remove cookie of profile image
                        $.removeCookie('profile_img_url', { path: '/' });
                        if (data.result.data == 1) {
                            $scope.ajaxLoading = false;
                            $scope.profileUPdateResult = $rootScope.vernacularStaticTextContent['alert_message'][0];
                            $scope.is_success = true;
                            if ($scope.cookie_for_iPhone !== null) {
                                let msg_parent = {
                                    'if_action': 'profile_updated',
                                }
                                parent.postMessage(msg_parent, "*");
                            }
                            $('.TsH_rightMenu_nav .TsH_prof img, #tsN_sidebar .eg_user_section img').attr("src", $scope.updated_image);
                        }
                        else {
                            $scope.profileUPdateResult = $rootScope.vernacularStaticTextContent['alert_message'][1];
                            $scope.is_success = false;
                        }
                        // Function to hide the update profile status
                        $timeout(() => $scope.profileUPdateResult = "", 1500);
                    } else {
                        $scope.profileUPdateResult = data.msg;
                    }
                },
                function (error) {
                    console.log("Something went wrong! Please try again later!");
                });
            }

            const appendCommonFields = (payload) => {
                payload.append('name', $scope.userName);
                payload.append('city', $scope.cityID);
                payload.append('state', $scope.stateID.name || $scope.stateID);
                payload.append('coi', coi_ids);
            }

            let payload = new FormData();
            if (event.target.form[0].files[0] && event.target.form[0].files[0].size > 512000) {
                // Compress the image if image size is greater than 500kb
                $scope.compressImage(event.target.form[0].files[0], function (compressedFile) {
                    if (compressedFile) {
                        payload.append('profile_pic', compressedFile);  // Use existing payload
                        appendCommonFields(payload);
                        updateProfile(payload);
                    }
                });
            } else {
                ((event.target.form[0].files.length > 0) ? payload.append('profile_pic', event.target.form[0].files[0]) : "");
                appendCommonFields(payload);
                updateProfile(payload);
            }
        }

        $scope.confirmDeleteAccount = function () {
            $('#confirm_modal').modal('show');
        }

        $scope.deleteAccount = function () {
            $scope.ajaxLoading = true;
            $('#confirm_modal').modal('hide');
            let req = {
                method: 'POST',
                url: 'api/v1/generic_handler?action=delete_user',
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function (response) {
                if (response.data.status == true) {
                    window.location.href = '/login';
                } else {
                    if (response.data.msg) {
                        alert(response.data.msg);    
                    } else {
                        alert("Account deletion failed !");
                    }
                    $scope.ajaxLoading = false;
                }
            })
        }

        // Function to compress the image
        $scope.compressImage = function (image_file, callback = null) {
            let reader = new FileReader();
            // Max file size
            let max_size_in_bytes = 500000;
            let quality = 0.9;
            reader.onload = function(e) {
                let profile_img = new Image();
                profile_img.onload = function() {
                    let canvas = document.createElement('canvas');
                    let width = profile_img.width;
                    let height = profile_img.height;
                    let scale_factor = 1;
                    let compressImage = function() {
                        // Set canvas size to the scaled dimensions
                        canvas.width = width;
                        canvas.height = height;
                        let ctx = canvas.getContext('2d');
                        ctx.drawImage(profile_img, 0, 0, width, height);
                        // Convert canvas to a Blob and check the size
                        canvas.toBlob(function(blob) {
                            if (blob.size > max_size_in_bytes && quality > 0.1) {
                                // If the image is still larger than 500 KB, resize again
                                quality -= 0.1;
                                scale_factor = Math.sqrt(max_size_in_bytes / blob.size); // Adjust scale factor
                                width = Math.floor(width * scale_factor);
                                height = Math.floor(height * scale_factor);
                                compressImage(); // Retry compression
                            }
                            else {
                                // Return the compressed image as a File
                                let compressedFile = new File([blob], image_file.name, { type: image_file.type });
                                if(callback) {
                                    callback(compressedFile)
                                }
                            }
                        }, 'image/jpeg', quality);
                    };
                    compressImage(); // Start compression
                };
                profile_img.src = e.target.result;
            };
            reader.readAsDataURL(image_file);
        }

        //upload and show changed profile image
		$scope.upload_image = function() {
            let input_file_element = document.getElementById('file-upload');
            let reader = new FileReader();
            if (input_file_element.files[0].type == 'image/jpeg' || input_file_element.files[0].type == 'image/png') {
                reader.onload = function (event) {
                    $scope.$apply(function () {
                        $scope.updated_image = event.target.result;
                    });
                } 
            } else {
                document.getElementById('file-upload').value='';
                alert($rootScope.vernacularStaticTextContent['form_text'][11]);
                return false;
            }
            reader.readAsDataURL(input_file_element.files[0]);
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
         //password update
         $scope.update_pass = function () {
        	$scope.passUpdate = true;
        	$scope.passUpdateStr = "";
        	var req = {
        		method: 'POST',
        		url: '/api/v1/profile/passwordupdate',
        		data: {
        			'old_pass': $scope.old_pass,
        			'new_pass': $scope.new_pass,
        			'new_conf_pass': $scope.new_conf_pass
        		},
        		headers: {
        			'Content-Type': 'application/json'
        		}
        	};
        	$http(req).then(function (response) {
        		data = response.data;
				if (data.status) {
					if (data.result.data == 1) {
        				$scope.passUpdateStr = $rootScope.vernacularStaticTextContent['alert_message'][0];
						// Reset the input fields
						$scope.resetInputFields();
					}
					else {
						$scope.passUpdateStr = $rootScope.vernacularStaticTextContent['form_text'][10];
					}
					$scope.passUpdate = false;
				}
        	},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.hideShowChange = function () {
            if ($scope.userData.allow_user_to_update_phone_no) {
                $("#phone_change_id").show();
            }
        }
        
        $scope.showPopUp = function (val) {
            $("#Usr_changePswd").css("display", "block");
            $("#change_number_form, #verify_otp, #change_password_form, #verify_email_otp, #change_email_form").hide();
            if (val == 1) {
                $scope.msg_for_chnage = $rootScope.vernacularStaticTextContent['form_text'][0];
                $("#change_password_form").show();
            } else if (val == 2) {
                $scope.msg_for_chnage = $scope.userData.phone ? $rootScope.vernacularStaticTextContent['my_account'][19] : $rootScope.vernacularStaticTextContent['my_account'][20];    // Change Number : Add Number depending on user's phone number availability
                $("#change_number_form").show();
            } else if (val == 3) {
                $scope.msg_for_chnage = $rootScope.vernacularStaticTextContent['form_text'][6];
                $("#change_email_form").show();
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
                        if (response.data.msg === 'Phone number already registered!') {
                            $scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['error_message'][0];
                        }
                        if (response.data.msg === 'Corrupt data!') {
                            $scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['error_message'][2];
                        }
                        if (response.data.msg === 'Invalid OTP!') {
                            $scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['error_message'][1];
                        }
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
							$scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['error_message'][3];
                            location.reload();
                        }
						else if(response.data.msg === "Invalid OTP!") {
							$scope.add_phone_no_error = $rootScope.vernacularStaticTextContent['error_message'][1];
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

        $scope.updateVerifiedEmailID = function(step, new_email, otp=null) {
            new_email = new_email.toLowerCase();
            $scope.add_email_error = '';
            // Check if email is valid 
            if (!(/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(new_email))) {
                $scope.add_email_error = $rootScope.vernacularStaticTextContent['form_text'][9];
                return;
            }
            $scope.rot_v = 1;
            if (step == 0 ) {
                $http({
                    method: 'POST',
                    url: '/api/v1/add_email?action=send_otp',
                    data: {'email': new_email},
                    headers: {
                        'Content-Type': 'application/json'
                    }
                })
                .then(function(resp) {
                    if(resp.data.status) {
                        set_timer(60);
                        $scope.msg_for_chnage = $rootScope.vernacularStaticTextContent['form_text'][4];
                        $("#change_email_form").hide();
                        $("#verify_email_otp").show();
                    } else {
                        $scope.add_email_error = resp.data.msg;
                    }
                    $scope.rot_v = 0;
                },
                function(error) {
                    alert("Something Went Wrong! Please Try Again Later!");
                });
            }
            if (step == 1){
                $scope.rot_s = 1;
                if (otp) {
                    $http({
                        method: 'POST',
                        url: '/api/v1/add_email?action=verify_otp',
                        data: {
                            'email': new_email,
                            'otp': otp
                        },
                        headers: {
                            'Content-Type': 'application/json'
                        }
                    })
                    .then(function(resp) {
                        if(resp.data.status) {
                            $scope.add_email_error = $rootScope.vernacularStaticTextContent['alert_message'][0];
                            location.reload();
                        } else if(resp.data.msg === "Invalid auth data.") {
                            $scope.add_email_error = $scope.add_email_error = $rootScope.vernacularStaticTextContent['error_message'][5];
                        } else {
                            $scope.add_email_error = resp.data.msg;
                        }
                        $scope.rot_s = 0;
                    },
                    function(error) {
                        alert("Something Went Wrong! Please Try Again Later!");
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

        let set_timer = function(net_time) {
            $scope.interval_count = $interval(function() {
                if (net_time < 1) {
                    $interval.cancel($scope.interval_count);
                }
                $scope.timer_2 = "("+net_time+")";
                net_time --;
            }, 1000);
        }
        
        $scope.showLiveClassCalendar = function () {
            let current_date_live_class = $('#current_date_live_class').val();
            let current_date = null;
            if (current_date_live_class == '' || !current_date_live_class) {
                current_date = new Date();
            } else {
                current_date = new Date(current_date_live_class);
            }
            let days_in_month = getDaysInMonth(current_date.getFullYear(), current_date.getMonth());
            let short_days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
            let days_html_str = '';
            let first_day_of_curr_month = new Date(current_date.getFullYear(), current_date.getMonth(), 1).toLocaleString('en-us', {weekday:'short'});
            let previous_month_days = getDaysInMonth(current_date.getFullYear(), current_date.getMonth() - 1);
            let previous_date_start = previous_month_days - (short_days.indexOf(first_day_of_curr_month) - 1);
            for (let i=previous_date_start; i <= previous_month_days; i++) {
                days_html_str += `<li class="prev">${i}</li>`
            }
            getOneMonthScheduledClassData(current_date, days_in_month).then(function (one_month_scheduled_live_class_data) {
                for (let i = 1; i <= days_in_month; i++) {
                    if (i == current_date.getDate()) {
                        if (one_month_scheduled_live_class_data[i]) {
                            days_html_str += `<li class="active circle red" onclick="showClass(${current_date.getFullYear()}, ${current_date.getMonth() + 1}, ${i}, this)">${i} <span>${one_month_scheduled_live_class_data[i][2]}</span></li>`;
                        } else {
                            days_html_str += `<li class="active" onclick="showClass(${current_date.getFullYear()}, ${current_date.getMonth() + 1}, ${i}, this)">${i}</li>`;
                        }
                    } else {
                        if (one_month_scheduled_live_class_data[i]) {
                            days_html_str += `<li class="circle red" onclick="showClass(${current_date.getFullYear()}, ${current_date.getMonth() + 1}, ${i}, this)">${i} <span>${one_month_scheduled_live_class_data[i][2]}</span></li>`;
                        } else {
                            days_html_str += `<li onclick="showClass(${current_date.getFullYear()}, ${current_date.getMonth() + 1}, ${i}, this)">${i}</li>`;
                        }
                    }
                }
                // Not inlcuding the date picker as of now as it is creating issues in iOS app and not working properly, will include it once fixed
                let html_str = `
                <main class="card">
                    <section class="card__header">
                    <h3>${$rootScope.vernacularStaticTextContent['live_calendar_text'][0]}</h3>
                    <h3>${current_date.toLocaleString('en-us', {month:'long'})} ${current_date.getDate()}, ${current_date.getFullYear()}${$scope.cookie_for_iPhone !== '1' ? `<input id="current_date_live_class" type="date" required="required" onchange="showLiveClassCalendarChange();">` : ""}</h3>
                    </section>
                    <section class="card__body">
                    <ul class="card__body--days">
                        <li>${$rootScope.vernacularStaticTextContent['live_calendar_text'][1]}</li>
                        <li>${$rootScope.vernacularStaticTextContent['live_calendar_text'][2]}</li>
                        <li>${$rootScope.vernacularStaticTextContent['live_calendar_text'][3]}</li>
                        <li>${$rootScope.vernacularStaticTextContent['live_calendar_text'][4]}</li>
                        <li>${$rootScope.vernacularStaticTextContent['live_calendar_text'][5]}</li>
                        <li>${$rootScope.vernacularStaticTextContent['live_calendar_text'][6]}</li>
                        <li>${$rootScope.vernacularStaticTextContent['live_calendar_text'][7]}</li>
                    </ul>
                    <ul class="card__body--dates">
                    ${days_html_str}
                    </ul>
                    </section>
                </main>
                `
                $('#live_class_calendar').html(html_str);
            });
        }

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
        
        function getDaysInMonth(year, month) {
            // Retrieving the month using the getMonth function, which returns values from 0 to 11. Adding 1 to get the correct month.
            let date = new Date(year, month + 1, 0);
            return date.getDate();
        }
        
        function getOneMonthScheduledClassData(start_date, days_in_month) {
            let url = "/api/v1/generic_handler?action=get_scheduled_live_classes_count_between_date";
            let schedule_start_date = `${start_date.getFullYear()}-${start_date.getMonth() + 1}-${1}`
            let schedule_end_date = `${start_date.getFullYear()}-${start_date.getMonth() + 1}-${days_in_month}`
            let promise = new Promise (function (resolve) {
                $.post(url, {'start_date': schedule_start_date, 'end_date': schedule_end_date}).done(function(resp) {
                    if (resp.status) {
                        let live_class_data = resp.result.data;
                        let live_class_data_mapping_with_date = {};
                        for (let idx = 0; idx < live_class_data.length; idx++) {
                            let class_schedule_date = new Date(live_class_data[idx][0]).getDate();
                            if (live_class_data_mapping_with_date[class_schedule_date] !== undefined) {
                                live_class_data_mapping_with_date[class_schedule_date][2] += 1
                            } else {
                                live_class_data_mapping_with_date[class_schedule_date] = live_class_data[idx];
                            }
                        };
                        resolve(live_class_data_mapping_with_date);
                    } else {
                        alert(resp.msg);
                    }
                }).fail(function() {
                    alert("Server side error!");
                })
            });
            return promise;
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

        function changeProfilePageStyleAccordingToLang() {
            $('.Count_nobRight').css({'padding-left':'0px','padding-right':'5px'});
            $('.profile_container').css('display','flex');
            $('.usrTS_Tab_links').css('text-align','right');
            $('.tabLink_icon').each(function () {
                $(this).css('margin', '0px 0px 0px 15px');
            });
            $('.select2').attr('dir','rtl')
            $('.select2-container--default[dir="rtl"] .select2-selection--single .select2-selection__arrow').css('left','15px');
            $('.usrMT_MheaderLeft h3').css('margin','6px 0px 0px 6px');
            $('.overborderheading').css('margin-right','36.9%')
            $('.test_detail').attr('dir','ltr').css('float','right');
            $('.UpC_examH1').css({'direction':'ltr','float':'right','display':'flex','flex-direction':'row-reverse'});
            $('.UpC_examTags').css('margin-right','8px');
            $('.ts_MT_examTabs').css('display','flex');
        }
        // Stop the modal from being dismissed by a click outside
        $('#exam_preP_Modal').on('click', (e) => e.stopPropagation());

        // Parse numbers to show in local format
        $scope.formatStringToLocalNumbers = (number_in_string_format) => parseInt(number_in_string_format).toLocaleString($scope.is_international ? navigator.language : 'en-IN');

        $('#id_modal_add_more_exams').on('hidden.bs.modal', () => { // Event listener triggered when modal is closed and set modal values to default
            $('body').css('overflow-y', 'auto');    // Enable scrolling
            [$scope.show_l2, $scope.show_prep, $scope.show_l2_div, $scope.addRemCOI] = [false, false, false, []];
        });
        $scope.copyTestUrl = (test_id) => {
            navigator.clipboard.writeText(location.host + '/testapp/' + test_id)
			.then(() => {
				$scope.generateAlert(true, "Test URL copied to clipboard.");
			})
			.catch(err => {
				$scope.generateAlert(false, "Failed to copy");
			});
        }

        $scope.generateAlert = (status, msg) => {
            $('.egAlertTop div').removeClass('alert-success');
            $('.egAlertTop div').removeClass('alert-danger');
            if (status) {
                $('.egAlertTop div').addClass('alert-success');
                $('.egAlertTop div strong').html(msg);
            } else {
                $('.egAlertTop div').addClass('alert-danger');
                $('.egAlertTop div strong').html(msg);
            }
            $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
        }
    }]);
})(angular);