(function() {
    
    // In HTML5 mode, the $location service getters and setters interact with the browser URL address through the HTML5 history API.
    TestSeries.config(['$locationProvider',function($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);

    // Global functions can be used in multiple controller
    TestSeries.run(['$rootScope', '$sce', function($rootScope, $sce) {
        // To make HTML content trusted.
        $rootScope.toTrustedHTML = function(html) {
            return $sce.trustAsHtml(html);
        };

        // Convert seconds to minutes
        $rootScope.min_converter = function(sec_) {
            var min = Math.floor(sec_/60);
            var sec = Math.floor(sec_ - (min*60));
            return min + ' Min ' + ((sec>0) ? sec + ' Sec': '');
        };
    }]);

    // Homepage controller
    TestSeries.controller('newpageController', ['$scope','$window','$sce', '$rootScope', '$http', '$timeout', '$q', function ($scope,$window,$sce, $rootScope, $http, $timeout, $q){

        // Initialized variables inside '$scope'

        $scope.analyticsData = {};
        $scope.popularExamsData = [];
        $scope.allExamsData = [];
        $scope.videoSliderData = [];

        $scope.currentL0Data = [];
        $scope.currentL1Data = [];

        $scope.test_title='';
        $scope.test_info='';
        $scope.allVerticalData = {};
        $scope.currentL0Index = 0;
        $scope.showL2 = false;
        $scope.showL1 = false;
        var currentL1Index = 0;
        // $scope.l0AjaxOngoing = false;
        // $scope.l1AjaxOngoing = false;
        $scope.currentL1OngoingIndex = null;
        var load_page=1;
        var start_page=1;
        $scope.l2_index_url="";
        $scope.otp_data = {};
        $scope.curentL0AltIndex = 0;
        const observer = lozad();
        observer.observe();

        $scope.signup = function () {

    			$scope.otp_data.error = "";
    			$scope.signup_ = 1;
    			phone_no = $scope.phone_no;
    			var signup_data = {
    				'full_name':$scope.full_name,
    				'phone':$scope.phone_no,
    				'email':$scope.email,
    				'password':$scope.password,
    				'conf_pass':$scope.password
    			};

    			if ($scope.password == $scope.password) {
    				var req = {method: 'POST',url: "/api/v2/auth/signup/st1",data:signup_data,headers:{'Content-Type':'application/x-www-form-urlencoded'}};
    				$http(req).then(function(response) {
    					$scope.signup_ = 0;
    					if (response.data.status) {
    						$scope.otp_data = response.data.result;
    						if ($scope.otp_data.data == 1) {
    							if (typeof ga != "undefined") { // checks to call ga event only if available to prevent errors
    								if (ga.getAll().length > 0 && typeof ga.getAll()[0].send != "undefined") {
    									ga.getAll()[0].send('event', 'Sign up Form', 'Signup', 'Lead'); // Calling ga event tracking as signup is successful
    								}
    							}
    							var req = {method:'POST',url:"/api/v1/auth/login", data:{"username": phone_no,"password": $scope.password}, headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
    							$http(req).then(function(response) {
    								if (response.data.status) {
    									$window.location.href = getUrlArgument("next");
    								}
    							},
    							function(error) {
    								console.log("Something went wrong in auto login after signup! Please try again later!");
    							});
    						}
    					}
    					else {
    						$scope.otp_data.error = response.data.msg;
    					}
    				},
    	            function(error) {
    	                console.log("Something went wrong! Please try again later!");
    	            });
    			}
    		}


        //############################ EXTERNAL FUNCTIONS ############################

        // Auto invoked after page load
        $scope.initialLoading = function() {

            let promise3 = getAllExamsData().then(function(_){return _;});
            $q.all([promise3]).then(function(_){
                observer.observe();
            });
            // getVideoSliderData();
            if(location.host == 'testseries.javatpoint.com') {
                getVerticalData();
            }
        };



        // Fetch single L0 exam data
        $scope.fetchSingleL0ExamData = function(l0_index_id) {
          $scope.curentL0AltIndex=l0_index_id;

            if ($scope.allExamsData[l0_index_id].L1.length > 0) {
                $scope.currentL0Data = $scope.allExamsData[l0_index_id];
                $scope.showL1 = true;
            }
            else {
                $scope.l0AjaxOngoing = true;
                let url = $scope.allExamsData[l0_index_id].url;
                // Do Ajax GET request to fetch L1 data of that L0
                $http.get(url).then(
                    function(response) {
                        if (response.status) {
                            $scope.allExamsData[l0_index_id].L1 = response.data.result.data;
                            $scope.currentL0Data = $scope.allExamsData[l0_index_id];
                            $scope.showL1 = true;

                        }
                        $scope.l0AjaxOngoing = false;

                    },
                    function(error) {
                        console.log(error);
                    }
                );
            }
            $scope.currentL0Index = l0_index_id;

        };

        // edited
        $scope.fetchL2_L5ExamData = function(l2Data) {
              $scope.l2_index_url=l2Data[1];

              var l2_name=l2Data[0];
              $scope.test_heading=l2_name;
              var res=$scope.l2_index_url.split("/")
              var l2_index_id=res[2];
              var el = document.getElementById('no_test');
              if(el){
                document.getElementById('no_test').style.display="none";
                }
              let url = '/api/v1/ecatalog/L2_L5/'+l2_index_id;
              obj={};
                // Do Ajax GET request to fetch L1 data of that L0
                $http.get(url).then(
                    function(response) {
                        if (response.status) {
                          $scope.L2_L5ExamData = response.data.result.data;
                          if (load_page){
                            choosetwo(document.querySelectorAll('.d')[0]);
                            load_page=!load_page;
                          }
                          if (JSON.stringify($scope.L2_L5ExamData)=== JSON.stringify(obj))
                          {
                            document.getElementById('no_test').style.display="block";
                          }
                        }
                    },
                    function(error) {
                        // console.log(error);
                    }
                );
                loadDesc(l2_index_id);

        };

        $scope.toTrustedHTML = function(html) {
      		return $sce.trustAsHtml(html);
      	}
        $scope.minimizel1 = function(){
          if($(window).width()<760){
            $scope.showL1=!$scope.showL1;
            $scope.lShowl1=!$scope.lshowl1;
          }
        }

    loadDesc = function(l2_index_id) {
      $(".intro_div").css('max-height', '400px');
      $('#read_more').show();
        let url = 'static/json/l2_single_pages/1/'+l2_index_id+'.json';
        $scope.test_title ="";
        $scope.test_info="";
        document.getElementById("whole").style.display = 'block';
        var not_found=0;
            $http.get(url).then(
                function(response) {
                    if (response.status) {
                        var page_data=response.data.page_data;
                        if (page_data.length > 0) {
                            $scope.test_title = page_data[0].card_title;
                            $scope.test_info = page_data[0].card_desc;
                        }
                        else {
                            $scope.test_title = '';
                            $scope.test_info = '';
                        }
                    }
                },
                function(error) {
                  document.getElementById("whole").style.display = 'none';
                }
            );
    };


        $scope.fetchSingleL1ExamData = function(l0_index_id,l1_index_id) {
            $scope.currentL1OngoingIndex = l1_index_id;
                $scope.showL2 = false;
                $scope.l1AjaxOngoing = true;
                let url = '/api/v1/ecatalog/L2/'+$scope.allExamsData[l0_index_id].L1[l1_index_id].id;
                // Do Ajax GET request to fetch L1 data of that L0
                $http.get(url).then(
                    function(response) {
                        if (response.status) {
                          full_data=response.data.result.data;
                            $scope.allExamsData[l0_index_id].L1[l1_index_id].L2 = full_data;
                            // $scope.l2_extra=full_data.slice(3);
                            load_page=1;
                            if (load_page)
                            {
                              $scope.fetchL2_L5ExamData(full_data[0]);//fetching L2_L5
                              if (start_page){
                                chooseone(document.querySelectorAll('.c')[0]);
                                start_page=!start_page;
                                if($(window).width()<480)
                                {
                                  var t=document.querySelectorAll('.z');
                                  t[0].classList.add('just_trial');
                                }

                              }

                            }
                            $scope.currentL1Data[l1_index_id] = $scope.allExamsData[l0_index_id].L1[l1_index_id];
                            $scope.showL2 = true;
                        }
                        // $scope.l1AjaxOngoing = false;
                        modifyAtagForIframe();
                    },
                    function(error) {
                        console.log(error);
                    }
                );
        };




        //############################################################################


        //############################ INTERNAL FUNCTIONS ############################



        // Get all exams data
        function getAllExamsData() {
            return new Promise(function(resolve, reject) {
                let url = '/api/v1/ecatalog/L0';

                // Do Ajax GET request
                $http.get(url).then(
                    function(response) {        // Success response
                        if (response.status) {
                            let data = response.data.result.data;
                            $scope.analyticsData = {
                                'exams': convertToIndianNumberSystem(data.exams_covered),
                                'questions_attempted': convertToIndianNumberSystem(data.questions_attempted),
                                'tests': convertToIndianNumberSystem(data.tests_available),
                                'users': convertToIndianNumberSystem(data.users_month)
                            };
                            $scope.allExamsData = data.L0;
                            $scope.fetchSingleL0ExamData(0);
                            $scope.fetchSingleL1ExamData(0,0);


                      }
                        resolve(1);
                    },
                    function(error) {          // Error response
                        console.log(error);
                    }
                );
            });
        }

        // Convert count into indian number system format
        function convertToIndianNumberSystem(number) {
            if (number > 10000000) {
                number = Math.floor(number/10000000) + ' Crore+'
            }
            else if (number > 100000) {
                number = Math.floor(number/100000) + ' Lakh+'
            }
            else if (number) {
                number = number.toLocaleString('en-IN');
            }
            return number;
        }

        // For javaTpoint
        function getVerticalData() {
            $http.get('static/json/homepage_vertical_design/89.json').then(function(response) {
                $scope.allVerticalData = response.data;
            });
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
            setTimeout(function(){
                if (inIframe()) {
                    jQuery("a").attr("target","_top");
                }
            }, 500);
        }
        $scope.readMore = function () {
      		$(".intro_div").css('max-height', 'unset');
      		$('#read_more').hide();
      	};

    }]);
})(angular);






$(document).ready(function () {
    $("#carousel").slick({
        slidesToShow: 4,
        slidesToScroll: 1,
        autoplay: true,
        autoplaySpeed: 2000,
        nextArrow: $("#part-right"),
        prevArrow: $("#part-left"),
    });
});
