(function() {

	var QuestionPaper = angular.module('QuestionPaperApp', []);
	
	QuestionPaper.config(['$locationProvider',function($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);
	
	QuestionPaper.run(['$rootScope', '$sce', function($rootScope, $sce) {
		$rootScope.toTrustedHTML = function(html) {
			return $sce.trustAsHtml(html);
		}
	
		$rootScope.min_converter = function(sec_) {
			var min = Math.floor(sec_/60);
			var sec = Math.floor(sec_ - (min*60));
			return min + " Min " + ((sec>0) ? sec + " Sec": "");
		}
	}]);
	
	QuestionPaper.filter("ucwords", function () {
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
	QuestionPaper.filter('trustAsResourceUrl', ['$sce', function($sce) {
	    return function(val) {
	        return $sce.trustAsResourceUrl(val);
	    };
	}]);
	QuestionPaper.filter('ceil', function() {
	    return function(input) {
	        return Math.ceil(input);
	    };
	});
	QuestionPaper.directive('iframeSetDimensionsOnload', [function(){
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
		}}]);
	
	QuestionPaper.controller('QuestionPaperCtrl', ['$scope', '$interval', '$http', '$timeout', '$window', function($scope, $interval, $http, $timeout, $window){
	
		$scope.test_data = [];
		$scope.user_input_arr = [];
		$scope.q_no_count = 1;
		$scope.t_con = $scope.test_status = $scope.s = $scope.ins_step = 0;
		$scope.ajaxLoading = false;
		$scope.user_data = {};
		$scope.test_name = "";
		$scope.test_submit_error = "";
		var typeAns = "";
		$scope.testSubmitted = false;
		$scope.total_counter = {'total':0,'attempted':0,'not_attempted':0,'not_visited':0,'solve_later':0};
		$scope.reportOn = false;
		$scope.reportStatus = false;
		$scope.errorMSG = "";
		$scope.viewLang = "ENG";
		$scope.viewLangInt = 1;
		$scope.totalLang = [];
		$scope.viewLangINS = "ENG";
		$scope.defaultLang = "ENG";
		$scope.defaultLangINT = "1";
		$scope.onSubmitTestConf = false;
		$scope.openSide = false;

		var getDomainSalt = function () {
			var domain = location.hostname;
			var salt = 0, idx, chr, hash="";
			if (domain.length === 0) return salt;
			for (idx = domain.length-1; idx >=0 ; idx--) {
				chr = domain.charCodeAt(idx);
				salt = ((salt << 10) + salt) + chr*idx;
				salt |= 0;
				hash += String(salt);
				if(hash.length > 256) {
					break;
				}
			}
			return btoa(hash).slice(2);
		}
		
		var DOMAIN_SALT = getDomainSalt();
		var saltNormalizer = function (n) {
			chr = DOMAIN_SALT[n%DOMAIN_SALT.length];
			if(isNaN(chr)) {
			// Character is not a number
				return chr.charCodeAt(0);
			} else {
				return parseInt(chr);
			}
		}

		var saltComparator = function (a, b) {
			var _a = saltNormalizer(a['qidx']);
			var _b = saltNormalizer(b['qidx']);
			if(_a > _b) {
				return -1;
			} 
			else if (_a < _b) {
				return 1;
			} 
			else {
				return 0;
			}
		}

		var addQueIdxToJSON = function (json_data) {
			jQuery.each(json_data[0]['sec_details'], function(_, section) {
				jQuery.each(section['sec_questions'], function(qidx, que) {
					que['qidx'] = qidx;
				});
			});
		}
		
		$scope.changeLang = function (arg) {
			$scope.viewLang = arg;
			if(arg=="ENG") {
				$scope.viewLangInt = 1;
			}
			else if(arg=="HIN") {
				$scope.viewLangInt = 2;
			}
			else if(arg=="BIL") {
				$scope.viewLangInt = 3;
			}
			else {
				$scope.viewLang = 1;
			}
		}

		$scope.changeLangINS = function (arg) {
			$scope.viewLangINS = arg;
		}
		
		$scope.load = function () {
            $scope.get_user_details("GET", "/api/v1/mytests/profilecard");
		}
		
		$scope.changeDefaultLang = function(arg) {
			$scope.defaultLang = arg;
			$scope.viewLang = arg;
			if(arg=="ENG") {
				$scope.defaultLangINT = 1;
			}
			else if(arg=="HIN") {
				$scope.defaultLangINT = 2;
			}
			else if(arg=="BIL") {
				$scope.defaultLangINT = 3;
			}
			else {
				$scope.defaultLangINT = 1;
			}
			$scope.viewLangInt = $scope.defaultLangINT;
		}
        $scope.start_test = function () {
        	$scope.ajaxLoading = true;
        	$http({method:'POST',url:'/api/v1/testapp/teststart',headers:{'Content-Type':'application/json'}}).then(function (response) {
        		if (response.status == 200) {
        			$scope.test_status = 1;
        			$scope.ajaxLoading = false;
        			var test_time = $scope.test_data['test_time'];
					$scope.interval_count = $interval(function() {
						if (test_time <= 0 || $scope.s == 1) {
							$interval.cancel($scope.interval_count);
							if ($scope.s == 0) {
								$scope.submit_test();
							}
						}
						var hours = Math.floor(test_time/3600);
						var min_left = Math.floor(test_time - (hours*3600));
						var min = Math.floor(min_left/60);
						var sec = Math.floor(min_left - (min*60));
						test_time --;
						$scope.t_con = $scope.test_data['test_time'] - test_time;
						$scope.display_time = $scope.add_zero_front(hours) + ":" + $scope.add_zero_front(min) + ":" + $scope.add_zero_front(sec);
					}, 1000);
		        }
		        jQuery(document).ready(function($) {
			  		$('.Select_report').select2({
			    		placeholder: "Select your problem",
			    		dropdownParent: $("#mobQS_ReportQuesModal")
					});
			  	});
        	},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.get_user_details = function (req_method, req_url) {
            var req = {method:req_method,url:req_url,headers:{'Content-Type':'application/json'}};

            $http(req).then(function (response) {
                if (response.status == 200) {
                    $scope.user_data = JSON.parse(JSON.stringify(response.data));
                    $scope.get_test();
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

		$window.onbeforeunload = function (event) {
			if ($scope.s == 0 && $scope.test_status == 1) {
				return "Don't reload this page!!";
			}
		}

		// var myEvent = window.attachEvent || window.addEventListener;
		// var chkevent = window.attachEvent ? 'onbeforeunload' : 'beforeunload';
		// myEvent(chkevent, function(e) {
		// 	var confirmationMessage = 'Are you sure to leave the page?';
		// 	(e || window.event).returnValue = confirmationMessage;
		// 	return confirmationMessage;
		// });

		var enLangChange = function (arg, arr) {
			var a = "ENG",
				b = "English";
			if(arg == 1) {
				a = "ENG";
				b = "English";
			}
			else if(arg == 2) {
				a = "HIN";
				b = "हिन्दी";
			}
			else if(arg == 3) {
				a = "BIL";
				b = "Bi-Lingual";
			}
			return arr ? [a, b] : a;
		}

		$scope.get_test = function () {
			$scope.ajaxLoading = true;
			$scope.test_summ = [{"id":1, "name":"test1"}];
			var req = {
				method: 'GET',
				url: '/api/v1/testapp/testget/' + location.pathname.split('/')[2],
				data: angular.toJson($scope.test_summ),
				headers: {
					'Content-Type': 'application/json'
				}
			}
			$http(req).then(function(result){
				if (result.status == 200) {
					var data = JSON.stringify(result.data);
					var json_data = JSON.parse(data);
					// addQueIdxToJSON(json_data);
					// for(var i=0; i<json_data[0].sec_details.length; i++) {
					// 	json_data[0].sec_details[i].sec_questions.sort(saltComparator);
					// }
					$scope.test_name = json_data[0]['test_name'];
					$scope.test_data['test_id'] = json_data[0]['test_id'];
					$scope.test_data['test_time'] = json_data[0]['test_time'];
					$scope.test_data['sec_details'] = json_data[0]['sec_details'];
					$scope.sections = $scope.test_data['sec_details'];
					$scope.show_questions = $scope.sections[0];
					$scope.show_single_question = $scope.show_questions['sec_questions'][0];
					for(var i = 0; i < json_data[2].length; i++) {
						$scope.totalLang.push(enLangChange(json_data[2][i], true));
					}
					$scope.viewLangInt = json_data[2][0];
					$scope.viewLang = enLangChange($scope.viewLangInt, false);
					if($scope.viewLang != 'BIL') {
						$scope.viewLangINS = $scope.viewLang;
					}
					$scope.defaultLangINT = json_data[2][0];
					$scope.defaultLang = enLangChange($scope.defaultLangINT, false);
					for (var i = 0; i < $scope.sections.length; i++) {
						$scope.user_input_arr.push({
							'sec_id': $scope.sections[i].sec_id,
							'sec_data': []
						});
						$scope.sections[i].counterN = {
							'counterNA':0,
							'counterSL':0,
							'counterAT':0,
							'counterNV':$scope.sections[i].sec_questions.length
						}
						$scope.sections[i].sec_set = json_data[1][$scope.sections[i]['sec_id']];
						$scope.sections[i].lastCounter = 1;
					}
					$scope.ajaxLoading = false;
				}
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
	    }
	
		$scope.change_counter = function(args) {
			if (args == "inc") {
				$scope.q_no_count += 1;
			}
			else if (args == "dec") {
				$scope.q_no_count -= 1;
			}
			else if (args == 'res') {
				$scope.q_no_count = 1;
			}
		}
		
	
		$scope.add_zero_front = function(arg) {
			return (arg < 10) ? "0"+arg : arg;
		} 
	
		//loading questions
		$scope.load_questions = function (arg) {
			$scope.show_questions = $scope.sections[arg];
			$scope.show_single_question = $scope.show_questions['sec_questions'][0];
			if ($scope.sections[arg].lastCounter == 1 || $scope.sections[arg].sec_questions.length < $scope.sections[arg].lastCounter) {
				$scope.change_counter('res');
			}
			else {
				$scope.q_no_count = $scope.sections[arg].lastCounter;
				$scope.show_pin_q($scope.sections[arg].lastCounter, $scope.sections[arg].sec_id, $scope.sections[arg].sec_questions[$scope.sections[arg].lastCounter-1].qid);
			}
		}
	
		$scope.show_pin_q = function(q_index, sec_id, qid) {
			$scope.show_single_question = $scope.show_questions['sec_questions'][q_index-1];
			$scope.q_no_count = q_index;
			var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
			var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === qid);
			if (index_id == -1) {
				$scope.save_answers(sec_id, qid, "ch_none", 4);
			}
			$scope.sections[$scope.sections.findIndex(akey=>akey.sec_id===sec_id)].lastCounter = q_index;
		}
	
		$scope.save_next = function(sec_id, arg, question_id, ans_count, save_on = 0) {
			$scope.answer_key = "ch_none";
			if (save_on == 1) {
				$scope.answer_key = "ch_none_sl";
			}
			if (document.querySelector('input[name = rdoAnswers]:checked') && save_on == 0) {
				$scope.answer_key = document.querySelector('input[name = rdoAnswers]:checked').value;
			}
			$scope.save_answers(sec_id, question_id, $scope.answer_key, ans_count);
	
			if ($scope.show_questions['sec_questions'].length <= arg+1) {
				var secIndex = $scope.sections.findIndex(a_key => a_key.sec_id==sec_id);
				if (secIndex+1 == $scope.sections.length) {
					if(save_on == 0) {
						$timeout(function () {
							$scope.checkOnSubmitTestConf(2);
							$scope.openSide = false;
						},500);
					}
					else {
						$scope.show_single_question = $scope.show_questions['sec_questions'][0];
						$scope.change_counter('res');
					}
				}
				else {
					$scope.load_questions(secIndex+1);
					$scope.change_counter('res');
				}
			}
			else {
				$scope.show_single_question = $scope.show_questions['sec_questions'][arg+1];
				$scope.change_counter('inc');
			}
			$scope.fix_ng_repeat(sec_id, $scope.show_single_question['qid']);
			$scope.sections[$scope.sections.findIndex(akey=>akey.sec_id===sec_id)].lastCounter = arg+2;
		}
	
		$scope.q_prev = function(arg) {
			$scope.show_single_question = $scope.show_questions['sec_questions'][arg-1];
			$scope.change_counter('dec');
			$scope.sections[$scope.sections.findIndex(akey=>akey.sec_id===sec_id)].lastCounter = arg;
		}
	
		$scope.save_answers = function(sec_id, question_id, answer_key, ans_count) {
			$scope.reportOn = false;
			$scope.answer_key = answer_key.replace('ch_', '');
			$scope.temp_ans_arr = [];
			if ($scope.answer_key === "none") {
				var save_data = {'qid': question_id, 'q_state': 0, 'lang_code': $scope.viewLangInt.toString()};
				typeAns = 'NA';
			}
			else if ($scope.answer_key === "none_sl") {
				var save_data = {'qid': question_id, 'q_state': 1, 'lang_code': $scope.viewLangInt.toString()};
				typeAns = 'SL';
			}
			else {
				$scope.temp_ans_arr.push($scope.answer_key);
				var save_data = {'qid': question_id, 'ans_arr': $scope.temp_ans_arr, 'q_state': 0, 'lang_code': $scope.viewLangInt.toString()};
				typeAns = 'AT';
			}
	
			var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
			var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === question_id);
			if ( index_id > -1 ) {
				if ($scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr) {
					$scope.show_questions.counterN.counterAT -= 1;
				}
				else {
					if ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 0) {
						$scope.show_questions.counterN.counterNA -= 1;
					}
					else if ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 1) {
						$scope.show_questions.counterN.counterSL -= 1;
					}
				}
				$scope.show_questions.counterN.counterNV += 1;
				$scope.user_input_arr[sec_index_id].sec_data[index_id] = save_data;
			}
			else {
				$scope.user_input_arr[sec_index_id].sec_data.push(save_data);
			}
			$scope.q_counter(typeAns);
		}
	
		$scope.get_answer = function(sec_id, question_id, answer_id) {
			var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
			var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === question_id);
			if (index_id > -1) {
				if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
					var answer_keys = $scope.user_input_arr[sec_index_id].sec_data[index_id]['ans_arr'];
					for (var i = 0; i < answer_keys.length; i++) {
						if (answer_keys[i] == answer_id) {
							return true;
						}
						else {
							return false;
						}
					}
				}
				else {
					return false;
				}
			}
			else {
				return false;
			}
		}
	
		
		$scope.get_stat_of_question = function(sec_id, qid) {
			var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
			var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(q_key => q_key.qid === qid);
			var state = "none";
			if (index_id > -1) {
				if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
					state = '#50d071';
				}
				else {
					if ($scope.user_input_arr[sec_index_id].sec_data[index_id]['q_state'] == 0) {
						state = '#f3443f';
					}
					else {
						state = '#fdd303';
					}
				}
			}
			else {
				state = 'white';
			}
	
			var return_style = {};
			if (state == '#50d071' || state == '#f3443f') {
				return_style = {
					"background" : state,
					"color" : "white"
				};
			}
			else {
				return_style = {
					"background" : state,
				};
			}
			return return_style;
		}
	
		$scope.solve_q_later = function(sec_id, arg, question_id, ans_count) {
			$scope.save_next(sec_id, arg, question_id, ans_count, 1);
		}
	
		$scope.clear_response = function(){
			if (document.querySelector('input[name = rdoAnswers]:checked')) {
				var res = document.querySelector('input[name = rdoAnswers]:checked');
				res.checked = false;
			}
		}
		$scope.btn_submit_test = function () {
			var r = $window.confirm("Are you sure?");
			if (r == true) {
            	$scope.submit_test();
			}
		}
		$scope.checkOnSubmitTestConf = function(arg) {
			$scope.openSide = false;
			if (arg == 1) {
				$scope.submit_test();
				$scope.onSubmitTestConf = false;
			}
			else if (arg == 2) {
				$scope.onSubmitTestConf = true;
			}
			else {
				$scope.onSubmitTestConf = false;
			}
		}
		//submit test
		$scope.submit_test = function() {
			var data = {
				"test_id": $scope.test_data['test_id'],
				"eg_user": "",
				"test_time": $scope.t_con,
				"user_input": $scope.user_input_arr,
				"default_language": $scope.defaultLangINT
			};
			if ($scope.s == 0) {
				var req = {
					method: 'POST',
					url: '/api/v1/testapp/testsubmit',
					data: angular.toJson(data),
					headers: {
						'Content-Type': 'application/json'
					}
				}
				$http(req).then(function(response) {
					var data = JSON.parse(JSON.stringify(response.data));
					if(data.status == 1) {
						$scope.s = 1;
						$scope.reviewSecData();
						$scope.testSubmitted = true;
					}
					else {
						$scope.test_submit_error = data.error_msg;
					}
				},
	            function(error) {
	            	$scope.test_submit_error = "Something went wrong! Please try again!";
	                console.log("Something went wrong! Please try again later!");
	            });	
			}
		}
		$scope.proceedToMyTest = function () {
			$window.location.href = '/my_tests?type=attempted';
		}
		$scope.nis = function(tt) {
			if(tt == 'next') {
				$scope.ins_step = 1;
			}
			else {
				$scope.ins_step = 0;
			}
		}
		$scope.fix_ng_repeat = function (sec_id, question_id) {
			var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
			var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === question_id);
			if(index_id == -1) {
				$scope.clear_response();
			}
		}
		$scope.close_error = function () {
			$scope.test_submit_error = "";
			
		}
		$scope.q_counter = function (ptype) {
			if (ptype=='NA') {
				$scope.show_questions.counterN.counterNA += 1;
			}
			else if (ptype=='SL') {
				$scope.show_questions.counterN.counterSL += 1;
			}
			else if (ptype=='AT') {
				$scope.show_questions.counterN.counterAT += 1;
			}
			$scope.show_questions.counterN.counterNV -= 1;
		}
		$scope.reviewSecData = function () {
			for (var i = 0; i < $scope.sections.length; i++) {
				$scope.total_counter['total'] += ($scope.sections[i].counterN.counterAT + $scope.sections[i].counterN.counterNA + $scope.sections[i].counterN.counterNV + $scope.sections[i].counterN.counterSL);
				$scope.total_counter['attempted'] += $scope.sections[i].counterN.counterAT;
				$scope.total_counter['not_attempted'] += $scope.sections[i].counterN.counterNA;
				$scope.total_counter['not_visited'] += $scope.sections[i].counterN.counterNV;
				$scope.total_counter['solve_later'] += $scope.sections[i].counterN.counterSL;
			}
		}
		$scope.reportQuestion = function (reportType, commentBox) {
			$scope.reportOn = false;
			$scope.reportStatus = false;
			var req = {
				method: 'POST',
				url: '/api/v1/testapp/questionerrorreport',
				data: {
					'qid': $scope.show_single_question.qid,
					'test_id': $scope.test_data['test_id'],
					'report_key': reportType,
					'comment': commentBox,
					'sec_id': $scope.show_questions.sec_id
				},
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then(function (response) {
				if (response.data.status) {
					$scope.reportStatus = true;
				}
				$scope.errorMSG = response.data.error;
				$scope.reportOn = true;
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		}
		$scope.nbspToSpace = function(html) {
			return html.replace(/&nbsp;/g, '&nbsp; ');
		}
		$scope.openSlidePopUp = function () {
			$scope.openSide = !$scope.openSide;
		}
		
		// Toogle browser screeen
		$scope.isFullScreen = function () {
			return (document.fullScreenElement && document.fullScreenElement !== null)
				|| document.mozFullScreen
				|| document.webkitIsFullScreen;
		}
		var requestFullScreen = function (element) {
			if (element.requestFullscreen)
				element.requestFullscreen();
			else if (element.msRequestFullscreen)
				element.msRequestFullscreen();
			else if (element.mozRequestFullScreen)
				element.mozRequestFullScreen();
			else if (element.webkitRequestFullscreen)
				element.webkitRequestFullscreen();
		}
		var exitFullScreen = function () {
			if (document.exitFullscreen)
				document.exitFullscreen();
			else if (document.msExitFullscreen)
				document.msExitFullscreen();
			else if (document.mozCancelFullScreen)
				document.mozCancelFullScreen();
			else if (document.webkitExitFullscreen)
				document.webkitExitFullscreen();
		}
		$scope.toggleFullScreen =  function (element) {
			if ($scope.isFullScreen()) {
				exitFullScreen();
			}
			else
				requestFullScreen(element || document.documentElement);
		}
	}]);
})(angular);