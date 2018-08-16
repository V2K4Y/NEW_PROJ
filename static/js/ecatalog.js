var examapp = angular.module('ExamApp', []);

examapp.controller('ExamCtrl', ['$scope', '$sce', '$interval', '$http', '$timeout', function($scope, $sce, $interval, $http, $timeout){

	$scope.user_input_arr = [];
	$scope.test_data = [];
	$scope.q_no_count = 1;
	$scope.s = 0;
	
	$scope.test_summ = [{"id":1, "name":"test1"}];
	var req = {
		method: 'GET',
		url: 'http://localhost:8081/api/v1/get_answer',
		data: angular.toJson($scope.test_summ),
		headers: {
			'Content-Type': 'application/json'
		}
	}
	$http(req).then(function(result){
		if (result.status == 200) {
			var data = JSON.stringify(result.data);
			var json_data = JSON.parse(data);
			$scope.test_data['test_time'] = json_data[0]['test_time'];
			$scope.test_data['sec_details'] = json_data[0]['sec_details'];
			$scope.sections = $scope.test_data['sec_details'];
			$scope.show_questions = $scope.sections[0];
			$scope.show_single_question = $scope.show_questions['sec_questions'][0];

			for (var i = 0; i < $scope.sections.length; i++) {
				$scope.user_input_arr.push({
					'sec_name': $scope.sections[i].sec_name,
					'sec_data': []
				});
			}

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
				$scope.display_time = $scope.add_zero_front(hours) + ":" + $scope.add_zero_front(min) + ":" + $scope.add_zero_front(sec);
			}, 1000);
		}
    });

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
		$scope.change_counter('res');
	}

    $scope.show_pin_q = function(q_id) {
		$scope.show_single_question = $scope.show_questions['sec_questions'][q_id-1];
		$scope.q_no_count = q_id;
	}

	$scope.save_next = function(sec_name, arg, question_id, ans_count, save_on = 0) {
		$scope.answer_key = "ch_none";
		if (save_on == 1) {
			$scope.answer_key = "ch_none_sl";
		}
		if (document.querySelector('input[name = rdoAnswers]:checked') && save_on == 0) {
			$scope.answer_key = document.querySelector('input[name = rdoAnswers]:checked').value;
		}
		$scope.save_answers(sec_name, question_id, $scope.answer_key, ans_count);

		if ($scope.show_questions['sec_questions'].length <= arg+1) {
			$scope.show_single_question = $scope.show_questions['sec_questions'][0];
			$scope.change_counter('res');
		}
		else {
			$scope.show_single_question = $scope.show_questions['sec_questions'][arg+1];
			$scope.change_counter('inc');
		}
	}

	$scope.q_prev = function(arg) {
		$scope.show_single_question = $scope.show_questions['sec_questions'][arg-1];
		$scope.change_counter('dec');
	}

	$scope.save_answers = function(sec_name, question_id, answer_key, ans_count) {
		$scope.answer_key = answer_key.replace('ch_', '');
		$scope.temp_ans_arr = [];
		if ($scope.answer_key === "none") {
			var save_data = {'q_id': question_id, 'q_state': 0};
		}
		else if ($scope.answer_key === "none_sl") {
			var save_data = {'q_id': question_id, 'q_state': 1};
		}
		else {
			$scope.temp_ans_arr.push($scope.answer_key);
			var save_data = {'q_id': question_id, 'ans_arr': $scope.temp_ans_arr, 'q_state': 0};
		}

		var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_name === sec_name);
		var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.q_id === question_id);
		if ( index_id > -1 ) {
			$scope.user_input_arr[sec_index_id].sec_data[index_id] = save_data;
		}
		else {
			$scope.user_input_arr[sec_index_id].sec_data.push(save_data);
		}
	}

	$scope.get_answer = function(sec_name, question_id, answer_id) {
		var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_name === sec_name);
		var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(a_key => a_key.q_id === question_id);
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

	
	$scope.get_stat_of_question = function(sec_name, q_id) {
		var sec_index_id = $scope.user_input_arr.findIndex(a_key => a_key.sec_name === sec_name);
		var index_id = $scope.user_input_arr[sec_index_id].sec_data.findIndex(q_key => q_key.q_id === q_id);
		var state = "none";
		if (index_id > -1) {
			if ($scope.user_input_arr[sec_index_id].sec_data[index_id].hasOwnProperty('ans_arr')) {
				state = 'green';
			}
			else {
				if ($scope.user_input_arr[sec_index_id].sec_data[index_id]['q_state'] == 0) {
					state = 'red';
				}
				else {
					state = 'yellow';
				}
			}
		}
		else {
			state = 'white';
		}

		var return_style = {};
		if (state == 'green' || state == 'red') {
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

	$scope.solve_q_later = function(sec_name, arg, question_id, ans_count) {
		$scope.save_next(sec_name, arg, question_id, ans_count, 1);
	}

	$scope.clear_response = function(){
		if (document.querySelector('input[name = rdoAnswers]:checked')) {
			var res = document.querySelector('input[name = rdoAnswers]:checked');
			res.checked = false;
		}
	}

	//submit test
	$scope.submit_test = function() {
		console.log($scope.user_input_arr);
		if ($scope.s == 0) {
			var req = {
				method: 'POST',
				url: 'http://localhost:8081/api/v1/save_answer',
				data: angular.toJson($scope.user_input_arr),
				headers: {
					'Content-Type': 'application/json'
				}
			}
			$http(req).then(
				function(response) {
					console.log(response);
				}, 
				function(response){
					console.log(response);	
				}
			);	
		}
		$scope.s = 1;
	}

	$scope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}
}]);


