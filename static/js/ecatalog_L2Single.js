(function () {

TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', '$window', '$anchorScroll', '$location', '$rootScope', function($scope, $sce, $http, $window, $anchorScroll, $location, $rootScope){

	$scope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}

	$scope.goToUnlock = function () {
		$location.hash('unlockTest');
		$anchorScroll();
	}

	$scope.min_converter = function(sec_) {
		var min = Math.floor(sec_/60);
		var sec = Math.floor(sec_ - (min*60));
		return min + " Min " + ((sec>0) ? sec + " Sec": "");
	}
	$scope.show_name = "";
	$scope.zero_test = 0;
	$scope.all_test = {};
	$scope.sub_data = $scope.package_data = [];
	$scope.showValue = $scope.moreValue = $scope.pk = ajaxLoadingPk = $scope.zero_L5 = false;
	$scope.ajaxLoading = true;
	$scope.noPackMsg = "";
	$scope.topPKG = "";
	$scope.subPKG = [];
	$scope.normalPack = [];
	$scope.megaPack = [];
	$scope.show_all_data =function() {
		$scope.moreValue = true;
	}

	$scope.load = function() {
		$scope.get_test_details("GET", "/api/v1/ecatalog/L3/" + location.pathname.split('/')[2], "all");
		if($location.hash() == 'unlockTest') {
			$scope.show_pk();
		}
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
			var data = result.data;
			if (data.status) {
				data = data.result.data;
				if (subject_name == "all") {
					$scope.all_test = data;
					$rootScope.root_user_data = result.data.result.user;
					$scope.sub_data = $scope.all_test.L3[0];
					$scope.toggle_div($scope.sub_data.name);
				}
				else {
					var index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === subject_name);
					$scope.all_test.L3[index_id].L4 = data;
					$scope.sub_data = $scope.all_test.L3[index_id];
					$scope.toggle_div($scope.sub_data.name);
				}
				var temp = [];
				for (var i = 0; i < $scope.sub_data.L4.length; i++) {
					$scope.sub_data.L4[i].free = 0;
					if ($scope.sub_data.L4[i].L5.length > 0) {
						if ($scope.all_test.package_bought == false) {
							for (var j = 0; j < $scope.sub_data.L4[i].L5.length; j++) {
								if ($scope.sub_data.L4[i].L5[j][5]) {
									++ $scope.sub_data.L4[i].free; 
								}
							}
						}
						temp.push($scope.sub_data.L4[i]);
					}
				}
				$scope.check_l5_zero();
				$scope.ajaxLoading = false;
				$scope.sub_data.L4 = temp;
			}
		},
        function(error) {
            console.log("Something went wrong! Please try again later!");
        });
	}

	$scope.check_l5_zero = function () {
		if($scope.sub_data.L4.length == 0) {
			$scope.zero_L5 = true;
		}
		for (var i = 0; i < $scope.sub_data.L4.length; i++) {
			if ($scope.sub_data.L4[i].L5.length > 0) {
				$scope.zero_L5 = false;
				break;
			}
			else {
				$scope.zero_L5 = true;
			}
		}
	}

	$scope.load_another_data = function(sub_name, next_url) {
		$scope.zero_test = 0;
		$scope.moreValue = $scope.ajaxLoading = false;
		var index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === sub_name);
		if ($scope.all_test.L3[index_id].L4.length > 0) {
			$scope.sub_data = $scope.all_test.L3[index_id];
			$scope.toggle_div($scope.sub_data.name);
			$scope.check_l5_zero();
		}
		else {
			$scope.ajaxLoading = true;
			$scope.get_test_details("GET", next_url, sub_name);
		}
	}
	$scope.show_pk = function(){
		$scope.pk = true;
		if($scope.package_data.length == 0) {
			$scope.load_packages();
		}
	}
	$scope.close_pk = function(){$scope.pk = false;}

	$scope.load_packages = function (arg) {
		$scope.ajaxLoadingPk = true;
		$http({method:'GET',url:"/api/v1/ecatalog/unlock/" + location.pathname.split('/')[2]}).then(function(response){
			var data = response.data;
			if (data.status) {
				$scope.package_data = data.result.data;
				$.each($scope.package_data.data, function(index, data) {
					if (data[5] == 'PT_1' || data[5] == 'PT_2') {
						$scope.normalPack.push(data);
					}
					else if (data[5] == 'PT_3') {
						$scope.megaPack.push(data);
					}
				});
				if ('PT_1' in $scope.package_data.desc) {
					$scope.subPKG[0] = refreshData($scope.package_data.desc.PT_1);
				}
				else if ('PT_2' in $scope.package_data.desc) {
					$scope.subPKG[0] = refreshData($scope.package_data.desc.PT_2);
				}
				
				if ('PT_3' in $scope.package_data.desc) {
					$scope.subPKG[1] = refreshData($scope.package_data.desc.PT_3);
				}
				$scope.ajaxLoadingPk = false;
			}
			else {
				$scope.noPackMsg = data.msg;
			}
		},
        function(error) {
            console.log("Something went wrong! Please try again later!");
        });
	}
	$scope.pack_discount = function (price, orig_price) {
		return Math.round(((orig_price-price)/orig_price)*100);
	}
	$scope.toggle_div = function (_name) {
        if ($scope.show_name == _name) {
            $scope.show_name = null;
        }
        else {
            $scope.show_name = _name;
        }
	}
	$scope.parseYourJSON = function (arg) {
		return JSON.parse(arg);
	}
	$scope.redirectPack = function (arg) {
		if (arg ==1) {
			var val1 = $("input:radio[name=radio-group-normal]:checked").val();
			console.log(val1);
			location.href = val1;
		}
		else if (arg == 2) {
			var val2 = $("input:radio[name=radio-group-mega]:checked").val();
			location.href = val2;
		}
	}
	var refreshData = function(html) {
		var c = html.split('<li>');
		var b = [];
		var d = [];
		for(i=1; i<c.length; i++){
			var temp = c[i].replace(new RegExp('<li>','g'),'').replace(new RegExp('</li>','g'),'').replace(new RegExp('<ul>','g'),'').replace(new RegExp('</ul>','g'),'');
			if(i < 5 && i < c.length) {
				b.push(temp);
				d.push(temp);
			}
			else if (i < 9 && i < c.length) {
				d.push(temp);
			}
		}
		return $scope.package_data.test_total + '+ Tests ' + d.join(', ');
	}
}]);
})(angular);