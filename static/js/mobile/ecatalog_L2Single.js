(function () {

TestSeries.config(['$locationProvider',function($locationProvider) {
    $locationProvider.html5Mode(true);
}]);

TestSeries.service('anchorSmoothScroll', function(){
        
	this.scrollTo = function(eID) {
		var startY = currentYPosition();
		var stopY = elmYPosition(eID);
		stopY = stopY - 200;
		var distance = stopY > startY ? stopY - startY : startY - stopY;
		if (distance < 100) {
			scrollTo(0, stopY); return;
		}
		var speed = 20;
		var step = Math.round(distance / 25);
		var leapY = stopY > startY ? startY + step : startY - step;
		var timer = 0;
		if (stopY > startY) {
			for ( var i=startY; i<stopY; i+=step ) {
				setTimeout("window.scrollTo(0, "+leapY+")", timer * speed);
				leapY += step; if (leapY > stopY) leapY = stopY; timer++;
			} return;
		}
		for ( var i=startY; i>stopY; i-=step ) {
			setTimeout("window.scrollTo(0, "+leapY+")", timer * speed);
			leapY -= step; if (leapY < stopY) leapY = stopY; timer++;
		}
		
		function currentYPosition() {
			if (self.pageYOffset) return self.pageYOffset;
			if (document.documentElement && document.documentElement.scrollTop)
				return document.documentElement.scrollTop;
			if (document.body.scrollTop) return document.body.scrollTop;
			return 0;
		}
		
		function elmYPosition(eID) {
			var elm = document.getElementById(eID);
			var y = elm.offsetTop;
			var node = elm;
			while (node.offsetParent && node.offsetParent != document.body) {
				node = node.offsetParent;
				y += node.offsetTop;
			} return y;
		}

	};
	
});

TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', '$window', '$anchorScroll', '$location', '$timeout', '$rootScope', 'anchorSmoothScroll', function($scope, $sce, $http, $window, $anchorScroll, $location, $timeout, $rootScope, anchorSmoothScroll){

	$scope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}

	$scope.goToUnlock = function (arg) {
		$(".exam_course_pattern").css("padding", "10px 0 0 0");
		var t = 100;
		$timeout(function(){
			$location.hash(arg);
			anchorSmoothScroll.scrollTo(arg);
		}, t);
	}

	$scope.min_converter = function(sec_) {
		var min = Math.floor(sec_/60);
		var sec = Math.floor(sec_ - (min*60));
		return min + " Min " + ((sec>0) ? sec + " Sec": "");
	}
	$scope.categoryPopupStatus = false;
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
	$scope.normalPack2 = [];
	$scope.normalPack3 = [];
	$scope.normalPack7 = [];
	$scope.normalPack8 = [];
	$scope.normalPack9 = [];
	$scope.normalPack10 = [];
	$scope.normalPack11 = [];
	$scope.normalPack12 = [];
	$scope.megaPack = [];
	$scope.normal_package_name = "";
	$scope.normal_package_name2 = "";
	$scope.normal_package_name3 = "";
	$scope.normal_package_name7 = "";
	$scope.normal_package_name8 = "";
	$scope.normal_package_name9 = "";
	$scope.normal_package_name10 = "";
	$scope.normal_package_name11 = "";
	$scope.normal_package_name12 = "";
	$scope.mega_package_name = "";
	$scope.normal_test_count = 0;
	$scope.normal_test_count2 = 0;
	$scope.normal_test_count3 = 0;
	$scope.normal_test_count7 = 0;
	$scope.normal_test_count8 = 0;
	$scope.normal_test_count9 = 0;
	$scope.normal_test_count10 = 0;
	$scope.normal_test_count11 = 0;
	$scope.normal_test_count12 = 0;
	$scope.mega_test_count = 0;
	var current_subdata_id = 0;
	var allPKG = {};
	$scope.leftSideBar = [];
	$scope.FirstElement = [];
	$scope.main_min_height = "";
	$scope.top = "";
	$scope.footTop = "";
	$scope.maxY = "";
	$scope.maxDiscount = 0;
	$scope.quest_paper_tab_scrollWidth = "";
	$scope.quest_paper_tab_clientWidth = "";
	$scope.quest_paper_tab_button = false;
	$scope.quest_paper_tab_l_button = false;
	$scope.quest_paper_tab_r_button = false;
	$scope.scrollClickName = "";
	$scope.ft_allow_package_l5_test_limit = false;
	$scope.normal_test_count_pack = 0;
	$scope.mega_test_count_pack = 0;
	$scope.normal_test_count2_pack = 0;
	$scope.normal_test_count3_pack = 0;
	$scope.normal_test_count7_pack = 0;
	$scope.normal_test_count8_pack = 0;
	$scope.normal_test_count9_pack = 0;
	$scope.normal_test_count10_pack = 0;
	$scope.normal_test_count11_pack = 0;
	$scope.normal_test_count12_pack = 0;
	$scope.packMinPrice = '';
	$scope.schemaGenerated = false;
	$scope.langObj = {};

	$scope.show_all_data =function() {
		$scope.moreValue = true;
	}
	
	$scope.load = function() {
		$scope.langLoad();
		$scope.loadDesc();
		$scope.get_test_details("GET", "/api/v1/ecatalog/L3/" + location.pathname.split('/')[2], "all");
	}

	$scope.langLoad = function() {
		$http.get('/static/json/languages_map.json', {headers:{'Cache-Control': 'no-cache'}}).then(function(response) {
			$scope.langObj = response.data;
		},
		function(error) {
			console.log(error);
		});
	};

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
					$scope.quest_paper_tab_button = true;
					if($location.search().id) {
						var searchId = $location.search().id;
						var L3IndexId = $scope.all_test.L3.findIndex(akey => akey.id == searchId);
						if(L3IndexId > -1) {
							$scope.load_another_data($scope.all_test.L3[L3IndexId].name, $scope.all_test.L3[L3IndexId].url);
						}
					}
				}
				else {
					var index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === subject_name);
					$scope.all_test.L3[index_id].L4 = data;
					$scope.sub_data = $scope.all_test.L3[index_id];
					$scope.toggle_div($scope.sub_data.name);
				}
				$scope.show_pk();
				var temp = [];
				for (var i = 0; i < $scope.sub_data.L4.length; i++) {
					$scope.sub_data.L4[i].free = 0;
					if ($scope.sub_data.L4[i].L5.length > 0) {
						if (!$scope.all_test.package_bought) {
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

	$scope.load_another_data = function(sub_name, next_url) {
		$scope.zero_test = 0;
		$scope.moreValue = $scope.ajaxLoading = false;
		var index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === sub_name);
		if ($scope.all_test.L3[index_id].L4.length > 0) {
			$scope.sub_data = $scope.all_test.L3[index_id];
			$scope.toggle_div($scope.sub_data.name);
			$scope.check_l5_zero();
			$scope.show_pk();
		}
		else {
			$scope.ajaxLoading = true;
			$scope.get_test_details("GET", next_url, sub_name);
		}
		$scope.toggleCategoryPopUp();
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

	$scope.show_pk = function(){
		$scope.pk = true;
		current_subdata_id = $scope.sub_data.id;
		if(true) {
			$scope.normal_package_name = "";
			$scope.normal_package_name2 = "";
			$scope.normal_package_name3 = "";
			$scope.normal_package_name7 = "";
			$scope.normal_package_name8 = "";
			$scope.normal_package_name9 = "";
			$scope.normal_package_name10 = "";
			$scope.normal_package_name11 = "";
			$scope.normal_package_name12 = "";
			$scope.mega_package_name = "";
			$scope.normalPack = [];
			$scope.normalPack2 = [];
			$scope.normalPack3 = [];
			$scope.normalPack7 = [];
			$scope.normalPack8 = [];
			$scope.normalPack9 = [];
			$scope.normalPack10 = [];
			$scope.normalPack11 = [];
			$scope.normalPack12 = [];
			$scope.megaPack = [];
			$scope.load_packages();
		}
	}
	
	$scope.close_pk = function(){
		$scope.pk = false;
	}
	$scope.toggleCategoryPopUp = function () {
		$scope.categoryPopupStatus = !$scope.categoryPopupStatus;
	}

	$scope.load_packages = function (arg) {
		$scope.ajaxLoadingPk = true;
		$scope.noPackMsg = "";
		$http({method:'GET',url:"/api/v1/ecatalog/unlock/" + current_subdata_id}).then(function(response){
			var data = response.data;
			if (data.status) {
				$scope.package_data = data.result.data;
				$scope.ft_allow_package_l5_test_limit = $scope.package_data.ft_allow_package_l5_test_limit;
				allPKG[current_subdata_id] = $scope.package_data;
				$scope.package_data.data.sort((a,b) => a[0] - b[0]);
				$scope.packMinPrice = $scope.package_data.data[0][0];
				$.each($scope.package_data.data, function(index, data) {
					var tempDis = $scope.pack_discount(data[0], data[1]);
					$scope.maxDiscount = $scope.maxDiscount < tempDis ? tempDis : $scope.maxDiscount;
					if (data[5] == 'PT_1' || data[5] == 'PT_2') {
						$scope.normalPack.push(data);
					}
					else if (data[5] == 'PT_3') {
						$scope.megaPack.push(data);
					}
					else if (data[5] == 'PT_4') {
						$scope.normalPack2.push(data);
					}
					else if (data[5] == 'PT_5') {
						$scope.normalPack3.push(data);
					}
					else if (data[5] == 'PT_7') {
						$scope.normalPack7.push(data);
					}
					else if (data[5] == 'PT_8') {
						$scope.normalPack8.push(data);
					}
					else if (data[5] == 'PT_9') {
						$scope.normalPack9.push(data);
					}
					else if (data[5] == 'PT_10') {
						$scope.normalPack10.push(data);
					}
					else if (data[5] == 'PT_11') {
						$scope.normalPack11.push(data);
					}
					else if (data[5] == 'PT_12') {
						$scope.normalPack12.push(data);
					}
					if (data[2] == 365) {
						$scope.setTestNo(data[3]);
					}
				});
				if ('PT_1' in $scope.package_data.meta) {
					$scope.normal_package_name = $scope.package_data.meta.PT_1.name;
					$scope.normal_test_count = $scope.package_data.meta.PT_1.test_total;
					$scope.subPKG[0] = refreshData($scope.package_data.meta.PT_1.desc, 'normal');
				}
				else if ('PT_2' in $scope.package_data.meta) {
					 $scope.normal_package_name = $scope.package_data.meta.PT_2.name;
					 $scope.normal_test_count = $scope.package_data.meta.PT_2.test_total;
					$scope.subPKG[0] = refreshData($scope.package_data.meta.PT_2.desc, 'normal');
				}

				if('PT_4' in $scope.package_data.meta) {
					$scope.normal_package_name2 = $scope.package_data.meta.PT_4.name;
					$scope.normal_test_count2 = $scope.package_data.meta.PT_4.test_total;
					$scope.subPKG[2] = refreshData($scope.package_data.meta.PT_4.desc, 'normal');
				}
				if('PT_5' in $scope.package_data.meta) {
					$scope.normal_package_name3 = $scope.package_data.meta.PT_5.name;
					$scope.normal_test_count3 = $scope.package_data.meta.PT_5.test_total;
					$scope.subPKG[3] = refreshData($scope.package_data.meta.PT_5.desc, 'normal');
				}
				if('PT_7' in $scope.package_data.meta) {
					$scope.normal_package_name7 = $scope.package_data.meta.PT_7.name;
					$scope.normal_test_count7 = $scope.package_data.meta.PT_7.test_total;
					$scope.subPKG[4] = refreshData($scope.package_data.meta.PT_7.desc, 'mega');
				}
				if('PT_8' in $scope.package_data.meta) {
					$scope.normal_package_name8 = $scope.package_data.meta.PT_8.name;
					$scope.normal_test_count8 = $scope.package_data.meta.PT_8.test_total;
					$scope.subPKG[5] = refreshData($scope.package_data.meta.PT_8.desc, 'mega');
				}
				if('PT_9' in $scope.package_data.meta) {
					$scope.normal_package_name9 = $scope.package_data.meta.PT_9.name;
					$scope.normal_test_count9 = $scope.package_data.meta.PT_9.test_total;
					$scope.subPKG[6] = refreshData($scope.package_data.meta.PT_9.desc, 'mega');
				}
				if('PT_10' in $scope.package_data.meta) {
					$scope.normal_package_name10 = $scope.package_data.meta.PT_10.name;
					$scope.normal_test_count10 = $scope.package_data.meta.PT_10.test_total;
					$scope.subPKG[7] = refreshData($scope.package_data.meta.PT_10.desc, 'mega');
				}
				if('PT_11' in $scope.package_data.meta) {
					$scope.normal_package_name11 = $scope.package_data.meta.PT_11.name;
					$scope.normal_test_count11 = $scope.package_data.meta.PT_11.test_total;
					$scope.subPKG[8] = refreshData($scope.package_data.meta.PT_11.desc, 'mega');
				}
				if('PT_12' in $scope.package_data.meta) {
					$scope.normal_package_name12 = $scope.package_data.meta.PT_12.name;
					$scope.normal_test_count12 = $scope.package_data.meta.PT_12.test_total;
					$scope.subPKG[9] = refreshData($scope.package_data.meta.PT_12.desc, 'mega');
				}
				
				if ('PT_3' in $scope.package_data.meta) {
					$scope.mega_package_name= $scope.package_data.meta.PT_3.name;
					$scope.mega_test_count = $scope.package_data.meta.PT_3.test_total;
					$scope.subPKG[1] = refreshData($scope.package_data.meta.PT_3.desc, 'mega');
				}
				if (location.host == 'testseries.edugorilla.com') {
					generateStructureData();
				}
				$scope.ajaxLoadingPk = false;
				$timeout(function(){
					var all_package = $(".tsUn_ExamScroll");
					var down_keys = $(".un_pkg_down");
					var clientHeight = all_package[0].clientHeight;
					var scrollHeight = all_package[0].scrollHeight;
					if(clientHeight < scrollHeight) {
						down_keys[0].style.display = 'block';
					}
					$(".mob_bundleListClose > span").click(function(){$(this).children().eq(1).toggleClass('fa-plus');$(this).children().eq(1).toggleClass('fa-minus');$(this).next().toggle('slow');});
				}, 1000);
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
			if(val1){
				location.href = val1;
			}
		}
		else if (arg == 2) {
			var val2 = $("input:radio[name=radio-group-mega]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 3) {
			var val2 = $("input:radio[name=radio-group-normal2]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 4) {
			var val2 = $("input:radio[name=radio-group-normal3]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 7) {
			var val2 = $("input:radio[name=radio-group-normal7]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 8) {
			var val2 = $("input:radio[name=radio-group-normal8]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 9) {
			var val2 = $("input:radio[name=radio-group-normal9]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 10) {
			var val2 = $("input:radio[name=radio-group-normal10]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 11) {
			var val2 = $("input:radio[name=radio-group-normal11]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
		else if (arg == 12) {
			var val2 = $("input:radio[name=radio-group-normal12]:checked").val();
			if(val2) {
				location.href = val2;
			}
		}
	}
	var refreshData = function(html, pack) {
		if (!html) return;
		var result_html = "",
			data = JSON.parse(html),
			rawData = data.descendents;
		if (Object.entries(rawData).length < 3) {
			column_count = Object.entries(rawData).length;
		}
		result_html += `<ul class="tsUn_ExamLevel_first ts_Bundle ts_MobileBundle" style="-moz-column-count:1;-webkit-column-count:1;column-count:1;">`;
		for (var [key, value] of Object.entries(rawData)) {
			result_html += `<li class="tsUn_ExamHover mob_bundleListClose"><span title="${key}"><i class="fa fa-check-circle"></i>${key} <i class="fa fa-plus ts_Mob_plus" aria-hidden="true"></i></span>`;
			result_html += `<div class="Mob_Bundle_Hoverblock Bundle_hideBoxOpen">
					<ul class="Hover_allExam">`;
			for (var [key1, value1] of Object.entries(value)) {
				result_html += `<li title="${key1}">${key1}</li>`;
			}
			result_html += `</ul>
			</div>`;
			result_html += `</li>`;
		}
		result_html += `</ul>`;
		return result_html;
	}
	$scope.megaPackDown = function() {
		$timeout(function(){
			var all_package = $(".tsUn_ExamScroll");
			var down_keys = $(".un_pkg_down");
			var clientHeight = all_package[1].clientHeight;
			var scrollHeight = all_package[1].scrollHeight;
			if(clientHeight < scrollHeight) {
				down_keys[1].style.display = 'block';
			}
		}, 1000);
	}
	$scope.loadDesc = function() {
		var path_link = $("#descPath").text();
		var title = document.getElementById('L2_name').textContent;
		var brand_name = document.getElementById('brand_name').textContent;

		$http.get(path_link).then(function(response) {
			var meta_data = response.data.meta_data;
			if(meta_data && $("#descPath").text()) {
				$("head").append(meta_data);
			}
			else {
				$("head").append(`<meta name="title" content="${title} Online Test Series | Free  Mock Tests  & Practice Paper Sets…">`);
				$("head").append(`<meta name="description" content="Prepare for ${title} with India's Best Online Test Series based on latest pattern. Get Free Mock Tests, Sample Papers and Study Materials. Boost your Preparation with ${brand_name} & Attempt your first test absolutely free, enroll now.">`);
			}
			var page_data = response.data.page_data;
			$scope.FirstElement = [page_data[0].sidebar_title, page_data[0].card_title, page_data[0].card_desc];
			angular.forEach(page_data, function(value, index) {
				if(index > 0) {
					$scope.leftSideBar.push([value.sidebar_title, value.card_title, value.card_desc]);
				}
			});
			$timeout(function(){
				$scope.quest_paper_tab_r_button = true;
			}, 500);
		},
		function(error) {
			$("head").append(`<meta name="title" content="${title} Online Test Series | Free  Mock Tests  & Practice Paper Sets…">`);
			$("head").append(`<meta name="description" content="Prepare for ${title} with India's Best Online Test Series based on latest pattern. Get Free Mock Tests, Sample Papers and Study Materials. Boost your Preparation with ${brand_name} & Attempt your first test absolutely free, enroll now.">`);
            console.log("Something went wrong! Please try again later!");
		});
	}
	$scope.transformSpace = function(data) {
		return data ? data.replace(/ /g, '_') : data;
	}
	$scope.parseYourJSON = function (arg) {
		return arg ? JSON.parse(arg) : arg;
	}
	angular.element('.quest_paper_tab').bind("scroll", function(e) {
		$timeout(function() {
			var elmnt = document.getElementsByClassName("quest_paper_tab");
			if(elmnt[0].scrollLeft > 0) {
				$scope.quest_paper_tab_l_button = true;
			}
			else {
				$scope.quest_paper_tab_l_button = false;
			}
	
			if(elmnt[0].clientWidth + elmnt[0].scrollLeft < elmnt[0].scrollWidth) {
				$scope.quest_paper_tab_r_button = true;
			}
			else {
				$scope.quest_paper_tab_r_button = false;
			}
		}, 600);
	});
	$scope.left_scroll_ques = function() {
		$(".quest_paper_tab").animate( { scrollLeft: '-=150' }, 500);
	}
	$scope.right_scroll_ques = function() {
		$(".quest_paper_tab").animate( { scrollLeft: '+=150' }, 500);
	}
	$scope.scrollClick = function(name) {
		$scope.scrollClickName = name;
	}
	$scope.setTestNo = function (arg) {
		if(!$scope.ft_allow_package_l5_test_limit) {
			return;
		}
		var index_id = $scope.package_data.data.findIndex(akey => akey[3] == arg);
		var pt_type = $scope.package_data.data[index_id][5];
		var count = $scope.package_data.data[index_id][6];
		if(pt_type == 'PT_1' || pt_type == 'PT_2') {
			$scope.normal_test_count_pack = count;
		}
		else if(pt_type == 'PT_3') {
			$scope.mega_test_count_pack = count;
		}
		else if(pt_type == 'PT_4') {
			$scope.normal_test_count2_pack = count;
		}
		else if(pt_type == 'PT_5') {
			$scope.normal_test_count3_pack = count;
		}
		else if(pt_type == 'PT_7') {
			$scope.normal_test_count7_pack = count;
		}
		else if(pt_type == 'PT_8') {
			$scope.normal_test_count8_pack = count;
		}
		else if(pt_type == 'PT_9') {
			$scope.normal_test_count9_pack = count;
		}
		else if(pt_type == 'PT_10') {
			$scope.normal_test_count10_pack = count;
		}
		else if(pt_type == 'PT_11') {
			$scope.normal_test_count11_pack = count;
		}
		else if(pt_type == 'PT_12') {
			$scope.normal_test_count12_pack = count;
		}
	};
	$scope.defaultPackSelect = function (data) {
		if(!data || data.length == 0) return;
		return data[data.length-1][3];
	};

	var generateStructureData = function () {
		if ($scope.schemaGenerated) return;
		var title = document.getElementById('L2_name').textContent;
		var brand_name = document.getElementById('brand_name').textContent;
		var l2_id = document.getElementById('L0_id').innerText;
		var sku_raw = '';
		var all_reviews = '';
		for(var i=0; i<7; i++) {
			sku_raw += l2_id;
			if (i > 3) continue;
			var temp_ratingValue = getRangeValue(4,5);
			var r = `{
				"@type": "Review",
				"reviewRating": {
					"@type": "Rating",
					"ratingValue": "${temp_ratingValue}",
					"bestRating": "5"
				},
				"author": {
					"@type": "Person"
				}
			},`;
			all_reviews += r;
		}
		all_reviews = all_reviews.slice(0, all_reviews.length-1);
		var sku = Math.abs(sku_raw).toString(32);
		var str = new Date().getTime();
		var a = `<script type = "application/ld+json" > {
			"@context": "https://schema.org/",
			"@graph": [
				{
				"@type": "BreadcrumbList",
				"itemListElement": [
					{
						"@type": "ListItem",
						"position": 1,
						"item": {
						"@type": "WebSite",
						"@id": "${location.origin}",
						"name": "${document.getElementById('brand_name').innerText} Testseries"
						}
					},
					{
						"@type": "ListItem",
						"position": 2,
						"item": {
						"@type": "WebPage",
						"@id": "${location.origin + '/exams/' + document.getElementById('L0_url').innerText + '/' + document.getElementById('L0_id').innerText}",
						"name": "${document.getElementById('L0_name').innerText}"
						}
					},
					{
						"@type": "ListItem",
						"position": 3,
						"item": {
						"@type": "WebPage",
						"@id": "${location.origin + location.pathname}",
						"name": "${document.title}"
						}
					}
				]
				},
				{
				"@type": "Article",
				"mainEntityOfPage": {
					"@type": "WebPage",
					"@id": "${location.origin + location.pathname}"
				},
				"image": "${location.origin}/static/images/og_image.png",
				"headline": "${document.title}",
				"datePublished": "2019-08-02T07:00:00.000Z",
				"dateModified": "2019-08-02T07:00:00.000Z",
				"author": {
					"@type": "Organization",
					"name": "${document.getElementById('brand_name').innerText}"
				},
				"publisher": {
					"@type": "Organization",
					"name": "${document.getElementById('brand_name').innerText}",
					"logo": {
						"@type": "ImageObject",
						"url": "${location.origin}/static/images/og_image.png"
					}
				},
				"description": "Prepare for ${title} with India's Best Online Test Series based on latest pattern. Get Free Mock Tests, Sample Papers and Study Materials. Boost your Preparation with ${brand_name} & Attempt your first test absolutely free, enroll now."
				},
				{
				"@type": "Product",
				"name": "${$scope.all_test.name}",
				"image": [
					"${location.origin}/static/images/L0_Images/${l2_id}.png"
				],
				"description": "Prepare for ${title} with India's Best Online Test Series based on latest pattern. Get Free Mock Tests, Sample Papers and Study Materials. Boost your Preparation with ${brand_name} & Attempt your first test absolutely free, enroll now.",
				"sku": "${sku}",
				"mpn": "N/A",
				"brand": {
					"@type": "Organization ",
					"name": "${brand_name}"
				},
				"review": [
					${all_reviews}
				],
				"aggregateRating": {
					"@type": "AggregateRating",
					"ratingValue": "${parseFloat(((Math.random()*0.9)+4).toFixed(1))}",
					"reviewCount": "${parseInt(str.toString().slice(2, str.length)*0.00000000009 * parseInt(l2_id))}"
				},
				"offers": {
					"@type": "Offer",
					"url": "${location.origin+location.pathname}",
					"priceCurrency": "INR",
					"price": "${$scope.packMinPrice}",
					"priceValidUntil": "2020-05-29",
					"availability": "http://schema.org/InStock"
				}
			}]
		} </script>`;
		$scope.schemaGenerated = true;
		$("head").append(a);
	};

	var getRangeValue = function (min, max) {
		return Math.floor(Math.random()*(max-min+1)+min);
	};
	$scope.readMore = function () {
		$("#firstAbout").css('max-height', 'unset');
		$('#read_more').hide();
	};
}]);
})(angular);