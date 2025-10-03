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

// Filter to show the package price per month
TestSeries.filter('packagePrice', function() {
	return function(pack_price, duration, currency_symbol) {
		let pack_price_per_month = parseFloat(pack_price) / Math.round((parseInt(duration)/30));
		// We use "price.toLocaleString('en-IN')" to add comma in price.
		let pack_price_string = `${currency_symbol === '₹' ? Math.round(pack_price_per_month).toLocaleString('en-IN') : Math.round(pack_price_per_month).toLocaleString('en-US')}`;
		return pack_price_string;
	};
});

TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', '$window', '$anchorScroll', '$location', '$timeout', '$rootScope', 'anchorSmoothScroll', function($scope, $sce, $http, $window, $anchorScroll, $location, $timeout, $rootScope, anchorSmoothScroll){

	$scope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}

	$('body').on('client_features_status_created', function() {
		$scope.currency_symbol = getCurrencySymbol();
		$scope.ft_active_creator_mode = checkCreatorModeStatus();
	});
	$scope.goToUnlock = function (arg) {
		if($scope.allow_clients_to_see_package === false && arg === 'unlockTest'){
			return;
		}
		if ($scope.cookie_for_iPhone !== null) {
			// We are using explicit scrolling for iphone in a different way than to rely on existing code because old code is buggy
			document.getElementById(arg).scrollIntoView({'behavior': "smooth"});
			return;
		}
		var t = 100;
		let offset_top = $(`#${arg}`).offset().top - (document.getElementById('Tst_Fixed_navbar').offsetHeight + document.getElementById('navigation_bar').offsetHeight);
		$timeout(function(){
			$location.hash(arg);
			$('html,body').animate({scrollTop: offset_top},'slow');
			$scope.scrollToSelectedNavigation('nav_bar_' + arg)
		}, t);
	}
	$scope.current_article_id = null;
	$scope.slide_to_next_heading = function (id) {
		$(".navbar_about").removeClass("active");
		$(`#nav_bar_${id}`).addClass("active");
		$scope.goToUnlock(id);
		$scope.$evalAsync(function() {
			$scope.current_article_id = id;
		});
	}
	$scope.addCommaInPrice = function (price) {
		if ($scope.currency_symbol === '₹') {
			return (parseInt(price)).toLocaleString('en-IN');
		} else {
			return (parseInt(price)).toLocaleString('en-US');
		}
	}
	$scope.slide_to = function(id){
		$(".navbar_about").removeClass("active");
		$(`#nav_bar_${id}`).addClass("active");
		$scope.goToUnlock("exam_course_test_section_id")
		// Here use $evalAsync to update the variable without angular event calling
		// For more info visit: https://stackoverflow.com/questions/23128220/angularjs-scope-apply-gives-this-error-error-rootscopeinprog/33585706
		$scope.$evalAsync(function() {
			$scope.current_article_id = id;
		});
	}

	$scope.min_converter = function(sec_) {
		var min = Math.floor(sec_/60);
		var sec = Math.floor(sec_ - (min*60));
		return min + " "+ $scope.vernacularStaticTextContent["time_text"][0] + " " + ((sec>0) ? sec + " " + $scope.vernacularStaticTextContent["time_text"][1] : "");
	}
	$scope.categoryPopupStatus = false;
	$scope.all_packages_combined_name = "";
	$scope.allow_clients_to_see_package = false;
	$scope.show_name = "";
	$scope.zero_test = 0;
	$scope.all_test = {};
	$scope.sub_data = $scope.package_data = [];
	$scope.showValue = $scope.moreValue = $scope.pk = ajaxLoadingPk = $scope.zero_L5 = package_loader_animation = false;
	$scope.ajaxLoading = true;
	$scope.noPackMsg = "";
	var current_subdata_id = 0;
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
	// Incorporated a default bottom highlight bar for TestSeries, ensuring its visibility upon page load by default.
	$scope.scrollClickName = "TestSeries";
	$scope.ft_allow_package_l5_test_limit = false;
	$scope.packMinPrice = '';
	$scope.schemaGenerated = false;
	$scope.langObj = {};
	// Unlock packge data
	$scope.freshPackageData = [];
	$scope.currentPackageIndex = 0;
	$scope.freshSinglePackageData = {};
	$scope.packPrice = null;
	$scope.totalTestCount = 0;
	$scope.minimumPackPrice = 99999;
	$scope.vernacularStaticTextContent = null;
	$scope.quizes=[];
	$scope.limit=0;
	$scope.dropdown=0;
	$scope.show_more_quizes=1;
	$scope.show_quizes_section=0;
	$scope.begin=0;
	$scope.show_unlock_package = false;
	$scope.show_article_individually = false;
	$scope.article_mapping_with_nav_bar_ids = null;
	$scope.language_code = '1';
	//Checking if the user is priveleged client
	$scope.is_priveledged_client = WHITELABEL_PRIVILEDGE_CLIENT;
	$scope.active_packages = '';
	$scope.articles_data = [];
	$scope.host_name = window.location.host;
	$scope.start_test_button_key = null;
	$scope.bundle_packages_count = 0;
	$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
	// Hide feature section as requested by the client : erootclasses.com
	$scope.hideKeyFeatureSection = ['erootclasses.com','bnttrading.in'].includes(location.host);
	// Improve CLS score
	$scope.exam_stat = {
		tests_available: 0,
		tests_taken: 0,
		students: 0,
		test_and_quizes: 0
	};
	$scope.l2_id = $window.location.href.split('/tests/')[1].split('/')[0];
	const observer = lozad();
    observer.observe();

	$scope.show_all_data =function() {
		$scope.moreValue = true;
	}
    $scope.Load_more_quizes = function() {
		$scope.limit+=10;
		$scope.begin=0;
		$scope.bookImagesOrder = ['drop_box_cover_page_minified_image_path', 'drop_box_second_front_page_image_path', 'drop_box_back_page_image_path', 'drop_box_copyright_image_path'];    // Order of pages of Book bundle for sliding
		const observer = lozad();
		observer.observe();
		
		$scope.show_all_data =function() {
			$scope.moreValue = true;
			if ($scope.limit >= $scope.quizes.length)
			{
				$scope.show_more_quizes=0;
			}
		}
	}
	$scope.client_features_configurations = {
		"hide_header_exams_details": ["testseries.gameacademy.in", "proschool.org.in", "educativbeing.in"].includes($scope.host_name),
		"hide_test_taken_students_count" : ["testseriespoint.com", "testseries.ferenceo.com", "testseries.marvelprofs.com", "examsharks.in", "exams.heats.co.in", "meritbodhi.com", "proschool.org.in", "educativbeing.in"].includes($scope.host_name),
		"hide_total_users_count": ["testseries.gameacademy.in", "proschool.org.in", "educativbeing.in"].includes($scope.host_name)
	}

	let mi_pack_name = "Mock Interviews"
	let url_all_params = new URLSearchParams(window.location.search);
	let url_param = {
		utm_source: url_all_params.get('utm_source'),
		campaign_name: url_all_params.get('campaign_name')
	}
	// When "l3_id" is available in URL, we open the L3 directly in the tests section
	$scope.url_l3_id = url_all_params.get("l3_id");
	if($scope.url_l3_id !== null) {
		$scope.url_l3_id = parseInt($scope.url_l3_id);
	}
	
	// When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
	$scope.cookie_for_iPhone = getCookie("pextn");
	$scope.iPhone_no_packages_case = false;
	// Display all unlock packages if the 'cookie_for_iPhone' is present and the 'show_packages' query parameter exists
	$scope.show_unlock_package = new URLSearchParams(window.location.search).get('show_packages') && $scope.cookie_for_iPhone !== null;

	let selection_rating_data = getSelectionsAndRating(location.pathname.split('/')[2], url_all_params.get('text4'));
	$scope.rating = selection_rating_data.rating;
	$scope.total_selections = selection_rating_data.total_selections;
	// Percent rating for stars fill
	$('.stars-active').css("width", `${$scope.rating * 20}%`);
	$('#rating_user_count').html(`${selection_rating_data.rating_user_count}&nbsp;`);
	CUSTOM_MOENGAGE_NAMESPACE.selection_rating = {'selection': $scope.total_selections, 'rating': $scope.rating};
	$('body').on('language_set', function() {
		$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
		getVernacularTextContent(getLanguageCode());
	});
	$scope.load = function() {
		$scope.currency_symbol = getCurrencySymbol();
		$scope.ft_active_creator_mode = checkCreatorModeStatus();
		getVernacularTextContent(getLanguageCode());
		$scope.langLoad();
		$scope.show_pk();
		$scope.loadDesc();
		$scope.language_code = getLanguageCode();
		$scope.get_test_details("GET", "/api/v1/ecatalog/L3/" + location.pathname.split('/')[2], "all");
		if ($scope.is_priveledged_client) {
			CUSTOM_MOENGAGE_NAMESPACE.moengageViewExamPage();
			// If user logged in then trigger the event
			if (getCookie('eg_user')) {
				CUSTOM_MOENGAGE_NAMESPACE.moengageCampaignUserSignedin(error_msg=null);
			}
		}
		if ($scope.cookie_for_iPhone !== null) {
			window.addEventListener('message', function (e) {
				if (e.data.if_action === 'iphone_no_packages') {
					$scope.iPhone_no_packages_case = true;
					$scope.pk = false;
				}  else if (e.data.if_action === 'update_language') {
					changeLang(e.data.if_data);
				}
			});
		}
		Promise.resolve().then(() => {
			if ($scope.is_priveledged_client) {
				$(".slider").lightSlider({
					loop: true,
					keyPress: true,
					item: 4,
					auto: true,
					pager: false
				});
			}
		});
	}

	$scope.convertDayToMonthAndYear = function(days) {
		let month = days/30;
		if (days < 30) {
			let unit = days > 1 ? ' ' + $scope.vernacularStaticTextContent['time_text'][5] : ' ' + $scope.vernacularStaticTextContent['time_text'][4];
			return days + unit;
		} else if (month < 12) {
			let unit = month > 1 ? ' ' + $scope.vernacularStaticTextContent['time_text'][9] : ' ' + $scope.vernacularStaticTextContent['time_text'][8];
			return month + unit;
		} else {
			let year = days/365;
			let unit = year > 1 ? ' ' + $scope.vernacularStaticTextContent['time_text'][7] : ' ' + $scope.vernacularStaticTextContent['time_text'][6];
			return year + unit;
		}
	}

	$scope.showRedirectDataToApp = function() {
		let url = "";
		if (/Mac/i.test(navigator.userAgent) || /iOS|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
			let client_features_status_cookie_value = JSON.parse(localStorage.getItem('client_features_status'));
			url = client_features_status_cookie_value['ft_ios_app_created'];
		} else {
			let client_meta_cookie_value = JSON.parse(getCookieValueByName('client_meta'));
			url = client_meta_cookie_value['android_main_app_url'];
		}
		$('#go_to_app').attr('href', url);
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
					let ft_allow_international_currency = $scope.currency_symbol !== '₹';
					$scope.exam_stat = {
						tests_available: $scope.all_test.tests_available,
						tests_taken: $scope.all_test.tests_taken,
						students: $scope.convertToNumberSystem( $scope.all_test.total_users_count, ft_allow_international_currency),
						test_and_quizes: ($scope.all_test.tests_available + $scope.all_test.quizes.length)
					};
					// When "l3_id" is present in query string open the particular l3_id
					if($scope.url_l3_id !== null) {
						for(let L3 of $scope.all_test.L3) {
							if (L3.id === $scope.url_l3_id) {
								$scope.load_another_data(L3.name, L3.url, false);
								break;
							}
						}
					}
					if ($scope.client_features_configurations.hide_total_users_count) {
						$scope.key_features_text = (getLanguageCode() !== '2') ? `${$scope.vernacularStaticTextContent["block_4_rem_text"][0] + $scope.vernacularStaticTextContent["block_4_rem_text"][1]}` : `${$scope.vernacularStaticTextContent["block_4_rem_text"][1] + $scope.vernacularStaticTextContent["block_4_rem_text"][0]}`;
					} else {
						$scope.key_features_text = (getLanguageCode() !== '2' ) ? `${$scope.vernacularStaticTextContent["block_4_rem_text"][0] + convertToIndianNumberSystem($scope.all_test.total_users_count) + $scope.vernacularStaticTextContent["block_4_rem_text"][1]}` : `${convertToIndianNumberSystem($scope.all_test.total_users_count) + $scope.vernacularStaticTextContent["block_4_rem_text"][1] + $scope.vernacularStaticTextContent["block_4_rem_text"][0]}`;
					}
					if ($scope.is_priveledged_client) { 
						$scope.show_article_individually = $scope.all_test.show_article_individually;
					}
					$scope.quizes=$scope.all_test.quizes;
					if ($scope.quizes.length>0)
					{
						$scope.show_quizes_section=1;
						$scope.Load_more_quizes();
					}
					$rootScope.root_user_data = result.data.result.user;
					if($scope.all_test.L3.length > 0) {
						$scope.sub_data = $scope.all_test.L3[0];
						$scope.toggle_div($scope.sub_data.name);
						$scope.showTabArrow();
						if($location.search().id) {
							var searchId = $location.search().id;
							var L3IndexId = $scope.all_test.L3.findIndex(akey => akey.id == searchId);
							if(L3IndexId > -1) {
								$scope.load_another_data($scope.all_test.L3[L3IndexId].name, $scope.all_test.L3[L3IndexId].url);
							}
						}
						$scope.show_pk();
					}
					$('.exam_course_pattern').show(100);
					$('.mobExm_tab').show(200);
					$('.tsP_package').show(300);
					$('.mobEx_testSeies_ExamName').show(300);
					$('footer').slideDown(300);
					let client_features_status_cookie_value = JSON.parse(localStorage.getItem('client_features_status')),
						client_meta_cookie_value = JSON.parse(getCookieValueByName('client_meta')),
						is_android = /Android/i.test(navigator.userAgent),
						is_iOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

					if ($scope.all_test.tests_available === 0) {
						if (is_iOS && 'ft_ios_app_created' in client_features_status_cookie_value && client_features_status_cookie_value['ft_ios_app_created'] || is_android && 'android_main_app_url' in client_meta_cookie_value && client_meta_cookie_value['android_main_app_url']) {
							$('.app_redirect_container').css('display', 'grid');
							$scope.showRedirectDataToApp();
						} else {
							$('.desktop_version_container').css('display', 'grid');
						}
					}
				}
				else {
					var index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === subject_name);
					$scope.all_test.L3[index_id].L4 = data;
					$scope.sub_data = $scope.all_test.L3[index_id];
					$scope.toggle_div($scope.sub_data.name);
				}
				if($scope.all_test.L3.length > 0) {
					if ($scope.all_test.L3[0].package_bought) {
						$scope.start_test_button_key = $scope.ft_active_creator_mode ? 'start_course' : 'start_test';
					} else {
						$scope.start_test_button_key = $scope.ft_active_creator_mode ? 'start_free_courses' : 'start_free_test';
					}
					var temp = [];
					for (var i = 0; i < $scope.sub_data.L4.length; i++) {
						$scope.sub_data.L4[i].free = 0;
						if ($scope.sub_data.L4[i].L5.length > 0) {
							if (!$scope.sub_data.package_bought) {
								for (var j = 0; j < $scope.sub_data.L4[i].L5.length; j++) {
									if ($scope.sub_data.L4[i].L5[j][4]) {
										$scope.sub_data.L4[i].L5[j][10] = JSON.parse($scope.sub_data.L4[i].L5[j][10]);
										++ $scope.sub_data.L4[i].free;
									}
								}
							}
							temp.push($scope.sub_data.L4[i]);
						}
					}
					$scope.check_l5_zero();
					$scope.sub_data.L4 = temp;
				} else {
					$scope.removeLoaderAndMakeBodyBeneathVisibleModalUnscrollable();
				}
				$scope.ajaxLoading = false;
			}
		},
        function(error) {
            console.log("Something went wrong! Please try again later!");
        });
	}

	$scope.load_another_data = function(sub_name, next_url, show_category_popup=true) {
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
		if(show_category_popup) {
			$scope.toggleCategoryPopUp();
		}
	}

	$scope.toggleCategoryPopUp = function () {
		$scope.categoryPopupStatus = !$scope.categoryPopupStatus;
		$('body').css('overflow-y', $scope.categoryPopupStatus ? 'hidden' : 'auto');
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

	$scope.show_pk = function() {
		$scope.pk = true && !$scope.iPhone_no_packages_case;
		current_subdata_id = $scope.sub_data.id;
		if(true) {
			$scope.freshPackageData = [];
			$scope.currentPackageIndex = 0;
			$scope.freshSinglePackageData = {};
			$scope.packPrice = null;
			$scope.load_packages();
		}
	}
	
	$scope.load_packages = function (arg) {
		$scope.noPackMsg = "";
		$scope.ajaxLoadingPk = true;
		$scope.package_loader_animation = true;
		let url = `/api/v2/ecatalog/unlock/${current_subdata_id ? current_subdata_id : `0?l2_id=${$scope.l2_id}`}`;
		$http({ method:'GET', url: url }).then(function(response) {
			let data = response.data;
			if (data.status) {
				let bundle_data = data.result.data.new_multi_type_bundle
				if (data.result.data.data.length == 0 && bundle_data.books.length == 0 && bundle_data.ebook_course.length == 0 && bundle_data.live_class_course.length == 0 && bundle_data.pi_packages.length == 0 && bundle_data.video_course.length == 0) {
					$scope.pk = false;
				}
				$scope.allow_clients_to_see_package = true;
				$(window).scroll(function() {
						var obj = document.getElementById("package_section")
						var rect = obj.getBoundingClientRect();
						var elemTop = rect.top;
						var elemBottom = rect.bottom;
						// This will return true when atleast half of the package section will be in the viewport.
						let isVisible = elemTop <= 500 && elemBottom >= 700 ;
					if(isVisible) {
						$(".bundle_pack_bottomFixed").show();
					} else {
						$(".bundle_pack_bottomFixed").hide();
					}
				});
				let rawPackages = data.result.data.data;
				let rawPackagesMeta = data.result.data.meta;
				$scope.bundlePackName = "";
				if(data.result.data.new_multi_type_bundle != null) {
					let rawMultiTypeBundlePackage = data.result.data.new_multi_type_bundle;
					if ($scope.cookie_for_iPhone && !$scope.show_unlock_package) {
						// Overwrite the lengths of ebook, video course, and live class to 0 to hide these features purchase option from tests screen in case of iOS app and mWeb 
						rawMultiTypeBundlePackage.ebook_course.length = 0;
						rawMultiTypeBundlePackage.video_course.length = 0;
						rawMultiTypeBundlePackage.live_class_course.length = 0;
					}

					// Deep cloning of rawPackages array
					let clone_raw_package = JSON.parse(JSON.stringify(rawPackages));

					// Filters test series packages available for multi-type bundle package
					let filteredTestSeriesMultiTypeBundlePackage = clone_raw_package.filter(package => package[5] === rawMultiTypeBundlePackage.ts_package_bundle_id);
					
					// Extracts test series id from  3rd index String of filteredTestSeriesMultiTypeBundlePackage
					filteredTestSeriesMultiTypeBundlePackage.forEach((data)=> data[3] = parseInt(data[3].split('/')[3]));

					$scope.tsBundlePackageArray = filteredTestSeriesMultiTypeBundlePackage;
					$scope.bundlePackage = rawMultiTypeBundlePackage;

					let bundle_package_names = [];
					if ($scope.bundlePackage.ts_package_bundle_id != '') bundle_package_names.push($scope.vernacularStaticTextContent['products'][0]);
					if ($scope.bundlePackage.books.length) bundle_package_names.push($scope.vernacularStaticTextContent['products'][1]);
					if ($scope.bundlePackage.pi_packages.length) bundle_package_names.push($scope.vernacularStaticTextContent['products'][2]);
					if ($scope.bundlePackage.ebook_course.length) bundle_package_names.push($scope.vernacularStaticTextContent['nav_singular_text'][2]), refreshDataEBookDescription();
					if ($scope.bundlePackage.video_course.length) bundle_package_names.push($scope.vernacularStaticTextContent['nav_singular_text'][1]);
					if ($scope.bundlePackage.live_class_course.length) bundle_package_names.push($scope.vernacularStaticTextContent['nav_singular_text'][0]);
					$scope.bundle_packages_count = $scope.bundlePackage.ts_package_bundle_id != '' ? bundle_package_names.length - 1 : bundle_package_names.length;
					if ($scope.ft_active_creator_mode) bundle_package_names.push($scope.vernacularStaticTextContent['products'][6]);
					$scope.all_packages_combined_name = bundle_package_names.join(" + ");
					let language_code = getLanguageCode()
					$scope.package_header_text = (language_code !== '2' ) ? `${$scope.vernacularStaticTextContent["bundule_package_header"][0]} <span style="color: #57bd69;">${$scope.all_packages_combined_name}</span> ${$scope.vernacularStaticTextContent["bundule_package_header"][1]} <br/> ${ $scope.vernacularStaticTextContent["bundule_package_header"][2]}` : `${ $scope.vernacularStaticTextContent["bundule_package_header"][1]} <span style="color: #57bd69;">${$scope.all_packages_combined_name}</span> ${ $scope.vernacularStaticTextContent["bundule_package_header"][0]} <br/> ${ $scope.vernacularStaticTextContent["bundule_package_header"][2]}`;
					$scope.tooltip_title_1 = `${$scope.vernacularStaticTextContent['nav_singular_text'][4]} ${$scope.vernacularStaticTextContent['details']}`;
					$scope.tooltip_title_2 = `${$scope.vernacularStaticTextContent['book_text']} ${$scope.vernacularStaticTextContent['details']}`;
					$scope.tooltip_title_3 = `${$scope.vernacularStaticTextContent['products'][2]} ${$scope.vernacularStaticTextContent['details']}`;
					$scope.tooltip_title_4 = `${$scope.vernacularStaticTextContent['nav_plural_text'][0]} ${$scope.vernacularStaticTextContent['details']}`;
					$scope.tooltip_title_5 = `${$scope.vernacularStaticTextContent['nav_singular_text'][2]} ${$scope.vernacularStaticTextContent['details']}`;
					// Selected value of test series pack in bundle package is saved here
					$scope.selectedTsPack = {
						id: $scope.tsBundlePackageArray.length !== 0 ? $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length - 1][3] : 0,
						pack: $scope.tsBundlePackageArray.length !== 0 ? $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length - 1] : null
					}
					if ($scope.is_priveledged_client  && $scope.tsBundlePackageArray.length !== 0) {	// Show cheapest package for priviledged client
						$scope.selectedTsPack.id = $scope.tsBundlePackageArray[0][3];
						$scope.selectedTsPack.pack = $scope.tsBundlePackageArray[0];
					}

					// Selected value of test series pack in bundle package is saved here
					if(rawMultiTypeBundlePackage.books.length === 0) {
						$scope.selectedBookPack = {
							id: 0,
							pack: null,
							imageUrlsJson : {}
						} 
					} else {
						$scope.selectedBookPack = {
							id: rawMultiTypeBundlePackage.books[rawMultiTypeBundlePackage.books.length-1][0],
							pack: rawMultiTypeBundlePackage.books[rawMultiTypeBundlePackage.books.length-1],
							imageUrlsJson : JSON.parse(rawMultiTypeBundlePackage.books[rawMultiTypeBundlePackage.books.length-1][3])
						} 
					}
					

					// Selected value of test series pack in bundle package is saved here
					if(rawMultiTypeBundlePackage.pi_packages.length === 0) {
						$scope.selectedPiPack = {
							id : 0,
							pack: null
						}
					} else {
						$scope.selectedPiPack = {
							id : rawMultiTypeBundlePackage.pi_packages[rawMultiTypeBundlePackage.pi_packages.length-1][0],
							pack: rawMultiTypeBundlePackage.pi_packages[rawMultiTypeBundlePackage.pi_packages.length-1]
						}
					}

					// Selected value of Video Course in bundle package is saved here
					if(rawMultiTypeBundlePackage.video_course.length === 0) {
						$scope.selectedVideoCoursePack = {
							id: 0,
							pack: null,
							imageUrl : {}
						};
					} else {
						$scope.selectedVideoCoursePack = {
							id: rawMultiTypeBundlePackage.video_course[rawMultiTypeBundlePackage.video_course.length-1][0],
							pack: rawMultiTypeBundlePackage.video_course[rawMultiTypeBundlePackage.video_course.length-1],
							imageUrl : rawMultiTypeBundlePackage.video_course[rawMultiTypeBundlePackage.video_course.length-1][3]
						};
					}

					// Selected value of Ebook Course in bundle package is saved here
					if(rawMultiTypeBundlePackage.ebook_course.length === 0) {
						$scope.selectedebookCoursePack = {
							id: 0,
							pack: null,
							imageUrl: {}
						};
					} else {
						$scope.selectedebookCoursePack = {
							id: rawMultiTypeBundlePackage.ebook_course[rawMultiTypeBundlePackage.ebook_course.length-1][0],
							pack: rawMultiTypeBundlePackage.ebook_course[rawMultiTypeBundlePackage.ebook_course.length-1],
							imageUrl : rawMultiTypeBundlePackage.ebook_course[rawMultiTypeBundlePackage.ebook_course.length-1][3]
						};
					}

					// Selected value of Live Course in bundle package is saved here
					if(rawMultiTypeBundlePackage.live_class_course.length === 0) {
						$scope.selectedLiveCoursePack = {
							id: 0,
							pack: null,
							imageUrl : {}
						};
					} else {
						$scope.selectedLiveCoursePack = {
							id: rawMultiTypeBundlePackage.live_class_course[rawMultiTypeBundlePackage.live_class_course.length-1][0],
							pack: rawMultiTypeBundlePackage.live_class_course[rawMultiTypeBundlePackage.live_class_course.length-1],
							imageUrl : rawMultiTypeBundlePackage.live_class_course[rawMultiTypeBundlePackage.live_class_course.length-1][3]
						};
					}					
					
					//Variables to store the previous value of the ids
					let prevTest = $scope.selectedTsPack.id;
					let prevBook =  $scope.selectedBookPack.id;
					let prevMockTest = $scope.selectedPiPack.id;
					let prevEbookCourse = $scope.selectedebookCoursePack.id;
					let prevVideoCourse = $scope.selectedVideoCoursePack.id;
					let prevLiveCourse = $scope.selectedLiveCoursePack.id;
					$scope.checkbox = {
						test: $scope.selectedTsPack.id !== 0,
						book: $scope.selectedBookPack.id !== 0,
						mockInterview: $scope.selectedPiPack.id !== 0,
						ebook_Course: $scope.selectedebookCoursePack.id !== 0,
						videoCourse: $scope.selectedVideoCoursePack.id !== 0,
						liveCourse: $scope.selectedLiveCoursePack.id !== 0,
					};
					//Detecting checkbox state in the following functions
					$scope.onClickTestCheckbox = () => {
						if(!$scope.checkbox.test) {
							$scope.selectedTsPack.id = 0;
						} else {
							$scope.selectedTsPack.id = prevTest;
						}
						$scope.onChangeTsPack();
					};
					$scope.onClickBookCheckbox = () => {
						if(!$scope.checkbox.book) {
							$scope.selectedBookPack.id = 0;
						} else {
							$scope.selectedBookPack.id = prevBook;
						}
						$scope.onChangeBookPack();
					};
					$scope.onClickMockInterviewCheckbox = () => {
						if(!$scope.checkbox.mockInterview) {
							$scope.selectedPiPack.id = 0;
						} else {
							$scope.selectedPiPack.id = prevMockTest;
						}
						$scope.onChangePiPack();
					};
					$scope.onClickebookCourseCheckbox = () => {
						if(!$scope.checkbox.ebook_Course) {
							$scope.selectedebookCoursePack.id = 0;
						} else {
							$scope.selectedebookCoursePack.id = prevEbookCourse;
						}
						$scope.onChangeebookCoursePack();
					}
					$scope.onClickVideoCourseCheckbox = () => {
						if(!$scope.checkbox.videoCourse) {
							$scope.selectedVideoCoursePack.id = 0;
						} else {
							$scope.selectedVideoCoursePack.id = prevVideoCourse;
						}
						$scope.onChangeVideoCoursePack();
					}
					$scope.onClickLive_CourseCheckbox = () => {
						if(!$scope.checkbox.liveCourse) {
							$scope.selectedLiveCoursePack.id = 0;
						} else {
							$scope.selectedLiveCoursePack.id = prevLiveCourse;
						}
						$scope.onChangeLive_CoursePack();
					};
					$scope.country_name = 'World';
					let country_name_data = JSON.parse(localStorage.getItem('country_name_data'));
					let time_delta;
					let date_created_in_minutes = Math.floor(Date.now() / 60000);
					if (country_name_data) {
						$scope.country_name = country_name_data['value'];
						let current_time = Date.now();
						time_delta = current_time - country_name_data['date_created'] * 60000;
					}
					if (!country_name_data || time_delta > country_name_data['lifetime'] * 60000) {
						// We are providing 5 token because request rate is 1000/day.  Documentation: https://ipgeolocation.io
						const apiKeys = [
							'4f05401c125d461cb4bee4e1c7f3e0ce',
							'e91559c9f8b542eb885c2878efa13745',
							'e96588d683ac44cb85127676892a947e',
							'ce9fe4bd317c40429c1022c8ea4ce32c',
							'd3e136aa31704164843d6899a9499909'
						];

						function handleResponse(response) {
							if (response && response.country_name) {
								$scope.country_name = response.country_name;
								localStorage.setItem("country_name_data", JSON.stringify({
									"date_created": date_created_in_minutes,
									"lifetime": 43200,     // Set life span as 30 days in minutes.
									"value": $scope.country_name
								}));
							} else {
							  	console.error("Error retrieving geolocation data:", response ? response.message : 'Unknown error');
							}
						}
						function fetchGeolocationData() {
							let randomIndex = Math.floor(Math.random() * apiKeys.length);
							let selectedApiKey = apiKeys[randomIndex];
							_ipgeolocation.getGeolocation(handleResponse, selectedApiKey);
						}
						fetchGeolocationData();
					}
					let lang_code =  getLanguageCode();
					if (lang_code == 1) {
						$scope.country_name = `${$scope.country_name}'s`
					}
					// Getting the packages selected by the user and displaying it in the checkout section
					let getSelectedPackageName = () => {
						let active_packages_arr = [];
						let lang_code = getLanguageCode();
						let separator = " & ";
						let suffix = "";
						if ($scope.selectedTsPack.id != 0) {
							active_packages_arr.push($scope.vernacularStaticTextContent['products'][0]);
						}
						if ($scope.selectedBookPack.id != 0) {
							active_packages_arr.push($scope.vernacularStaticTextContent['products'][1]);
						}
						if ($scope.selectedPiPack.id != 0) {
							active_packages_arr.push($scope.vernacularStaticTextContent['products'][2]);
						}
						if ($scope.selectedebookCoursePack.id != 0) {
							active_packages_arr.push($scope.vernacularStaticTextContent['products'][3]);
						}
						if ($scope.selectedVideoCoursePack.id != 0) {
							active_packages_arr.push($scope.vernacularStaticTextContent['products'][4]);
						}
						if ($scope.selectedLiveCoursePack.id != 0) {
							active_packages_arr.push($scope.vernacularStaticTextContent['products'][5]);
						}
						$scope.active_packages = active_packages_arr.join(" + ");
						if (lang_code == '2') {
							separator = " और ";
							suffix = " के साथ";
						} else if (lang_code == '14') {
							separator = " y ";
						}
						if (active_packages_arr.length > 1) {
							$scope.show_active_packages = active_packages_arr.slice(0, -1).join(", ") + separator + active_packages_arr.slice(-1);
						} else {
							$scope.show_active_packages = active_packages_arr[0] || "";
						}
						$scope.show_active_packages += suffix;
					}
					getSelectedPackageName();
					//For any change in the test series series select tag
					$scope.onChangeTsPack = () => {
						if ($scope.selectedTsPack.id === 0) {
							$scope.checkbox.test = false;
							$scope.selectedTsPack = {
								id: 0,
								pack: []
							};
						} else {
							$scope.checkbox.test = true;
							prevTest = $scope.selectedTsPack.id;
							$scope.selectedTsPack.pack = $scope.tsBundlePackageArray.filter(package => package[3] === $scope.selectedTsPack.id)[0];
						}
						getSelectedPackageName();
					}
					//For any change in the book pack select tag
					$scope.onChangeBookPack = () => {
						if ($scope.selectedBookPack.id === 0) {
							$scope.checkbox.book = false;
							$scope.selectedBookPack = {
								id: 0,
								pack: [],
								imageUrlsJson: {}
							};
						} else {
							$scope.checkbox.book = true;
							prevBook = $scope.selectedBookPack.id;
							$scope.selectedBookPack.pack = rawMultiTypeBundlePackage.books.filter(package => package[0] === $scope.selectedBookPack.id)[0];
							$scope.selectedBookPack.imageUrlsJson = JSON.parse($scope.selectedBookPack.pack[3]);
						}
						getSelectedPackageName();
					}
					//For any change in the pi pack series select tag
					$scope.onChangePiPack = () => {
						if ($scope.selectedPiPack.id === 0) {
							$scope.checkbox.mockInterview = false;
							$scope.selectedPiPack = {
								id: 0,
								pack: []
							};
						} else {
							$scope.checkbox.mockInterview = true;
							prevMockTest = $scope.selectedPiPack.id;
							$scope.selectedPiPack.pack = rawMultiTypeBundlePackage.pi_packages.filter(package => package[0] === $scope.selectedPiPack.id)[0];
						}
						getSelectedPackageName();
					}
					// For any Change in the Ebook Course select tag
					$scope.onChangeebookCoursePack = () => {
						if ($scope.selectedebookCoursePack.id === 0) {
							$scope.checkbox.ebook_Course = false;
							$scope.selectedebookCoursePack = {
								id: 0,
								pack: [],
								imageUrl: rawMultiTypeBundlePackage.ebook_course.filter(package=>package[0]===$scope.selectedebookCoursePack.imageUrl)[3]
							}
						} else {
							$scope.checkbox.ebook_Course = true;
							prevebookCourse = $scope.selectedebookCoursePack.id;
							$scope.selectedebookCoursePack.pack = rawMultiTypeBundlePackage.ebook_course.filter(package => package[0] === $scope.selectedebookCoursePack.id)[0]
							$scope.selectedebookCoursePack.imageUrl = rawMultiTypeBundlePackage.ebook_course.filter(package => package[0] === $scope.selectedebookCoursePack.imageUrl)[3]
						}
						getSelectedPackageName();
						refreshDataEBookDescription();
					}
					// For any Change in the Video Course select tag
					$scope.onChangeVideoCoursePack = () => {
						if ($scope.selectedVideoCoursePack.id === 0) {
							$scope.checkbox.videoCourse = false;
							$scope.selectedVideoCoursePack = {
								id: 0,
								pack: [],
								imageUrl: rawMultiTypeBundlePackage.video_course.filter(package=>package[0] === $scope.selectedVideoCoursePack.imageUrl)[3]
							};
						} else {
							$scope.checkbox.videoCourse = true;
							prevVideoCourse = $scope.selectedVideoCoursePack.id;
							$scope.selectedVideoCoursePack.pack = rawMultiTypeBundlePackage.video_course.filter(package => package[0] === $scope.selectedVideoCoursePack.id)[0]
							$scope.selectedVideoCoursePack.imageUrl = rawMultiTypeBundlePackage.video_course.filter(package=>package[0] === $scope.selectedVideoCoursePack.imageUrl)[3]
						}
						getSelectedPackageName();
					}

					// For any Change in the Live Course select tag
					$scope.onChangeLive_CoursePack =()=>{
						if($scope.selectedLiveCoursePack.id === 0){
							$scope.checkbox.liveCourse = false;
							$scope.selectedLiveCoursePack = {
								id:0,
								pack:[],
								imageUrl:rawMultiTypeBundlePackage.live_class_course.filter(package=>package[0]===$scope.selectedLiveCoursePack.imageUrl)[4]
							}
						}else{
							$scope.checkbox.liveCourse = true;
							prevLiveCourse = $scope.selectedLiveCoursePack.id;
							$scope.selectedLiveCoursePack.pack = rawMultiTypeBundlePackage.live_class_course.filter(package => package[0] === $scope.selectedLiveCoursePack.id)[0]
							$scope.selectedLiveCoursePack.imageUrl = rawMultiTypeBundlePackage.live_class_course.filter(package=>package[0]=== $scope.selectedLiveCoursePack.imageUrl)[4]		
						}
						getSelectedPackageName();
					}
					if (!$.isEmptyObject(rawPackagesMeta)) {
						$scope.ts_bundle_pack_meta = JSON.parse(rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].desc);
						$scope.bundlePackName = rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].name;
						$scope.ts_test_count = rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].test_total;
						$scope.testSeriesDescriptionBindHtml = $sce.trustAsHtml(refreshData(rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].desc));
					}
				}
				rawPackages.forEach(function(rawPackage, _) {
					if ($scope.minimumPackPrice > rawPackage[0]) {
						$scope.minimumPackPrice = rawPackage[0];
					}
					let packIndexId = $scope.freshPackageData.findIndex(arr => arr.bundle_id === rawPackage[5]);
					if (packIndexId > -1) {
						$scope.freshPackageData[packIndexId].varieties.push(rawPackage);
					}
					else {
						var freshSinglePackage = {
							'name': rawPackagesMeta[rawPackage[5]].name,
							'desc': refreshData(rawPackagesMeta[rawPackage[5]].desc),
							'total_tests': rawPackagesMeta[rawPackage[5]].test_total,
							'bundle_id': rawPackage[5],
							'varieties': [rawPackage]
						};
						// if freshSinglePackage is not equal to  bundle package name then push the object
						if(freshSinglePackage.name !== $scope.bundlePackName) {
							$scope.freshPackageData.push(freshSinglePackage);
						}
						// else if freshSinglePackage is equal to  bundle package name then bring the object to the 0th location of array and shift the other objects by one place to the right
						else {
							$scope.freshPackageData.unshift(freshSinglePackage);
						}
					}
				});

				isPackageDOMReady(() => {
					// To show or hide the right arrow in the beginning
					if ($('#Nhm_content')[0].scrollWidth === $('#Nhm_content')[0].clientWidth) {
						$('#right-button').parent().hide();
					} else {
						$('#right-button').parent().show();
					}
				});
				if (rawPackages.length !== 0) {
					$scope.freshSinglePackageData = $scope.freshPackageData[0];
					$scope.packPrice = $scope.freshSinglePackageData.varieties[0][3];
					$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
					$scope.setTestNo($scope.packPrice);
				}

				// Slider related to the package information
				$timeout(function(){
					$('.tsP_package').show(100);
					$('#right-button').click(function() {
						event.preventDefault();
						$('#Nhm_content').animate($scope.textDirectionCSS === 'rtl' ? {scrollLeft: "-=300px"} : {scrollLeft: "+=300px"} , "slow");
					});
					$('#left-button').click(function() {
						event.preventDefault();
						$('#Nhm_content').animate($scope.textDirectionCSS === 'rtl' ? {scrollLeft: "+=300px"} : {scrollLeft: "-=300px"} , "slow");
					});
					$('#Nhm_content').scroll(function() {
						let scroll_left = $scope.textDirectionCSS === 'rtl' ? Math.abs($('#Nhm_content')[0].scrollLeft) : $('#Nhm_content')[0].scrollLeft;
						if (scroll_left > 0) {
							$('#left-button').parent().show();
						}
						else {
							$('#left-button').parent().hide();
						}

						if ($('#Nhm_content')[0].scrollWidth > scroll_left + $('#Nhm_content')[0].clientWidth) {
							$('#right-button').parent().show();
						}
						else {
							$('#right-button').parent().hide();
						}
					});
					if (document.querySelector('#Nhm_content')) {
						const slider = document.querySelector('#Nhm_content');
						let isDown = false, startX, scrollLeft;
						slider.addEventListener('mousedown', (e) => {
							isDown = true;
							startX = e.pageX - slider.offsetLeft;
							scrollLeft = slider.scrollLeft;
						});
						slider.addEventListener('mouseleave', () => {
							isDown = false;
						});
						slider.addEventListener('mouseup', () => {
							isDown = false;
						});
						slider.addEventListener('mousemove', (e) => {
							if(!isDown) return;
							e.preventDefault();
							const x = e.pageX - slider.offsetLeft;
							const walk = (x - startX);
							slider.scrollLeft = scrollLeft - walk;
						});
					}
				}, 1000);
				
				if ($scope.is_priveledged_client) {
					generateStructureData();
				}
				$scope.ajaxLoadingPk = false;
				$timeout(function() {
					var all_package = $(".tsUn_ExamScroll");
					var down_keys = $(".un_pkg_down");
					if(all_package.length > 0) {
						var client_height = all_package[0].client_height;
						var scroll_height = all_package[0].scroll_height;
					}
					if(client_height < scroll_height) {
						down_keys[0].style.display = 'flex';
					}
					$(".mob_bundleListClose > span").click(function(){$(this).children().eq(1).toggleClass('fa-plus');$(this).children().eq(1).toggleClass('fa-minus');$(this).next().toggle('slow');});
					$scope.package_loader_animation = false;
					$scope.removeLoaderAndMakeBodyBeneathVisibleModalUnscrollable();
				}, 1000);
			} else {
				$scope.package_loader_animation = false;
				$scope.noPackMsg = data.msg;
				$scope.removeLoaderAndMakeBodyBeneathVisibleModalUnscrollable();
			}
			// Hiding iPhone loader after the page is loaded using post message
			if ($scope.cookie_for_iPhone !== null) {
				let msg_parent = {
					'if_action': 'page_loaded'
				}
				setTimeout(() => {
					parent.postMessage(msg_parent, "*");
				}, 3000);
			}
			$timeout(function(){
				observer.observe();
			}, 300);
			$(".quest_paper_tab").scroll(() => {
				hideRightLeftArrow();
			});
			checkOverflow();
		},
		function(error) {
			console.log("Something went wrong! Please try again later!");
		});
	};

	function isPackageDOMReady(callback, current_try_count = 1) {
		// Unoptimized check of DOM readiness with max try limit to prevent infinite callbacks
		const [package_ready_dom_check_max_tries, package_ready_dom_check_try_interval] = [50, 500];
		$timeout(() => {
			// Return if max try count exceeded
			if (current_try_count > package_ready_dom_check_max_tries) { return; }
			// Return if DOM ready detected
			if ($('#Nhm_content')[0].clientWidth > 0) {
				callback();
				return;
			}
			isPackageDOMReady(callback, current_try_count + 1);
		}, package_ready_dom_check_try_interval);
	}

	// Fetch single package data from freshPackageData
	$scope.fetchSinglePackage = function(index) {
		if(index === 0 && $scope.is_priveledged_client) {
			$scope.checkbox.test = $scope.selectedTsPack.id !== 0;
			$scope.checkbox.book = $scope.selectedBookPack.id !== 0;
			$scope.checkbox.mockInterview = $scope.selectedPiPack.id !== 0;
			$scope.checkbox.ebook_Course = $scope.selectedebookCoursePack.id !== 0;
			$scope.checkbox.videoCourse = $scope.selectedVideoCoursePack.id !== 0;
			$scope.checkbox.liveCourse = $scope.selectedLiveCoursePack.id !== 0;
		}
		$scope.currentPackageIndex = index;
		$scope.freshSinglePackageData = $scope.freshPackageData[index];
		$scope.packPrice = $scope.freshSinglePackageData.varieties[0][3];
		$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
		$scope.setTestNo($scope.packPrice);
		$timeout(function() {
			$(".mob_bundleListClose > span").click(function(){$(this).children().eq(1).toggleClass('fa-plus');$(this).children().eq(1).toggleClass('fa-minus');$(this).next().toggle('slow');});
		}, 500);
	};
	$scope.pack_discount = function (price, orig_price) {
		return Math.round(((orig_price-price)/orig_price)*100);
	}
	$scope.max_discount = function () {
		let maximun_discount = 0;
		if ($scope.freshSinglePackageData.varieties) {
			for(let single_element of $scope.freshSinglePackageData.varieties) {
				let discount = $scope.pack_discount(single_element[0], single_element[1]);
				maximun_discount = discount > maximun_discount ? discount : maximun_discount;
			}
		}
		return maximun_discount;
	};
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
	$scope.redirectPack = function () {
		function redirectPack() {
			let val = $("input:radio[name=radio-group-normal]:checked").val();
			let redirect_cookie = getCookie('gram_hatt_special_user') || getCookie('vle_buy_package');
			if (redirect_cookie) {
				let decoded_data = atob(redirect_cookie);
				let pack_url_encoded = btoa(`${location.origin}${val}`);
				val = `${decoded_data}&p=${pack_url_encoded}`;
			}
			else {
				if (val.includes('?')) {
					val += "&source=exam&id="+$scope.l2_id;
				}
				else {
					val += "?source=exam&id="+$scope.l2_id;
				}
			}
			if(val){
				if ($scope.cookie_for_iPhone !== null) {
					let msg_parent = {
						'if_action': 'checkout_button_clicked',
						'if_data': val
					}
					parent.postMessage(msg_parent, "*");
				} else {
					location.href = val;
				}
			}
		}
		if ($scope.is_priveledged_client) {
			if ($scope.cookie_for_iPhone !== null) {
				// We have called "redirectPack" instead of relying on below, because when its called in callback, then there is a delay.
				redirectPack();
			} else {
				CUSTOM_MOENGAGE_NAMESPACE.moengageBuyNow().then(() => {
					redirectPack();
				}).catch(err => {
					return err;
				});
			}
		}
		else {
			redirectPack();
		}
	}
	$scope.redirectBundlePack = function () {
		let testSeriesPackId = $scope.selectedTsPack.id;
		let bookPackId = $scope.selectedBookPack.id;
		let piPackId = $scope.selectedPiPack.id;
		let ebcoPackId = $scope.selectedebookCoursePack.id;
		let vdcoPackId = $scope.selectedVideoCoursePack.id;
		let lccoPackId = $scope.selectedLiveCoursePack.id;
		function encodeQueryData(query) {
			let url_param = [];
			for (let i in query)
				url_param.push(`${encodeURIComponent(i)}=${encodeURIComponent(query[i])}`);
			return url_param.join('&');
		}
		let query_parameters = {};
		if(testSeriesPackId !== 0) {
			query_parameters['ts_pack_id'] = testSeriesPackId;
		}
		if(bookPackId !== 0) {
			query_parameters['book_pack_id'] = bookPackId;
		}
		if(piPackId !== 0) {
			query_parameters['pi_pack_id'] = piPackId;
		}
		if(ebcoPackId !== 0) {
			query_parameters['ebco_id'] = ebcoPackId;
		}
		if(vdcoPackId !== 0) {
			query_parameters['vdco_id'] = vdcoPackId;
		}
		if(lccoPackId !== 0) {
			query_parameters['lcco_id'] = lccoPackId;
		}
		let url = `/cart/exam_package/0?source=exam&id=${$scope.l2_id}&${encodeQueryData(query_parameters)}`;
		if ($scope.cookie_for_iPhone !== null && !$scope.show_unlock_package) {
			let msg_parent = {
				'if_action': 'checkout_button_clicked',
				'if_data': url
			}
			parent.postMessage(msg_parent, "*");
		} else {
			// I used this error handling because sometimes the moengage is not working and we are unable to redirect to the given URL.
			try {
				if($scope.show_unlock_package) {
					let msg_parent = {
						'if_action': 'checkout_button_clicked',
					}
					parent.postMessage(msg_parent, "*");
					url += `&l2_id=${$scope.l2_id}`;
				}
				CUSTOM_MOENGAGE_NAMESPACE.moengageBuyNow().then(_ => location.href = url).catch(err => err);
			}
			catch (err) {
				console.log(err.message);
				location.href = url;
			}
		}
	}	 

	let refreshDataEBookDescription = function() {
		let eb_book_course_id = $scope.selectedebookCoursePack ? $scope.selectedebookCoursePack.id : $scope.bundlePackage.ebook_course[$scope.bundlePackage.ebook_course.length-1][0];
		let result_html = `<ul style="background: #fff;padding-left: 30px;border-radius: 0 0 2% 2%;" class="tsUn_ExamLevel_first sub_package allBundle_examsTest popup_modal">`;
		for (let ebook_data in $scope.bundlePackage.ebook_course) {
			if ($scope.bundlePackage.ebook_course[ebook_data][0] == eb_book_course_id) {
				for (let e_book in $scope.bundlePackage.ebook_course[ebook_data][7]) {
					result_html += `<li class="tsUn_ExamHover"><span title=${$scope.bundlePackage.ebook_course[ebook_data][7][e_book]}><i class="fa fa-check-circle" style="transform: translateY(0px);"></i>${$scope.bundlePackage.ebook_course[ebook_data][7][e_book]}</span></li>`;
				}
				$scope.total_ebooks = $scope.bundlePackage.ebook_course[ebook_data][7].length
				break;
			}
		}
		result_html += `</ul>`;
		$scope.ebookDescriptionBindHtml = $sce.trustAsHtml(result_html);
	}

	let refreshData = function(html) {
		if (!html) return;
		let result_html = "",
			data = JSON.parse(html),
			rawData = data.descendents;
		if (Object.entries(rawData).length < 3) {
			column_count = Object.entries(rawData).length;
		}
		for (let [key, value] of Object.entries(rawData)) {
			result_html += `<li class="tsUn_ExamHover mob_bundleListClose"><span title="${key}"><i class="fa fa-check-circle"></i>${key} <i class="fa fa-plus ts_Mob_plus" aria-hidden="true"></i></span>`;
			result_html += `<div class="Mob_Bundle_Hoverblock Bundle_hideBoxOpen">
					<ul class="Hover_allExam">`;
			for (let [key1, value1] of Object.entries(value)) {
				result_html += `<li title="${key1}">${key1}</li>`;
			}
			result_html += `</ul>
			</div>`;
			result_html += `</li>`;
		}
		//Replaced var with let for all local scope of the function. Optimized concatenation of resultant html.
		result_html = `
			<ul class="tsUn_ExamLevel_first ts_Bundle ts_MobileBundle" style="-moz-column-count:1;-webkit-column-count:1;column-count:1;padding: 4%;">
				${result_html}
			</ul>`;
		return result_html;		
	}
	$scope.megaPackDown = function() {
		$timeout(function(){
			let all_package = $(".tsUn_ExamScroll");
			let down_keys = $(".un_pkg_down");
			let client_height = all_package[1].client_height;
			let scroll_height = all_package[1].scroll_height;
			if(client_height < scroll_height) {
				down_keys[1].style.display = 'flex';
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
				$timeout(function() {
					var meta_title = $('meta[name=title]').attr("content");
					var meta_description = $('meta[name=description]').attr("content");
					if (!meta_title) {
						$("head").append(`<meta name="title" content="${title} Mock Test ${new Date().getFullYear()} | ${title} Online practice Test Series">`);
					}
					if (!meta_description) {
						$("head").append(`<meta name="description" content="The most expected ${title} mock test questions - ${title} online test series by ${brand_name}. Practice ${title} mock exam & pass in a single attempt. ✓Latest Exam Patterns. Enroll now!">`);
					}
				}, 200);
			}
			else {
				$("head").append(`<meta name="title" content="${title} Mock Test ${new Date().getFullYear()} | ${title} Online practice Test Series">`);
				$("head").append(`<meta name="description" content="The most expected ${title} mock test questions - ${title} online test series by ${brand_name}. Practice ${title} mock exam & pass in a single attempt. ✓Latest Exam Patterns. Enroll now!">`);
			}
			var page_data = response.data.page_data;
			getL2AllArticles(page_data);
			if (page_data[0]) {
				$scope.FirstElement = [page_data[0].sidebar_title, page_data[0].card_title, getModifiedArticleDesc(page_data[0])];
				angular.forEach(page_data, function(value, index) {
					$scope.leftSideBar.push([value.sidebar_title, value.card_title, getModifiedArticleDesc(value)]);
				});
			}
			getArticleDataMappingWithId();
			if (response.data.page_title) {
		        $('title').text(response.data.page_title);
			}
			if (response.data.hide_breadcrumb) {
				$('.mobEx_Series_Breadcrumb').hide();
			}
			else {
				$('.mobEx_Series_Breadcrumb').show();
			}

			$timeout(function(){
				$scope.quest_paper_tab_r_button = true;
			}, 500);
		},
		function(error) {
			$("head").append(`<meta name="title" content="${title} Online Test Series | Free  Mock Tests  & Practice Paper Sets…">`);
			$("head").append(`<meta name="description" content="Prepare for ${title} with India's Best Online Test Series based on latest pattern. Get Free Mock Tests, Sample Papers and Study Materials. Boost your Preparation with ${brand_name} & Attempt your first test absolutely free, enroll now.">`);
			$('.mobEx_Series_Breadcrumb').show();
			console.log("Something went wrong! Please try again later!");
		});
	}
	$scope.transformSpace = function(data) {
		return data ? data.replace(/[^a-zA-Z0-9]/g,'_') : data;
	}
	$scope.parseYourJSON = function (arg) {
		return arg ? JSON.parse(arg) : arg;
	}
	$scope.left_scroll_ques = function() {
		let element = $(".quest_paper_tab");
		element.animate( { scrollLeft: '-=150' }, 500);
	}
	$scope.right_scroll_ques = function() {
		let element = $(".quest_paper_tab");
		element.animate( { scrollLeft: '+=150' }, 500);
	}

	function hideRightLeftArrow() {
		if($(".quest_paper_tab")[0].scrollLeft > 0) {
			$('#getTs_left_button').parent().show();
		} else {
			$('#getTs_left_button').parent().hide();
		}
		if($(".quest_paper_tab")[0].scrollWidth - $(".quest_paper_tab")[0].clientWidth > Math.ceil($(".quest_paper_tab")[0].scrollLeft)) {   // when the remaining width is greater than the scroll unit
			$('#getTs_right_button').parent().show();
		} else {
			$('#getTs_right_button').parent().hide();
		}
	}

	$scope.showTabArrow = function () {
        $timeout(function(){
            let scrollable_div = document.querySelector('#navigation_bar');
            if (scrollable_div.scrollWidth > scrollable_div.clientWidth) {
                $scope.quest_paper_tab_button = true;
            } else {
                $scope.quest_paper_tab_button = false;
            }
        }, 0);
    }

	//Scrolling paddles for navigation bar end
	$scope.scrollClick = function(name) {
		$scope.scrollClickName = name;
	}
	$scope.setTestNo = function (arg) {
		if(!$scope.ft_allow_package_l5_test_limit) {
			return;
		}
		var index = $scope.freshSinglePackageData.varieties.findIndex(arr => arr[3] == arg);
		if (index > -1) {
			$scope.totalTestCount = $scope.freshSinglePackageData.varieties[index][6];
		}
	};
	$scope.defaultPackSelect = function (data) {
		if(!data || data.length == 0) return;
		return data[data.length-1][3];
	};

	var generateStructureData = function () {
		if ($scope.schemaGenerated) return;
		let title = document.getElementById('L2_name').textContent;
		let brand_name = document.getElementById('brand_name').textContent;
		let sku_raw = '';
		let all_reviews = '';
		let all_offers = '';
		for(let i=0; i<7; i++) {
			sku_raw += $scope.l2_id;
			if (i > 3) continue;
			let temp_ratingValue = getRangeValue(4.8, 4.9);
			let r = `{
				"@type": "Review",
				"reviewRating": {
					"@type": "Rating",
					"ratingValue": "${temp_ratingValue}",
					"bestRating": "5"
				},
				"author": {
					"@type": "Person",
					"name": "${getReviewPersonName($scope.l2_id, i)}"
				}
			},`;
			all_reviews += r;
		}
		all_reviews = all_reviews.slice(0, all_reviews.length-1);
		for(let i=0; i<$scope.freshPackageData.length; i++) {
			let f = `{
				"@type": "Offer",
				"url": "${location.origin+location.pathname}",
				"name": "${$scope.freshPackageData[i].name}",
				"priceCurrency": "INR",
				"price": "${$scope.freshPackageData[i].varieties[0][0]}",
				"priceValidUntil": "2022-08-26",
				"availability": "http://schema.org/InStock",
				"seller": {
					"@type": "Organization",
					"name": "${brand_name}"
				}
			},`;
			all_offers += f;
		}
		all_offers = all_offers.slice(0, all_offers.length-1);
		let sku = Math.abs(sku_raw).toString(32);
		let str = new Date().getTime();
		let a = `<script type = "application/ld+json" > {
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
						"name": "${brand_name} Testseries"
						}
					},
					{
						"@type": "ListItem",
						"position": 2,
						"item": {
						"@type": "WebPage",
						"@id": "${location.origin + '/exams/' + document.getElementById('L0_url').innerText + '/' + $scope.l2_id}",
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
				"dateModified": "${new Date(new Date().setDate(new Date().getDate() - 1)).toISOString()}",
				"author": {
					"@type": "Person",
					"name": "Rohit Manglik",
					"url": ""
				},
				"publisher": {
					"@type": "Organization",
					"name": "${brand_name}",
					"url": "https://edugorilla.com/",
					"logo": {
						"@type": "ImageObject",
						"url": "${location.origin}/static/images/og_image.png"
					}
				},
				"description": "The most expected ${title} mock test questions - ${title} online test series by ${brand_name}. Practice ${title} mock exam & pass in a single attempt. ✓Latest Exam Patterns. Enroll now!",
				"keywords": ["${title}","${title} Mock Test","${title} Mock Tests","${title} Test Series","${title} Online Test Series","${title} Practice Test","${title} Syllabus","Notification for ${title}","Application Details of ${title}","${title} Eligibility Criteria","${title} Exam Pattern","Vacancy Details for ${title}","${title} Exam Date","${title} Cut off]"]
				},
				{
				"@type": "Product",
				"name": "${$scope.all_test.name}",
				"image": [
					"${location.origin}/static/images/L0_Images/${$scope.l2_id}.png"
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
					"reviewCount": "${parseInt($scope.l2_id / 10 * $scope.l2_id.toString().length * 2 + 1800000 + str / 100000000)}"
				},
				"offers": [
					${all_offers}
				]
			}]
		} </script>`;
		$scope.schemaGenerated = true;
		$("head").append(a);
	};

	//This method loads the books only when the modal is opened. Not at the page load. Objective - Increase page performance.
	$scope.loadBookImages = () => {
		$('.book-modal-image img').each((index, item) => {
			let key = $scope.bookImagesOrder[index];
			//Do not show the minified image if the index is 0. Rather go to the full version.
			if(index === 0){ key = 'drop_box_cover_page_minified_image_path'; }
			$(item).attr('src',`${$scope.selectedBookPack.imageUrlsJson[key]}`);
		});
		$('.book-modal-main-image img').each((index, item) => {
			let key = $scope.bookImagesOrder[index];
			//Do not show the minified image if the index is 0. Rather go to the full version.
			if(index === 0){ key = 'drop_box_cover_page_minified_image_path'; }
			$(item).attr('src',`${$scope.selectedBookPack.imageUrlsJson[key]}`);			
		});
	};
	

	let getRangeValue = function (min, max) {
		return Math.round((Math.random()*(max-min)+min) * 10) / 10;
	};

	let getReviewPersonName = function (l2_id, review_index) {
		let random_user_name_list = ['Aarav', 'Aarush', 'Aayush', 'Avyaan', 'Advik', 'Akarsh', 'Anay', 'Atharva', 'Arhaan', 'Ahaan', 'Arnav', 'Adhrit', 'Aryaman', 'Bhaavik', 'Bhavin', 'Chitaksh', 'Daksh', 'Darshit', 'Devansh', 'Dhanuk'];
		let name_index = (l2_id%10) + review_index;
		name_index = name_index > name_index.length ? name_index.length - 1 : name_index;
		return random_user_name_list[name_index];
	};

	$scope.readMore = function () {
		$(".firstAbout").css('max-height', 'unset');
		$('.read_more').hide();
	};
	// Get text data for different languages from json file to use on page
	function getVernacularTextContent(lang_code) {
		var json_file_path= 'static/json/final_static_text_json/ecatalog_L2Single_'+lang_code+'.json'
		$http.get(json_file_path).then(function Success(response) {
			$scope.vernacularStaticTextContent = response.data;
		},
		function Error(response) {
			if (response.status == 404) {
				getVernacularTextContent("1")
			}
		});
	}

	function checkOverflow() {
		let elements = document.querySelectorAll('.firstAbout');
		elements.forEach(function(element) {
			if (element.scrollHeight <= element.clientHeight) {
				$scope.hide_read_more_btn = false;
			} else {
				$scope.hide_read_more_btn = true;
			}
		});
	}
	
	// initialize language code
	function getLanguageCode() {
		var languageCode = $.cookie("lang") || getDefaultLang();
		if (!languageCode) {
			languageCode = "1"
		}
		return languageCode
	};

	function getL2AllArticles(data) {
		let article_data_ds = {};
		angular.forEach(data, function(value, index) {
			article_data_ds[value['url_slug']] = value['sidebar_title'];
		});
		$scope.articles_data = article_data_ds;
	}

	function getModifiedArticleDesc(data) {
		let desc_str = data.card_desc;
		$('body').append('<div id="temp_div" hidden></div>');
		$('#temp_div').html(desc_str);
		// Find all anchor tags
		let tags = $('#temp_div').find('a');
		angular.forEach(tags, function(value, index) {
			let href_value = value.getAttribute('href');
			if (href_value !== null) {
				let url_slug = href_value.split('/');
				if (url_slug[url_slug.length - 1] !== "" && url_slug[url_slug.length - 1] in $scope.articles_data) {
					let event_listener_str = `slide_to_selected('${$scope.transformSpace($scope.articles_data[url_slug[url_slug.length - 1]])}')`;
					desc_str = desc_str.replaceAll(`href="${href_value}"`, `onclick="${event_listener_str}" style="cursor: pointer;"`);
				}
			}
		});
		$('#temp_div').remove();
		return desc_str;
	}

	function getCookie(key) {
		let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
		return keyValue ? keyValue[2].replace(/"/g, '') : null;
	}

	// Moengage event to send start test info
	$scope.startTestMoengageEvent = function (test_details, event) {
		event.preventDefault();
		let test_id = parseInt(test_details[5].split('/')[2]);
		let test_name = test_details[0];
		let test_url = window.location.origin + test_details[5];
		let test_type = test_details[9];
		if ($scope.is_priveledged_client) {
			CUSTOM_MOENGAGE_NAMESPACE.moengageStartTest(test_id, test_name, test_url, test_type).then((value)=>{
				location.href = $(event.target)[0].href;		
			}).catch((err)=>{
				return err;
			});
		}
		else {
			location.href = $(event.target)[0].href;
		}
	}

	// Hiding header and footer for iframe in iPhone using postMessage
	if($scope.cookie_for_iPhone !== null){
		$scope.openTestApplication = function(test_details){
			let test_url_iPhone = window.location.origin + test_details[5];
			let msg_parent = {
				'if_action': 'test_start_link_clicked',
				'if_data': test_url_iPhone
			}
			parent.postMessage(msg_parent, "*");
		}
	}

	$scope.copyTestUrl = (test_id) => {
		// Function to copy the test url to clipboard
		navigator.clipboard.writeText(location.origin + test_id)
		.then(() => {
			$scope.generateAlert(true, "Test URL copied to clipboard.");
		})
		.catch(err => {
			$scope.generateAlert(false, "Failed to copy");
		});
	}

	$scope.generateAlert = (status, msg) => {
		// function to generate alert on top of the page
		$('.egAlertTop div').removeClass('alert-success');
		$('.egAlertTop div').removeClass('alert-danger');
		if (status) {
			$('.egAlertTop div').addClass('alert-success');
			$('.egAlertTop div strong').html(msg);
		} else {
			$('.egAlertTop div').addClass('alert-danger');
			$('.egAlertTop div strong').html(msg);
		}
		$(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
	}

	// Moengage event to send re-attempt test info
	$scope.re_attemptTestMoengageEvent = function (test_details, event) {
		event.preventDefault();
		let test_id = parseInt(test_details[5].split('/')[2]);
		let test_name = test_details[0];
		let test_url = window.location.origin + test_details[5];
		let test_type = test_details[9];
		if ($scope.is_priveledged_client) {
			CUSTOM_MOENGAGE_NAMESPACE.moengageReAttemptTest(test_id, test_name, test_url, test_type).then((value)=>{
				location.href = $(event.target)[0].href;			
			}).catch((err)=>{
				return err;
			});
		}
		else {
			location.href = $(event.target)[0].href;
		}
	}

	// Moengage event to send start quiz info
	$scope.quizStartMoengageEvent = function (quiz_details, event) {
		event.preventDefault();
		let quiz_id = parseInt(quiz_details.id);
		let quiz_name = quiz_details.name;
		if ($scope.is_priveledged_client) {
			CUSTOM_MOENGAGE_NAMESPACE.moengageQuizStart(quiz_id, quiz_name).then((value)=>{
				location.href = $(event.target)[0].href;			
			}).catch((err)=>{
				return err;
			});
		}
		else {
			location.href = $(event.target)[0].href;
		}
	}

	//To get the total amount of the package selected
	$scope.getTotalAmount = () => {
		let selected_packs_price = 0;
		if($scope.selectedTsPack.id !== 0) {
			selected_packs_price += $scope.selectedTsPack.pack[0];
		}
		if($scope.selectedPiPack.id !== 0) {
			selected_packs_price += $scope.selectedPiPack.pack[2];
		}
		if($scope.selectedBookPack.id !== 0) {
			selected_packs_price += $scope.selectedBookPack.pack[2];
		}
		if($scope.selectedebookCoursePack.id !== 0) {
			selected_packs_price += $scope.selectedebookCoursePack.pack[5];
		}
		if($scope.selectedVideoCoursePack.id !== 0) {
			selected_packs_price += $scope.selectedVideoCoursePack.pack[5];
		}
		if($scope.selectedLiveCoursePack.id !== 0) {
			selected_packs_price += $scope.selectedLiveCoursePack.pack[6];
		}
		return selected_packs_price;
	}

	function getArticleDataMappingWithId() {
		let mapping_data = {};
		angular.forEach($scope.leftSideBar, function(data, idx) {
			if (idx == 0) {
				$scope.current_article_id = $scope.transformSpace(data[0]);
			}
			mapping_data[$scope.transformSpace(data[0])] = data;
		});
		$scope.article_mapping_with_nav_bar_ids = mapping_data;
	}

	function isMobile() {
		let check = false;
		// For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
		(function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
		return check;
	}

	function convertToIndianNumberSystem(number) {
		if (number >= 10000000) {
			number = Math.floor(number / 10000000) + ' ' + $scope.vernacularStaticTextContent['user_count_text'][0]
		}
		else if (number >= 100000) {
			number = Math.floor(number / 100000) + ' ' + $scope.vernacularStaticTextContent['user_count_text'][1]
		}
		else if (number) {
			number = number.toLocaleString('en-IN');
		}
		return number;
	}

	CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterFunction = function(error_msg=null) {
		// Prepare Ds to send for moengage attributes
		return {
			'type': error_msg == null ? "success" : "failed",
			'custom_platform': isMobile() ? "mweb" : "web",
			'utm_source': url_param.utm_source,
			'error_msg': error_msg !== null ? error_msg : null,
			'selected_language': getLanguageCode() === '1' ? 'English' : 'Hindi',
			'campaign_name': url_param.campaign_name
		}
	};

	CUSTOM_MOENGAGE_NAMESPACE.commonAttributeUpdaterPackageFunction = function() {
		if($scope.selectedTsPack !== undefined && $scope.currentPackageIndex === 0) {
			return {
				'exam_id': parseInt($window.location.href.split('/tests/')[1].split('/')[0]),
				'exam_name': $('#L2_name').text(),
				'ts_pack_id': $scope.selectedTsPack.id !== 0 ? parseInt($scope.selectedTsPack.id) : null,
				'ts_validity': $scope.selectedTsPack.id !== 0 ? parseInt($scope.selectedTsPack.pack[2]) : null,
				'ts_pack_name': $scope.selectedTsPack.id !== 0 ? $scope.bundlePackName : null,
				'mi_pack_id': $scope.selectedPiPack.id !== 0 ? parseInt($scope.selectedPiPack.id) : null,
				'mi_pack_session': $scope.selectedPiPack.id !== 0 ? parseInt($scope.selectedPiPack.pack[1]) : null,
				'mi_pack_name': $scope.selectedPiPack.id !== 0 ? mi_pack_name : null,
				'book_pack_id': $scope.selectedBookPack.id !== 0 ? parseInt($scope.selectedBookPack.id) : null,
				'book_name': $scope.selectedBookPack.id !== 0 ? $scope.selectedBookPack.pack[1] : null,
				'ebco_id': $scope.selectedebookCoursePack.id !== 0 ? parseInt($scope.selectedebookCoursePack.id) : null,
				'ebco_name': $scope.selectedebookCoursePack.id !== 0 ? $scope.selectedebookCoursePack.pack[1] : null,
				'ebco_image': $scope.selectedebookCoursePack.id !== 0 ? $scope.selectedebookCoursePack.pack[3] : null,
				'vdco_id': $scope.selectedVideoCoursePack.id !== 0 ? parseInt($scope.selectedVideoCoursePack.id) : null,
				'vdco_name': $scope.selectedVideoCoursePack.id !== 0 ? $scope.selectedVideoCoursePack.pack[1] : null,
				'vdco_image': $scope.selectedVideoCoursePack.id !== 0 ? $scope.selectedVideoCoursePack.pack[3] : null,
				'lcco_id': $scope.selectedLiveCoursePack.id !== 0 ? parseInt($scope.selectedLiveCoursePack.id) : null,
				'lcco_name': $scope.selectedLiveCoursePack.id !== 0 ? $scope.selectedLiveCoursePack.pack[1] : null,
				'lcco_image': $scope.selectedLiveCoursePack.id !== 0 ? $scope.selectedLiveCoursePack.pack[4] : null,
				'amount': parseInt($scope.getTotalAmount()),
				'package_name': $scope.active_packages !== '' ? $scope.active_packages : null
			}
		} else {
			let ts_pack_details_multi_type = $("input:radio[name=radio-group-normal]:checked").val();
			return {
				'exam_id': parseInt($window.location.href.split('/tests/')[1].split('/')[0]),
				'exam_name': $('#L2_name').text(),
				'ts_pack_id':  parseInt(ts_pack_details_multi_type.split('/')[3]),
				'ts_validity': parseInt($scope.freshSinglePackageData.varieties.filter(index => index[3] == ts_pack_details_multi_type)[0][2]),
				'ts_pack_name': $scope.freshSinglePackageData.name,
				'mi_pack_id': null,
				'mi_pack_session': null,
				'mi_pack_name': null,
				'book_pack_id': null,
				'book_name': null,
				'ebco_id':  null,
				'ebco_name':  null,
				'ebco_image': null,
				'vdco_id':  null,
				'vdco_name':  null,
				'vdco_image': null,
				'lcco_id':  null,
				'lcco_name':  null,
				'lcco_image': null,
				'amount': parseInt($scope.freshSinglePackageData.varieties.filter(index => index[3] == ts_pack_details_multi_type)[0][0]),
				'package_name': $scope.freshSinglePackageData.name
			}
		}
	}

	CUSTOM_MOENGAGE_NAMESPACE.commonAttributeL0ExamUpdaterFunction = function() {
		return {
			'exam_category_name': $('#L0_name').text() !== '' ? $('#L0_name').text() : null,
			'exam_category_id': $('#L0_id').text() !== '' ? Number($('#L0_id').text()) : null,
			'exam_category_url': $('#L0_url').text() !== '' ? `${location.origin + '/exams/' + $('#L0_url').text() + '/' + $('#L0_id').text()}` : null
		}
	}

	CUSTOM_MOENGAGE_NAMESPACE.commonAttributeL1ExamUpdaterFunction = function() {
		return {
			'exam_sub_category_name': $('#L1_name').text() !== '' ? $('#L1_name').text() : null,
			'exam_sub_category_id': $('#L1_id').text() !== '' ? Number($('#L1_id').text()) : null,
			'exam_sub_category_url': $('#L1_url').text() !== '' ? location.origin + $('#L1_url').text() : null
		}
	}

	CUSTOM_MOENGAGE_NAMESPACE.commonAttributeL2ExamUpdaterFunction = function() {
		return {
			'exam_name': $('#L2_name').text() !== '' ? $('#L2_name').text() : null,
			'exam_id': $('#L2_id').text() !== '' ? Number($('#L2_id').text()) : null,
			'exam_url': document.location.href
		}
	}

	CUSTOM_MOENGAGE_NAMESPACE.commonAttributeTestUpdaterFunction = function(test_id, test_name, test_url, test_type) {
		return {
			'test_id': test_id,
			'test_name': test_name,
			'test_url': test_url,
			'test_type': test_type ? 'free_test' : "paid_test"
		}
	}

	CUSTOM_MOENGAGE_NAMESPACE.commonAttributeQuizUpdaterFunction = function(quiz_id, quiz_name) {
		return {
			'quiz_id': quiz_id,
			'quiz_name': quiz_name
		}
	}
	
	$scope.scrollToSelectedNavigation = function (id) {
		let navPosition = $('#navigation_bar').scrollLeft();
		if (!navPosition && navPosition != 0) return;
		if ($('#' + id).length) {
			let elemPosition = $('#' + id).offset().left;
			$("#navigation_bar").animate({scrollLeft: (elemPosition + navPosition) - 100});
		}
	}
	
	$scope.expandQuizSection = function() {
		$('#physics_quiz').show();
		$('#down_up_icon').attr('class', 'fa fa-caret-up');
	}
    $scope.removeLoaderAndMakeBodyBeneathVisibleModalUnscrollable = () => {
        // Add event listeners such that the body is and isn't scroll-able when modal is visible and not respectively
        $('.modal').on('show.bs.modal', () => {
            $('body').css('overflow-y', 'hidden')
        });
        $('.modal').on('hide.bs.modal', () => {
            $('body').css('overflow-y', 'auto')
        });
        removeBaseLoader();
    }
	$scope.convertToNumberSystem = function (number, ft_allow_international_currency) {
		if (ft_allow_international_currency) {
			// Convert count into international number system format
			if (number > 1000000000) {
				number = Math.floor(number/1000000000);
				number = `${number} Billion+`;
			}
			else if (number > 1000000) {
				number = Math.floor(number/1000000);
				number = `${number} Million+`;
			}
			else if (number) {
				number = number.toLocaleString('en-US');
			}
		} else {
			// Convert count into indian number system format
			if (number > 10000000) {
				number = Math.floor(number/10000000);
				number = `${number} Crore+`;
			}
			else if (number > 100000) {
				number = Math.floor(number/100000);
				number = `${number} Lakh+`;
			}
			else if (number) {
				number = number.toLocaleString('en-IN');
			}
		}
		return number;
	}
}]);
})(angular);