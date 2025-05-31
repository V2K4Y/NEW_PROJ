(function() {

    
    TestSeries.config(['$locationProvider',function($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);
    
    TestSeries.run(['$rootScope', '$sce', function($rootScope, $sce) {
        $rootScope.toTrustedHTML = function(html) {
            return $sce.trustAsHtml(html);
        };
    
        $rootScope.min_converter = function(sec_) {
            var min = Math.floor(sec_/60);
            var sec = Math.floor(sec_ - (min*60));
            return min + " Min " + ((sec>0) ? sec + " Sec": "");
        };
        $rootScope.convertHMS = function(value) {
            const sec = parseInt(value, 10); // convert value to number if it's string
            let hours   = Math.floor(sec / 3600); // get hours
            let minutes = Math.floor((sec - (hours * 3600)) / 60); // get minutes
            let seconds = sec - (hours * 3600) - (minutes * 60); //  get seconds
            // add 0 if value < 10
            if (hours   < 10) {hours   = "0"+hours;}
            if (minutes < 10) {minutes = "0"+minutes;}
            if (seconds < 10) {seconds = "0"+seconds;}
            return ((hours > 0 ? hours+':' : "") +minutes+':'+seconds); // Return is HH : MM : SS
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
        };   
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
                });
            }
        };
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
        $scope.total_time_taken = '';
        $scope.p_analytics_data = [];
        $scope.show_single_data = [];
        $scope.topper_data = [];
        var a = b = c = d = e = f = g = h = hh = hhh = 0;
        $scope.comparison_data = {};
        $scope.active_class = "Overall";
        $scope.current_index = 0;
        $scope.current_sec = 0;
        $scope.errorMSG = "";
        var element = "";
        $scope.reportOn = false;
        $scope.user_name = 'My';
        $scope.user_name_rep = false;
        $scope.showReport = false;
        $scope.reportType = "";
        $scope.commentBox = "";
        $scope.sec_and_test_id = null;
        $scope.reportStatus = false;
        $scope.onGoingReport = false;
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
        $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';

        // When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
        function getCookie(key) {
            let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2].replace(/"/g, '') : null;
        }
        $scope.cookie_for_iPhone = getCookie("pextn");

        $scope.load = function() {
            getVernacularTextContent(getLanguageCode());
            $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
            if ($location.search().user) {
                $scope.user_name = decodeURI($location.search().user)+"'s";
            }
            $scope.get_test_details("GET", "/api/v1/quizapp/quizreport/" + location.pathname.split('/')[2] + "?action=get_page_1_data");
        };
        $scope.nu_ex = function (arg) {
            return isNaN(arg) ? 0 : arg;
        };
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
                    $scope.report_data = structureAnalyticsToOldFormat(result.data.result.data);
                    $rootScope.root_user_data = result.data.result.user;
                    $scope.user_name_rep = result.data.result.user.name;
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
    
                        g += $scope.report_data.comparison.topper[i][1];
                        h += $scope.report_data.comparison.topper[i][4];
                        hh += $scope.report_data.comparison.topper[i][5];
                        hhh += $scope.report_data.comparison.topper[i][2];

                        $scope.your_data[$scope.report_data.scorecard[i][0]] = {"your_score":$scope.report_data.scorecard[i][1].toFixed(2),"total_score":$scope.report_data.scorecard[i][2],"accuracy":$scope.nu_ex(($scope.report_data.scorecard[i][5]*100)/$scope.report_data.scorecard[i][4]).toFixed(2),"correct":$scope.report_data.scorecard[i][5],"incorrect":$scope.report_data.scorecard[i][4] - $scope.report_data.scorecard[i][5]};
                        $scope.topper_data[$scope.report_data.comparison.topper[i][0]] = {"score":$scope.report_data.comparison.topper[i][1].toFixed(2),"total_score":$scope.report_data.comparison.topper[i][2],"accuracy":$scope.nu_ex(($scope.report_data.comparison.topper[i][5]*100)/$scope.report_data.comparison.topper[i][4]).toFixed(2),"correct":$scope.report_data.comparison.topper[i][5],"incorrect":$scope.report_data.comparison.topper[i][4] - $scope.report_data.comparison.topper[i][5]};
                    }

                    $scope.your_data['Overall'] = {"your_score":a.toFixed(2),"total_score":b,"total_questions":c,"attempted":d,"correct":e,"not_visited":f,"percentile":$scope.nu_ex((($scope.report_data.overall_performance.air[1]-$scope.report_data.overall_performance.air[0])*100)/$scope.report_data.overall_performance.air[1]).toFixed(2),"percentage":$scope.nu_ex((a * 100)/b).toFixed(2),"incorrect":d - e,"not_attempted":c - d - f,"avg_time":$scope.min_converter($scope.report_data.overall_performance.total_time/d),"accuracy":$scope.nu_ex(((e*100)/d).toFixed(2))};
                    $scope.topper_data['Overall'] = {"score":g.toFixed(2),"total_score":hhh,"attempted":h,"correct":hh,"accuracy":$scope.nu_ex(((hh*100)/h).toFixed(2)),"incorrect":h - hh};
                    $scope.total_time_taken = $scope.convertHMS($scope.report_data.overall_performance.total_time);
                    $scope.comparison_data = {"you":$scope.your_data['Overall'],"topper":$scope.topper_data['Overall']};
                    $scope.greet_msg = $scope.nu_ex((a * 100)/b).toFixed(2) > 50 ? $scope.vernacularStaticTextContent['test_attempt'][0] : $scope.vernacularStaticTextContent['test_attempt'][1];
    
                    if ($scope.report_data.quiz_details.rating) {
                        $scope.reviewed = false;
                    }
                    $scope.ajaxLoading = false;
                    
                }
                // Hiding iPhone loader after the page is loaded using post message
                if($scope.cookie_for_iPhone !== null){
                    let msg_parent = {
                        'if_action': 'quiz_report_page_loaded'
                    }
                    parent.postMessage(msg_parent, "*");
                }
                removeBaseLoader();
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        };
    
        $scope.get_comparison_data = function (sec_name) {
            $scope.comparison_data = {
                "you": $scope.your_data[sec_name],
                "topper" : $scope.topper_data[sec_name]
            };
            $scope.active_class = sec_name;
        };

        $scope.get_details_analytics = function (sec_id, index_id) {
            $scope.ajaxLoading = true;
            var req = {
                method:'GET',
                url: "/api/v1/quizapp/quizreport/"+location.pathname.split('/')[2]+"?action=get_page_2_data&sid="+sec_id,
                
                headers: {
                    'Content-Type': 'application/json'
                }
            }
            $http(req).then(function (response) {
                if (response.data.status) {
                    var data = structureSolutionsToOldFormat(response.data.result.data);
                    shuffle(data,response.data.result.user.name);
                    $scope.p_analytics_data[index_id].data = data.sec_questions;
                    $scope.p_analytics_data[index_id].passages = data.passages;
                    $scope.show_data = $scope.p_analytics_data[index_id].data;
                    $scope.show_data_passages = $scope.p_analytics_data[index_id].passages;
                    $scope.show_single_data = $scope.show_data[0];
                }
                $scope.ajaxLoading = false;

                setMathJaxWithTimeout();
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        };
        $scope.get_sec_details = function (index_id) {
            $scope.current_index = 0;
            $scope.current_sec = index_id;
            $scope.sec_id = $scope.report_data.scorecard[index_id][7];
            $scope.sec_name = $scope.report_data.scorecard[index_id][0];
            if ($scope.p_analytics_data[index_id].data.length > 0) {
                $scope.show_data = $scope.p_analytics_data[index_id].data;
                $scope.show_data_passages = $scope.p_analytics_data[index_id].passages;
                $scope.show_single_data = $scope.show_data[0];

                setMathJaxWithTimeout();
            }
            else {
                $scope.get_details_analytics($scope.sec_id, index_id);
            }
            element = document.querySelector('.mob_pf_ques_analysis_tab');
            element.scrollLeft = 0;
        };
        $scope.next_jump = function (index) {
            
            $scope.show_single_data = $scope.show_data[index];
            $scope.current_index = index;
            angular.element('html, body').animate({ scrollTop: 0 }, 'slow');

            setMathJaxWithTimeout();
            
        };
        $scope.toogle_div = function (arg) {
            if (arg == 'close') {
                angular.element('html, body').animate({ scrollTop: 0 }, 'slow');
                $scope.show_one = false;
                $scope.get_sec_details(0);

            }
            else {
                angular.element('html, body').animate({ scrollTop: 0 }, 'slow');
                $scope.show_one = true;
            }
        };
        $scope._toString = function (arg) {
            return String.fromCharCode(65 + arg);
        };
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
        };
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
        };
        $scope.add_zero_front = function(arg) {
			return (arg < 10) ? "0"+arg : arg;
        };

        function structureAnalyticsToOldFormat(data) {
            var sectData = JSON.parse(data.report_data.sect_data);
            var userReportInsight = JSON.parse(data.report_data.user_report_insight);
            var topperReportInsight = JSON.parse(data.report_data.topper_report_insight);
            var defaultLanguage = data.report_data.default_language;
            data.scorecard = [];
            data.comparison = {
                topper_timing: data.overall_performance.topper_time,
                topper: []
            };
            
            for ([sec_id, sec_data] of Object.entries(sectData)) {
                var singleSectionUserReport = userReportInsight[sec_id];
                var singleSectionTopperReport = topperReportInsight[sec_id];
                var userAattempted = singleSectionUserReport['correct'] + singleSectionUserReport['wrong'];
                var topperAattempted = singleSectionTopperReport['correct'] + singleSectionTopperReport['wrong'];
                data.scorecard.push([sec_data['sec_name'][defaultLanguage], singleSectionUserReport['marks_scored'], sec_data['max_marks'], sec_data['q_count'], userAattempted, singleSectionUserReport['correct'], singleSectionUserReport['not_visited'], sec_id]);
                data.comparison.topper.push([sec_data['sec_name'][defaultLanguage], singleSectionTopperReport['marks_scored'], sec_data['max_marks'], sec_data['q_count'], topperAattempted, singleSectionTopperReport['correct'], singleSectionTopperReport['not_visited'], sec_id])
            }
            return data;
        }

        function structureSolutionsToOldFormat(solutions) {
            for (var question of solutions.sec_questions) {
                question.splice(7, 0, null, null);
                question.splice(10, 0, 1);
                question.splice(14, 0, null);
            }
            return solutions;
        }
        
        // Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/quiz_report_'+lang_code+'.json'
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
        $scope.showHideReport = function(status) {
            $scope.showReport = status;
            $scope.showReport ? $('#ReportQuesModal').show() : $('#ReportQuesModal').hide();
            jQuery(document).ready(function($) {
                $('.Select_report').select2({
                    placeholder: "Type of Error",
                    dropdownParent: $("#ReportQuesModal")
                });
            });
            getTestAndSecID();
        }
        $scope.reportQuestion = function (reportType, commentBox) {
			$scope.onGoingReport = true;
			$scope.reportOn = false;
            $scope.reportStatus = false;
            if (!$scope.sec_and_test_id) {
                return console.log("sec_and_test_id not found for q_id: " + $scope.show_single_data[12] + " and quiz_id: " + $scope.report_data.quiz_details.quiz_id)
            }
			var req = {
				method: 'POST',
				url: '/api/v1/testapp/questionerrorreport',
				data: {
					'qid': $scope.show_single_data[12],
					'test_id': $scope.sec_and_test_id.test_id,
					'report_key': reportType,
					'comment': commentBox,
					'sec_id': $scope.sec_and_test_id.sec_id,
					'sec_name': "NA",
					'q_no': "NA"
				},
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then(function (response) {
				$scope.onGoingReport = false;
				if (response.data.status) {
					$scope.reportStatus = true;
				}
				else {
					$scope.errorMSG = response.data.msg;
				}
				$scope.reportOn = true;
                $timeout(function(){
                    $scope.showReport = false;
                    $scope.showReport=false;
                    $scope.reportType='';
                    $scope.commentBox='';
                    $scope.reportOn=false;
                    jQuery(document).ready(function($) {
                        $('.Select_report').select2({
                            placeholder: "Type of Error",
                            dropdownParent: $("#ReportQuesModal")
                        });
                    });
                },1000);
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		}

        function getTestAndSecID() {
            let url = `/api/v1/quizapp/get_test_id_sec_id_of_question_in_quiz?q_id=${$scope.show_single_data[12]}&quiz_id=${$scope.report_data.quiz_details.quiz_id}`;
			$http.get(url).then(function (response) {
                if(response.data.status) {
                    $scope.sec_and_test_id = response.data.result.data;
                }
                else {
                    $scope.sec_and_test_id = null;
                }
            });
        }
        
        function setMathJaxWithTimeout() {
            $timeout(function() {
                MathJax.typesetPromise();
            }, 200);
        }

    }]);
    })(angular);