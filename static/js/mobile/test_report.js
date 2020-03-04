(function() {

    
    TestSeries.config(['$locationProvider',function($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);
    
    TestSeries.run(['$rootScope', '$sce', function($rootScope, $sce) {
        $rootScope.toTrustedHTML = function(html) {
            return $sce.trustAsHtml(html);
        }
    
        $rootScope.min_converter = function(sec_) {
            var min = Math.floor(sec_/60);
            var sec = Math.floor(sec_ - (min*60));
            return min + " Min " + ((sec>0) ? sec + " Sec": "");
        }
    }]);
    
    TestSeries.filter("ucwords", function () {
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
    TestSeries.filter('ceil', function() {
        return function(input) {
            return Math.ceil(input);
        };
    });
    TestSeries.directive('iframeSetDimensionsOnload', [function(){
        return {
            restrict: 'A',
            link: function(scope, element, attrs){
                element.on('load', function(){
                       var iFrameHeight = element[0].contentWindow.document.body.scrollHeight + 'px';
                       var iFrameWidth = '100%';
                       element.css('width', iFrameWidth);
                       element.css('height', iFrameHeight);

                       var documents = element[0].contentWindow.document;
						var head = documents.head;
						var style = documents.createElement('style');
						style.type = 'text/css';
						var css = 'body {-webkit-user-select: none; -moz-user-select: -moz-none; -ms-user-select: none; user-select: none;}';
						if (style.styleSheet){
							style.styleSheet.cssText = css;
						} else {
							style.appendChild(documents.createTextNode(css));
						}
						head.appendChild(style);

						var body = documents.body;

						var scriptObj = documents.createElement('script');
						scriptObj.type = "text/javascript";
						var script_data = 'document.addEventListener("contextmenu", event => event.preventDefault()); document.onkeydown = function(a){if(a.keyCode == 123){return false;} else if(a.ctrlKey && a.shiftKey && a.keyCode == 73){return false;} else if (a.ctrlKey && a.keyCode == 73){return false;}};';
						scriptObj.innerHTML = script_data;
						body.appendChild(scriptObj);
                })
            }
        }
    }]);
    
    TestSeries.controller('TestReportCtrl', ['$scope', '$http', '$location', '$rootScope', '$timeout', function($scope, $http, $location, $rootScope, $timeout){
        $scope.sec_id = 0;
        $scope.sec_name = "";
        $scope.ajaxLoading = true;
        $scope.reviewed = true;
        $scope.show_one = true;
        $scope.report_data = {};
        $scope.your_data = [];
        $scope.show_data = [];
        $scope.p_analytics_data = [];
        $scope.show_single_data = [];
        $scope.topper_data = [];
        var a = b = c = d = e = f = g = h = hh = hhh = 0;
        var student_time_taken_per_section = 0, topper_time_taken_per_section = 0;
        $scope.comparison_data = {};
        $scope.active_class = "Overall";
        $scope.current_index = 0;
        $scope.current_sec = 0;
        $scope.errorMSG = "";
        var element = "";
        $scope.reportOn = false;
        $scope.user_name = 'My';
        $scope.showReport = false;
        $scope.reportType = "";
        $scope.commentBox = "";
        $scope.postReview = {
            'status': true,
            'msg': null
        };
        /* Assigning Default values to remove NaN */
        $scope.your_data['Overall'] = {
            accuracy: 0,
            attempted: 0,
            avg_time: 0,
            correct: 0,
            incorrect: 0,
            not_attempted: 0,
            not_visited: 0,
            percentage: 0,
            percentile: 0.00,
            total_questions: 0,
            total_score: 0,
            your_score: 0
        };
        $scope.load = function() {
            if ($location.search().user) {
                $scope.user_name = decodeURI($location.search().user)+"'s";
            }
            $scope.get_test_details("GET", "/api/v1/testapp/testreport/" + location.pathname.split('/')[3]);
            $scope.initializeSelect2();
        }
        $scope.nu_ex = function (arg) {
            return isNaN(arg) ? 0 : arg;
        }
        $scope.get_test_details = function(req_method, req_url) {
            var req = {
                method: req_method,
                url: req_url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };

            $http(req).then(function(result){
                if (result.data.status) {
                    $scope.report_data = result.data.result.data;
                    $rootScope.root_user_data = result.data.result.user;
                    for (var i = 0; i < $scope.report_data.scorecard.length; i++) {
                        $scope.p_analytics_data[i] = {
                            "name": $scope.report_data.scorecard[i][0],
                            "data": [],
                            "passages": []
                        };
                        a += $scope.report_data.scorecard[i][1];
                        b += $scope.report_data.scorecard[i][2];
                        c += $scope.report_data.scorecard[i][3];
                        d += $scope.report_data.scorecard[i][4];
                        e += $scope.report_data.scorecard[i][5];
                        f += $scope.report_data.scorecard[i][6];
                        student_time_taken_per_section += $scope.report_data.scorecard[i][8];
                        
                        g += $scope.report_data.comparison.topper[i][1];
                        h += $scope.report_data.comparison.topper[i][4];
                        hh += $scope.report_data.comparison.topper[i][5];
                        hhh += $scope.report_data.comparison.topper[i][2];
                        topper_time_taken_per_section += $scope.report_data.comparison.topper[i][8];

                        $scope.your_data[$scope.report_data.scorecard[i][0]] = {"your_score":$scope.report_data.scorecard[i][1].toFixed(2),"total_score":$scope.report_data.scorecard[i][2],"accuracy":$scope.nu_ex(($scope.report_data.scorecard[i][5]*100)/$scope.report_data.scorecard[i][4]).toFixed(2),"correct":$scope.report_data.scorecard[i][5],"incorrect":$scope.report_data.scorecard[i][4] - $scope.report_data.scorecard[i][5],"time_taken":$scope.report_data.scorecard[i][8]};
                        $scope.topper_data[$scope.report_data.comparison.topper[i][0]] = {"score":$scope.report_data.comparison.topper[i][1].toFixed(2),"total_score":$scope.report_data.comparison.topper[i][2],"accuracy":$scope.nu_ex(($scope.report_data.comparison.topper[i][5]*100)/$scope.report_data.comparison.topper[i][4]).toFixed(2),"correct":$scope.report_data.comparison.topper[i][5],"incorrect":$scope.report_data.comparison.topper[i][4] - $scope.report_data.comparison.topper[i][5],"time_taken":$scope.report_data.comparison.topper[i][8]};
                    }

                    $scope.your_data['Overall'] = {"your_score":a.toFixed(2),"total_score":b,"total_questions":c,"attempted":d,"correct":e,"not_visited":f,"percentile":$scope.nu_ex((($scope.report_data.overall_performance.air[1]-$scope.report_data.overall_performance.air[0])*100)/$scope.report_data.overall_performance.air[1]).toFixed(2),"percentage":$scope.nu_ex((a * 100)/b).toFixed(2),"incorrect":d - e,"not_attempted":c - d - f,"avg_time":$scope.min_converter($scope.report_data.overall_performance.total_time/d),"accuracy":$scope.nu_ex(((e*100)/d).toFixed(2)),"time_taken":student_time_taken_per_section};
                    $scope.topper_data['Overall'] = {"score":g.toFixed(2),"total_score":hhh,"attempted":h,"correct":hh,"accuracy":$scope.nu_ex(((hh*100)/h).toFixed(2)),"incorrect":h - hh,"time_taken":topper_time_taken_per_section};
                    
                    $scope.comparison_data = {"you":$scope.your_data['Overall'],"topper":$scope.topper_data['Overall']};
    
                    if ($scope.report_data.test_details.rating) {
                        $scope.reviewed = false;
                    }
                    $timeout(function() {
                        var element = $(".mob_pf_report_scroll");
                        if(element[0].clientWidth + element.scrollLeft() < element[0].scrollWidth ) {
                            $("#head_pkg_next").show();
                        }
                        else {
                            $("#head_pkg_next").hide();
                        }
    
                        $("#head_pkg_prev").click(function(){
                            $(".mob_pf_report_scroll").animate({scrollLeft: "-=142px"});
                        });
                        $("#head_pkg_next").click(function(){
                            $(".mob_pf_report_scroll").animate({scrollLeft: "+=142px"});
                        });
                        $(".mob_pf_report_scroll").scroll(function(){
                            if(element.scrollLeft() > 0) {
                                $("#head_pkg_prev").show();
                            }
                            else {
                                $("#head_pkg_prev").hide();
                            }
                            if(element[0].clientWidth + element.scrollLeft() < element[0].scrollWidth ) {
                                $("#head_pkg_next").show();
                            }
                            else {
                                $("#head_pkg_next").hide();
                            }
                        });
                    }, 500);
                    $scope.ajaxLoading = false;
                    
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
    
        $scope.get_comparison_data = function (sec_name) {
            $scope.comparison_data = {
                "you": $scope.your_data[sec_name],
                "topper" : $scope.topper_data[sec_name]
            };
            $scope.active_class = sec_name;
        }
        $scope.get_class_name = function (str) {
            if (str == 'fastest_area') {return 'blue';}
            else if (str == 'slowest_area') {return 'yellow';}
            else if (str == 'weakness') {return 'red';}
            else if (str == 'strengths') {return 'green';}
        }
    
        $scope.send_review_data = function (rid, difficulty_value, rating_value, comment_value) {
            if(!checkReviewFormFields(rating_value, difficulty_value)) return;
            var req = {
                method: 'POST',
                url: '/api/v1/mytests/submit_review_data',
                data: {
                    'report_id': rid,
                    'difficulty': difficulty_value,
                    'rating': rating_value,
                    'comment': comment_value
                },
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response) {
                $(".reportPageAlert").fadeIn(500);
                if (response.data.status) {
                    $scope.postReview.status = true;
                    $scope.postReview.msg = "Success";
                    $('#reviewModal').modal('hide');
                    $timeout(function() {
                        $scope.reviewed = false;
                    }, 1500);
                }
                else {
                    $scope.postReview.status = false;
                    $scope.postReview.msg = response.data.msg;
                }
                $timeout(function() {
                    $(".reportPageAlert").fadeOut(500);
                }, 1500);
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        };

        var checkReviewFormFields = function(rating_value, difficulty_value) {
            var response = true;
            if (!rating_value) {
                $("#rating_required").fadeIn(200);
                response = false;
            }
            if (!difficulty_value) {
                $("#difficulty_required").fadeIn(200);
                response = false;
            }
            $timeout(function() {
                $("#rating_required").fadeOut(200);
                $("#difficulty_required").fadeOut(200);
            }, 2000);
            return response;
        };

        $scope.get_details_analytics = function (sec_id, index_id) {
            $scope.ajaxLoading = true;
            var req = {
                method:'GET',
                url: "/api/v1/mytests/submitdata?rid="+location.pathname.split('/')[3]+"&sid="+sec_id,
                
                headers: {
                    'Content-Type': 'application/json'
                }
            }
            $http(req).then(function (response) {
                if (response.data.status) {
                    var data = response.data.result.data;
                    shuffle(data);
                    $scope.p_analytics_data[index_id].data = data.sec_questions;
                    $scope.p_analytics_data[index_id].passages = data.passages;
                    $scope.show_data = $scope.p_analytics_data[index_id].data;
                    $scope.show_data_passages = $scope.p_analytics_data[index_id].passages;
                    $scope.show_single_data = $scope.show_data[0];
                    setMathJax();
                }
                $scope.ajaxLoading = false;
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.get_sec_details = function (index_id) {
            $scope.current_index = 0;
            $scope.current_sec = index_id;
            $scope.sec_id = $scope.report_data.scorecard[index_id][7];
            $scope.sec_name = $scope.report_data.scorecard[index_id][0];
            if ($scope.p_analytics_data[index_id].data.length > 0) {
                $scope.show_data = $scope.p_analytics_data[index_id].data;
                $scope.show_data_passages = $scope.p_analytics_data[index_id].passages;
                $scope.show_single_data = $scope.show_data[0];
                setMathJax();
            }
            else {
                $scope.get_details_analytics($scope.sec_id, index_id);
            }
            element = document.querySelector('.mob_pf_ques_analysis_tab');
            element.scrollLeft = 0;
        }
        $scope.next_jump = function (index) {
            $scope.show_single_data = $scope.show_data[index];
            $scope.current_index = index;
            setMathJax();
        }
        $scope.toogle_div = function (arg) {
            if (arg == 'close') {
                $scope.show_one = false;
                $scope.get_sec_details(0);
            }
            else {
                $scope.show_one = true;
            }
        }
        $scope._toString = function (arg) {
            return String.fromCharCode(65 + arg);
        }
        $scope.check_right_wrong_ans_class = function (index, correct_ans_keys, user_inputs) {
            if(correct_ans_keys.indexOf(index) > -1) {
                return 'mob_pf_ts_right_ans'; 
            }
            else if(user_inputs) {
                if(user_inputs.indexOf(index.toString()) > -1) {
                    return 'mob_pf_ts_wrong_ans';
                }
                else {
                    return '';
                }
            }
            else {
                return '';
            }
        }
        $scope.convert_to_timer = function(secTime) {
            if (secTime) {
                var hours = Math.floor(secTime/3600);
                var min_left = Math.floor(secTime - (hours*3600));
                var min = Math.floor(min_left/60);
                var sec = Math.floor(min_left - (min*60));
                return $scope.add_zero_front(min) + ':' + $scope.add_zero_front(sec);
            }
            else if (secTime == 0) {
                return '00:01';
            }
        }
        $scope.add_zero_front = function(arg) {
			return (arg < 10) ? "0"+arg : arg;
        } 
        $scope.initializeSelect2 = function(){
            jQuery(document).ready(function($) {
                $('.Select_report').select2({
                  placeholder: "Type of Error",
                  dropdownParent: $("#ReportQuesModal")
              });
            });
        }
        /* Report Question */
        $scope.reportQuestion = function (q_index, reportType, commentBox) {
            var qid = $scope.show_single_data[12];
			$scope.onGoingReport = true;
			$scope.reportOn = false;
            $scope.reportStatus = false;
            var req = {
				method: 'POST',
				url: '/api/v1/testapp/questionerrorreport',
				data: {
					'qid': qid,
					'test_id': $scope.report_data.test_details.tid,
					'report_key': reportType,
					'comment': commentBox,
					'sec_id': $scope.sec_id,
					'sec_name': $scope.sec_name,
					'q_no': q_index+1
				},
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then(function (response) {
                $scope.onGoingReport = false;
                $scope.reportOn = true;
				if (response.data.status) {
                    $scope.reportStatus = true;
                    $timeout(function(){
                        $scope.showReport = false;
                        $scope.reportType = "";
                        $scope.commentBox = "";
                        $scope.initializeSelect2();
                        $scope.reportOn = false;
					},500);
				}
				else {
                    $scope.errorMSG = response.data.msg;
                    $scope.reportOn = true;
                    $timeout(function(){
                        $scope.showReport = false;
                        $scope.reportType = "";
                        $scope.commentBox = "";
                        $scope.errorMSG = "";
                        $scope.initializeSelect2();
                        $scope.reportOn = false;
					},1000);
				}
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
        };

        function setMathJax() {
            $timeout(function() {
                MathJax.typesetPromise();
            }, 200);
        }
    }]);
    })(angular);