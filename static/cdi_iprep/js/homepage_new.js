(function () {
    // In HTML5 mode, the $location service getters and setters interact with the browser URL address through the HTML5 history API.
    TestSeries.config(['$locationProvider', function ($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);

    // Global functions can be used in multiple controller
    TestSeries.run(['$rootScope', '$sce', function ($rootScope, $sce) {
        // To make HTML content trusted.
        $rootScope.toTrustedHTML = function (html) {
            return $sce.trustAsHtml(html);
        };

        // Convert seconds to minutes
        $rootScope.min_converter = function (sec_) {
            var min = Math.floor(sec_ / 60);
            var sec = Math.floor(sec_ - (min * 60));
            return min + ' Min ' + ((sec > 0) ? sec + ' Sec' : '');
        };
    }]);
    // Homepage controller
    TestSeries.controller('NewHomePageController', ['$scope', '$rootScope', '$http', '$timeout', '$q', function ($scope, $rootScope, $http, $timeout, $q) {

        // Initialized variables inside '$scope'
        $scope.userdata = {};
        $scope.offerData = {};
        $scope.analyticsData = {};
        $scope.popularExamsData = [];
        $scope.allExamsData = [];
        $scope.videoSliderData = [];
        $scope.featureSlidersData = [];
        $scope.currentL0Data = [];
        $scope.currentL1Data = [];
        $scope.examL1Data = [];
        $scope.firebaseData = [];
        $scope.exams_shortcuts = [];
        $scope.allPacks = [];
        $scope.currentL0Index = 0;
        $scope.showL2 = false;
        var currentL1Index = 0;
        $scope.l0AjaxOngoing = false;
        $scope.showCategoryData = false;
        $scope.seeAllCategoryName = '';
        $scope.isShownSeeAll = false;

        $scope.l1AjaxOngoing = false;
        $scope.currentL1OngoingIndex = null;
        $scope.vernacularStaticTextContent = null;
        $scope.show_news_and_current_affairs = false;
        // Package id from banner click
        $scope.banner_click_ts_pack_id = null;
        $scope.banner_click_book_pack_id = null;
        $scope.banner_click_mi_pack_id = null;
        //Checking if the user is priveleged client
        $scope.is_priveledged_client = window.location.host === 'testseries.edugorilla.com';
        const observer = lozad();
        observer.observe();
        //Hide the contents of the tst_explore_test if the client is listed in the array below
        $scope.hideTstExploreText = ['demo-site-2e8ab2.edugorilla.com', 'testseries.javatpoint.com'].includes(location.host);
        //Checking if the user is from the sales team of edugorilla and accessing the demo site
        $scope.demoSite = location.host === 'demo-site-2e8ab2.edugorilla.com';
        // Get url parameters
        let url_all_params = new URLSearchParams(window.location.search);
        let url_param = {
            utm_source: url_all_params.get('utm_source'),
            campaign_name: url_all_params.get('campaign_name')
        }
        let selection_rating_data = getSelectionsAndRating(Math.floor((Math.random() * 1000) + 100), url_all_params.get('text4'));
        $scope.rating = selection_rating_data.rating;
        $scope.total_selections = selection_rating_data.total_selections;
        CUSTOM_MOENGAGE_NAMESPACE.selection_rating = { 'selection': $scope.total_selections, 'rating': $scope.rating };

        //############################ EXTERNAL FUNCTIONS ############################

        // Auto invoked after page load
        $scope.initialLoading = async function () {
            if ($scope.is_priveledged_client) {
                // If user logged in then trigger the event
                if (getCookie('eg_user')) {
                    CUSTOM_MOENGAGE_NAMESPACE.moengageCampaignUserSignedin(error_msg = null);
                }
            }

            var arr = [];
            const firebaseConfig = {
                apiKey: "AIzaSyC5CfgoBpjI09nel7ON4m-JfM9n_pM9MAI",
                authDomain: "testprep-96355.firebaseapp.com",
                databaseURL: "https://testprep-96355-default-rtdb.firebaseio.com",
                projectId: "testprep-96355",
                storageBucket: "testprep-96355.appspot.com",
                messagingSenderId: "746715371704",
                appId: "1:746715371704:web:8c2725e067901ec028bc4d",
                measurementId: "G-P4DB4S55KQ"
             };

            firebase.initializeApp(firebaseConfig);

            var messagesRef = firebase.database().ref('cbse');

            await messagesRef.once('value').then((snapshot) => {
                const firebaseJSON = snapshot.toJSON()
                Object.keys(firebaseJSON).forEach((key) => {
                    arr.push(firebaseJSON[key].english);
                    $scope.firebaseData = arr[0];
                    return $scope.firebaseData;
                });
            });    


            var ref = firebase.database().ref('l0_exams_shortcuts'); //

            await ref.once('value').then((snapshot) => {
                $scope.exams_shortcuts = snapshot.val()
            });

            getVernacularTextContent(getLanguageCode());
            let promise1 = getOffersData().then(function (_) { return _; });
            let promise2 = getPopularExamsData().then(function (_) { return _; });
            let promise3 = getAllExamsData().then(function (_) { return _; });
            let promise4 = checkNewsAndCurrentAffairs().then(function (_) { return _; });
            $q.all([promise1, promise2, promise3, promise4]).then(function (_) {
                let ref = new URLSearchParams(window.location.search).get('ref');
                if (ref == 'popular_exams') {
                    document.getElementById("popular_exam_tracker").scrollIntoView();
                }
                observer.observe();
                angular.element('.mbH_testSeies_head').show(50);
                angular.element('.Nw_mbHomeContent').show(100);
                angular.element('footer').slideDown(200);
                $timeout(function () {
                    $(".NwBanner-Slider").lightSlider({
                        loop: true,
                        keyPress: true,
                        item: 1,
                        controls: true,
                        auto: true,
                        speed: 1000,
                        pauseOnHover: true
                    });

                    // EduG TS features slider
                    $("#EduG_features_slider_list").lightSlider({
                        loop: true,
                        keyPress: true,
                        item: 1,
                        auto: true,
                        speed: 500,
                        controls: false,
                        pause: 3000,
                        pauseOnHover: true,
                        pager: true,
                    });
                    
                    $(".NwPartnerSlider").lightSlider({
                        loop: true,
                        keyPress: true,
                        item: 5,
                        auto: true,
                        speed: 500
                    });
                }, 300);
            });
        };

        // Check if the Object is empty or not
        $scope.isNotEmptyObj = function (obj) {
            return Object.keys(obj).length > 0;
        };

        // Fetch single L0 exam data 
        $scope.fetchSingleL0ExamData = function (l0_index_id) {
            if ($scope.allExamsData.length == 0) return;
            $scope.showL2 = false;
            if ($scope.allExamsData[l0_index_id].L1.length > 0) {
                $scope.currentL0Data[l0_index_id] = $scope.allExamsData[l0_index_id];
                if ($scope.currentL0Data.length > 0) {
                    for (var i = 0; i < $scope.allExamsData[l0_index_id].L1.length; i++) {
                        $scope.fetchSingleL1ExamData(i);
                    }
                }
            } else {
                let url = $scope.allExamsData[l0_index_id].url;
                $http.get(url).then(
                    function (response) {
                        if (response.status) {
                            $scope.allExamsData[l0_index_id].L1 = response.data.result.data;
                            $scope.currentL0Data[l0_index_id] = $scope.allExamsData[l0_index_id];
                            if ($scope.currentL0Data.length > 0) {

                                
                                //     for(var j=0; j<$scope.currentL0Data[i].L1.length; j++){
                                //      $scope.fetchSingleL1ExamData(j)
                                // }

                            }
                        }
                        $scope.l0AjaxOngoing = false;
                    },
                    function (error) {
                        console.log(error);
                    }
                );
            }

            // if ($scope.allExamsData[l0_index_id].L1.length > 0) {
            //     $scope.currentL0Data = $scope.allExamsData[l0_index_id];
            // }
            // else {
            //     $scope.l0AjaxOngoing = true;
            //     let url = $scope.allExamsData[l0_index_id].url;
            //     // Do Ajax GET request to fetch L1 data of that L0
            //     $http.get(url).then(
            //         function(response) {
            //             if (response.status) {
            //                 $scope.allExamsData[l0_index_id].L1 = response.data.result.data;
            //                 $scope.currentL0Data = $scope.allExamsData[l0_index_id];
            //             }
            //             $scope.l0AjaxOngoing = false;
            //         },
            //         function(error) {
            //             console.log(error);
            //         }
            //     );
            // }
            // $scope.currentL0Index = l0_index_id;
        };

        // $scope.showCategoryWiseData = function() {
        //     $scope.showCategoryData = true;
        // }

        $scope.showAllData = function (event) {
            $scope.seeAllCategoryName = event;
            $scope.isShownSeeAll = true;
        }

        // $scope.alertnow=function (category){
        //     alert(category);
        // }


        $scope.shortcutsData=function (package,link){

            // alert(package);
            // alert(link);
            $scope.activate_package(package,link)
            //window.location.href=link;
        }

        $scope.getcookies=function(){
            
                var cookies = document.cookie.split(';');
                var ret = '';
                for(var i = 1; i <= cookies.length; i++) {
                    
                    ret += i + ' - ' + cookies[i - 1] + "<br>";
                }
               
                // console.log(ret,"cookie value")
            }
        
        $scope.activate_package= function (package_name,link) {
        
       
           var cookie_data=document.cookie;
          
             fetch('https://learn.iprep.in/api/testprep/activate', {
                method:'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    "package_name": package_name,
                    "user_data":cookie_data
                }),
             }).then(res => res.json()
             ).then(res => {        
                  window.location.href=link;
            }).catch(error =>{
                
                console.log('error: ', error);
                 window.location.href=link;
               // result= 0;
              // alert("check error");
             }) 
            
            // alert(result);
       //      alert("function over")

            //  fetch("https://george-unblock.herokuapp.com/unblock?url=https://reqres.in/api/login",{
            //      method: "POST",
            //    body: {
            //         "email": "eve.holt@reqres.in",
            //         "password": "cityslicka"
            //     }
            // } ).then((res)=>{
            //     console.log(res,"fetch result")
            //       result=1;
            //       alert("fetch post request is working")

            //  }).catch((err)=>{
    
            //     result=0;
            //     alert("error")
            //  })

            // fetch("http://localhost:9004/api/hi",
            //   ).then(res=>
            //    res.json()
            // ).then((res)=>{
            //     console.log(res,"fetch result")
            // }).catch((err) =>{
            //     console.log(err);
            // })

            // remove all console.logs
             
            //  $.ajax({
            //     type:"POST",
            //     url:"http://localhost:9004/api/testprep/activate",
            //     data:JSON.stringify(act_object),
            //     dataType:"json",
            //     success: function(data) {
            //       alert("hi")
            //     }
            //     });
            //  $.ajax('http://localhost:9004/api/testprep/activate', {
            //     type: 'POST',  // http method
            //     data: act_object,  // data to submit
            //     success: function (data, status, xhr) {
                    
            //         return 1
            //     },
            //     error: function (jqXhr, textStatus, errorMessage) {
            //             return 0
            //     }
            // });
            // fetch("https://localhost:9004/api/testprep/activate",{
            //     method: 'POST',
            //     body: JSON.stringify(act_object)
            // }).then((res)=>{
            //     return 1
            // }).catch((err)=>{
            //     alert(err)
            //     return 0
            // })

            

        }

        $scope.secondfunction=function(argum){
            alert(argum);
        }
        $scope.alertnow=function(){

          //  alert("hi");
            $scope.secondfunction("yo");

        }

        $scope.callapi=function(category){
            
           // alert("call api")
           
            var link;
            
// getting link based on category and call activation package based on new link


// transfer all links to firebase node
// add numbers to each case
            switch(category){
                case "Engineering Entrance":
                   link = "https://exams.iprep.in/exams/engineering-entrance/528";
                    break;
                case "Medical":
                   link =  "https://exams.iprep.in/exams/medical/520";
                    break;
                case "Law, Arts & Commerce":
                   link =  "https://exams.iprep.in/exams/law-arts-commerce/530";
                    break;
                case "Defence & Police":
                    link = "https://exams.iprep.in/exams/defence-police/517";
                    break;
                case "Computer & Information Technology":
                    link = "https://exams.iprep.in/exams/computer-information-technology/524";
                    break;
                case "Management":
                    link = "https://exams.iprep.in/exams/management/519";
                    break;
                case "Government Exams":
                    link = "https://exams.iprep.in/exams/government-exams/525";
                    break;
                case "SSC":
                   link = "https://exams.iprep.in/exams/ssc/531";
                    break;
                case "Skill Aptitutde & Language Testing":
                    link = "https://exams.iprep.in/exams/skill-aptitude-and-language-test/523";
                    break;
                case "Foreign Education":
                    link = "https://exams.iprep.in/exams/foreign-education/532";
                    break;
                case "Designing":
                    link = "https://exams.iprep.in/exams/designing/522";
                    break;
                case "Civil Services":
                    link = "https://exams.iprep.in/exams/civil-services/518";
                    break;
                case "Others":
                    link = "https://exams.iprep.in/exams/others/533";
                    break;
                case "School Level - All India":
                    link = "https://exams.iprep.in/exams/school-level-all-india/529";
                    break;
                default:alert(category," not found");
                        break;
            }
    
          //  alert(link)
         // activates package link of specific category

            $scope.activate_package(category,link);

            // completes package activation


        }


        // Fetch single L1 exam data
        $scope.fetchSingleL1ExamData = function (l1_index_id) {
            $scope.currentL1OngoingIndex = l1_index_id;
            if ($scope.allExamsData.length == 0) return;
            if ($scope.allExamsData[$scope.currentL0Index].L1[l1_index_id].L2.length > 0) {
                $scope.examL1Data[l1_index_id] = $scope.allExamsData[$scope.currentL0Index].L1[l1_index_id];
                $scope.showL2 = true;
                modifyAtagForIframe();
            }
            else {
                $scope.l1AjaxOngoing = true;
                let url = '/api/v1/ecatalog/L2/' + $scope.allExamsData[$scope.currentL0Index].L1[l1_index_id].id;
                // Do Ajax GET request to fetch L1 data of that L0
                $http.get(url).then(
                    function (response) {
                        if (response.status) {
                            $scope.allExamsData[$scope.currentL0Index].L1[l1_index_id].L2 = response.data.result.data;
                            $scope.examL1Data[l1_index_id] = $scope.allExamsData[$scope.currentL0Index].L1[l1_index_id];
                            $scope.showL2 = true;
                        }
                        $scope.l1AjaxOngoing = false;
                        modifyAtagForIframe();
                    },
                    function (error) {
                        console.log(error);
                    }
                );
            }
        };

        $scope.generateOfferUrl = function (ts_pack_id, book_pack_id, pi_pack_id, coupon_code) {
            let url = "";
            if (coupon_code) {
                url = "?q=" + btoa(coupon_code) + "&source=homepage_banner";
            }
            else {
                url = "?source=homepage_banner";
            }
            // for 'priviledge_client' url structure is different 
            if ($('.mbH_testSeies_head').hasClass('priviledge_client') === true) {
                url = "/cart/exam_package/0" + url;
                if (ts_pack_id) {
                    url += `&ts_pack_id=${ts_pack_id}`;
                }
                if (book_pack_id) {
                    url += `&book_pack_id=${book_pack_id}`;
                }
                if (pi_pack_id) {
                    url += `&pi_pack_id=${pi_pack_id}`;
                }
            }
            else {
                url = "/cart/exam_package/" + ts_pack_id + url;
            }
            return url;
        };

        // Get parsed offer data
        $scope.parseOfferData = function (data, key) {
            var jsonData = JSON.parse(data);
            return jsonData[key];
        };

        //Moengage event to open when clicked on banner
        $scope.clickBannerMoengageEvent = function (offer, event) {
            event.preventDefault();
            if ($scope.is_priveledged_client) {
                let parsed_offer_data = JSON.parse(offer[0]);
                let coupon_code = parsed_offer_data.coupon_code ? parsed_offer_data.coupon_code : null;
                let mobile_banner_image_url = parsed_offer_data.image_urls[1];
                $scope.banner_click_ts_pack_id = offer[2];
                $scope.banner_click_book_pack_id = offer[3];
                $scope.banner_click_mi_pack_id = offer[4];
                $scope.coupon_code = coupon_code;
                $scope.banner_name = mobile_banner_image_url;
                CUSTOM_MOENGAGE_NAMESPACE.moengageClickBanner($scope.coupon_code, $scope.banner_name).then((value) => {
                    location.href = $(event.currentTarget)[0].href;
                }).catch((err) => {
                    return err;
                });
            }
            else {
                location.href = $(event.currentTarget)[0].href;
            }
        }

        //Trigger when the user click on Current Affairs tab
        $scope.currentAffairsMoengageEvent = function (event) {
            event.preventDefault();
            let current_affair_url = '/current_affairs';
            if ($scope.is_priveledged_client) {
                CUSTOM_MOENGAGE_NAMESPACE.moengageCurrentAffairs(error_msg = null).then((_) => {
                    location.href = current_affair_url;
                }).catch((err) => {
                    return err;
                });
            }
            else {
                location.href = current_affair_url;
            }
        }

        //Trigger when the user click on Daily New tab
        $scope.dailyNewsMoengageEvent = function (event) {
            event.preventDefault();
            let daily_news_url = '/daily_news';
            if ($scope.is_priveledged_client) {
                CUSTOM_MOENGAGE_NAMESPACE.moengageDailyNews(error_msg = null).then((value) => {
                    location.href = daily_news_url;
                }).catch((err) => {
                    return err;
                });
            }
            else {
                location.href = daily_news_url;
            }
        }

        //############################################################################


        //############################ INTERNAL FUNCTIONS ############################

        // Get offers data
        function getOffersData() {
            return new Promise(function (resolve, reject) {
                let url = '/api/v3/offers';

                // Do Ajax GET request
                $http.get(url).then(
                    function (response) {        // Success response
                        if (response.status) {
                            $rootScope.root_user_data = response.data.result.user;
                            $scope.offerData = response.data.result.data;
                            $timeout(function () {
                                if ($scope.offerData.length > 1) {
                                    $("#NwBanner-Slider-Offer").lightSlider({
                                        loop: true, keyPress: true, item: 1, controls: true, auto: true, speed: 1500, pause: 5000, pauseOnHover: true, pager: true
                                    });
                                }
                                else {
                                    $("#NwBanner-Slider-Offer").lightSlider({
                                        loop: false, keyPress: false, item: 1, controls: false, auto: false, speed: 2000, enableTouch: false, pager: false
                                    });
                                }
                            });
                            $(".update_loading").fadeOut(1000);
                        }
                        resolve(1);
                    },
                    function (error) {          // Error response
                        console.log(error);
                    }
                );
            });
        }

        // Get popular exams data
        function getPopularExamsData() {
            return new Promise(function (resolve, reject) {
                let url = '/api/v2/live_stats?p=homepage_popular_exams';
                // Do Ajax GET request
                $http.get(url).then(
                    function (response) {        // Success response
                        if (response.data.status) {
                            if ('trending_l2s' in response.data.result.data) {
                                let exams_for_web_view = JSON.parse(response.data.result.data.trending_l2s);
                                $scope.popularExamsData = exams_for_web_view.slice(0, 10)
                            }
                        }
                        modifyAtagForIframe();
                        resolve(1);
                    },
                    function (error) {           // Error response
                        console.log(error);
                    }
                );
            });
        }

        // check to enable or disable news and current affairs
        function checkNewsAndCurrentAffairs() {
            return new Promise(function (resolve, reject) {
                let url = '/api/v1/generic_handler?action=news_and_current_affairs';
                // Do Ajax GET request
                $http.get(url).then(
                    function (response) {        // Success response
                        if (response.data.status) {
                            $scope.show_news_and_current_affairs = response.data.result.data;
                        }
                        resolve(1);
                    },
                    function (error) {           // Error response
                        console.log(error);
                    }
                );
            });
        }

        // Get all exams data
        function getAllExamsData() {
            return new Promise(function (resolve, reject) {
                let url = '/api/v1/ecatalog/L0';

                // Do Ajax GET request
                $http.get(url).then(
                    function (response) {        // Success response
                        if (response.status) {
                            let data = response.data.result.data;
                            $scope.analyticsData = {
                                'exams': convertToIndianNumberSystem(data.exams_covered),
                                'questions_attempted': convertToIndianNumberSystem(data.questions_attempted),
                                'tests': convertToIndianNumberSystem(data.tests_available),
                                'users': convertToIndianNumberSystem(data.users_month)
                            };
                            $scope.allExamsData = data.L0;
                            for (var i = 0; i < $scope.allExamsData.length; i++) {
                                $scope.fetchSingleL0ExamData(i);
                            }
                        }
                        resolve(1);
                    },
                    function (error) {          // Error response
                        console.log(error);
                    }
                );
            });
        }


        // Convert count into indian number system format
        function convertToIndianNumberSystem(number) {
            if (number > 10000000) {
                number = Math.floor(number / 10000000) + ' Crore+'
            }
            else if (number > 100000) {
                number = Math.floor(number / 100000) + ' Lakh+'
            }
            else if (number) {
                number = number.toLocaleString('en-IN');
            }
            return number;
        }

        // Get text data for different languages from json file to use on page
        function getVernacularTextContent(lang_code) {
            var json_file_path = 'static/json/final_static_text_json/homepage_' + lang_code + '.json'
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

        // Set '_top' in a tag when the site is accessed from iframe
        function modifyAtagForIframe() {
            function inIframe() {
                try {
                    return window.self !== window.top;
                } catch (e) {
                    return true;
                }
            }
            setTimeout(function () {
                if (inIframe()) {
                    jQuery("a").attr("target", "_top");
                }
            }, 500);
        }

        // Get cookie
        function getCookie(key) {
            let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2].replace(/"/g, '') : null;
        }

        CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction = function () {
            return {
                'type': "success",
                'custom_platform': isMobile() ? "mweb" : "web",
                'utm_source': url_param.utm_source,
                'error_msg': null,
                'selected_language': getLanguageCode() === '1' ? 'English' : 'Hindi',
                'campaign_name': url_param.campaign_name,
            }
        };

        CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterPackageFunction = function () {
            return {
                'exam_id': null,
                'exam_name': null,
                'ts_pack_id': $scope.banner_click_ts_pack_id,
                'ts_validity': null,
                'ts_pack_name': null,
                'mi_pack_id': $scope.banner_click_mi_pack_id,
                'mi_pack_session': null,
                'mi_pack_name': null,
                'book_pack_id': $scope.banner_click_book_pack_id,
                'book_name': null,
                'amount': null,
                'package_name': null,
            }
        }
    }]);
})(angular);