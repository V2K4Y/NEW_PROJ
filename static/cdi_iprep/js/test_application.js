(function() {

	var QuestionPaper = angular.module('QuestionPaperApp', ['ngAnimate']);
	
	QuestionPaper.config(['$locationProvider',function($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);
	
	QuestionPaper.run(['$rootScope', '$sce', function($rootScope, $sce) {
		$rootScope.toTrustedHTML = function(html) {
			return $sce.trustAsHtml(html);
		};
	
		$rootScope.min_converter = function(sec_) {
			var min = Math.floor(sec_/60);
			var sec = Math.floor(sec_ - (min*60));
			return min + " Min " + ((sec>0) ? sec + " Sec": "");
		};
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
					   iFrameHeight = '400px';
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
		}}]);
	
	QuestionPaper.controller('QuestionPaperCtrl', ['$scope', '$interval', '$http', '$timeout', '$window', '$document', '$location', function($scope, $interval, $http, $timeout, $window, $document, $location){
	
		$scope.test_data = [];
		$scope.user_input_arr = [];
		$scope.temp_ans_arr2 = [];
		$scope.q_no_count = 1;
		$scope.ans_Id = "";
		$scope.t_con = $scope.test_status = $scope.s = $scope.ins_step = 0;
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
		$scope.onGoingReport = false;
		$scope.section_timer_flag = false;
		$scope.test_mode = false;
		$scope.security = false;
		$scope.CloseNav = true;
		//Security Variables
		$scope.consoleOpenStatus = false;
		$scope.hideFocus = false;
		$scope.exitFullScreen = false;
		$scope.cheatingAlertStatus = false;
		$scope.warning_timer = 10;
		$scope.warningCount = 0;
		$scope.showWarningTimer = false;
		$scope.onGoingTestSubmit = false;
		$scope.specialHost = false;
		$scope.currentSecIndex = 0;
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
		$scope.test_time_default = 0;
		$scope.all_lang_instructions = {}; //Instructions in all Language
		$scope.custom_features = {};
		$scope.nonEmptySectionIndexExceptFirst = 0;
		$scope.vernacularStaticTextContent = null;
		$scope.current_question_index = 0;
		$scope.showPauseButton = true;
		$scope.availablePausedTest = false;
		$scope.isShowRed = false;
		$scope.remaining_test_time = 0;
		$scope.original_test_time = 0;
		let localstorage_key = 'test_backup';

		angular.forEach($scope.items, function(item) {
			if (item.checked === true) {
				$scope.checkedCount++;
				$scope.checkedItems.push(item.id);
			}
		});
		
		// Hiding report button for clients 
		let hide_report_portals = ['cevtest.com', 'passkarlo.com']
		$scope.hideReportButton = hide_report_portals.includes(location.host) ? true : false;


		var fetchLang = function () {
			$http({method:'GET',url:'/static/json/languages_map.json'}).then(function(response) {
				$scope.allLang = Object.values(response.data);
			});
		}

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
		}

		$scope.closeSideNavBar = function(){
			document.getElementById('mySidenav').style.width = '0px';
			document.getElementById('main').style.cssText = "position: relative; left: 18px; width: 100%; top: -47px";
			document.getElementById('NwQs_footer').style.cssText = "left: 0px; width: 100%"; 
			document.getElementById('savennxt').style.cssText = "left: 86% !important; font-family: inter; font-size: 20px; font-weight: 500;"
			$scope.CloseNav = false;
		}

		$scope.openSideNavBar = function(){
			document.getElementById('mySidenav').style.width = '300px';
			$scope.CloseNav = true;
			document.getElementById('savennxt').style.cssText = "left: 64% !important; font-family: inter; font-size: 20px; font-weight: 500;"
			document.getElementById('main').style.cssText = "position: relative; left: 300px;";
			document.getElementById('NwQs_footer').style.cssText = "left: 300px; width: 100%"; 

		}

		$scope.changeLangINS = function (arg) {
			$scope.viewLangINS = arg;
		}
		
		$scope.load = function () {
			getVernacularTextContent(getLanguageCode())
			if($location.host() == 'recruitment.edugorilla.com') {
				$scope.specialHost = true;
				$scope.security = true;
			}
			if ($location.search().render == 'test_mode') {
				$scope.test_mode = true;
			}
			fetchLang();
			$scope.get_user_details("GET", "/api/v1/mytests/profilecard");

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
		function background_timer () {
			var test_time = $scope.test_data['test_time'];
			var background_interval_count = $interval(function() {
				if (test_time <= 0 || $scope.s == 1) {
					$interval.cancel(background_interval_count);
				}
				test_time --;
				$scope.remaining_test_time = test_time;
				consume_time = $scope.test_data['test_time'] - test_time - $scope.sections.length;
				$scope.t_con = consume_time < 0 ? 0 : consume_time;
			}, 1000);
		}
		function sec_time_clock (getTime) {
			var test_time = getTime;
			$interval.cancel($scope.interval_count);
			$scope.interval_count = $interval(function() {
				if (test_time <= 0 || $scope.s == 1) {
					if($scope.s == 1) {
						$interval.cancel($scope.interval_count);	
					}
					else {
						$interval.cancel($scope.interval_count);
						var sectionIndex = $scope.sections.findIndex(a_key => a_key.sec_id==$scope.show_questions.sec_id);	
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
				var hours = Math.floor(test_time/3600);
				var min_left = Math.floor(test_time - (hours*3600));
				var min = Math.floor(min_left/60);
				var sec = Math.floor(min_left - (min*60));
				test_time --;
				$scope.user_input_arr[$scope.currentSecIndex].remaining_sec_time = test_time;;
				$scope.display_time = $scope.add_zero_front(hours) + ":" + $scope.add_zero_front(min) + ":" + $scope.add_zero_front(sec);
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
						// for compulsory and optional sections
						$scope.user_input_arr = [];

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
					}
					else {
						$scope.current_question_index = $scope.user_input_arr[$scope.nonEmptySectionIndexExceptFirst].current_question - 1;
					}
					
					$scope.show_questions = $scope.sections[$scope.nonEmptySectionIndexExceptFirst];
					$scope.show_single_question = $scope.show_questions['sec_questions'][$scope.current_question_index];
					
					if(!$scope.availablePausedTest) {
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
					if (!$scope.test_data.sec_timing || $scope.test_mode) {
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
							if(min < 5){
								$scope.isShowRed = true;
							}
							else{
								$scope.isShowRed = false;
							}
							test_time --;
							$scope.remaining_test_time = test_time;
							$scope.t_con = $scope.test_data['test_time'] - test_time;
							$scope.display_time = $scope.add_zero_front(hours) + ":" + $scope.add_zero_front(min) + ":" + $scope.add_zero_front(sec);
						}, 1000);
					}
					else {
						let test_time = 0;
						if($scope.availablePausedTest) {
							test_time = $scope.user_input_arr[$scope.currentSecIndex].remaining_sec_time;
						}
						else {
							test_time = $scope.show_questions.sec_time;
						}
						sec_time_clock(test_time);
						background_timer();
					}
					ckeckRightButton();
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
						placeholder: "Type of Error",
						dropdownParent: $("#ReportQuesModal")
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
                if (response.data.status) {
                    $scope.user_data = response.data.result.data;
					alert(response.data.result.data, "__________________")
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
		var enLangChange = function (arg, arr) {
			var a = $scope.allLang[arg - 1].lang_code;
			var	b = $scope.allLang[arg - 1].fullname;
			return arr ? [a, b] : a;
		}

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
					shuffle(json_data);
					$scope.test_name = json_data[0]['test_name'];
					$scope.test_data['test_id'] = json_data[0]['test_id'];
					$scope.test_data['test_time'] = json_data[0]['test_time'];
					$scope.original_test_time = json_data[0]['test_time'];
					$scope.test_data['sec_details'] = json_data[0]['sec_details'];
					$scope.hasOptionalSection = json_data[0]['optional_sec'];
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

					if (json_data[4]) {
						$scope.availablePausedTest = true;
						$scope.test_data['test_time'] = ($scope.test_data['test_time'] - json_data[4].used_test_time);
						let user_input = json_data[4].user_input;
						$scope.user_input_arr = user_input.ans;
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
					}

					$scope.sections = $scope.test_data['sec_details'];
					$scope.test_time_default = $scope.min_converter($scope.test_data['test_time']); // For NaN Removal
					for(var i = 0; i < json_data[2].length; i++) {
						$scope.totalLang.push(enLangChange(json_data[2][i], true));
					}
					$scope.viewLangInt = json_data[2][0];
					$scope.viewLang = enLangChange($scope.viewLangInt, false);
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
					Moengage.add_user_attribute("last_viewed_test_name", $scope.test_name)
					if($scope.availablePausedTest) {
						$scope.start_test();
					}
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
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
							'ans': $scope.user_input_arr
						}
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
	
		//loading questions
		$scope.load_questions = function (arg) {
			if ((!$scope.section_timer_flag && !$scope.show_questions.sec_time) || ($scope.section_timer_flag && $scope.show_questions.sec_time) || ($scope.section_timer_flag && !$scope.show_questions.sec_time)) {
				if(!$scope.cheatingAlertStatus) {
					$scope.show_questions = $scope.sections[arg];
					$scope.currentSecIndex = arg;
					$scope.show_single_question = $scope.show_questions['sec_questions'][0];
					if ($scope.sections[arg].lastCounter == 1 || $scope.sections[arg].sec_questions.length < $scope.sections[arg].lastCounter) {
						$scope.change_counter('res');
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

			let quesIndex = q_index;
			if($scope.user_input_arr[0].sec_data.length > q_index){

			let count = $scope.user_input_arr[0].sec_data[quesIndex -1].ans_arr == undefined ? 
			-1 : $scope.user_input_arr[0].sec_data[quesIndex -1].ans_arr[0];
			
			var ans =''
			if(count >= 0 ){
			ans = 'ch_'+ count; 
				let bgColor = document.getElementById(ans);
				bgColor.style.backgroundColor = "#F3F9FF";
				bgColor.style.border = "1px solid #0077FF";
			}

			var length = $scope.user_input_arr[0].sec_data.length;
			for(var i = 0; i< 4 ; i++){
				if(ans != 'ch_'+ i ){
					let otherLiStyles = 'ch_'+ i; 
					let bgColor2 = document.getElementById(otherLiStyles);
					bgColor2.style.backgroundColor = "white";
					bgColor2.style.border = "1px solid #DEDEDE";
				}
			}
		}
		else {
			for(var i = 0; i< 4 ; i++){
					let nextQus = 'ch_'+ i; 
					let bgColor3 = document.getElementById(nextQus);
					bgColor3.style.backgroundColor = "white";
					bgColor3.style.border = "1px solid #DEDEDE";
				}
			}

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
				$scope.fix_ng_repeat(sec_id, qid);
				$scope.showHideInstruction(true);
				$timeout(function() {
					$scope.autoResizeTextArea();
				}, 200);
			}
		}
	
		$scope.save_next = function(sec_id, arg, question_id, ans_count, save_on = 0) {
		
			if(!$scope.cheatingAlertStatus) {
				$scope.answer_key = "ch_none";
				if (save_on == 1) {
					$scope.answer_key = "ch_none_sl";
				}
				if (document.querySelector('input[name = rdoAnswers]:checked')) {
					$scope.answer_key = document.querySelector('input[name = rdoAnswers]:checked').value;
					$scope.selectNextOption($scope.answer_key)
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
				if (save_on == 1) {
					$scope.save_answers(sec_id, question_id, $scope.answer_key, 'MRA');
				}
				else {
					$scope.save_answers(sec_id, question_id, $scope.answer_key, ans_count);
				}
				if ($scope.show_questions['sec_questions'].length <= arg+1) {
					var secIndex = $scope.sections.findIndex(a_key => a_key.sec_id==sec_id);
					if (secIndex+1 == $scope.sections.length) {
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
						if(!$scope.show_questions.sec_timing) {
							$scope.load_questions(secIndex+1);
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
				$scope.fix_ng_repeat(sec_id, $scope.show_single_question['qid']);
				$scope.sections[$scope.sections.findIndex(akey=>akey.sec_id===sec_id)].lastCounter = arg+2;
				$timeout(function() {
					$scope.autoResizeTextArea();
				}, 200);
			}
		}
	
		$scope.q_prev = function(arg) {


			var ans = 'ch_';
			var count = $scope.user_input_arr[0].sec_data[arg -1].ans_arr == undefined ? 
			-1 : $scope.user_input_arr[0].sec_data[arg -1].ans_arr[0];

			var ansid = '';
			if(count >= 0 ){
			ansid = ans+count; 
				let bgColor = document.getElementById(ansid);
				bgColor.style.backgroundColor = "#F3F9FF";
				bgColor.style.border = "1px solid #0077FF";
			}

			for(var i = 0; i< 4 ; i++){
				if(ansid != 'ch_'+ i ){
					let otherLiStyles = 'ch_'+ i; 
					let bgColor2 = document.getElementById(otherLiStyles);
					bgColor2.style.backgroundColor = "white";
					bgColor2.style.border = "1px solid #DEDEDE";
				}
			}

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
					$scope.temp_ans_arr2.push($scope.answer_key);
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

			var arg = answer_key.replaceAll('ch_', '')
			if($scope.user_input_arr[0].sec_data.length > arg){
			var ans = 'ch_';
			var id = parseInt(arg); 
			if($scope.user_input_arr[0].sec_data[id + 1] != undefined){
			var count = $scope.user_input_arr[0].sec_data[id + 1].ans_arr == undefined ? 
			-1 : $scope.user_input_arr[0].sec_data[id + 1].ans_arr[0];
			}
			
			var ansid = '';
			if(count >= 0 ){
			ansid = ans+count; 
				let bgColor = document.getElementById(ansid);
				bgColor.style.backgroundColor = "#F3F9FF";
				bgColor.style.border = "1px solid #0077FF";
			}

			for(var i = 0; i< 4 ; i++){
				if(ansid != 'ch_'+ i ){
					let otherLiStyles = 'ch_'+ i; 
					let bgColor2 = document.getElementById(otherLiStyles);
					bgColor2.style.backgroundColor = "white";
					bgColor2.style.border = "1px solid #DEDEDE";
				}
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
					}					
					
					return false;
				}
				else if ($scope.show_single_question.qtmpl == 4 || $scope.show_single_question.qtmpl == 5) {
					if (index_id > -1) {
						if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
							var answer_keys = $scope.user_input_arr[sec_index_id].sec_data[index_id]['ans_arr'];
							if (answer_keys[0]) {
								return answer_keys[0];
							}
						}
					}
					return "";
				}

				
			} catch (e) {}
		}

		$scope.selectNextOption = function(id){
			var bgColor = document.getElementById(id);
				bgColor.style.backgroundColor = "white";
				bgColor.style.border = "1px solid #DEDEDE";
		}

		$scope.selectOption = function(id){
			debugger;
			var bgColor = document.getElementById(id.currentTarget.id);
			bgColor.style.backgroundColor = "#F3F9FF";
			bgColor.style.border = "1px solid #0077FF";

			if($scope.ans_Id != ""){
				if($scope.ans_Id != id.currentTarget.id){
				var bgColor = document.getElementById($scope.ans_Id);
				bgColor.style.backgroundColor = "#d2e6fa";
				bgColor.style.border = "1px solid #DEDEDE";
				$scope.ans_Id = id.currentTarget.id;
				}
					
			}
			else{
				$scope.ans_Id = id.currentTarget.id;
			}
		}
	
		
		$scope.get_stat_of_question = function(sec_id, qid) {
			try {
				var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_id === sec_id);
				var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(q_key => q_key.qid === qid);
				var state = "none";
				if (index_id > -1) {
					if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
						if($scope.user_input_arr[sec_index_id].sec_data[index_id]['q_state'] == 0) {
							state = '#ECF5FF';
						}
						else {
							state = '#F3F3F3';
						}
					}
					else {
						if ($scope.user_input_arr[sec_index_id].sec_data[index_id]['q_state'] == 0) {
							state = '#FFE4E4'; // not answered
						}
						else {
							state = '#FFF8DF'; // marked
						}
					}
				}
				else {
					state = '#F3F3F3'; // not visited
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

				if(state == '#F3F3F3') {
					return_style['border'] = '1px solid #C9C9C9';
					return_style['border-radius'] = '4px';
					return_style['color'] = 'F3F3F3';

				}
				if(state == '#ECF5FF'){
					return_style['border'] = '1px solid #0077FF';
					return_style['border-radius'] = '4px';
				}
				if(state == '#FFE4E4'){
					return_style['border'] = '1px solid #FF6F6F';
					return_style['border-radius'] = '4px';
				}
				if(state == '#FFF8DF'){
					return_style['border'] = '1px solid #FFF8DF';
					return_style['border-radius'] = '4px';
				}
				if(state == '#FFF8DF'){
					return_style['border'] = '1px solid #FDC500';
					return_style['border-radius'] = '4px';
				}

				if($scope.show_single_question.qid == qid) {
					// return_style['border-radius'] = '15px';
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
			var r = $window.confirm("Are you sure to submit?");
			if (r == true) {
            	$scope.submit_test();
			}
		}
		$scope.checkOnSubmitTestConf = function(arg) {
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
			$scope.moengageEvent("submit_test");
			angular.element('#submitTestProgressModal').modal('show');
			$scope.onGoingTestSubmit = true;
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
					$scope.onGoingTestSubmit = false;
					var data = response.data;
					if (response.data.status) {
						data = data.result.data;
						$scope.s = 1;
						$scope.reviewSecData();
						$scope.testSubmitted = true;
						$scope.rid = data.rid;
						localStorage.removeItem(localstorage_key);
					}
					else {
						$scope.test_submit_error = data.msg;
					}
					angular.element('#submitTestProgressModal').modal('hide');
				},
	            function(error) {
					angular.element('#submitTestProgressModal').modal('hide');
	            	$scope.test_submit_error = "Something went wrong! Please try again!";
	                console.log("Something went wrong! Please try again later!");
	            });	
			}
		}
		$scope.proceedToMyTest = function () {
			var test_mode_switch = 'render=test_mode';
			// Under test mode, transfer to report page directly with the query string, so that shuffle.js will not affect the question order
			$window.location.href = `/my_report/0/${$scope.rid}${location.href.includes(test_mode_switch) ? '?' + test_mode_switch : ''}`;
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
			if(index_id == -1 || ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 0 && !$scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr) || ($scope.user_input_arr[sec_index_id].sec_data[index_id].q_state == 1 && !$scope.user_input_arr[sec_index_id].sec_data[index_id].ans_arr)) {
				$scope.clear_response($scope.show_single_question.qtmpl);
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
				$scope.total_counter['total'] += ($scope.user_input_arr[i].counterN.counterAT + $scope.user_input_arr[i].counterN.counterNA + $scope.user_input_arr[i].counterN.counterNV + $scope.user_input_arr[i].counterN.counterSL + $scope.user_input_arr[i].counterN.counterSLA);
				$scope.total_counter['attempted'] += $scope.user_input_arr[i].counterN.counterAT;
				$scope.total_counter['not_attempted'] += $scope.user_input_arr[i].counterN.counterNA;
				$scope.total_counter['not_visited'] += $scope.user_input_arr[i].counterN.counterNV;
				$scope.total_counter['solve_later'] += $scope.user_input_arr[i].counterN.counterSL;
				$scope.total_counter['solve_later_answered'] += $scope.user_input_arr[i].counterN.counterSLA;
			}
		}
		$scope.reportQuestion = function (reportType, commentBox) {
			$scope.onGoingReport = true;
			$scope.reportOn = false;
			$scope.reportStatus = false;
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
		$scope.nbspToSpace = function(html) {
			return html ? html.replace(/&nbsp;/g, '&nbsp; ') : '';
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

		// Security Feature
		$scope.findConsoleStatus = function () {
			if($window.outerWidth - $window.innerWidth > 160 || $window.outerHeight - $window.innerHeight > 160) {
				$scope.consoleOpenStatus = true;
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
			if($scope.s == 0 && !$scope.onGoingTestSubmit) {
				if ($scope.consoleOpenStatus || $scope.hideFocus || $scope.exitFullScreen) {
					$scope.cheatingAlertStatus = true;
					
					if ($scope.warningCount == 0) {
						$scope.addWarningTimer();
						$scope.warningCount = 1;
					}
					else {
						if($scope.warning_timer == 0) {
							$scope.submit_test();
							// console.log(1);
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
					$scope.submit_test();
					$interval.cancel(setInterval);
				}
			}, 1000);
		}

		var ckeckRightButton = function () {
			$timeout(function(){
				if($(".NwQs_ExamName_scroll")[0].clientWidth < $(".NwQs_ExamName_scroll")[0].scrollWidth) {
					$(".right-NwQs_paddle").css('display', 'block');
				}
			}, 500);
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
					document.getElementsByName('numAnswers')[0].value = arg;
				}
			}
		}
		var per_question_timer = function() {
			var question_timer_interval = $interval(function(){
				if ($scope.s ==1) {
					$interval.cancel(question_timer_interval);
				}
				var index_id = $scope.user_input_arr[$scope.currentSecIndex].sec_data.findIndex(a_key => a_key.qid == $scope.show_single_question.qid)
				var time_add = index_id > -1 ? ($scope.user_input_arr[$scope.currentSecIndex].sec_data[index_id].ques_timer ? $scope.user_input_arr[$scope.currentSecIndex].sec_data[index_id].ques_timer : 0) : 0;
				convert_to_timer(time_add);
				time_add ++;
				$scope.user_input_arr[$scope.currentSecIndex].sec_data[index_id].ques_timer = time_add;
			}, 1000);
		}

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
			}, 500);
		}
		$scope.checkOptionalSectionChecked = function () {
			if($scope.optionalCats.length > 0) {
				if($scope.checkedCount < $scope.test_data.mn_non_comp) {
					document.getElementById('scrollTableDiv').scrollTop = document.getElementById("optionalSectionDiv").offsetTop - 150;
					$scope.optional_sec_error = true;
				}
			}
		}
		$scope.close_optional_sec_error = function () {
			$scope.optional_sec_error = false;
		}


		// Function to fetch Language Data JSON file
		var fetchLangData = function () {
			$http({method:'GET',url:'/static/json/l5_instruction_lang_data.json', headers:{'Cache-Control': 'no-cache'}}).then(function(response) {
				$scope.all_lang_instructions = response.data;
			});
		}

		$scope.autoResizeTextArea = function () {
			angular.element("textarea").css('height', angular.element("textarea")[0].scrollHeight - 15);
			angular.element("textarea").css('height', angular.element("textarea")[0].scrollHeight + 15);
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

		$scope.historyFallback = function (){
			window.history.back()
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