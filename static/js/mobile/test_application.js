(function() {

	var QuestionPaper = angular.module('QuestionPaperApp', ['ngAnimate']);
	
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
			let time = {'min' : min};
			if (sec > 0) {
				time['sec'] = sec;
			}
			return time;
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
					setTimeout(function() {
					   var iFrameHeight = element[0].contentWindow.document.body.scrollHeight + 'px';
					   iFrameHeight = '330px';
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
					}, 500);
				});
		    }
		}
	}]);
	
	QuestionPaper.controller('QuestionPaperCtrl', ['$scope', '$interval', '$http', '$timeout', '$window', '$location', function($scope, $interval, $http, $timeout, $window, $location){
	
		$scope.test_data = {};
		$scope.user_input_arr = [];
		$scope.q_no_count = 1;
		$scope.t_con = 0;	// Total time consumed by user
		$scope.test_status = 0;
		$scope.s = 0;	// 0: Not submitted, 1: Submitted
		$scope.ins_step = 0;
		$scope.ajaxLoading = false;
		$scope.user_data = {};
		$scope.test_name = "";
		$scope.test_submit_error = "";
		var typeAns = "";
		$scope.testSubmitted = false;
		$scope.total_counter = {'total':0,'attempted':0,'not_attempted':0,'not_visited':0,'solve_later':0, 'solve_later_answered':0};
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
		$scope.section_timer_flag = false;
		$scope.test_mode = false;
		$scope.security = false;
		//Security Variables
		$scope.consoleOpenStatus = false;
		$scope.hideFocus = false;
		$scope.exitFullScreen = false;
		$scope.cheatingAlertStatus = false;
		$scope.warning_timer = 10;
		$scope.warningCount = 0;
		$scope.showWarningTimer = false;
		$scope.onGoingTestSubmit = false;
		$scope.show_instructions_for_special_host = false;
		$scope.currentSecIndex = 0;
		$scope.showReport = false;
		$scope.questionTimer = "00:00";
		$scope.allLang = [];
		$scope.allSectionsID = [];
		var parent_data = {}; // This will contain the parent data of the l5_id, this is being used for mo engage
		$scope.optionalCats = [];
		$scope.checkedItems = [];
		$scope.checkedCount = 0;
		$scope.insideInstruction = false;
		$scope.instructionPage = 1;
		$scope.allImagesData = [];
		$scope.optional_sec_error = false;
		$scope.hasOptionalSection = false;
		$scope.all_lang_instructions = {};
		$scope.test_time_default = 0;
		$scope.onGoingReport = false;
		$scope.custom_features = {};
		$scope.nonEmptySectionIndexExceptFirst = 0;
		$scope.vernacularStaticTextContent = null;
		$scope.current_question_index = 0;
		$scope.showPauseButton = true;
		$scope.availablePausedTest = false;
		$scope.remaining_test_time = 0;
		$scope.original_test_time = 0;
		$scope.test_start_clock_time = 0;
		$scope.que_clock_time_update = 0;
		$scope.test_submit_auto = false;
		let localstorage_key = 'test_backup';
		$scope.optional_questions_data = {};    // added to store section with optional questions in it with max allowed questions
		$scope.maximum_allowed_questions = 0;
		$scope.available_optional_question_section = false;
		$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';

		angular.forEach($scope.items, function(item) {
			if (item.checked === true) {
				$scope.checkedCount++;
				$scope.checkedItems.push(item.id);
			}
		});

		// Hiding report button for clients
		let hide_report_portals = ['cevtest.com', 'passkarlo.com', 'elfacademia.com', 'solveinfinite.com', 'praxi.paramesthin.com']
		$scope.hideReportButton = hide_report_portals.includes(location.host) ? true : false;

		var fetchLang = function () {
			$http({method:'GET',url:'/static/json/languages_map.json'}).then(function(response) {
				$scope.allLang = Object.values(response.data);
			});
		}

		// When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
		function getCookie(key) {
			let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
			return keyValue ? keyValue[2].replace(/"/g, '') : null;
		}
		$scope.cookie_for_iPhone = getCookie("pextn");

		$scope.confAlang = function (arg) {
			if(typeof $scope.all_lang_instructions.available_langs == 'undefined' ){
				return;
			}
			var index_id = $scope.all_lang_instructions.available_langs.findIndex(function(element, index, array){
				return element == arg;
			});
			if(index_id > -1){
				index_id = $scope.totalLang.findIndex(a_r => a_r[0] == arg);
			}
			return index_id > -1;
		}
		$scope.changeLang = function (arg) {
			$scope.viewLang = arg;
			var index_id = $scope.allLang.findIndex(akey=>akey.lang_code == arg);
			if (index_id > -1) {
				$scope.viewLangInt = index_id + 1;
			}
			$scope.setTestDefaultTime($scope.viewLang, $scope.test_data['test_time']);
			$timeout(() => {
				renderMathMlText();
			}, 0);
		}

		$scope.changeLangINS = function (arg) {
			$scope.viewLangINS = arg;
			$scope.setTestDefaultTime($scope.viewLangINS, $scope.test_data['test_time']);
			if (arg === "AR") {
				$(".left-MobQs_paddle").show();
                $(".right-MobQs_paddle").hide();
			} else {
				$(".left-MobQs_paddle").hide();
                $(".right-MobQs_paddle").show();
			}
		}
		
		$scope.load = function () {
			getVernacularTextContent(getLanguageCode())
			checkAndSettingUpTestSecurityMechanism();
			if($location.host() == 'recruitment.edugorilla.com') {
				$scope.show_instructions_for_special_host = true;
			}
			if ($location.search().render == 'test_mode') {
				$scope.test_mode = true;
			}
			fetchLang();
			$scope.get_user_details("GET", "/api/v1/mytests/profilecard");
			
			// Fetch all Languages
			fetchLangData();
		}
		
		$scope.changeDefaultLang = function(arg) {
			$scope.defaultLang = arg;
			$scope.viewLang = arg;
			var index_id = $scope.allLang.findIndex(akey=>akey.lang_code == arg);
			if (index_id > -1) {
				$scope.defaultLangINT = index_id + 1;
			}
			$scope.viewLangInt = $scope.defaultLangINT;
		}
		function background_timer () {	// Global Timer when test is section wise
			let test_time = $scope.test_data['test_time'];
			let background_interval_count = $interval(function() {
				if (test_time <= 0 || $scope.s == 1) {
					$interval.cancel(background_interval_count);
				}
				test_time --;
				$scope.remaining_test_time = test_time;
				let consume_time = $scope.test_data['test_time'] - test_time - $scope.sections.length;
				$scope.t_con = consume_time < 0 ? 0 : consume_time;
			}, 1000);
		}
		
		function parentSecTimeClock(parent_sec_time_of_current_part) {	// Section Wise Timer
			$scope.test_start_clock_time = currentTimeInSeconds();
			$interval.cancel($scope.interval_count);
			$scope.interval_count = $interval(function () {
				let available_parent_sec_time = parent_sec_time_of_current_part - (currentTimeInSeconds() - $scope.test_start_clock_time);
				if (available_parent_sec_time <= 0 || $scope.s == 1 && $scope.sec_parent_details.length) {
					$interval.cancel($scope.interval_count);
					if ($scope.s == 0) {
						if ($scope.sec_parent_details.length === $scope.show_current_parent_index + 1) {
							$scope.submit_test();
						}
						else if ($scope.sec_parent_details.length > $scope.show_current_parent_index + 1) {
							$scope.section_timer_flag = true;
							$scope.show_subsection($scope.show_current_parent_index + 1);
							$scope.section_timer_flag = false;
							parentSecTimeClock($scope.sec_parent_details[$scope.show_current_parent_index].sec_time);
						}
					}
				}
				else {
					$scope.parent_status[$scope.show_current_parent_index].remaining_parent_sec_time = available_parent_sec_time;
				}
				updateDisplayTime(available_parent_sec_time);
			}, 1000);
		}

		function sec_time_clock (getTime) {	// Sub-Section Wise Timer
			$scope.test_start_clock_time = currentTimeInSeconds();
			let total_sec_time = getTime;
			$interval.cancel($scope.interval_count);
			$scope.interval_count = $interval(function() {
				let test_time = total_sec_time - (currentTimeInSeconds() - $scope.test_start_clock_time);
				if (test_time <= 0 || $scope.s == 1) {
					if($scope.s == 1) {
						$interval.cancel($scope.interval_count);	
					}
					else {
						$interval.cancel($scope.interval_count);
						let sectionIndex = $scope.sections.findIndex(a_key => a_key.sec_id==$scope.show_questions.sec_id);	
						if($scope.sections.length == sectionIndex + 1 && $scope.s == 0) {
							$scope.submit_test();
						}
						else if($scope.sections.length > sectionIndex + 1) {
							$scope.section_timer_flag = true;
							$scope.load_questions(sectionIndex + 1);
							$scope.section_timer_flag = false;
							sec_time_clock($scope.show_questions.sec_time);
						}
					}
				}
				$scope.user_input_arr[$scope.currentSecIndex].remaining_sec_time = test_time;
				updateDisplayTime(test_time);
			}, 1000);
		}
		
		$scope.checkedFun = function(item) {
			if (item.checked) {
				$scope.checkedCount++;
				item.checked = true;
				$scope.checkedItems.push(item.id)
			} else {
				$scope.checkedCount--;
				item.checked = false;
				var findId = $scope.checkedItems.indexOf(item.id);
				$scope.checkedItems.splice(findId, 1);
			}
		};
        $scope.start_test = function () {
        	$scope.ajaxLoading = true;
			$scope.moengageEvent("start_test");
        	$http({method:'POST',url:'/api/v1/testapp/teststart',headers:{'Content-Type':'application/json'}}).then(function (response) {
        		if (response.data.status) {
					$scope.test_status = 1;
					$scope.watchCheater();
					$scope.ajaxLoading = false;
					
					if(!$scope.availablePausedTest) {
						$scope.user_input_arr = [];
						if ($scope.sec_parent_details.length) {
							$scope.parent_status = {};
						}
					} else {
						$scope.current_question_index = $scope.user_input_arr[$scope.nonEmptySectionIndexExceptFirst].current_question - 1;
					}

					// Remove section of test that are optional and not selected by user
					if($scope.checkedItems.length > 0) {
						for(var i=0; i<$scope.sections.length; i++) {
							if ($scope.sections[i].non_comp) {
								var p_sec_index = $scope.checkedItems.findIndex(a_key => a_key == $scope.sections[i].sec_id);
								if(p_sec_index == -1) {
									$scope.allSectionsID.push($scope.sections[i].sec_id)
								}
							}
						}
						for(var i=0; i<$scope.allSectionsID.length; i++) {
							var p_sec_index = $scope.sections.findIndex(a_key => a_key.sec_id == $scope.allSectionsID[i]);
							$scope.sections.splice(p_sec_index, 1);
						}
					}
					
					$scope.show_questions = $scope.sections[$scope.nonEmptySectionIndexExceptFirst];
					$scope.show_single_question = $scope.show_questions['sec_questions'][$scope.current_question_index];
					
					if(!$scope.availablePausedTest) {
						if ($scope.sec_parent_details.length) {
							$scope.sec_parent_details.forEach((_, i) => {
								$scope.parent_status[i] = {
									'remaining_parent_sec_time': $scope.sec_parent_details[$scope.show_current_parent_index].sec_time,
								};
							});
						}
						for (let i = 0; i < $scope.sections.length; i++) {
							$scope.user_input_arr.push({
								'sec_id': $scope.sections[i].sec_id,
								'sec_data': [],
								'current_question': 1,
								'counterN': {
									'counterNA':0,
									'counterSL':0,
									'counterSLA':0,
									'counterAT':0,
									'counterNV':$scope.sections[i].sec_questions.length
								}
							});
							$scope.sections[i].lastCounter = 1;
						}
						$scope.save_answers($scope.show_questions.sec_id, $scope.show_single_question.qid, 'ch_none', 4);
					}
        			if ($scope.test_mode) {
						$scope.section_timer_flag = true;
					}
					$scope.test_start_clock_time = currentTimeInSeconds();
					if ((!$scope.test_data.sec_timing || $scope.test_mode) && !$scope.sec_parent_details.length) {	// If test is not section wise
						let total_test_time = $scope.test_data['test_time'];
						$scope.interval_count = $interval(function() {
							let test_time = total_test_time - (currentTimeInSeconds() - $scope.test_start_clock_time);
							if (test_time <= 0 || $scope.s == 1) {
								$interval.cancel($scope.interval_count);
								if ($scope.s == 0) {
									$scope.submit_test();
								}
							}
							$scope.remaining_test_time = test_time;
							$scope.t_con = total_test_time - test_time;
							updateDisplayTime(test_time);
						}, 1000);
					}
					else {
						let test_time = 0;
						if ($scope.sec_parent_details.length) {
							if ($scope.availablePausedTest) {
								test_time = $scope.parent_status[$scope.show_current_parent_index].remaining_parent_sec_time;
							}
							else {
								test_time = $scope.sec_parent_details[$scope.show_current_parent_index].sec_time;
							}
							parentSecTimeClock(test_time);
						}
						else {
							if ($scope.availablePausedTest) {
								test_time = $scope.user_input_arr[$scope.currentSecIndex].remaining_sec_time;
							}
							else {
								test_time = $scope.show_questions.sec_time;
							}
							sec_time_clock(test_time);
						}
						background_timer();
					}
					if (!$scope.availablePausedTest) {
						$scope.user_input_arr[$scope.nonEmptySectionIndexExceptFirst].sec_data[0].ques_timer = 0;
					}
					per_question_timer();

					//download rest images
					for(var i=0; i<$scope.allImagesData.length; i++) {
						for(var j=0; j<$scope.allImagesData[i].length; j++) {
							$http.get($scope.allImagesData[i][j]);
						}
					}
					autoBackupDataToLocalStorage();
        		}
				jQuery(document).ready(function($) {
				  	$('.Select_report').select2({
						placeholder: "Select your problem",
						dropdownParent: $("#mobQS_ReportQuesModal")
					});
			  	});
				$timeout(() => {
					renderMathMlText();
				}, 0);
			},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.get_user_details = function (req_method, req_url) {
            let req = {method:req_method,url:req_url,headers:{'Content-Type':'application/json'}};

            $http(req).then(function (response) {
                if (response.data.status) {
                    $scope.user_data = response.data.result.data;
                    $scope.get_test();
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

		/*
		This function creates issue in Android Webview in below situation:
			> When internet is disconnected, and comes back, Android wants to reload the page.
			> But this function was preventing page from reloading.
			> Hence for case of Android we are choosing not to define it.
		*/
		if (!(typeof Android !== "undefined" && typeof Android.onPageReady  === "function")) {
			$window.onbeforeunload = function (event) {
				if ($scope.s == 0 && $scope.test_status == 1) {
					return "Don't reload this page!!";
				}
			};
		}

		var enLangChange = function (arg, arr) {
			var a = $scope.allLang[arg - 1].lang_code;
			var	b = $scope.allLang[arg - 1].fullname;
			return arr ? [a, b] : a;
		};

		$scope.get_test = function () {
			let json_data = [];
			$scope.ajaxLoading = true;
			let test_url = `/api/v1/testapp/testget/${location.pathname.split('/')[2]}`;
			if ($location.search().attempt_current_test) {
				test_url += '?attempt_current_test=1'
			}
			$http.get(test_url).then(function(result){
				if (result.data.status) {
					json_data = result.data.result.data;
					shuffle(json_data,$scope.user_data["user_id"]);
					$scope.test_name = json_data[0]['test_name'];
					$scope.test_data['test_id'] = json_data[0]['test_id'];
					$scope.test_data['test_time'] = json_data[0]['test_time'];
					$scope.original_test_time = json_data[0]['test_time'];
					$scope.test_data['sec_details'] = json_data[0]['sec_details'];
					$scope.test_data['sec_parent_details'] = 'sec_parent_details' in json_data[0] ? json_data[0]['sec_parent_details'] : [];
					$scope.hasOptionalSection = json_data[0]['optional_sec'];
					$scope.test_data['all_que_mandatory'] = json_data[0].hasOwnProperty("all_que_mandatory") ? json_data[0]["all_que_mandatory"] : false;
					$scope.test_data['mn_non_comp'] = (json_data[0]['optional_sec'] && json_data[0]['mn_non_comp']) ? json_data[0]['mn_non_comp'] : 0;
					$scope.test_data['mx_non_comp'] = (json_data[0]['optional_sec'] && json_data[0]['mx_non_comp']) ? json_data[0]['mx_non_comp'] : 0;
					$scope.test_data.sec_timing =  json_data[0]['sec_timing'];
					$scope.custom_features = json_data[3] ? json_data[3] : {};

					// Check pause data
					let paused_data = localStorage.getItem(localstorage_key);
					if (paused_data) {
						let backup_data = JSON.parse(paused_data);
						if ($scope.test_data.test_id == backup_data.test_id) {
							json_data[4] = backup_data;
						}
						else {
							localStorage.removeItem(localstorage_key);
						}
					}

					if ($scope.test_mode) {
						$scope.test_data['all_que_mandatory'] = false;
					}

					if (json_data[4]) {
						$scope.availablePausedTest = true;
						$scope.test_data['test_time'] = $scope.original_test_time - json_data[4].used_test_time;	// Reduce the time that is already used by user from the total time of test 
						let user_input = json_data[4].user_input;
						$scope.user_input_arr = user_input.ans;
						$scope.show_current_parent_index = user_input.current_parent_sec_index;
						$scope.parent_status = user_input.parent_status;
						$scope.checkedItems = json_data[4].selected_opt_sect;
						$scope.nonEmptySectionIndexExceptFirst = user_input.current_sec_index;
						$scope.currentSecIndex = $scope.nonEmptySectionIndexExceptFirst;
					}
					else {
						for (let i=0; i<$scope.test_data['sec_details'].length; i++) {
							if ($scope.test_data['sec_details'][0].sec_questions.length == 0) {
								if ($scope.test_data['sec_details'][i].sec_questions.length > 0) {
									$scope.nonEmptySectionIndexExceptFirst = i;
									$scope.currentSecIndex = i;
									break;
								}
							}
						}
						$scope.show_current_parent_index = 0;
					}
					
					$scope.sections = $scope.test_data['sec_details'];
					$scope.sec_parent_details = $scope.test_data['sec_parent_details'];
					$scope.sec_id_to_parent_index_mapping = {};
					$scope.parent_index_to_sec_id_mapping = {};
					if ($scope.sec_parent_details.length) {
						$scope.sec_parent_details.forEach(function (parent, parent_index) {
							for (let i = 0; i < parent.sub_sec.length; i++) {
								$scope.sec_id_to_parent_index_mapping[parent.sub_sec[i]] = parent_index;
								$scope.parent_index_to_sec_id_mapping[parent_index] = parent.sub_sec;
							}
						});
					}
					$scope.setTestDefaultTime($scope.viewLangINS, $scope.test_data['test_time']);
					for(var i = 0; i < json_data[2].length; i++) {
						$scope.totalLang.push(enLangChange(json_data[2][i], true));
					}
					$scope.viewLangInt = json_data[2][0];
					$scope.viewLang = enLangChange($scope.viewLangInt, false);
					if(!['BIL', 'AR', 'PUB', 'ASM'].includes($scope.viewLang)) {
						$scope.viewLangINS = $scope.viewLang;
					}
					$scope.defaultLangINT = json_data[2][0];
					$scope.defaultLang = enLangChange($scope.defaultLangINT, false);
					for (var i = 0; i < $scope.sections.length; i++) {
						$scope.allImagesData[i] = [];
						for(var j=0; j<$scope.sections[i].sec_questions.length; j++) {
							var que_obj = Object.values($scope.sections[i].sec_questions[j].que);
							for(var k=0; k<que_obj.length; k++) {
								for(var l=0; l<que_obj[k].q_option.length; l++) {
									findIMGfromHTML(que_obj[k].q_option[l], i);
								}
								findIMGfromHTML(que_obj[k].q_string, i);
							}
						}
						$scope.sections[i].sec_set = json_data[1][$scope.sections[i]['sec_id']];
						$scope.sections[i].lastCounter = 1;
						if(json_data[0]['optional_sec'] && $scope.sections[i].non_comp) {
							$scope.optionalCats.push({'id':$scope.sections[i].sec_id, 'name':$scope.sections[i].sec_name, 'checked':false});
						}
						if ('mx_que_attempt' in $scope.sections[i]){
							$scope.optional_questions_data[$scope.sections[i]['sec_id']] = $scope.sections[i]['mx_que_attempt'];
							$scope.available_optional_question_section = true;
						}
					}
					if ($scope.availablePausedTest) {
						$scope.sections[$scope.currentSecIndex].lastCounter = $scope.user_input_arr[$scope.currentSecIndex].current_question;
						$scope.q_no_count = $scope.sections[$scope.currentSecIndex].lastCounter;
					}
					$scope.ajaxLoading = false;
					for(var i=0; i<$scope.allImagesData.length; i++) {
						for(var j=0; j<$scope.allImagesData[i].length; j++) {
							$http.get($scope.allImagesData[i][j]);
							if(j == 5) {
								break;
							}
						}
						$scope.allImagesData[i] = $scope.allImagesData[i].slice(6, $scope.allImagesData[i].length);
					}
					Moengage.add_user_attribute("last_attempted_test_name", $scope.test_name)
					if($scope.availablePausedTest) {
						$scope.start_test();
					}

					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'test_start_link_page_loaded'
						}
						parent.postMessage(msg_parent, "*");
					}
					if (typeof Android !== "undefined" && typeof Android.onPageReady  === "function") {
						Android.onPageReady();
					}
				}
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		}
		
		function setTime (lang, time) {
			let calculated_time = $scope.min_converter(time); // For NaN Remov
			return `${calculated_time['min']} ${$scope.all_lang_instructions.page_1.time_unit_min[lang]}` + ('sec' in calculated_time ? ` ${calculated_time['sec']} ${$scope.all_lang_instructions.page_1.time_unit_sec[lang]}` : '');
		}

		$scope.setTestDefaultTime = function (lang, time) {
			$scope.test_time_default = setTime(lang, time);
		}

		$scope.setSectionalTime = function (lang, time) {
			return setTime(lang, time);
		}

		function autoBackupDataToLocalStorage() {
			let interval_time = 30 * 1000;        // 30 seconds time interval
			let interval_tag = $interval(function() {
				if ($scope.s == 1) {
					$interval.cancel(interval_tag);
				}
				else {
					let backup_data = {
						'test_id': $scope.test_data.test_id,
						'used_test_time': ($scope.original_test_time - $scope.remaining_test_time),
						'user_input': {
							'current_sec_index': $scope.currentSecIndex,
							'ans': $scope.user_input_arr,
							'current_parent_sec_index': $scope.show_current_parent_index,
							'parent_status': $scope.parent_status,
						},
						'selected_opt_sect': $scope.checkedItems
					};
					localStorage.setItem(localstorage_key, JSON.stringify(backup_data));
				}
			}, interval_time);
		}
		
		function findIMGfromHTML(html, index) {
			let m, rex = /src="?([^"\s]+)"?\s/g;
			while ( m = rex.exec( html ) ) {
				$scope.allImagesData[index].push( m[1] );
			}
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
			$scope.user_input_arr[$scope.currentSecIndex].current_question = $scope.q_no_count;
		}
		
	
		$scope.add_zero_front = function(arg) {
			return (arg < 10) ? "0"+arg : arg;
		} 
	
		$scope.show_subsection = function (parent_sec_index) {
			$scope.show_current_parent_index = parent_sec_index;
			let sec_id_of_section_to_show = $scope.parent_index_to_sec_id_mapping[$scope.show_current_parent_index][0];
			$scope.sections.forEach(function (section_object, section_object_index) {
				if (sec_id_of_section_to_show == section_object.sec_id) {
					$scope.load_questions(section_object_index);
				}
			});
		}

		//loading questions
		$scope.load_questions = function (arg) {
			if ((!$scope.section_timer_flag && !$scope.show_questions.sec_time) || ($scope.section_timer_flag && $scope.show_questions.sec_time) || ($scope.section_timer_flag && !$scope.show_questions.sec_time)) {
				$scope.show_current_parent_index = $scope.sec_id_to_parent_index_mapping[$scope.sections[arg].sec_id];
				if(!$scope.cheatingAlertStatus) {
					$scope.show_questions = $scope.sections[arg];
					$scope.currentSecIndex = arg;
					$scope.show_single_question = $scope.show_questions['sec_questions'][0];
					if ($scope.sections[arg].lastCounter == 1 || $scope.sections[arg].sec_questions.length < $scope.sections[arg].lastCounter) {
						$scope.change_counter('res');
						$timeout(() => {
							renderMathMlText();
						}, 0);
					}
					else {
						$scope.q_no_count = $scope.sections[arg].lastCounter;
						$scope.show_pin_q($scope.sections[arg].lastCounter, $scope.sections[arg].sec_id, $scope.sections[arg].sec_questions[$scope.sections[arg].lastCounter-1].qid);
					}
					var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === $scope.show_questions.sec_id);
					var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === $scope.show_single_question.qid);
					if(index_id == -1) {
						$scope.save_answers($scope.show_questions.sec_id, $scope.show_single_question.qid, 'ch_none', 4);
					}
				}
			}
		}
	
		$scope.show_pin_q = function(q_index, sec_id, qid) {
			if(!$scope.cheatingAlertStatus) {
				$scope.show_single_question = $scope.show_questions['sec_questions'][q_index-1];
				$scope.q_no_count = q_index;
				var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
				var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === qid);
				if (index_id == -1) {
					$scope.save_answers(sec_id, qid, "ch_none", 4);
				}
				$scope.sections[$scope.sections.findIndex(akey=>akey.sec_id===sec_id)].lastCounter = q_index;
				$scope.user_input_arr[$scope.currentSecIndex].current_question = q_index;
				closeNav(true);
				$scope.fix_ng_repeat(sec_id, qid);
				$scope.showHideInstruction(true);
			}
		}
	
		$scope.save_next = function(sec_id, arg, question_id, ans_count, save_on = 0) {
			$scope.optional_question_attempted = true;
			if(!$scope.cheatingAlertStatus) {
				$scope.maximum_allowed_questions = $scope.optional_questions_data[sec_id] ? $scope.optional_questions_data[sec_id] : 0;
				let sec_index = $scope.sections.findIndex(a_key => a_key.sec_id==sec_id);
				$scope.answer_key = "ch_none";
				if (save_on == 1) {
					$scope.answer_key = "ch_none_sl";
				}
				if (document.querySelector('input[name = rdoAnswers]:checked')) {
					$scope.answer_key = document.querySelector('input[name = rdoAnswers]:checked').value;
				}
				else if(document.getElementsByName('checkAnswers[]').length > 0) {
					var checkboxes = document.getElementsByName('checkAnswers[]');
					var ans = "";
					for(var i=0; i<checkboxes.length; i++) {
						if(checkboxes[i].checked) {
							ans += i+',';
						}
					}
					if (ans != '') {
						var lastIndex = ans.lastIndexOf(",");
						ans = ans.substring(0, lastIndex);
						$scope.answer_key = ans;
					}
				}
				else if(document.getElementsByName('numAnswers').length > 0 && document.getElementsByName('numAnswers')[0].value) {
					$scope.answer_key = document.getElementsByName('numAnswers')[0].value;
				}
				else if(document.getElementsByName('nonNumAnswers').length > 0 && document.getElementsByName('nonNumAnswers')[0].value) {
					$scope.answer_key = document.getElementsByName('nonNumAnswers')[0].value;
				}
				if ($scope.test_data['all_que_mandatory'] && $scope.answer_key === "ch_none") {
					$(".all_que_mandatory_section").modal('show');
					return;
				}
				if (save_on == 1) {
					$scope.save_answers(sec_id, question_id, $scope.answer_key, 'MRA');
				}
				else {
					$scope.save_answers(sec_id, question_id, $scope.answer_key, ans_count);
				}
				if (!$scope.optional_question_attempted){
					return;
				}
				if ($scope.show_questions['sec_questions'].length <= arg+1) {
					if (sec_index+1 == $scope.sections.length) {
						if(save_on == 0) {
							$timeout(function () {
								$scope.checkOnSubmitTestConf(2);
							},500);
						}
						else {
							$scope.show_single_question = $scope.show_questions['sec_questions'][0];
							$scope.change_counter('res');
						}
					}
					else {
						let next_sec_id = $scope.sections[sec_index + 1].sec_id;
						if ((!$scope.sec_parent_details.length && !$scope.show_questions.sec_timing) || ($scope.sec_parent_details.length && $scope.sec_id_to_parent_index_mapping[next_sec_id] == $scope.show_current_parent_index)) {
							if ($scope.test_data['all_que_mandatory'] && $scope.test_data.sec_timing) {
								$(".all_que_mandatory_section .modal-body h4").text('You cannot proceed to the next section until the time allotted for this section is completed.')
								$(".all_que_mandatory_section").modal('show');
								return;
							}
							$scope.load_questions(sec_index+1);
							$scope.change_counter('res');
						}
					}
				}
				else {
					$scope.show_single_question = $scope.show_questions['sec_questions'][arg+1];
					var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
					var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === $scope.show_single_question.qid);
					if(index_id == -1) {
						$scope.save_answers(sec_id, $scope.show_single_question.qid, 'ch_none', 4);
					}
					$scope.change_counter('inc');
				}
				// Scroll the section to the top
				$('.MobQs_ins_scroll').animate({scrollTop: 0},'slow');
				$scope.fix_ng_repeat(sec_id, $scope.show_single_question['qid']);
				$scope.sections[$scope.sections.findIndex(akey=>akey.sec_id===sec_id)].lastCounter = arg+2;
			}
		}
	
		$scope.q_prev = function(arg) {
			$scope.show_single_question = $scope.show_questions['sec_questions'][arg-1];
			$scope.change_counter('dec');
			$scope.sections[$scope.sections.findIndex(akey=>akey.sec_id===sec_id)].lastCounter = arg;
		}
	
		$scope.save_answers = function(sec_id, question_id, answer_key, ans_type) {
			$scope.reportOn = false;
			if ($scope.show_single_question.qtmpl == 1 || $scope.show_single_question.qtmpl == 3) {
				$scope.answer_key = answer_key.replace('ch_', '');
			}
			else if ($scope.show_single_question.qtmpl == 2 && answer_key != "ch_none" && answer_key != "ch_none_sl") {
				$scope.answer_key = $scope.answer_key.split(",");	
			}
			else {
				$scope.answer_key = answer_key;
			}
			$scope.temp_ans_arr = [];
			if ($scope.answer_key === "none" || $scope.answer_key === "ch_none" || !$scope.answer_key) {
				var save_data = {'qid': question_id, 'q_state': 0, 'lang_code': $scope.viewLangInt.toString(), 'qtmpl': $scope.show_single_question.qtmpl, 'ques_timer': 0};
				typeAns = 'NA';
			}
			else if ($scope.answer_key === "none_sl" || $scope.answer_key === "ch_none_sl") {
				var save_data = {'qid': question_id, 'q_state': 1, 'lang_code': $scope.viewLangInt.toString(), 'qtmpl': $scope.show_single_question.qtmpl, 'ques_timer': 0};
				typeAns = 'SL';
			}
			else {
				if($scope.show_single_question.qtmpl == 2) {
					$scope.temp_ans_arr = $scope.answer_key;
				}
				else {
					$scope.temp_ans_arr.push($scope.answer_key);
				}
				if (ans_type == 'MRA') {
					var save_data = {'qid': question_id, 'ans_arr': $scope.temp_ans_arr, 'q_state': 1, 'lang_code': $scope.viewLangInt.toString(), 'qtmpl': $scope.show_single_question.qtmpl, 'ques_timer': 0};
					typeAns = 'SLA';
				}
				else {
					var save_data = {'qid': question_id, 'ans_arr': $scope.temp_ans_arr, 'q_state': 0, 'lang_code': $scope.viewLangInt.toString(), 'qtmpl': $scope.show_single_question.qtmpl, 'ques_timer': 0};
					typeAns = 'AT';
				}
			}
	
			var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
			var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === question_id);
			if ( index_id > -1 ) {
				if ($scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr && $scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 1) {
					$scope.user_input_arr[sec_index_id].counterN.counterSLA -= 1;
				}
				else if ($scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr) {
					$scope.user_input_arr[sec_index_id].counterN.counterAT -= 1;
				}
				else {
					if ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 0) {
						$scope.user_input_arr[sec_index_id].counterN.counterNA -= 1;
					}
					else if ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 1) {
						$scope.user_input_arr[sec_index_id].counterN.counterSL -= 1;
					}
				}
				$scope.user_input_arr[sec_index_id].counterN.counterNV += 1;
				$scope.user_input_arr[sec_index_id].sec_data[index_id].qid = save_data.qid;
				$scope.user_input_arr[sec_index_id].sec_data[index_id].q_state = save_data.q_state;
				$scope.user_input_arr[sec_index_id].sec_data[index_id].lang_code = save_data.lang_code;
				if ($scope.user_input_arr[sec_index_id].counterN.counterAT >= $scope.optional_questions_data[sec_id] && answer_key != 'ch_none'){
					$scope.optional_question_attempted = false;
					$scope.optional_question_section_name = $scope.sections[sec_index_id]['sec_name'][$scope.defaultLangINT];
					$(".optional_question_attempted").modal('toggle');
					$scope.clear_response($scope.show_single_question.qtmpl);
					return;
				}
				if(save_data.ans_arr) {
					$scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr = save_data.ans_arr;
				}
				else {
					if('ans_arr' in $scope.user_input_arr[sec_index_id].sec_data[index_id]) {
						delete $scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr;
					}
				}
				if(!$scope.user_input_arr[sec_index_id].sec_data[index_id].ques_timer) {
					$scope.user_input_arr[sec_index_id].sec_data[index_id].ques_timer = 1;
				}
			}
			else {
				$scope.user_input_arr[sec_index_id].sec_data.push(save_data);
			}
			$scope.q_counter(typeAns);
		}
	
		$scope.get_answer = function(sec_id, question_id, answer_id = null) {
			try {
				var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
				var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === question_id);
				if ($scope.show_single_question.qtmpl == 1 || $scope.show_single_question.qtmpl == 3 || $scope.show_single_question.qtmpl == 2) {
					if (index_id > -1) {
						if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
							var answer_keys = $scope.user_input_arr[sec_index_id].sec_data[index_id]['ans_arr'];
							for (var i = 0; i < answer_keys.length; i++) {
								if (answer_keys[i] == answer_id) {
									return true;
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
				else if ($scope.show_single_question.qtmpl == 4 || $scope.show_single_question.qtmpl == 5) {
					if (index_id > -1) {
						if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
							var answer_keys = $scope.user_input_arr[sec_index_id].sec_data[index_id]['ans_arr'];
							if (answer_keys[0]) {
								return answer_keys[0];
							}
							else {
								return "";
							}
						}
						else {
							return "";
						}
					}
					else {
						return "";
					}
				}
			} catch (e) {}
		}
			
		$scope.get_stat_of_question = function(sec_id, qid) {
			try {
				var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
				var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(q_key => q_key.qid === qid);
				var state = "none";
				if (index_id > -1) {
					if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
						if($scope.user_input_arr[sec_index_id].sec_data[index_id]['q_state'] == 0) {
							state = '#57bd72';
						}
						else {
							state = '#eeca38';
						}
					}
					else {
						if ($scope.user_input_arr[sec_index_id].sec_data[index_id]['q_state'] == 0) {
							state = '#da5450';
						}
						else {
							state = '#eeca38';
						}
					}
				}
				else {
					state = 'white';
				}
		
				var return_style = {};
				if (state == '#57bd72' || state == '#da5450') {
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
				if(state == 'white') {
					return_style['border'] = '1px solid #00000082';
					return_style['color'] = 'black';
				}
				if($scope.show_single_question.qid == qid) {
					return_style['border-radius'] = '15px';
				}
				return return_style;
			} catch (e) {}
		}

		$scope.get_SLA_question = function (sec_id, qid) {
			try {
				var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
				var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(q_key => q_key.qid === qid);
				if (index_id > -1) {
					if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr') && $scope.user_input_arr[sec_index_id].sec_data[index_id]['q_state'] == 1) {
						return 'sla';
					}
				}
				return '';
			} catch (e) {
				return '';
			}
		}
	
		$scope.solve_q_later = function(sec_id, arg, question_id, ans_count) {
			$scope.save_next(sec_id, arg, question_id, ans_count, 1);
		}
	
		$scope.clear_response = function(qtpl = null){
			if (qtpl == 1 || qtpl == 3 || qtpl == null) {
				if (document.querySelector('input[name = rdoAnswers]:checked')) {
					var res = document.querySelector('input[name = rdoAnswers]:checked');
					res.checked = false;
				}
			}
			else if (qtpl == 2) {
				if (document.getElementsByName('checkAnswers[]').length > 0) {
					checkboxes = document.getElementsByName('checkAnswers[]');
					for (var i=0; i<checkboxes.length; i++) {
						if(checkboxes[i].checked) {
							checkboxes[i].checked = false;
						}
					}
				}
			}
			else if (qtpl == 4) {
				if(document.getElementsByName('numAnswers').length > 0 && document.getElementsByName('numAnswers')[0].value) {
					document.getElementsByName('numAnswers')[0].value = "";
				}
			}
			else if (qtpl == 5) {
				if(document.getElementsByName('nonNumAnswers').length > 0 && document.getElementsByName('nonNumAnswers')[0].value) {
					document.getElementsByName('nonNumAnswers')[0].value = "";
				}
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
			// If state is 0 means the test is not submitted so we can proceed to submit the test
			if ($scope.s != 0) return;
			$scope.onGoingTestSubmit = true;
			$scope.s = 1;
			$scope.moengageEvent("submit_test");
			if ($scope.test_submit_auto === true) {
				$('#submitTestProgressModal .modal-body p').text("Auto Submitting Test Due To Cheating. Please Wait.")
			}
			angular.element('#submitTestProgressModal').modal('show');

			// Check pause (stored in browser) data
			let [paused_data, final_total_consumed_time] = [localStorage.getItem(localstorage_key), $scope.t_con];
			if (paused_data) {	// If the test is paused
				let backup_data = JSON.parse(paused_data);
				if ($scope.test_data.test_id == backup_data.test_id) {	// If the test_id in localstorage is same as the current test_id, then add the time used by user to the final_total_consumed_time
					final_total_consumed_time = Math.max($scope.t_con, backup_data.used_test_time);
					if (backup_data.used_test_time > $scope.t_con) {	// If the time used by user is less than the time stored in localstorage, then add the difference to the final_total_consumed_time
						final_total_consumed_time += $scope.t_con;
					}
				} else {
					localStorage.removeItem(localstorage_key);
				}
			}

			let data = {
				"test_id": $scope.test_data['test_id'],
				"eg_user": "",
				"test_time": final_total_consumed_time,
				"user_input": $scope.user_input_arr,
				"default_language": $scope.defaultLangINT
			};
			let req = {
				method: 'POST',
				url: '/api/v1/testapp/testsubmit',
				data: angular.toJson(data),
				headers: {
					'Content-Type': 'application/json'
				}
			};
			$http(req).then(function(response) {
				let data = response.data;
				if (response.data.status) {
					data = data.result.data;
					$scope.reviewSecData();
					$scope.testSubmitted = true;
					$scope.rid = data.rid;
					localStorage.removeItem(localstorage_key);
				}
				else {
					$scope.test_submit_error = data.msg;
					$scope.s = 0;
				}
				angular.element('#submitTestProgressModal').modal('hide');
				$scope.onGoingTestSubmit = false;
			},
			function(error) {
				angular.element('#submitTestProgressModal').modal('hide');
				$scope.test_submit_error = "Something went wrong! Please try again!";
				console.log($scope.test_submit_error);
				$scope.onGoingTestSubmit = false;
				$scope.s = 0;
				
			});	
		}
		$scope.proceedToMyTest = function () {
			let path_parts = window.location.pathname.split('/');
			let testId = path_parts[path_parts.length - 1]
			var test_mode_switch = 'render=test_mode';
			fetch(`/api/v2/testapp/testsubmit?test_id=${encodeURIComponent(testId)}`, {
				headers: { 'Content-Type': 'application/json' }
			})
			.then(response => { return response.json(); })
			.then(response => {
				if (response.result && response.result.data.rid) {
					// Check if the user is on a mobile device
					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'test_submitted_proceed_to_report'
						}
						parent.postMessage(msg_parent, "*");
					} else if (typeof Android !== "undefined" && typeof Android.navigateToResultPage === "function") {
						Android.navigateToResultPage(response.result.data.rid);
					}
					$window.location.href = `/my_report/0/${response.result.data.rid}${location.href.includes(test_mode_switch) ? '?' + test_mode_switch : ''}`;
				} else {
					$window.location.href = `static/test_evaluation_progress.html?test=${$scope.test_data['test_id']}&${location.href.includes(test_mode_switch) ? test_mode_switch : ''}`;
				}
				})
				.catch(error => {
				  console.error('Error:', error);
				});
		}
		// Created exit button for test Application and Unhiding header and footer for iframe in iPhone using postMessages
		if($scope.cookie_for_iPhone !== null){
			$scope.exitTestIphone = function () {
				let msg_parent = {
					'if_action': 'test_exit'
				}
				parent.postMessage(msg_parent, "*");
			}
		} else if (typeof Android !== "undefined" && typeof Android.goToBack  === "function") {
			$scope.exitTestIphone = function () {
				Android.goToBack();
			}
		}
		$scope.nis = function(tt) {
			if(tt == 'next') {
				$scope.ins_step = 1;
				set_ins_table_arrow_position();
			}
			else {
				$scope.ins_step = 0;
			}
		}
		$scope.fix_ng_repeat = function (sec_id, question_id) {
			var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
			var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.qid === question_id);
			if(index_id == -1 || ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 0 && !$scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr) || ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 1 && !$scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr)) {
				$scope.clear_response($scope.show_single_question.qtmpl);
			}
			$timeout(() => {
				renderMathMlText();
			}, 0);
		}

		function renderMathMlText() {
			if (Object.keys(MathJax).length > 0) {
				MathJax.typesetPromise();
			}
		}

		$scope.close_error = function () {
			$scope.test_submit_error = "";
		}
		$scope.q_counter = function (ptype) {
			if (ptype=='NA') {
				$scope.user_input_arr[$scope.currentSecIndex].counterN.counterNA += 1;
			}
			else if (ptype=='SL') {
				$scope.user_input_arr[$scope.currentSecIndex].counterN.counterSL += 1;
			}
			else if (ptype=='SLA') {
				$scope.user_input_arr[$scope.currentSecIndex].counterN.counterSLA += 1;
			}
			else if (ptype=='AT') {
				$scope.user_input_arr[$scope.currentSecIndex].counterN.counterAT += 1;
			}
			$scope.user_input_arr[$scope.currentSecIndex].counterN.counterNV -= 1;
		}
		$scope.reviewSecData = function () {
			for (var i = 0; i < $scope.sections.length; i++) {
				if ($scope.sections[i].mx_que_attempt !== undefined) {
					$scope.total_counter['total'] += $scope.sections[i].mx_que_attempt;
				}
				else {
					$scope.total_counter['total'] += ($scope.user_input_arr[i].counterN.counterAT + $scope.user_input_arr[i].counterN.counterNA + $scope.user_input_arr[i].counterN.counterNV + $scope.user_input_arr[i].counterN.counterSL + $scope.user_input_arr[i].counterN.counterSLA);
				}
				$scope.total_counter['attempted'] += $scope.user_input_arr[i].counterN.counterAT;
				$scope.total_counter['not_attempted'] += $scope.user_input_arr[i].counterN.counterNA;
				$scope.total_counter['not_visited'] += $scope.user_input_arr[i].counterN.counterNV;
				$scope.total_counter['solve_later'] += $scope.user_input_arr[i].counterN.counterSL;
				$scope.total_counter['solve_later_answered'] += $scope.user_input_arr[i].counterN.counterSLA;
			}
		}
		$scope.reportQuestion = function (reportType, commentBox) {
			$scope.reportOn = false;
			$scope.reportStatus = false;
			$scope.onGoingReport = true;
			let modifiedComment = `
				<b>Brand Name:</b> ${$('#wl_client_name').text()}
				<br />
			`;
			if (commentBox) {
				modifiedComment += `
				<b>Comment:</b> ${commentBox}
				`;
			}
			var req = {
				method: 'POST',
				url: '/api/v1/testapp/questionerrorreport',
				data: {
					'qid': $scope.show_single_question.qid,
					'test_id': $scope.test_data['test_id'],
					'report_key': reportType,
					'comment': modifiedComment,
					'sec_id': $scope.show_questions.sec_id,
					'sec_name': $scope.show_questions.sec_name[$scope.viewLangInt],
					'q_no': $scope.q_no_count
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
					$scope.toggleReport();
					$scope.reportType='';
					$scope.commentBox='';
					$scope.reportOn=false;
					jQuery(document).ready(function($) {
						$('.Select_report').select2({
						  placeholder: "Select your problem",
						  dropdownParent: $("#mobQS_ReportQuesModal")
					  });
					});
				},1000);
			},
	        function(error) {
	            console.log("Something went wrong! Please try again later!");
	        });
		}
		$scope.nbspToSpace = function(html) {
			return html ? html.replace(/&nbsp;/g, '&nbsp; ') : html;
		}
		$scope.openSlidePopUp = function () {
			$scope.openSide = !$scope.openSide;
		}
		
		// Toogle browser screeen
		$scope.isFullScreen = function () {
			if (typeof Android !== "undefined" && typeof Android.getFullScreenStatus === "function") {
				return Android.getFullScreenStatus() === 'true';
			} else {
				return (document.fullScreenElement && document.fullScreenElement !== null)
					|| document.mozFullScreen
					|| document.webkitIsFullScreen || navigator.userAgent.includes('iPhone');
			}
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
			/*
			Below code can be understood in below way:
				1. As Android opens the code in WebView, therefore its not possible that to exit fullscreen.
				   Therefore we don't want to call "exitFullScreen" in case of Android
				2. Hence the only case which makes sense is that when Android thinks that its not in fullscreen,
				   then we are notifying it to toggle its state to being in fullscreen.
			*/
			if (typeof Android !== "undefined" && typeof Android.toggleFullScreenStatus === "function") {
				if (!$scope.isFullScreen()) {
					Android.toggleFullScreenStatus();
				}
			} else {
				if ($scope.isFullScreen()) {
					exitFullScreen();
				} else {
					requestFullScreen(element || document.documentElement);
				}
			}
		}
		
		// Security Feature
		$scope.findConsoleStatus = function () {
			if($window.outerWidth - $window.innerWidth > 160 || $window.outerHeight - $window.innerHeight > 160) {
				// Skip this for iphone users
				if ($location.host() === 'testseries.moralacademy.in') {
					$scope.consoleOpenStatus = !(navigator.userAgent.includes('iPhone') || navigator.userAgent.includes('iPad'));
				} else {
					$scope.consoleOpenStatus = !navigator.userAgent.includes('iPhone');
				}
			}
			else {
				$scope.consoleOpenStatus = false;
			}
		}
		$window.onblur = function () {
			if($scope.security) {
				$scope.hideFocus = true;
			}
		}
		$window.onfocus = function () {
			if($scope.security) {
				$scope.hideFocus = false;
			}
		}
		$window.onkeydown = function (e) {
			if($scope.security) {
				if(e.key == 'F11' || e.key == 'Escape') {
					e.preventDefault();
					return false;
				}
			}
		}

		$scope.watchCheater = function () {
			if($scope.test_status == 1) {
				var newCheatingInterval = $interval(function () {
					if($scope.s == 1) {
						$interval.cancel(newCheatingInterval);
					}
					else {
						if($scope.security) {
							jQuery(".warning_div_content").show();
							$scope.findConsoleStatus();
							if($scope.isFullScreen()) {
								$scope.exitFullScreen = false;
							}
							else {
								$scope.exitFullScreen = true;
							}
							$scope.cheatingAlert ();
						}
					}
				}, 500);
			}
		}

		$scope.cheatingAlert = function () {
			if($scope.s == 0) {
				if ($scope.consoleOpenStatus || $scope.hideFocus || $scope.exitFullScreen) {
					$scope.cheatingAlertStatus = true;
					
					if ($scope.warningCount == 0) {
						$scope.addWarningTimer();
						$scope.warningCount = 1;
					}
					else {
						if($scope.warning_timer == 0) {
							$scope.test_submit_auto = true;
							$scope.submit_test();
						}
					}
				}
				else {
					$scope.cheatingAlertStatus = false;
				}
			}
		}

		$scope.addWarningTimer = function () {
			var time = 10;
			var setInterval = $interval(function () {
				if(!$scope.cheatingAlertStatus) {
					$interval.cancel(setInterval);
					$scope.showWarningTimer = false;
					$scope.warning_timer = 0;
				}
				else {
					$scope.showWarningTimer = true;
					console.log($scope.showWarningTimer);
					time --;
					$scope.warning_timer = time;
				}
				if(time <= 0) {
					$scope.test_submit_auto = true;
					$scope.submit_test();
					$interval.cancel(setInterval);
				}
			}, 1000);
		}
		var set_ins_table_arrow_position = function () {
			// $timeout(function () {
			// 	// var tableClientHeight = $(".MobQsIns_marks_table")[0].clientHeight;
			// 	// const top_from = 120;
			// 	// if(tableClientHeight > 0) {
			// 	// 	$(".table-arrow").css('top', top_from + (tableClientHeight/2))
			// 	// }
			// 	if($(".MobQsIns_marks_table")[0].clientWidth < $(".MobQsIns_marks_table")[0].scrollWidth) {
			// 		$(".right-MobQs_paddle").css('display', 'block');
			// 	}
			// }, 500);
		}
		$scope.toggleReport = function () {
			$scope.showReport = !$scope.showReport;
		}

		$scope.numeric_keypad_add = function (arg) {
			var prev_value = document.getElementsByName('numAnswers')[0].value;
			if (arg == 'b') {
				document.getElementsByName('numAnswers')[0].value = prev_value.substring(0, prev_value.length - 1);
			}
			else if (arg == '.') {
				document.getElementsByName('numAnswers')[0].value = prev_value + arg;
			}
			else if (arg == '-') {
				document.getElementsByName('numAnswers')[0].value = prev_value + arg;
			}
			else {
				var next_value = prev_value + arg;
				if (!isNaN(Number(next_value))) {
					document.getElementsByName('numAnswers')[0].value = next_value;
				} else if (!isNaN(parseFloat(next_value))){
					document.getElementsByName('numAnswers')[0].value = parseFloat(next_value);
				} else {
					document.getElementsByName('numAnswers')[0].value = '';
				}
			}
		}
		let per_question_timer = function () {	// Timer for each question
			$scope.que_clock_time_update = currentTimeInSeconds();
			let question_timer_interval = $interval(function(){
				if ($scope.s ==1) {
					$interval.cancel(question_timer_interval);
				}
				let index_id = $scope.user_input_arr[$scope.currentSecIndex].sec_data.findIndex(a_key => a_key.qid == $scope.show_single_question.qid)
				let time_add = index_id > -1 ? ($scope.user_input_arr[$scope.currentSecIndex].sec_data[index_id].ques_timer ? $scope.user_input_arr[$scope.currentSecIndex].sec_data[index_id].ques_timer : 0) : 0;
				convert_to_timer(time_add);
				let current_time_in_sec = currentTimeInSeconds();
				$scope.user_input_arr[$scope.currentSecIndex].sec_data[index_id].ques_timer = time_add + (current_time_in_sec - $scope.que_clock_time_update);
				$scope.que_clock_time_update = current_time_in_sec;
			}, 1000);
		}

		// Converts time in seconds to <minutes>:<seconds> and add preceding zeroes
		var convert_to_timer = function(secTime) {
			var hours = Math.floor(secTime/3600);
			var min_left = Math.floor(secTime - (hours*3600));
			var min = Math.floor(min_left/60);
			var sec = Math.floor(min_left - (min*60));
			$scope.questionTimer = $scope.add_zero_front(min) + ':' + $scope.add_zero_front(sec);
		}
		$scope.changeInstructionPage = function (arg) {
			$scope.instructionPage = arg;
		}
		$scope.showHideInstruction = function (arg = null) {
			$scope.insideInstruction = arg != null ? false : !$scope.insideInstruction;
			$timeout(function(){
				$scope.instructionPage = 1;
			}, 100);
			closeNav(true);
			$scope.setTestDefaultTime($scope.viewLang, $scope.test_data['test_time']);
		}
		$scope.checkOptionalSectionChecked = function () {
			if($scope.optionalCats.length > 0) {
				if($scope.checkedCount < $scope.test_data.mn_non_comp) {
					document.getElementById('scrollTableDiv').scrollTop = document.getElementById("optionalSectionDiv").offsetTop - 100;
				}
			}
			$scope.optional_sec_error = true;
		}
		$scope.close_optional_sec_error = function () {
			$scope.optional_sec_error = false;
		}

		$scope.checkProctoringEnabled = function () {
			if ($scope.security) {
				$scope.show_proctoring_alert = true;
			} else {
				$scope.start_test();
				$scope.toggleFullScreen();
			}
		}
		$scope.close_proctoring_alert = function () {
			$scope.show_proctoring_alert = false;
			$scope.start_test();
			$scope.toggleFullScreen();
		}

		// Fetch all languages
		var fetchLangData = function () {
			$http({method:'GET',url:'/static/json/l5_instruction_lang_data.json', headers:{'Cache-Control': 'no-cache'}}).then(function(response) {
				$scope.all_lang_instructions = response.data;
			});
		}

		// Enable test secuirity mechanism
		function checkAndSettingUpTestSecurityMechanism() {
            let req = {method:"GET", url:"/api/v1/generic_handler?action=get_website_features_status", headers:{'Content-Type':'application/json'}};

            $http(req).then(function (response) {
                if (response.data.result.data.ft_test_security_mechanisms) {
					$scope.security = true;
				}
			});
		}
		
		// Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/test_app_'+lang_code+'.json'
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
		
		// Convert datetime object to seconds
		function currentTimeInSeconds() {
			return Date.now() / 1000;
		}
		
		// Converts time in seconds to <hours>:<minutes>:<seconds> format
		function updateDisplayTime(time_in_sec) {
			if (time_in_sec < 0) return;
			let hours = Math.floor(time_in_sec/3600);
			let min_left = Math.floor(time_in_sec - (hours*3600));
			let min = Math.floor(min_left/60);
			let sec = Math.floor(min_left - (min*60));
			$scope.display_time = $scope.add_zero_front(hours) + ":" + $scope.add_zero_front(min) + ":" + $scope.add_zero_front(sec);
		}

		$scope.moengageEvent = function(event_name) {
			if (Object.keys(parent_data).length < 1) {
				$http({method:'GET',url:'/api/v1/get_parent_data?level_id='+location.pathname.split('/')[2], headers:{'Cache-Control': 'no-cache'}}).then(function(response) {
					parent_data = response.data.result.data;
					Moengage.track_event(event_name, {
						"Name": $scope.test_name,
						"Parent_L2": parent_data.l2_name,
						"Parent_L2_value": parent_data.l2_id,
						"Parent_L1_name": parent_data.l1_name,
						"Parent_L0_name": parent_data.l0_name,
					});
				});
			}
			else {
				Moengage.track_event(event_name, {
					"Name": $scope.test_name,
					"Parent_L2": parent_data.l2_name,
					"Parent_L2_value": parent_data.l2_id,
					"Parent_L1_name": parent_data.l1_name,
					"Parent_L0_name": parent_data.l0_name,
				});
			}
		}
	}]);
})(angular);