var testdetailsapp = angular.module('TestDetailsApp', []);

testdetailsapp.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', '$window', function($scope, $sce, $http, $window){

	$scope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}

	$scope.min_converter = function(sec_) {
		var min = Math.floor(sec_/60);
		var sec = Math.floor(sec_ - (min*60));
		return min + " Min " + ((sec>0) ? sec + " Sec": "");
	}

	$scope.all_test = {};
	$scope.sub_data = [];
	$scope.moreValue = false;
	$scope.show_all_data =function() {
		$scope.moreValue = true;
	}

	$window.onload = function() {
		$scope.get_test_details("GET", "http://localhost:8081/get_data_r", "all");
	}

	$scope.get_test_details = function(req_method, req_url, subject_name) {
		var req = {
			method: req_method,
			url: req_url,
			headers: {
				'Content-Type': 'application/json'
			}
		};
		$http(req).then(function(result){
			if (result.status == 200) {
				var data = JSON.stringify(result.data);
				var data = JSON.parse(data);
				if (subject_name == "all") {
					$scope.all_test = data;
					$scope.sub_data = $scope.all_test.L3[0];
				}
				else {
					var index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === subject_name);
					$scope.all_test.L3[index_id].L4 = data;
					$scope.sub_data = $scope.all_test.L3[index_id];
				}
			}
		});
	}

	$scope.load_another_data = function(sub_name, next_url) {
		$scope.moreValue = false;
		var index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === sub_name);
		if ($scope.all_test.L3[index_id].L4.length > 0) {
			$scope.sub_data = $scope.all_test.L3[index_id];
		}
		else {
			$scope.get_test_details("GET", next_url, sub_name);
		}
	}
}]);


var reportapp = angular.module('reportApp', []);

reportapp.controller('reportCtrl', ['$scope', '$sce', '$http', '$window', function($scope, $sce, $http, $window){
	$scope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}

	$scope.min_converter = function(sec_) {
		var min = Math.floor(sec_/60);
		var sec = Math.floor(sec_ - (min*60));
		return min + " Min " + ((sec>0) ? sec + " Sec": "");
	}

	$scope.reviewed = true;
	$scope.report_data = {};
	$scope.your_data = [];
	$scope.topper_data = [];
	var a = b = c = d = e = f = g = h = hh = hhh = 0;
	$scope.comparison_data = {};
	$scope.active_class = "Overall";

	$window.onload = function() {
		$scope.get_test_details("GET", "http://localhost:8081/get_report");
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
			if (result.status == 200) {
				$scope.report_data = JSON.parse(JSON.stringify(result.data));
				for (var i = 0; i < $scope.report_data.scorecard.length; i++) {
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

					$scope.your_data[$scope.report_data.scorecard[i][0]] = {"your_score":$scope.report_data.scorecard[i][1],"total_score":$scope.report_data.scorecard[i][2],"accuracy":($scope.report_data.scorecard[i][5]*100)/$scope.report_data.scorecard[i][4],"correct":$scope.report_data.scorecard[i][5],"incorrect":$scope.report_data.scorecard[i][4] - $scope.report_data.scorecard[i][5]};
					$scope.topper_data[$scope.report_data.comparison.topper[i][0]] = {"score":$scope.report_data.comparison.topper[i][1],"total_score":$scope.report_data.comparison.topper[i][2],"accuracy":($scope.report_data.comparison.topper[i][5]*100)/$scope.report_data.comparison.topper[i][4],"correct":$scope.report_data.comparison.topper[i][5],"incorrect":$scope.report_data.comparison.topper[i][4] - $scope.report_data.comparison.topper[i][5]};
				}
				$scope.your_data['Overall'] = {"your_score":a,"total_score":b,"total_questions":c,"attempted":d,"correct":e,"not_visited":f,"percentile":$scope.report_data.overall_performance.ptile,"percentage":((a * 100)/b),"incorrect":d - e,"not_attempted":c - d - f,"avg_time":$scope.min_converter($scope.report_data.overall_performance.total_time/d),"accuracy":(e*100)/d};
				$scope.topper_data['Overall'] = {"score":g,"total_score":hhh,"attempted":h,"correct":hh,"accuracy":(hh*100)/h,"incorrect":h - hh};

				$scope.comparison_data = {"you":$scope.your_data['Overall'],"topper":$scope.topper_data['Overall']};
			}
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

	$scope.send_review_data = function (data) {
		console.log(data);
		$scope.reviewed = false;
	}
}]);

reportapp.filter("ucwords", function () {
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