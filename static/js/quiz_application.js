(function() {
    var QuizApplication = angular.module('QuizApplication', ['ngAnimate']);

    // In HTML5 mode, the $location service getters and setters interact with the browser URL address through the HTML5 history API.
    QuizApplication.config(['$locationProvider',function($locationProvider) {
		$locationProvider.html5Mode(true);
    }]);

    // Test application main controller
    QuizApplication.controller('QuizCtrl', ['$scope', '$sce', '$interval', '$http', '$timeout', '$window', '$document', '$location', function($scope, $sce, $interval, $http, $timeout, $window, $document, $location){
        // External variables which will interect with HTML
        $scope.quizToken = null;
        $scope.allLanguages = {};
        $scope.quizData = {};
        $scope.sectData = {};
        $scope.availableLanguages = [];
        $scope.allQuestions = [];
        $scope.question_attempt_by_user = [];
        $scope.singleQuestion = {};
        $scope.visiableLanguage = null;
        $scope.visiableLanguageFullName = null;
        $scope.visiableLanguageClass = null;
        $scope.currentQuestionIndex = null;
        $scope.currentAnimateClass = null;
        $scope.answersData = [];
        $scope.errorMsg = null;
        $scope.mainTimerId = null;
        $scope.mainTimerDisplay = '00:00';
        $scope.testSubmitted = false;
        $scope.totalTimeUsed = 0;
        $scope.showReport = false;
        $scope.sec_and_test_id = null;
        $scope.reportStatus = false;
        $scope.reportErrorMsg = "";
        $scope.onGoingReport = false;
        $scope.reportOn = false;
        $scope.vernacularStaticTextContent = null;
        $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';

        // Internal variables
        var fadeInLeft = 'slide-fadein-left',
            fadeOutLeft = 'slide-fadeout-left',
            fadeInRight = 'slide-fadein-right',
            fadeOutRight = 'slide-fadeout-right';

        // ############################################ EXTERNAL FUNCTIONS ############################################
        // Show warning if the user wants to reload or close the quiz without submitting.
        $window.onbeforeunload = function (event) {
			if (!$scope.testSubmitted) {
				return "Don't reload this page!!";
			}
        };
        
        /**
         * AngularJs gives error for HTML randering.
         * To fix this we desided to make trustable the heml code by using $sce.trustAsHtml()
         * DOC: https://docs.angularjs.org/api/ng/service/$sce#trustAsHtml
         */
        $scope.toTrustedHTML = function(html) {
            return $sce.trustAsHtml(html);
        };

        // First function to be invoced after page load
        $scope.load = function() {
            $interval(function() {
                angular.element('body').css({'user-select': 'none', '-webkit-user-select': 'none', '-moz-user-select': '-moz-none', '-ms-user-select': 'none'});
            }, 500);
            let quizId = $location.url().split('/')[2];
            getVernacularTextContent(getLanguageCode());
            loadLanguages().then(e => loadTest(quizId));
            $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
        };

        // When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
        function getCookie(key) {
            let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2].replace(/"/g, '') : null;
        }
        $scope.cookie_for_iPhone = getCookie("pextn");

        // Return to previous question
        $scope.prevQuestion = function() {
            let index = $scope.currentQuestionIndex - 1;
            if ($scope.allQuestions.length > index && index >= 0) {
                $scope.currentAnimateClass = fadeOutLeft;
                $timeout(function() {
                    loadQuestion(index);
                    $scope.currentQuestionIndex = index;
                    $scope.currentAnimateClass = fadeInRight;
                }, 300);
            }
        };
        
        $scope.alreadyAttemptQuestion = function (index) {
            return $scope.question_attempt_by_user.some(function (item) {
                return item[0] === index;
            });
        };
        /**
         * Go to next question
         * For last question show submit quiz confimation modal
         */
        $scope.nextQuestion = function() {
            let index = $scope.currentQuestionIndex + 1;
            // If user not attempt the question then it mark to 0
            if(!$scope.alreadyAttemptQuestion(index)) {
                $scope.question_attempt_by_user.push([index, 0])
            }

            if ($scope.allQuestions.length > index && index >= 0) {
                $scope.currentAnimateClass = fadeOutRight;
                $timeout(function() {
                    loadQuestion(index);
                    $scope.currentQuestionIndex = index;
                    $scope.currentAnimateClass = fadeInLeft;
                    var nextQuestionId = $scope.allQuestions[$scope.currentQuestionIndex].qid;
                    saveAnswer(nextQuestionId);
                }, 300);
            }
            else {
                $scope.submitQuizConfirmation();
            }
        };
        
        // Check if question is attempted
        $scope.isAttempted = function (index) {
            return $scope.question_attempt_by_user.some(function (item) {
                return item[0] === index && item[1] === 1;
            });
        };
        // Save the answer data
        $scope.saveAnswerAndNext = function(selected_answer_index) {
            let index = $scope.currentQuestionIndex + 1;
            if(!$scope.alreadyAttemptQuestion(index)) {
                $scope.question_attempt_by_user.push([index, 1, selected_answer_index])
            }
            else {
                if($scope.question_attempt_by_user[index - 1][2] == selected_answer_index) {
                    $scope.question_attempt_by_user[index - 1][1] = 0
                    $scope.question_attempt_by_user[index - 1][2] = null
                }
                else {
                    $scope.question_attempt_by_user[index - 1][1] = 1 
                    $scope.question_attempt_by_user[index - 1][2] = selected_answer_index
                }
            }

            if ($scope.allQuestions.length >= index && index >= 0) {
                var currentQuestionId = $scope.allQuestions[$scope.currentQuestionIndex].qid;
                var stayOnCurrentQuestion = saveAnswer(currentQuestionId, selected_answer_index=selected_answer_index);
                if (stayOnCurrentQuestion) {
                    return;
                }
                $scope.nextQuestion();
            }
        };

        // Used to check the user submitted answer for current question
        $scope.checkAnswer = function(question_id, answer_index) {
            var questionIndexInAnswer = $scope.answersData[0].sec_data.findIndex(e => e.qid == question_id);
            return (questionIndexInAnswer > -1) && ($scope.answersData[0].sec_data[questionIndexInAnswer].ans_arr) && ($scope.answersData[0].sec_data[questionIndexInAnswer].ans_arr.includes(answer_index));
        };

        // Show submit quiz confirmation modal
        $scope.submitQuizConfirmation = function() {
            let html = "";
            for (let queIndex = 1; queIndex <= $scope.quizData.sec_details[0].sec_questions.length; queIndex++) {
                let background;
                if ($scope.isAttempted(queIndex)) {
                    background = "#90c57a"
                } else {
                    background = "#ffef9a"
                }
                html += `<div id="attempt_bubble" style="background:${background}">
                            ${queIndex}
                        </div>`;
            }
            $('#review_question_attempt').html(html);
            angular.element('#submitTestModal').modal('show');
        };

        // Submit the quiz
        $scope.submitQuiz = function() {
            angular.element('#submitTestModal').modal('hide');
            angular.element('#submitTestProgressModal').modal('show');
            var data = {
                token: $scope.quizToken,
                quiz_id: $scope.quizData.quiz_id,
                quiz_time: $scope.totalTimeUsed,
                default_language: $scope.visiableLanguage.toString(),
                user_input: $scope.answersData
            };
            $http.post('/api/v1/quizapp/quizsubmit', data).then(function(response) {
                if (response.data.status) {
                    $scope.testSubmitted = true;
                    $window.location.href = `/quiz_report/${response.data.result.data.rid}`;
                    //Showing header for iframe(quiz test report) in iPhone using postMessages
                    if($scope.cookie_for_iPhone !== null){
                        let msg_parent = {
                            'if_action': 'open_quiz_report'
                        }
                        parent.postMessage(msg_parent, "*");
                    }
                }
                else {
                    $scope.errorMsg = response.msg;
                }
            },
            function(error) {
                angular.element('#submitTestProgressModal').modal('hide');
                $scope.errorMsg = "Something went wrong! Please try again later!";
                angular.element('.error_alert').fadeIn(200);
            });
        };

        // Change language if the test has multiple languages
        $scope.changeLanguage = function(set_language=false) {
            var languageClasses = {
                1: 'lang-eg',
                2: 'lang-hn'
            };
            if ($scope.availableLanguages.length > 1 && !set_language) {
                $scope.visiableLanguage = ($scope.visiableLanguage == 1) ? 2 : 1;
                $scope.visiableLanguageClass = languageClasses[$scope.visiableLanguage];
                $scope.visiableLanguageFullName = $scope.allLanguages[$scope.visiableLanguage].fullname;
                angular.element('#snackbar').addClass('show');
                $timeout(function() {
                    angular.element('#snackbar').removeClass('show');
                }, 2000);
            }
            else {
                $scope.visiableLanguageClass = languageClasses[$scope.visiableLanguage];
                $scope.visiableLanguageFullName = $scope.allLanguages[$scope.visiableLanguage].fullname;
            }
        };
        
        // ############################################ INTERNAL FUNCTIONS ############################################
        // Load all languages meta data
        function loadLanguages() {
            return new Promise(function(resolve, reject) {
                let url = '/static/json/languages_map.json';
                $http.get(url).then(function(response) {
                    $scope.allLanguages = response.data;
                    resolve();
                });
            });
        }

        // Load the quiz data
        function loadTest(quizId) {
            let url = `/api/v1/quizapp/quizget/${quizId}`;
            $http.get(url).then(function(response) {
                if (response.data.status) {
                    var data = response.data.result.data;
                   
                    
                    if ('report_id' in data) {
                        location.href = `/quiz_report/${data.report_id}`;
                        return;
                    }
                    var qdata = JSON.parse(data.qdata);
                    angular.element('.ts_qz_bg').fadeIn(200);
                    qdata.quiz_id = data.quiz_id;
                    qdata.quiz_name = data.quiz_name;
                    qdata.duration = data.duration;
                    var sect_data = JSON.parse(data.sect_data);
                    var languages = JSON.parse(data.languages);
                    var structuredQuizData = [qdata, sect_data, languages];
                    makeImageCache(qdata);
                    shuffle(structuredQuizData,response.data.result.user.name);
                    initTest(structuredQuizData);
                 
                }
            });
            // Hiding iPhone loader after the page is loaded using post message
            if($scope.cookie_for_iPhone !== null){
                let msg_parent = {
                    'if_action': 'quiz_application_loaded'
                }
                parent.postMessage(msg_parent, "*");
            }
        }

        // Initilize the quiz and start
        function initTest(data) {
            let initial_index = 0;
            $scope.quizData = data[0];
            $scope.sectData = data[1];
            $scope.availableLanguages = data[2];
            $scope.quizToken = data[3];
            $scope.allQuestions = $scope.quizData.sec_details[0].sec_questions;
            $scope.visiableLanguage = $scope.availableLanguages[initial_index];
            $scope.currentQuestionIndex = initial_index;
            $scope.changeLanguage(true);
            setMainTimer($scope.quizData.duration);
            loadQuestion(initial_index);
            saveAnswer($scope.allQuestions[initial_index].qid);
            questionTimer();
            Moengage.add_user_attribute("last_attempted_quiz_name", $scope.quizData.quiz_name);
        }

        // Load question one by one
        function loadQuestion (index) {
            $scope.singleQuestion = $scope.allQuestions[index];
            setMathJaxWithTimeout();
        }

        // Save the answer data
        function saveAnswer(question_id, selected_answer_index=null) {
            if (Object.keys($scope.answersData).length == 0) {
                $scope.answersData.push({
                    sec_id: $scope.quizData.sec_details[0].sec_id,
                    sec_data: []
                });
            }
            var questionIndexInAnswer = $scope.answersData[0].sec_data.findIndex(e => e.qid == question_id);
            if (questionIndexInAnswer > -1) {
                if (typeof selected_answer_index == 'number') {
                    if ($scope.answersData[0].sec_data[questionIndexInAnswer].ans_arr && $scope.answersData[0].sec_data[questionIndexInAnswer].ans_arr.includes(selected_answer_index)) {
                        delete $scope.answersData[0].sec_data[questionIndexInAnswer].ans_arr;
                        return true;
                    }
                    else {
                        $scope.answersData[0].sec_data[questionIndexInAnswer].ans_arr = [selected_answer_index];
                    }
                }
            }
            else {
                var tempAnswerData = {
                    qid: question_id,
                    q_state: 0,
                    lang_code: $scope.visiableLanguage.toString(),
                    qtmpl: 1,
                    ques_timer: 0
                };
                if (typeof selected_answer_index == 'number') {
                    tempAnswerData.ans_arr = [selected_answer_index];
                }
                $scope.answersData[0].sec_data.push(tempAnswerData);
            }
        }

        // Start main timer
        function setMainTimer(time) {
            var totalTime = time;
            $scope.mainTimerId = $interval(function() {
                if (time <= 0 || $scope.testSubmitted) {
                    $interval.cancel($scope.mainTimerId);
                    if (!$scope.testSubmitted) {
                        $scope.submitQuiz();
                    }
                }
                else {
                    time --;
                    $scope.mainTimerDisplay = convertToVusalTime(time);
                }
                $scope.totalTimeUsed = totalTime - time;
            }, 1000);
        }

        // Calculate time for each question
        function questionTimer() {
            var questionTimerId = $interval(function() {
                if ($scope.testSubmitted) {
                    $interval.cancel(questionTimerId);
                }
                else {
                    $scope.answersData[0].sec_data[$scope.currentQuestionIndex].ques_timer++;
                }
            }, 1000);
        }

        // Covert the seconds to visual representation timer
        function convertToVusalTime(time) {
            var minutes = parseInt(time / 60);
            var seconds = time - (minutes * 60);
            return `${padNumberLeadingZero(minutes)}:${padNumberLeadingZero(seconds)}`;
        }

        // Pad a number with leading zero
        function padNumberLeadingZero (number) {
            return number < 10 ? `0${number}` : number;
        }

        // Preload all images to give user a smooth experience
        function makeImageCache (data) {
            function findIMGfromHTMLandDoHTTPcall (html, index) {
                var m, rex = /src="?([^"\s]+)"?\s/g;
                while ( m = rex.exec( html ) ) {
                    $http.get(m[1]);
                }
            }
            
            for(var section of data.sec_details) {
                for(var question of section.sec_questions) {
                    var que_obj = Object.values(question.que);
                    for(var k=0; k<que_obj.length; k++) {
                        for(var l=0; l<que_obj[k].q_option.length; l++) {
                            findIMGfromHTMLandDoHTTPcall(que_obj[k].q_option[l]);
                        }
                        findIMGfromHTMLandDoHTTPcall(que_obj[k].q_string);
                    }
                }
            }
        }

        $scope.showHideReport = function(status) {
            $scope.showReport = status;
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
                return console.log("sec_and_test_id not found for q_id: " + $scope.allQuestions[$scope.currentQuestionIndex].qid + " and quiz_id: " + $scope.quizData.quiz_id)
            }
			var req = {
				method: 'POST',
				url: '/api/v1/testapp/questionerrorreport',
				data: {
					'qid': $scope.allQuestions[$scope.currentQuestionIndex].qid,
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
					$scope.reportErrorMsg = response.data.msg;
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
            let url = `/api/v1/quizapp/get_test_id_sec_id_of_question_in_quiz?q_id=${$scope.allQuestions[$scope.currentQuestionIndex].qid}&quiz_id=${$scope.quizData.quiz_id}`;
			$http.get(url).then(function (response) {
                if(response.data.status) {
                    $scope.sec_and_test_id = response.data.result.data;
                }
                else {
                    $scope.sec_and_test_id = null;
                }
            },
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
        }

        function setMathJaxWithTimeout() {
            $timeout(function() {
                MathJax.typesetPromise();
            }, 50);
        }
        
        // Get text data for different languages from json file to use on page
        function getVernacularTextContent(lang_code) {
            let json_file_path= 'static/json/final_static_text_json/quiz_application_'+lang_code+'.json';
            $http.get(json_file_path).then(function Success(response) {
                $scope.vernacularStaticTextContent = response.data;
            },
            function Error(response) {
                if (response.status == 404) {
                    getVernacularTextContent("1");
                }
            });
        }
    
        // initialize language code
        function getLanguageCode() {
            let languageCode = getCookie("lang");
            if (!languageCode) {
                languageCode = "1";
            }
            return languageCode;
        }
    }]);

})(angular);