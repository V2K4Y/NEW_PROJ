(function () {

	TestSeries.config(['$locationProvider',function($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);

	TestSeries.service('anchorSmoothScroll', function(){
			
		this.scrollTo = function(eID) {
			let startY = currentYPosition();
			let stopY = elmYPosition(eID);
			stopY = stopY - 100;
			let distance = stopY > startY ? stopY - startY : startY - stopY;
			if (distance < 100) {
				scrollTo(0, stopY); return;
			}
			let speed = 20;
			let step = Math.round(distance / 25);
			let leapY = stopY > startY ? startY + step : startY - step;
			let timer = 0;
			if (stopY > startY) {
				for ( let i=startY; i<stopY; i+=step ) {
					setTimeout("window.scrollTo(0, "+leapY+")", timer * speed);
					leapY += step; if (leapY > stopY) leapY = stopY; timer++;
				} return;
			}
			for ( let i=startY; i>stopY; i-=step ) {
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
				let elm = document.getElementById(eID);
				let y = elm.offsetTop;
				let node = elm;
				while (node.offsetParent && node.offsetParent != document.body) {
					node = node.offsetParent;
					y += node.offsetTop;
				} return y;
			}

		};
		
	});

	// Filter to show the package price per month
	TestSeries.filter('packagePrice', function() {
		return function(pack_price, duration) {
			let pack_price_per_month = parseFloat(pack_price) / Math.round((parseInt(duration)/30));
			let pack_price_string = `${Math.round(pack_price_per_month)}`;
			return pack_price_string;
		};
	});

TestSeries.controller('TestDetailsCtrl', ['$scope', '$rootScope', '$sce', '$http', '$window', '$location', '$q', '$timeout', '$interval', 'anchorSmoothScroll', function($scope, $rootScope, $sce, $http, $window, $location, $q, $timeout, $interval, anchorSmoothScroll){
	$scope.toTrustedHTML = function(html) {
		return $sce.trustAsHtml(html);
	}
	$('body').on('client_features_status_created', function() {
		$scope.currency_symbol = getCurrencySymbol();
		$scope.getAppCreatedStatus();
		$scope.ft_active_creator_mode = checkCreatorModeStatus();
	});
	$('body').on('client_meta_created', function() {
		$scope.getClientCookieMetaData();
	});
	$('body').on('language_set', function() {
		$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
		getVernacularTextContent(getLanguageCode());
	});
	$scope.goToUnlock = function (arg) {
		if($scope.allow_clients_to_see_package === false && arg === 'unlockTest'){
			return;
		}
		$timeout(function() {
			$location.hash(arg);
			anchorSmoothScroll.scrollTo(arg);
		}, 100);
	}
	$(window).scroll(function() {
		let about_exam = $("#about_exam");
		let about_sidebar = $("#side_bar_about_exam");
		if (!about_exam.length || !about_sidebar.length) return;
		let about_exam_top_positin = about_exam.offset().top - $(window).scrollTop();
		let about_exam_sidebar_height = $("#side_bar_about_exam").outerHeight(true);
		// Get the next section (`exam_faq` if exists, otherwise `unlockTest`)
		let faqs_or_unlock_section = $("#exam_faq").length ? $("#exam_faq") : $("#unlockTest");
		if (faqs_or_unlock_section.length > 0) {
			// Calculate the position of the next section after "About Exam"
			let faqs_or_unlock_section_position = faqs_or_unlock_section.length ? Math.max(faqs_or_unlock_section.offset().top - $(window).scrollTop() - 75 - 30, 0) : Number.MAX_VALUE;
			if($scope.is_about_us_section_sticky && about_exam_top_positin < 70 && about_exam_sidebar_height < faqs_or_unlock_section_position) {
				// If the about_exam section is near the top and its sidebar height is within range
				$("#side_bar_about_exam").css('position','fixed');
				$('#side_bar_about_exam').css('top','70px');
			}else {
				$("#side_bar_about_exam").css('position','relative');
				$('#side_bar_about_exam').css('top','0px');
				$('.exams_description').css('left','0px');
			}
		}
	});
	$scope.current_article_id = null;
	$scope.slide_to_next_heading = function (id) {
		$(".sidebar_about").removeClass("active");
		$(`#side_bar_${id}`).addClass("active");
		$scope.goToUnlock(id);
	}
	$scope.showArticle = function(id){
		$(".sidebar_about").removeClass("active");
		$(`#side_bar_${id}`).addClass("active");
		$scope.goToUnlock("exam_course_test_section_id")
		// Here use $evalAsync to update the variable without angular event calling
		// For more info visit: https://stackoverflow.com/questions/23128220/angularjs-scope-apply-gives-this-error-error-rootscopeinprog/33585706
		$scope.$evalAsync(function() {
			$scope.current_article_id = id;
		});
	}

	$scope.min_converter = function(sec_) {
		let min = Math.floor(sec_/60);
		let sec = Math.floor(sec_ - (min*60));
		return min + " " + $scope.vernacularStaticTextContent['time_text'][0] + " " + ((sec>0) ? sec + " " + $scope.vernacularStaticTextContent['time_text'][1]: "");
	}
	$scope.all_packages_combined_name = "";
	$scope.allow_clients_to_see_package = false;
	$scope.show_name = "";
	$scope.zero_test = 0;
	$scope.all_test = {};
	$scope.sub_data = $scope.package_data = [];
	$scope.showValue = $scope.moreValue = $scope.pk = ajaxLoadingPk = $scope.zero_L5 = package_loader_animation = false;
	$scope.ajaxLoading = false;
	$scope.is_first_view_api_called = false;
	let scroll_api_call_start_height = 0;
	let is_live_course_api_called = false;
	let is_video_api_called = false;
	let is_elibrary_api_called = false;
	let is_test_api_called = false;
	let is_show_pk_called = false;
	let is_load_desc_called  = false;
	const search_parent_container = document.querySelector('.search_parent_container');
	const eg_search_input = document.getElementById('eg_search_input');
	$scope.is_slider_initialized = false;
	$scope.is_about_us_section_sticky = false;
	$scope.is_sidebar_exam_info_fixed = true;
	$scope.is_sidebar_testseries_fixed = false;
	$scope.is_scroll_parallel_api_called = false;
	$scope.is_unlock_pkg_data_called = false;
	$scope.noPackMsg = "";
	let current_subdata_id = 0;
	$scope.FirstElement = [];
	$scope.main_min_height = "";
	$scope.top = 0;
	$scope.footTop = 0;
	$scope.maxY = "";
	$scope.maxDiscount = 0;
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
    $scope.quizes = [];
	$scope.dropdown = 0;
	$scope.show_more_quizes = 1;
	$scope.show_quizes_section = false;
	$scope.bookImagesOrder = ['drop_box_cover_page_minified_image_path', 'drop_box_second_front_page_image_path', 'drop_box_back_page_image_path', 'drop_box_copyright_image_path'];    // Order of pages of Book bundle for sliding
	$scope.about_exam_data = []; // Test Series Data
	$scope.exam_faq_data = []; // FAQ Data
	$scope.host_name = window.location.host;
	$scope.articles_data = [];
	$scope.app_feature_status_data = [];
	$scope.show_article_individually = false;
	$scope.show_exam_info_data = false;
	$scope.show_exam_info_data = false;
	$scope.article_mapping_with_side_bar_ids = null;
	$scope.start_test_button_key = null;
	$scope.language_code = '1';
	$scope.hide_price_container = false;
	// Hide feature section as requested by the client : erootclasses.com
	$scope.hideKeyFeatureSection = ['erootclasses.com','bnttrading.in','attractabundance.in','minddecodemastery.in','trc360.in'].includes(location.host);
	//Checking if the user is priveleged client
	$scope.is_priveledged_client = WHITELABEL_PRIVILEDGE_CLIENT;
	// Improve CLS score
	$scope.exam_stat = {
		tests_available: 0,
		tests_taken: 0,
		students: 0,
		test_and_quizes: 0
	};
	$scope.l2_id = $window.location.href.split('/tests/')[1].split('/')[0];
	$scope.show_all_data =function() {
		$scope.moreValue = true;
	} 
	$scope.active_packages = '';
	$scope.client_features_configurations = {
		"hide_header_exams_details": $scope.host_name === "testseries.gameacademy.in",
		"hide_test_taken_students_count" : ["testseriespoint.com", "testseries.ferenceo.com", "testseries.marvelprofs.com", "examsharks.in", "exams.heats.co.in", "meritbodhi.com"].includes($scope.host_name),
		"hide_total_users_count": ["testseries.gameacademy.in"].includes($scope.host_name)
	}
	$scope.live_class_course_details = [];
	$scope.ongoing_classes = [];
	$scope.live_class_course_details_modal = [];
	$scope.free_live_class_data = [];
	$scope.video_courses_card_data_deatils = []
	$scope.video_courses_deatils = {};
	$scope.total_product_in_l2 = 0;
	$scope.client_meta_data = {};
	$scope.e_library_course_details = [];
	$scope.e_library_course_details_data = {};
	$scope.app_available = [];
	$scope.brand_name = document.getElementById('brand_name').textContent;

	$scope.live_class_timer = {};
	$scope.qrcode = new QRCode("qrcode");
	$scope.timer = 0;
	/* Currently product define in modal like live class or video course or e-library*/
	$scope.current_product_in_modal = null;
	$scope.current_vdco_id = null;
	$scope.app_feature_name;
	$scope.alert_message = '';
	$scope.additional_course_data = '';
	$scope.total_ebooks_count = 0;
	$scope.bundle_packages_count = 0;
	$scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
	
	let mi_pack_name = "Mock Interviews"
	let url_all_params = new URLSearchParams(window.location.search);
	let url_param = {
		utm_source: url_all_params.get('utm_source'),
		campaign_name: url_all_params.get('campaign_name')
	}

	let selection_rating_data = getSelectionsAndRating(location.pathname.split('/')[2], url_all_params.get('text4'));
	$scope.rating = selection_rating_data.rating;
	$scope.total_selections = selection_rating_data.total_selections;
	// Percent rating for stars fill
	$('.stars-active').css("width", `${$scope.rating * 20}%`);
	$('#rating_user_count').html(`${selection_rating_data.rating_user_count}&nbsp;`);
	CUSTOM_MOENGAGE_NAMESPACE.selection_rating = {'selection': $scope.total_selections, 'rating': $scope.rating};

	$scope.getAppCreatedStatus = function() {
		let features_value = localStorage.getItem('client_features_status');
		if(features_value != null) {
			let features_value_data = JSON.parse(features_value);
			if(features_value_data.hasOwnProperty('ft_ios_app_created') && features_value_data['ft_ios_app_created'] !== '') {
				$scope.app_available.push('iOS');
			}
		}
	}

	$scope.getClientCookieMetaData = function() {
		let client_meta_cookie = $.cookie('client_meta');
		if (client_meta_cookie !== undefined && client_meta_cookie !== null) {
			$scope.client_meta_data = JSON.parse(client_meta_cookie);
			if ($scope.client_meta_data['android_main_app_url'] !== '') {
				$scope.app_available.push('Android');
			}
		}
	}
	$scope.load = function() {
		$scope.getClientCookieMetaData();
		$scope.currency_symbol = getCurrencySymbol();
		$scope.getAppCreatedStatus();
		getVernacularTextContent(getLanguageCode());
		$scope.language_code = getLanguageCode();
		$scope.langLoad();
		$scope.loadDesc();
		if($scope.textDirectionCSS === 'rtl') changeStyleAccordingToLang();
		$scope.appFeatureStatusData();
		if ($scope.is_priveledged_client) {
			CUSTOM_MOENGAGE_NAMESPACE.moengageViewExamPage();
			// If user logged in then trigger the event
			if (getCookie('eg_user')) {
				CUSTOM_MOENGAGE_NAMESPACE.moengageCampaignUserSignedin(error_msg=null);
			}
		}
		// This variable is used to find out dynamic height of desktop nav menu.
		let desktop_nav_menu_offset_height = document.getElementById('desktop_navbar_height').offsetHeight;
		// This is used to set margin top dynamically according to nav menu height in the l2 page sticky nav.
		document.getElementById("sticky_navbar_l2_page").style.top = desktop_nav_menu_offset_height + 'px';
		$scope.showHeaderScanner();
		let client_features_value = localStorage.getItem('client_features_status');
		if (client_features_value) {
			client_features_value = JSON.parse(client_features_value);
			if ('ft_hide_packages' in client_features_value) {
				$scope.hide_price_container = true;
			}
		}
		// Start the load data after viewport is laoded.
		$scope.loadDataOnViewportReady();
	}

	$scope.loadDataOnViewportReady = function () {
		if ($scope.is_first_view_api_called) {
			let promises = [];
			if ($scope.is_scroll_parallel_api_called ) return;

			if ($scope.app_feature_status_data) {
				if (!is_video_api_called && $scope.app_feature_status_data.ft_allow_video_course && $scope.app_feature_status_data.ft_allow_video_course > 0) {
					promises.push($scope.getVideoCourseDetails());
					$scope.is_scroll_parallel_api_called  = true;
					is_video_api_called = true;
				}
				if (!is_elibrary_api_called && $scope.app_feature_status_data.ft_allow_e_library && $scope.app_feature_status_data.ft_allow_e_library > 0) {
					promises.push($scope.getELibraryCourseDetails());
					$scope.is_scroll_parallel_api_called  = true;
					is_elibrary_api_called = true;
				}
				if (!is_test_api_called && $scope.app_feature_status_data.tests_available && $scope.app_feature_status_data.tests_available > 0) {
					promises.push($scope.get_test_details("GET", "/api/v2/ecatalog/L3/" + location.pathname.split('/')[2], "all"));
					$scope.is_scroll_parallel_api_called  = true;
					is_test_api_called = true;
				}
			}
			if (!is_show_pk_called && !$scope.is_unlock_pkg_data_called) {
				promises.push($scope.show_pk());
				is_show_pk_called = true;
			}
			if (!is_load_desc_called) {
				promises.push($scope.loadDesc());
				is_load_desc_called = true;
			}
			$q.all(promises).then(function (_) {
				$timeout(function () {
					$scope.openModalOnRedirectSuccessLogin();
					if (!$scope.is_sidebar_testseries_fixed) {
						$scope.setSideBarPosition();
						$scope.is_sidebar_testseries_fixed = true;
					}
					if ($scope.is_priveledged_client && !$scope.is_slider_initialized) {
						$('.slider').lightSlider({
							loop: true,
							keyPress: true,
							item: 6,
							auto: true,
							pauseOnHover: true,
							responsive: [
								{
									breakpoint: 800,
									settings: {
										item: 4,
										slideMove: 1
									}
								},
								{
									breakpoint: 480,
									settings: {
										item: 2,
										slideMove: 1
									}
								}
							],
							pager: false
						});
						$scope.is_slider_initialized = true; 
					}
					// Allow to set position sticky of exam info section side bar.
					$scope.is_about_us_section_sticky = true;
					// Stop loader after all API calls succeed
					if($scope.textDirectionCSS === 'rtl') changeStyleAccordingToLang();
					$scope.ft_active_creator_mode = checkCreatorModeStatus();
					$scope.content_exam_or_course = $scope.ft_active_creator_mode ? $scope.vernacularStaticTextContent['course_exam_text'][0] : $scope.vernacularStaticTextContent['course_exam_text'][1];
				}, 1000);
				//  Display the footer after the initial view data is loaded.The footer is initially hidden to prevent layout shift (CLS) issues.
				!window.HIDE_FOOTER_FOR_CLIENT ? $('footer').css('display', 'block') : '';
				if ($scope.app_feature_status_data.ft_allow_video_course !== 0) {
					$scope.video_course_heading = $scope.app_feature_status_data.ft_allow_video_course > 1 ? $scope.vernacularStaticTextContent["products_plural_heading"][1] : $scope.vernacularStaticTextContent["products_singular_heading"][1]
					$scope.video_course_tagline = $scope.vernacularStaticTextContent["products_tagline"][1]
				}
				if ($scope.app_feature_status_data.ft_allow_e_library !== 0) {
					$scope.ebook_course_heading = $scope.app_feature_status_data.ft_allow_e_library > 1 ? $scope.vernacularStaticTextContent["products_plural_heading"][2] : $scope.vernacularStaticTextContent["products_singular_heading"][2]
					$scope.ebook_course_tagline = `${$scope.vernacularStaticTextContent["products_tagline"][2]} ${($scope.total_ebooks_count > 1) ? $scope.total_ebooks_count : ''} ${($scope.total_ebooks_count > 1) ?  $scope.vernacularStaticTextContent["books_text"] : $scope.vernacularStaticTextContent["book_text"]}`
					if (getLanguageCode() == "2") $scope.ebook_course_tagline = `${($scope.total_ebooks_count > 1) ? $scope.total_ebooks_count : ''} ${($scope.total_ebooks_count > 1) ?  $scope.vernacularStaticTextContent["books_text"] : $scope.vernacularStaticTextContent["book_text"]} ${$scope.vernacularStaticTextContent["products_tagline"][2]}`;
				}
				$scope.tooltip_title_1 = `${$scope.vernacularStaticTextContent['nav_singular_text'][4]} ${$scope.vernacularStaticTextContent['details']}`;
				$scope.tooltip_title_2 = `${$scope.vernacularStaticTextContent['book_text']} ${$scope.vernacularStaticTextContent['details']}`;
				$scope.tooltip_title_3 = `${$scope.vernacularStaticTextContent['nav_singular_text'][1]} ${$scope.vernacularStaticTextContent['details']}`;
				$scope.tooltip_title_4 = `${$scope.vernacularStaticTextContent['nav_plural_text'][0]} ${$scope.vernacularStaticTextContent['details']}`;
				$scope.tooltip_title_5 = `${$scope.vernacularStaticTextContent['nav_singular_text'][2]} ${$scope.vernacularStaticTextContent['details']}`;
				$scope.unlock_text = $scope.hide_price_container === false ? $scope.vernacularStaticTextContent['tooltip_text'][0] : $scope.vernacularStaticTextContent['tooltip_text'][1];
			});
			// To prevent layout shift, set display to 'block' after the initial view is loaded. 
			const l2_key_feature = document.getElementById('l2_key_feature');
			if (l2_key_feature) l2_key_feature.style.display = 'block';
		} else {
			// If is_first_view_api_called is false, retry after some time
			$timeout($scope.loadDataOnViewportReady, 1000);
		}
	}

	$scope.setPopupLeftRightPartMinMaxHeight = function (product_type) {
		let left_right_min_max_height = {
			'lcco' : [15, 22],
			'vdco' : [25, 32],
			'ebco' : [25, 32]
		};
		// Fix min and max height of left and right part of live class or video course or e-library modal
		let modal_slider_right = window.innerHeight - (left_right_min_max_height[product_type][0]/100)*window.innerHeight;
		let modal_slider_left_max_height = window.innerHeight - (left_right_min_max_height[product_type][1]/100)*window.innerHeight;
		$(".modal_slider_right").css('maxHeight',`${modal_slider_right}px`);
		$(".modal_slider_right").css('minHeight',`${modal_slider_right}px`);
		$(".modal_slider_left").css('maxHeight',`${modal_slider_left_max_height}px`);
		$(".modal_slider_left").css('minHeight',`${modal_slider_left_max_height}px`);
	}

	$scope.convertDayToMonthAndYear = function(days) {
		let month = days/30;
		if (days < 30) {
			let unit = days > 1 ? ' ' + $scope.vernacularStaticTextContent['time_text'][5] : ' ' + $scope.vernacularStaticTextContent['time_text'][4];
			return days + unit;
		} else if (month < 12) {
			let unit = month > 1 ? ' ' + $scope.vernacularStaticTextContent['time_text'][9]  : ' ' + $scope.vernacularStaticTextContent['time_text'][8];
			return month + unit;
		} else {
			let year = days/365;
			let unit = year > 1 ? ' ' + $scope.vernacularStaticTextContent['time_text'][7] : ' ' + $scope.vernacularStaticTextContent['time_text'][6];
			return year + unit;
		}
	}

	$scope.preventDefaultPropertyScrollTop = function(event) {
		event.preventDefault();
	}

	$scope.getELibraryCourseDetails = function(show_loader = false) {
		let req = {
			method: 'POST',
			url: '/api/v2/android/generic_handler',
			data: $.param({
				action: 'get_ebook_courses_with_l2_id',
				l2_id: $scope.l2_id
			}),
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
		};
		return $http(req).then(function (response) {
			let data = response.data;
			if (data.status) {
				if (show_loader) {
					$('#ajax_loading_base').css('display', 'none');
				}
				$scope.is_first_view_api_called = true;
				$scope.show_exam_info_data = true;
				$scope.e_library_course_details = data.result.data;
				$scope.e_library_course_details.forEach((item) => {	
					$scope.total_ebooks_count += item[3];
				})
			}
		},
		function (error) {
			console.log("Something went wrong! Please try again later......!");
		});
	}

	$scope.getDetailsELibraryData = function(ebco_id, overflow_y = false, show_amount_and_btn=false, callback = null) {
		if(overflow_y) {
			document.body.style.overflowY = 'hidden';
		}
		$scope.setPopupLeftRightPartMinMaxHeight('ebco');
		$scope.current_product_in_modal = 'ebco';
		$scope.e_library_accordion_inner_data = {};
		$scope.e_library_accordion_filter_inner_data = {};
		$scope.package_loader_animation = true;
		$scope.e_library_course_details_accordion_data = [];
		$scope.show_amount_and_btn = show_amount_and_btn;
		$scope.current_ebco_id = ebco_id;
		let req = {
			url: `/api/v2/cart/exam_package/0?ebco_id=${ebco_id}`
		};
		$http(req).then(function (response) {
			let data = response.data;
			if (data.status) {
				let is_all_ebooks_free = true;
				$scope.allow_ebooks_download = data.result.data.allow_e_books_download;
				data.result.data.ebook_course_details[6].forEach((ebooks_data) => {
					if (ebooks_data[2] === false) {
						is_all_ebooks_free = false;
					}
				});
				let ebook_course_highlights;
				// Check ebook course decription data is available and assign custom highlights to variable ebook_course_highlights
				if (data.result.data.ebook_course_details[8]) {
					data.result.data.ebook_course_details[8] = JSON.parse(data.result.data.ebook_course_details[8]);
					ebook_course_highlights = data.result.data.ebook_course_details[8].custom_highlights;
				}
				// Assign default highlights in a variable ebook_course_highlights, if custom highlights is not available
				if (!ebook_course_highlights) {
					ebook_course_highlights = data.result.data.ebook_course_details[9];
				}
				$scope.e_library_course_details_data[ebco_id] = [data.result.data.ebook_course_details, is_all_ebooks_free, ebook_course_highlights];
				$scope.e_library_course_details_accordion_data[ebco_id] = [data.result.data.folder_details, data.result.data.ebook_course_details];
				$scope.e_library_course_details_accordion_data[ebco_id][1][6].forEach(e_library_data => {
					if (!(e_library_data[3] in $scope.e_library_accordion_inner_data)) {
						$scope.e_library_accordion_inner_data[e_library_data[3]] = [];
					}
					$scope.e_library_accordion_inner_data[e_library_data[3]].push(e_library_data);
				});
				$scope.e_library_accordion_filter_inner_data = $scope.e_library_accordion_inner_data;
				// Execute callback function for open pdf by url when data is fully loaded.
				if (typeof callback === 'function') {
					callback();
				}
				$scope.total_folder_in_ebco = $scope.e_library_course_details_accordion_data[ebco_id][0] !== undefined ? Object.values($scope.e_library_course_details_accordion_data[ebco_id][0]).length : 0;
				$scope.package_loader_animation = false;
				// Calculate total number of ebooks across all folders
				let total_ebooks = 0;
				Object.values($scope.e_library_accordion_inner_data).forEach(folder_data => {
					total_ebooks += folder_data.length;
				});
				if (eg_search_input) {
					// Show search container if more than one folder or ebook exists (for folder-wise or ebook name-wise search)
					if ($scope.total_folder_in_ebco > 1 || total_ebooks > 1) {
						search_parent_container.style.display = 'flex';
					} else if (total_ebooks === 1) {
						search_parent_container.style.display = 'none';
					}
					// Show placeholder
					if ($scope.total_folder_in_ebco > 1) {
						eg_search_input.placeholder = $scope.vernacularStaticTextContent["search_text"][4];
					} else if (total_ebooks > 1) {
						eg_search_input.placeholder = $scope.vernacularStaticTextContent["search_text"][5];
					}
				}
			}
		},
		function (error) {
			console.log("Something went wrong! Please try again later......!");
		});
	}

	$scope.getTotalFreeEbookInFolder = function(e_library_accordion_list) {
		let total_free_ebook = 0;
		for (let i = 0; i < e_library_accordion_list.length; i++) {
			total_free_ebook = e_library_accordion_list[i][2] ? total_free_ebook + 1 : total_free_ebook;
		}
		return total_free_ebook;
	}

	$scope.getVideoCourseDetails = function(show_loader = false) {
		let req = {
			method: 'POST',
			url: '/api/v2/android/generic_handler',
			data: $.param({
				action: 'get_video_courses_with_l2_id',
				l2_id: $scope.l2_id
			}),
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
		};
		return $http(req).then(function (response) {
			let data = response.data;
			if (data.status) {
				if (show_loader) {
					$('#ajax_loading_base').css('display', 'none');
				}
				$scope.is_first_view_api_called = true;
				$scope.show_exam_info_data = true;
				$scope.video_courses_card_data_deatils = data.result.data;
			}
		},
		function (error) {
			console.log("Something went wrong! Please try again later......!");
		});
	}

	// Function to get the height of the related section
	$scope.getElementHeight = function(selector) {
		$timeout(() => {
			let element = document.querySelector(selector);
			scroll_api_call_start_height += element ? element.offsetHeight : 0;
		}, 1000);
	};
	
	$scope.appFeatureStatusData = function () {
		let req = {
			url: `/api/v1/android/app_feature_status?l2_id=${$scope.l2_id}&get_features_count=1`
		};
		return $http(req).then(function (response) {
			let data = response.data;
			if (data.status) {
				let app_fetaure_status = data.result.data;
				if (app_fetaure_status.ft_allow_live_classes) {
					$scope.total_product_in_l2++;
				}
				if (app_fetaure_status.ft_allow_video_course > 0) {
					$scope.total_product_in_l2++;
				}
				if (app_fetaure_status.ft_allow_e_library > 0) {
					$scope.total_product_in_l2++;
				}
				if (app_fetaure_status.ft_show_quizes) {
					$scope.total_product_in_l2++;
				}
				if (app_fetaure_status.tests_available) {
					$scope.total_product_in_l2++;
				}
				// When the user naviogate to the l2 page from the homepage
				$scope.handlePageRedirection();
				// When the L2 page loads directly via URL, trigger only the first available product API; other APIs are triggered in parallel upon scrolling to the next product.
				$scope.app_feature_status_data = data.result.data;
				// Exam calender data functionality on l2 page
				if ($scope.app_feature_status_data.exam_calender) {
					$scope.key_events_data = [];
					$scope.exam_calendar_data = $scope.app_feature_status_data.exam_calender;
					if($scope.exam_calendar_data.length > 0) {
						Object.keys($scope.exam_calendar_data[0]).forEach((item) => {
							if ($scope.exam_calendar_data[0][item][3]) {
								$scope.exam_calendar_data[0][item][3] = JSON.parse($scope.exam_calendar_data[0][item][3]);
							}
							$scope.key_events_data.push(item);
						});
						$scope.check_events_for_sepration_line = $scope.key_events_data.includes('1') && $scope.key_events_data.includes('4');
					}
				}

				if (!is_live_course_api_called && app_fetaure_status.ft_allow_live_classes && app_fetaure_status.ft_allow_live_classes > 0) {
					$scope.showLiveClaassCourse(true);
					$scope.getElementHeight("#l2_page_live_class");
					is_live_course_api_called = true;
					$scope.live_class_course_heading = app_fetaure_status.ft_allow_live_classes > 1 ? $scope.vernacularStaticTextContent["products_plural_heading"][0] : $scope.vernacularStaticTextContent["products_singular_heading"][0]
					$scope.live_class_course_tagline = $scope.vernacularStaticTextContent["products_tagline"][0]
					return;
				} else if (!is_video_api_called && app_fetaure_status.ft_allow_video_course && app_fetaure_status.ft_allow_video_course > 0) {
					$scope.getVideoCourseDetails(true);
					$scope.getElementHeight("#l2_page_video_course");
					is_video_api_called = true;
					$scope.video_course_heading = $scope.app_feature_status_data.ft_allow_video_course > 1 ? $scope.vernacularStaticTextContent["products_plural_heading"][1] : $scope.vernacularStaticTextContent["products_singular_heading"][1]
					$scope.video_course_tagline = $scope.vernacularStaticTextContent["products_tagline"][1]
					return;
				} else if (!is_elibrary_api_called && app_fetaure_status.ft_allow_e_library && app_fetaure_status.ft_allow_e_library > 0) {
					$scope.getELibraryCourseDetails(true);
					$scope.getElementHeight("#l2_page_e_library");
					is_elibrary_api_called = true;
					$scope.ebook_course_heading = app_fetaure_status.ft_allow_e_library > 1 ? $scope.vernacularStaticTextContent["products_plural_heading"][2] : $scope.vernacularStaticTextContent["products_singular_heading"][2]
					$scope.ebook_course_tagline = `${$scope.vernacularStaticTextContent["products_tagline"][2]} ${($scope.total_ebooks_count > 1) ? $scope.total_ebooks_count : ''} ${($scope.total_ebooks_count > 1) ?  $scope.vernacularStaticTextContent["books_text"] : $scope.vernacularStaticTextContent["book_text"]}`
					if (getLanguageCode() == "2") $scope.ebook_course_tagline = `${($scope.total_ebooks_count > 1) ? $scope.total_ebooks_count : ''} ${($scope.total_ebooks_count > 1) ?  $scope.vernacularStaticTextContent["books_text"] : $scope.vernacularStaticTextContent["book_text"]} ${$scope.vernacularStaticTextContent["products_tagline"][2]}`;
					return;
				} else if (!is_test_api_called && app_fetaure_status.tests_available && app_fetaure_status.tests_available > 0) {
					$scope.get_test_details("GET", "/api/v2/ecatalog/L3/" + location.pathname.split('/')[2], "all", true);
					$scope.getElementHeight("#testseries_container");
					is_test_api_called = true;
					return;
				} else {
					$('#ajax_loading_base').css('display', 'none');
				}
			}
		},
		function (error) {
			console.log("Something went wrong! Please try again later......!");
		});
	}

	$scope.handlePageRedirection = function () {
		// Function to wait for an element and then scroll to it
		function waitForElementAndScroll(selector, scrollTarget) {
			const observer = new MutationObserver(() => {
				if (document.querySelector(selector)) {
					observer.disconnect();
					$scope.scrollToDivNav(scrollTarget);
				}
			});
			observer.observe(document.body, { childList: true, subtree: true });
		}
		// When user rediected from homepage to l2 page then need to call related api by which 
		const query_param = window.location.search;
		if (query_param.includes("lcco_id") && !is_live_course_api_called) {
			$scope.showLiveClaassCourse();
			$scope.getElementHeight("#l2_page_live_class");
			is_live_course_api_called = true;
			waitForElementAndScroll("#l2_page_live_class", 'l2_page_live_class');
		} else if (query_param.includes("vdco_id") && !is_video_api_called) {
			console.log('video course api aclled');
			$scope.getVideoCourseDetails();
			$scope.getElementHeight("#l2_page_video_course");
			is_video_api_called = true;
			waitForElementAndScroll("#l2_page_video_course", 'l2_page_video_course');
		} else if (query_param.includes("ebco_id") && !is_elibrary_api_called) {
			$scope.getELibraryCourseDetails(true);
			$scope.getElementHeight("#l2_page_e_library");
			is_elibrary_api_called = true;
			waitForElementAndScroll("#l2_page_e_library", 'l2_page_e_library');
		} else if (query_param.includes("test_id") && !is_test_api_called) {
			$scope.get_test_details("GET", "/api/v2/ecatalog/L3/" + location.pathname.split('/')[2], "all");
			$scope.getElementHeight("#testseries_container");
			is_test_api_called = true;
			waitForElementAndScroll("#testseries_container", 'testseries_container');
		}
	}

	$scope.togglePopupVideoCourses = function(vdco_id, show_amount_and_btn=false, callback = null) {
		$scope.setPopupLeftRightPartMinMaxHeight('vdco');
		document.body.style.overflowY = 'hidden';
		$scope.current_product_in_modal = 'vdco';
		$scope.current_vdco_id = vdco_id;
		$scope.video_course_accordion_data = {};
		$scope.filtered_video_course_accordion_data = {};
		$scope.total_videos_duration = 0;
		$scope.show_amount_and_btn = show_amount_and_btn;

		let req = {
			url: `/api/v3/cart/exam_package/0?vdco_id=${vdco_id}`
		};
		$http(req).then(function (response) {
			let data = response.data;
			if (data.status) {
				let is_all_videos_free = true;
				data.result.data.video_course_details[6].forEach((videos_data) => {
					if (videos_data[4] === false) {
						is_all_videos_free = false;
					}
				});
				let video_course_highlights;
				// Check video course description data is available and assign custom highlights to variable video_course_highlights
				if (data.result.data.video_course_details[9]) {
					data.result.data.video_course_details[9] = JSON.parse(data.result.data.video_course_details[9]);
					video_course_highlights = data.result.data.video_course_details[9].custom_highlights;
				}
				// Assign default highlights in a variable video_course_highlights, if custom highlights is not available 
				if (!video_course_highlights) {
					video_course_highlights = data.result.data.video_course_details[10];
				}
				$scope.video_courses_deatils[vdco_id] = [data.result.data.folder_details, data.result.data.video_course_details, is_all_videos_free, video_course_highlights, data.result.data.folders_order];
				$scope.folders_order = data.result.data.folders_order ? data.result.data.folders_order : [null];		// Consider folder id as null for non folder cases
				data.result.data.video_course_details[6].forEach(video_course_data => {
					$scope.total_videos_duration = $scope.total_videos_duration + video_course_data[2]
					if (!(video_course_data[6] in $scope.video_course_accordion_data)) {
						$scope.video_course_accordion_data[video_course_data[6]] = [];
					}
					$scope.video_course_accordion_data[video_course_data[6]].push(video_course_data);
				});
				// Init filtered data for search
				$scope.filtered_video_course_accordion_data = $scope.video_course_accordion_data;
				$scope.filtered_folders_order = $scope.folders_order;
				// Execute callback function for play video by url when data is fully loaded.
				if (typeof callback === 'function') {
					callback();
				}
				$scope.total_folder_in_vdco = data.result.data.folder_details !== undefined ? Object.values(data.result.data.folder_details).length : 0;
				// Calculate total number of videos across all folders
				let total_videos = 0;
				Object.values($scope.video_course_accordion_data).forEach(folder_data => {
					total_videos += folder_data.length;
				});
				if (eg_search_input) {
					// Show search container if more than one folder or video exists (for folder-wise or video name-wise search)
					if ($scope.total_folder_in_vdco > 1 || total_videos > 1) {
						search_parent_container.style.display = 'flex';
					} else if (total_videos == 1) {
						search_parent_container.style.display = 'none';
					}
					// Show placeholder
					if ($scope.total_folder_in_vdco > 1) {
						eg_search_input.placeholder = $scope.vernacularStaticTextContent["search_text"][2];
					} else if (total_videos > 1) {
						eg_search_input.placeholder = $scope.vernacularStaticTextContent["search_text"][3];
					}
				}
			}
		},
		function (error) {
			console.log("Something went wrong! Please try again later......!");
		});
	}

	$scope.getTotalFreeVideosInFolder = function(video_course_accordion_list) {
		let total_free_vdo = 0;
		if (video_course_accordion_list !== undefined) {
			for (let i = 0; i < video_course_accordion_list.length; i++) {
				total_free_vdo = video_course_accordion_list[i][4] ? total_free_vdo + 1 : total_free_vdo;
			}
		}
		return total_free_vdo;
	};

	$scope.timeConversionHrsAndMinsGivenInSeconds = function (given_time_in_seconds) {
		let splitted_time = new Date(given_time_in_seconds * 1000).toISOString().substr(11, 8).split(':');
		let given_time = '';
		if (splitted_time[0] > 0) {
			given_time += `${parseInt(splitted_time[0])}hr${splitted_time[0] > 1 ? 's' : ''} `;
		}
		if (splitted_time[1] > 0) {
			given_time += `${parseInt(splitted_time[1])}min${splitted_time[1] > 1 ? 's' : ''} `;
		}
		return given_time;
	};


	$scope.getDropboxDownloadURL = function (original_dropbox_url) {
		// Manipulate Dropbox thumbnail URL to replace 'www' with 'dl'
		if (original_dropbox_url.charAt(original_dropbox_url.length - 1) === '0') {
			return original_dropbox_url.replace('www.dropbox.com', 'dl.dropbox.com');
		}
		else {
			return original_dropbox_url;
		}
	}

	$scope.unlockCourse = function(co_id,check_free_status,co_purchase, pdf_avail, mouseup_cond) {
		if(!check_free_status && !co_purchase) {
			$(`#lcco_vdo_idd${co_id}`).toggle();
			$(`#vdo_idd${co_id}`).toggle();
			$(`#ebco_id${co_id}`).toggle();

			if(mouseup_cond) {
				$('#buy_now_l2').addClass('btn_ripple');
			} else {
				$('#buy_now_l2').removeClass('btn_ripple');
			}
		}

		if(check_free_status || co_purchase) {
			if(pdf_avail) {
				$(`#vdo_id_pdf${co_id}`).toggle();
				$(`#vdo_card${co_id}`).css("cursor", "default");

				if(mouseup_cond) {
					if (mouseup_cond === 'ebook_pdf_download') {
						$(`#pdf_icon_id${co_id}`).addClass('btn_ripple_vdco');
					} else {
						$(`#pdf_icon_id${co_id}`).addClass('ripple_pdf');
					}
					$(`#ply_btn_id${co_id}`).addClass('btn_ripple_vdco');
				} else {
					$(`#ply_btn_id${co_id}`).removeClass('btn_ripple_vdco');
					$(`#pdf_icon_id${co_id}`).removeClass('ripple_pdf');
					$(`#pdf_icon_id${co_id}`).removeClass('btn_ripple_vdco');
				}
			}
			
		}
	}

	$scope.showLiveClaassCourse = function (show_loader = false) {
		let req = {
			method: 'POST',
			url: '/api/v2/android/generic_handler',
			data: $.param({
				action: 'get_live_class_courses_with_l2_id',
				l2_id: $scope.l2_id
			}),
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
		};
		return $http(req).then(function (response) {
			let data = response.data;
			if (data.status) {
				if (show_loader) {
					$('#ajax_loading_base').css('display', 'none');
				}
				$scope.is_first_view_api_called = true;
				$scope.show_exam_info_data = true;
				$scope.live_class_course_details = data.result.data.live_class_course_details;

				$scope.live_class_course_details.map((item) => {
					let teacher = [];
					let subjects = [];
					let subject = item[2] ? JSON.parse(item[2]) : null;
					subject = subject['subjects'];
					$.each(subject, function (key, value) {
						teacher.push(subject[key][1]);
						subjects.push(subject[key][0]);

					});
					// Add teacher name in the array
					item[12] = teacher;
					// Add teachers length -1 in the array
					item.push(teacher.length - 1);
					// Add subjects length in the array
					item.push(subjects.length);
				});

				data.result.data.upcoming_events.map((item) => {
					 if ((item[4] !== null && item[5] !== null || item[10] !== null)) {
						$scope.ongoing_classes.push(item);
					 }
				});
			}
		},
		function (error) {
			console.log("Something went wrong! Please try again later......!");
		});
	}

	$scope.dateConversion = function (input_date_data) {
		// For conversion date into like June 9 2024
		const input_date = new Date(input_date_data).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
		const date_parts = input_date.split(' ');
		const day = date_parts[1].slice(0, -1);
		const month = date_parts[0];
		const year = date_parts[2];
			
		const formatted_date = `${day} ${month} ${year}`;
		return formatted_date;
	}

	$scope.dateConversionFreeLiveClass = function (input_date_data) {
		// For conversion date into like June 9 2024
		const input_date = new Date(input_date_data).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });;
		const date_parts = input_date.split(' ');
		const day = date_parts[1].slice(0, -1);
		const month = date_parts[0];
		const year = date_parts[2];

		const formatted_date = `${day} ${month} ${year}`;
		return formatted_date;
	}

	$scope.timeConversionToReadableTime = function (given_time) {
		// Convert time in min and hours
		if (given_time === 1) {
			return `${given_time} ${$scope.vernacularStaticTextContent['time_text'][2]}`;
		} else {
			return `${given_time} ${$scope.vernacularStaticTextContent['time_text'][10]}`;
		}
	}

	$scope.timeConversionInMinsGivenInSeconds = function (given_time_in_seconds) {
		let given_time = '';
		if(given_time_in_seconds < 60) {
			given_time = (given_time_in_seconds === 1) ? `1 ${$scope.vernacularStaticTextContent['time_text'][11]}` : Math.floor(given_time_in_seconds) + ` ${$scope.vernacularStaticTextContent['time_text'][12]}`;
		}else {
			let minutes = Math.floor(given_time_in_seconds / 60);
			given_time = (minutes === 1) ? `1 ${$scope.vernacularStaticTextContent['time_text'][13]}` : minutes + ` ${$scope.vernacularStaticTextContent['time_text'][14]}`;
		}
		return given_time;
	}

	$scope.convertDateAndTime = function (date) {
		// Parse the input date string
		let inputDate = new Date(date);

		// Extract the date components
		let year = inputDate.getFullYear();
		let month = inputDate.getMonth() + 1; // Months are zero-based (0-11)
		let day = inputDate.getDate();

		// Create formatted date string with leading zeros
		let formattedDate = `${day.toString().padStart(2, '0')}/${month.toString().padStart(2, '0')}/${year}`;
		return formattedDate;
	}

	$scope.timeInAMPM = function(data) {
		return new Date(data).toLocaleString('en-us', { hour: '2-digit', minute: '2-digit', hour12: true });
	}

	$scope.getLiveClassTimer = function(start_date, live_class_id){
		$scope.timer = $interval(function(){
			if(start_date != null){
				let date_diff = new Date(start_date) - new Date();
				let remaing_days = ((parseInt(date_diff/(1000 * 3600 * 24)) >= 0) ? parseInt(date_diff/(1000 * 3600 * 24)) : 0).toString().padStart(2, '0');
				let remaing_hours = ((parseInt((date_diff%(1000 * 3600 * 24))/(1000 * 3600)) >= 0) ? parseInt((date_diff%(1000 * 3600 * 24))/(1000 * 3600)) : 0).toString().padStart(2, '0');
				let remaing_mins = ((parseInt(((date_diff%(1000 * 3600 * 24))%(1000 * 3600))/(1000 * 60)) >= 0) ? parseInt(((date_diff%(1000 * 3600 * 24))%(1000 * 3600))/(1000 * 60)) : 0).toString().padStart(2, '0');
				let remaing_secs = ((parseInt((((date_diff%(1000 * 3600 * 24))%(1000 * 3600))%(1000 * 60))/1000) >= 0) ? parseInt((((date_diff%(1000 * 3600 * 24))%(1000 * 3600))%(1000 * 60))/1000) : 0).toString().padStart(2, '0');
				$scope.live_class_timer[live_class_id] = [remaing_days, remaing_hours, remaing_mins, remaing_secs];
			}
		}, 1000);
	}

	$scope.showHeaderScanner = function() {
		new QRCode("qrcode_header",`${location.origin}/static/media/appx_dl.html?l2_id=${$scope.l2_id}`);
	}

	$scope.playLiveClassVideo = function(class_id, class_name, check_free_Status, check_paid_status, recording_available, play_btn_node) {
		if (!check_paid_status && !check_free_Status && !$scope.hide_price_container) {
			location.href = `/cart/exam_package/0?l2_id=${$scope.l2_id}&lcco_id=${$scope.course_id}`;
			return;
		}
		if (!recording_available || ($scope.hide_price_container && !check_free_Status && !check_paid_status)) {
			return;
		}
		// If user is not logged in, then it will redirect the user to the login page and once login then will open the L2 page.
		if (!getCookie('eg_user')) {
			$scope.showAlertMessage($scope.vernacularStaticTextContent['alert_popup_text'][2], "lcco_id=" + $scope.course_id);
			return;
		}
		// Hide scroller
		document.body.style.overflow = 'hidden';
		$scope.package_loader_animation = true;
		let encoded_video_url = $(play_btn_node).attr("video-url-cache")
		if (encoded_video_url) {
			let digest = JSON.parse(atob((new URLSearchParams((new URL(decodeStringToObject(encoded_video_url))).search)).get('digest')));
			updateEgVideoPlayerHTML(digest, encodeDataToString(class_name));
			$scope.package_loader_animation = false;
			$('#video_player_modal').modal('show');
			$('#header_logo_img').addClass('navbar-brand-full');
			$('#live_class_details_modal').modal('hide');
		} else {
			let req = {
				method: 'POST',
				url: '/api/v2/android/generic_handler',
				data: $.param({
					action: 'get_dropbox_recorded_video_play_url',
					live_class_schedule_id: class_id
				}),
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
			};
			$http(req).then(function (response) {
				let data = response.data;
				if (data.status) {
					let digest = JSON.parse(atob((new URLSearchParams((new URL(data.result.data)).search)).get('digest')));
					updateEgVideoPlayerHTML(digest, encodeDataToString(class_name));
					$(play_btn_node).attr("video-url-cache", encodeDataToString(data.result.data));
					$scope.package_loader_animation = false;
					$('#video_player_modal').modal('show');
					$('#header_logo_img').addClass('navbar-brand-full');
					$('#live_class_details_modal').modal('hide');
				}
				else {
					$scope.package_loader_animation = false;
					$scope.showAlertMessage(data.msg);
				}
			},
			function (error) {
				$scope.package_loader_animation = false;
				$scope.showAlertMessage($scope.vernacularStaticTextContent['alert_popup_text'][5]);
				$('#live_class_details_modal').modal('show');
				console.log("Something went wrong! Please try again later......!");
			});
		}
	}

	$scope.playVideoCourseVideo = function(course_id, video_id, video_name, check_free_Status, play_btn_node, purchased) {
		if (!check_free_Status && $scope.hide_price_container && !purchased) {
			return;
		}
		if (!$scope.video_courses_deatils[course_id][1][7] && !check_free_Status && !$scope.hide_price_container) {
			location.href = `/cart/exam_package/0?l2_id=${$scope.l2_id}&vdco_id=${course_id}`;
			return;
		}
		// If user is not logged in, then it will redirect the user to the login page and once login then will open the L2 page.
		if (!getCookie('eg_user')) {
			$scope.showAlertMessage($scope.vernacularStaticTextContent['alert_popup_text'][4], "vdco_id=" + course_id);
			return;
		}
		// Hide scroller
		document.body.style.overflow = 'hidden';
		$scope.package_loader_animation = true;
		let encoded_video_url = $(play_btn_node).attr("video-url-cache")
		if (encoded_video_url) {
			let digest = JSON.parse(atob((new URLSearchParams((new URL(decodeStringToObject(encoded_video_url))).search)).get('digest')));
			updateEgVideoPlayerHTML(digest, encodeDataToString(video_name));
			$scope.package_loader_animation = false;
			$('#video_player_modal').modal('show');
			$('#header_logo_img').addClass('navbar-brand-full');
			$('#live_class_details_modal').modal('hide');
		} else {
			let req = {
				method: 'POST',
				url: '/api/v2/android/generic_handler',
				data: $.param( {
					action : 'get_video_course_selected_video_play_url',
					course_id : course_id,
					video_id : video_id
				}),
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
			};
			$http(req).then(function (response) {
				let data = response.data;
				if (data.status) {
					let digest = JSON.parse(atob((new URLSearchParams((new URL(data.result.data)).search)).get('digest')));
					updateEgVideoPlayerHTML(digest, encodeDataToString(video_name));
					$(play_btn_node).attr("video-url-cache", encodeDataToString(data.result.data));
					$scope.package_loader_animation = false;
					$('#video_player_modal').modal('show');
					$('#header_logo_img').addClass('navbar-brand-full');
					$('#live_class_details_modal').modal('hide');
				}
				else {
					$scope.package_loader_animation = false;
					$scope.showAlertMessage(data.msg);
				}
			},
			function (error) {
				$scope.package_loader_animation = false;
				$scope.showAlertMessage($scope.vernacularStaticTextContent['alert_popup_text'][5]);
				console.log("Something went wrong! Please try again later......!");
			});
		}
	}

	let openPdfInModal = function (pdf_view_url, modal_element) {
		$(modal_element).find('.modal-dialog').css('width', '90%');
		// reset pdf canvas value to default
		[PDF_PATH, PDF_DOC, PAGE_NUMBER, scale] = [null, null, 1, 0.92];
		pdfViewer(pdf_view_url);
		$(modal_element).modal('show');
		$('#live_class_details_modal').modal('hide');
		setTimeout(() => {
			$('#pdf-viewer button').tooltip();
		}, 200);
	}

	$scope.openPdfViewer = function(html_pdf_view_btn, course_id, dropbox_file_id, check_free_Status, check_paid_status, video_id = null, is_download = false, live_class_id = null) {
		// The function is used for showing Live Class Courses, E-Library and Video Courses(Study Material) PDF, if video_id = null and live_class_id = null then the function is used for E-library otherwise used for Video Courses (video_id !== null) or Live Class Courses (live_class_id !== null).
		if (!check_free_Status && $scope.hide_price_container && !check_paid_status) {
			return;
		}
		if (!check_paid_status && !check_free_Status && !$scope.hide_price_container) {
			location.href = `/cart/exam_package/0?l2_id=${$scope.l2_id}&${video_id ? 'vdco_id' : live_class_id ? 'lcco_id' : 'ebco_id'}=${course_id}`;
			return;
		}
		// If user is not logged in, then it will redirect the user to the login page and once login then will open the L2 page.
		if (!getCookie('eg_user')) {
			$scope.showAlertMessage($scope.vernacularStaticTextContent['alert_popup_text'][3], video_id ? "vdco_id=" + course_id : live_class_id ? "lcco_id=" + course_id : "ebco_id=" + course_id);
			return;
		}
		// Hide scroller
		document.body.style.overflowY = 'hidden';
		$scope.package_loader_animation = true;
		let req_parms = {};
		if (video_id) {
			req_parms = {
				action : 'get_study_material_dropbox_file_url',
				course_id : course_id,
				video_id: video_id,
				dropbox_file_id : dropbox_file_id
			}
		} else if (live_class_id) {
			req_parms = {
				action : 'get_live_class_study_material_dropbox_file_url',
				course_id : course_id,
				live_class_id: live_class_id,
				dropbox_file_id : dropbox_file_id
			}
		} else {
			req_parms = {
				action : 'get_ebook_course_selected_ebook_open_url',
				course_id : course_id,
				dropbox_ebook_file_id : dropbox_file_id
			}
		}
		let req = {
			method: 'POST',
			url: '/api/v2/android/generic_handler',
			data: $.param(req_parms),
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
		};
		let encoded_pdf_url = $(html_pdf_view_btn).attr("pdf-url-cache");
		if (encoded_pdf_url) {
			$scope.package_loader_animation = false;
			let pdf_url = decodeStringToObject(encoded_pdf_url);
			if (is_download === true) {
				window.open(pdf_url, '_blank');
			} else {
				openPdfInModal(pdf_url, '#pdf_view_modal');
			}
		} else {
			$http(req).then(function (response) {
				let data = response.data;
				if (data.status) {
					$scope.package_loader_animation = false;
					let pdf_view_url = video_id || live_class_id ? data.result.data.dropbox_temp_link : data.result.data;
					if (is_download === true) {
						window.open(pdf_view_url, '_blank');
					} else {
						openPdfInModal(pdf_view_url, '#pdf_view_modal');
						$(html_pdf_view_btn).attr("pdf-url-cache", encodeDataToString(pdf_view_url));
					}
				}
				else {
					$scope.package_loader_animation = false;
					$scope.showAlertMessage(data.msg);
				}
			},
			function (error) {
				$scope.package_loader_animation = false;
				$scope.showAlertMessage($scope.vernacularStaticTextContent['alert_popup_text'][5]);
			});
		}
	}

	$scope.triggerVideoPlayerModalClose = function () {
		let video_player = $('#video_container video');
		if (video_player.length) {
			video_player[0].pause();
			let source_element = video_player.find('source');
			if (source_element.length) {
				source_element.attr('src', '');
			}
		}
	}


	$scope.showAlertMessage  = function (message, additional_course_data = false) {
		if (additional_course_data) {
			$scope.additional_course_data = additional_course_data;
		}
		$scope.alert_message = message;
		$('#show_alert_message').modal('show');
		$('#live_class_details_modal').modal('hide');
	}

	$scope.redirectLogin = function () {
		let url = `${window.location.origin}/login?next=${encodeURIComponent(window.location.pathname + window.location.search + '?' + $scope.additional_course_data)}`;
		window.location.href = url;
	}

	$scope.openModalOnRedirectSuccessLogin = function () {
		// On page load after successfull login, we will re-open a last open modal.
		let q_args = new URLSearchParams(window.location.search);
		if (q_args.get('ebco_id') || q_args.get('vdco_id') || q_args.get('lcco_id')) {
			if (q_args.get('ebco_id')) {
				$scope.getDetailsELibraryData(q_args.get('ebco_id'), true, false, function () {
					// If ebook_file_id is present in url, open modal to E-library PDF 
					if (q_args.get('ebook_file_id')) {
						$scope.e_library_course_details_data[q_args.get('ebco_id')][0][6].forEach((ebook_data) => {
							if (ebook_data[0] == q_args.get('ebook_file_id')) {
								$scope.openPdfViewer(this, q_args.get('ebco_id'), ebook_data[0], ebook_data[2], $scope.e_library_course_details_data[q_args.get('ebco_id')][0][7])
							}
						});
					}
				});
			} else if (q_args.get('vdco_id')) {
				$scope.togglePopupVideoCourses(q_args.get('vdco_id'), false, function () {
					// Open modal to play video course video, if video_id persists in url
					if (q_args.get('video_id')) {
						$scope.video_courses_deatils[q_args.get('vdco_id')][1][6].forEach((video_data) => {
							if (video_data[0] == q_args.get('video_id')) {
								$scope.playVideoCourseVideo(q_args.get('vdco_id'), video_data[0], video_data[1], video_data[4], null, $scope.video_courses_deatils[q_args.get('vdco_id')][1][7]);
								return;
							}
						});
					}
				});
			} else if (q_args.get('lcco_id')) {
				let lcco_id = q_args.get('lcco_id');
				$scope.live_class_course_details.forEach((course_data) => {
					if (course_data[0] == lcco_id) {
						$scope.togglePopupData(lcco_id, course_data[10]);
					}
				});
			}
			$('#live_class_details_modal').modal('show');
			// Use pushState to update the URL with an empty search string without reloading the page
			history.pushState({}, '', window.location.pathname);
		}
	}

	$scope.addScrollerCloseModal = function() {
		// Show scroller
		document.body.style.overflowY = 'auto';
		$scope.current_product_in_modal = null;
		// Reset search input and hide 'no match found' message when modal is closed.
		eg_search_input.value = '';
		eg_search_input.placeholder = '';
		$scope.no_search_match_found = false;
	}

	$scope.togglePopupData = function (course_id, lcco_purchased, show_amount_and_btn=false) {
		$scope.current_product_in_modal = 'lcco';
		$scope.setPopupLeftRightPartMinMaxHeight('lcco');
		document.body.style.overflowY = 'hidden';
		$scope.lcco_purchased = lcco_purchased;
		$scope.package_loader_animation = true;
		$scope.live_class_course_details_modal = [];
		$scope.free_live_class_data = [];
		$scope.paid_scheduled_class_data = {};
		$scope.filtered_paid_scheduled_class_data = {};
		$scope.show_amount_and_btn = show_amount_and_btn;
		let req = {
			url: `/api/v2/cart/exam_package/0?lcco_id=${course_id}`,
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
		};
		$http(req).then(function (response) {
			data = response.data;
			if (data.status) {
				$scope.package_loader_animation = false;
				$scope.live_class_course_details_modal = data.result.data.live_class_course_details;
				$scope.course_id = course_id;
				$scope.course_name = $scope.live_class_course_details_modal[1];
				$scope.live_class_course_details_modal[2] = JSON.parse($scope.live_class_course_details_modal[2]);
				$scope.live_class_course_details_modal[5] = $scope.addCommaInCurrency($scope.live_class_course_details_modal[5]);
				$scope.live_class_course_details_modal[6] = $scope.addCommaInCurrency($scope.live_class_course_details_modal[6]);
				$scope.live_class_course_details_modal[9] = JSON.parse($scope.live_class_course_details_modal[9]);
				$scope.lcco_have_subject = Object.keys($scope.live_class_course_details_modal[2].subjects).length > 0;
				$scope.live_class_course_details_modal[11].forEach(live_class_data => {
					// live_class_data[8] check course is free or not
					if (live_class_data[8] && ((!live_class_data[9] && live_class_data[7]) || (live_class_data[5] === null && live_class_data[6] === null && live_class_data[9]) || (live_class_data[5] !== null && live_class_data[6] !== null && live_class_data[9]))) {
						$scope.free_live_class_data.push(live_class_data);
						$scope.getLiveClassTimer(live_class_data[1], live_class_data[4]);
					}
					if (!(live_class_data[2] in $scope.paid_scheduled_class_data)) {
						$scope.paid_scheduled_class_data[live_class_data[2]] = [];
					}
					$scope.paid_scheduled_class_data[live_class_data[2]].push(live_class_data);
				});
				if (eg_search_input) {
					// Extract all subject IDs (keys) and their corresponding values (arrays of scheduled classes)
					const subject_key = Object.keys($scope.paid_scheduled_class_data);
					const subject_values = Object.values($scope.paid_scheduled_class_data);
					// Check if there is only one subject and its ID is "null" — this indicates that the subject-wise data is unavailable and all items are grouped under a "null" key
					// This implies there is no valid subject data available
					const subject_not_available = subject_key.length === 1 && subject_key[0] === 'null';
					/*
						* Show or hide the search container based on availability of subject data:
						* - Show the search input if there are multiple valid subjects (`subject_key.length > 1`)
						* - Or, if subject is marked as 'null' but still contains more than one class/item (`subject_values[0].length > 1`)
						* - Otherwise, hide the search input
					*/
					if (subject_key.length > 1 || (subject_not_available && subject_values[0].length > 1)) {
						if(search_parent_container) search_parent_container.style.display = 'flex';
					} else if(subject_values[0].length == 1) {
						if(search_parent_container) search_parent_container.style.display = 'none';
					}
					// Show placeholder based on subject wise search and lecture name wise search
					if ((subject_not_available || subject_key.length === 1) && subject_values[0].length > 1) {
						eg_search_input.placeholder = $scope.vernacularStaticTextContent["search_text"][1];
					} else if (subject_key.length > 1) {
						eg_search_input.placeholder = $scope.vernacularStaticTextContent["search_text"][0];
					}
				}
				$scope.filtered_paid_scheduled_class_data = $scope.paid_scheduled_class_data;
				$scope.total_subject_in_lcco = $scope.paid_scheduled_class_data !== undefined ? Object.values($scope.paid_scheduled_class_data).length : 0;
			}
		},
		function (error) {
			console.log("Something went wrong! Please try again later......!");
		});
	}

	$scope.filterDataByKey = function (search_text) {
		// Function to filter data based on the search text
		const product_type = $scope.current_product_in_modal;
		if (product_type === 'lcco' && $scope.live_class_course_details_modal && $scope.live_class_course_details_modal.length > 0) {
			$scope.liveClassfilterdData(search_text);
		}

		if (product_type === 'ebco' && $scope.e_library_course_details_accordion_data && Object.keys($scope.e_library_course_details_accordion_data).length > 0) {
			$scope.filterVideoOrElibraryAccordionData(search_text, false);
		}

		if (product_type === 'vdco' && $scope.video_course_accordion_data && Object.keys($scope.video_course_accordion_data).length > 0) {
			$scope.filterVideoOrElibraryAccordionData(search_text, true);
		}
		// Empty search case
		$scope.emptySearchCaseImageCenter()	
	}

	$scope.emptySearchCaseImageCenter = function () {
		const getHeight = (selector) => {
			const $el = $(selector);
			return $el.length > 0 ? $el.height() : 0;
		};

		const modal_right_side_height = getHeight('.modal_slider_right');
		const total_content_height = getHeight('#eg_free_live_class_heading') + getHeight('.on_going_class_card_modal') + getHeight('#eg_lecture_or_subject_height') + getHeight('.search_parent_container');
		const empty_search_container = document.getElementById('empty_search_container');
		if (empty_search_container) {
			empty_search_container.style.height = (modal_right_side_height - total_content_height) + 'px';
		}
	}

	$scope.liveClassfilterdData = function (search_text) {
		// Function to filter live class data either by subject name or lecture title
		if (!search_text || !$scope.paid_scheduled_class_data || !$scope.live_class_course_details_modal[2]) {
			// If no search text or required data is missing, show all scheduled classes
			$scope.filtered_paid_scheduled_class_data = $scope.paid_scheduled_class_data;
			$scope.no_search_match_found = false;
			$scope.open_matched_accordions = [];
			return;
		}
		const filtered_data = {};
		const matched_accordion_ids = [];
		const search = search_text.toLowerCase();
		const subject_map = $scope.live_class_course_details_modal[2].subjects || {};
		// Loop through all scheduled class data (grouped by subject_id)
		for (const subject_id in $scope.paid_scheduled_class_data) {
			const schedule_class_list = $scope.paid_scheduled_class_data[subject_id];
			let subject_name_match = false;
			let lecture_name_match = false;
			const is_single_subject = Object.keys($scope.paid_scheduled_class_data).length === 1;
			// Check if the subject name matches the search string
			if (!is_single_subject && subject_id !== 'null' && subject_map[subject_id] && subject_map[subject_id][0]) {
				const subject_name = subject_map[subject_id][0].toLowerCase();
				subject_name_match = subject_name.includes(search);
			}
			// Filter lectures where the title matches the search string
			const matching_lectures = schedule_class_list.filter(item => {
				return item[0] && item[0].toLowerCase().includes(search);
			});
			lecture_name_match = matching_lectures.length > 0;
			// If subject name and lecture match, or only lecture match → open accordion
			// If only subject match → don't open accordion, but show all its data
			if (subject_name_match || lecture_name_match) {
				filtered_data[subject_id] = lecture_name_match ? matching_lectures : schedule_class_list;
				if (lecture_name_match) {
					matched_accordion_ids.push(subject_id);
				}
			}
		}
		$scope.no_search_match_found = Object.keys(filtered_data).length === 0;
		// Update scope variable with filtered data
		$scope.filtered_paid_scheduled_class_data = filtered_data;
		$scope.open_matched_accordions = matched_accordion_ids;
	}

	$scope.filterVideoOrElibraryAccordionData = function (search_text, is_video_course) {
		// Function to filter video course or e-library accordion data based on search text
		if (!search_text) {
			// If there's no search input, restore original unfiltered data
			if (is_video_course) {
				$scope.filtered_video_course_accordion_data = $scope.video_course_accordion_data;
				$scope.filtered_folders_order = $scope.folders_order;
			} else {
				$scope.e_library_accordion_filter_inner_data = $scope.e_library_accordion_inner_data;
			}
			$scope.no_search_match_found = false;
			$scope.open_matched_accordions = [];
			return;
		}

		const filtered_result = {};
		const matched_accordion_ids = [];
		const search = search_text.toLowerCase();
		// Validate if course details exist for the selected course type
		const is_data_available = is_video_course
			? $scope.video_courses_deatils && $scope.video_courses_deatils[$scope.current_vdco_id]
			: $scope.e_library_course_details_accordion_data && $scope.e_library_course_details_accordion_data[$scope.current_ebco_id];

		if (!is_data_available) {
			$scope.no_search_match_found = false;
			return;
		}

		// Get current accordion data and folder names based on course type
		const accordion_data = is_video_course ? $scope.video_course_accordion_data : $scope.e_library_accordion_inner_data;
		const folder_names = is_video_course ? $scope.video_courses_deatils[$scope.current_vdco_id][0] : $scope.e_library_course_details_accordion_data[$scope.current_ebco_id][0];
		const has_folders = is_video_course ? $scope.total_folder_in_vdco > 0 : $scope.total_folder_in_ebco > 0;
		const new_folders_order = [];
		const is_single_folder = Object.keys(accordion_data).length === 1;
		// Loop through all folders
		for (const folder_id in accordion_data) {
			const folder_items = accordion_data[folder_id];
			const folder_name = !is_single_folder && has_folders && folder_names[folder_id] ? folder_names[folder_id].toLowerCase() : '';
			let matched_items = [];

			// Case 1: Folder name matches
			const is_folder_name_matched = has_folders && folder_name.includes(search);
			// Case 2: Check for matching items
			matched_items = folder_items.filter(item => {
				const title = item[1];
				return title && typeof title === 'string' && title.toLowerCase().includes(search);
			});

			// Case 3: Show folder if either folder name or items matched
			if (is_folder_name_matched || matched_items.length > 0) {
				// If item(s) matched, filter them; else show all items (folder name matched only)
				filtered_result[folder_id] = matched_items.length > 0 ? matched_items : folder_items;

				// Maintain order
				if (is_video_course) new_folders_order.push(folder_id);

				// Open folder only if item(s) matched
				if (matched_items.length > 0) {
					matched_accordion_ids.push(folder_id);
				}
			}
		}

		// Store which accordions should be opened
		$scope.open_matched_accordions = matched_accordion_ids;
		// Show 'no result' message if no matches found
		$scope.no_search_match_found = Object.keys(filtered_result).length === 0;
		// Assign filtered result back to scope variables based on course type
		if (is_video_course) {
			$scope.filtered_video_course_accordion_data = filtered_result;
			$scope.filtered_folders_order = new_folders_order.length > 0 ? new_folders_order : [null];
		} else {
			$scope.e_library_accordion_filter_inner_data = filtered_result;
		}
	}

	$scope.toggleAccordion = function (accordion_id) {
		if (!$scope.open_matched_accordions) $scope.open_matched_accordions = [];
		const index = $scope.open_matched_accordions.indexOf(accordion_id);
		if (index > -1) {
			// collapse the accordion
			$scope.open_matched_accordions.splice(index, 1);
		} else {
			// expand the accordion
			$scope.open_matched_accordions.push(accordion_id);
		}
	};


	$scope.isAccordionOpen = function (accordion_id) {
		// If only one subject or it's included in matched accordion list or it's 'null', open accodion it
		if (
			($scope.current_product_in_modal === 'lcco' && $scope.total_subject_in_lcco === 1) ||
			($scope.current_product_in_modal === 'vdco' && $scope.total_folder_in_vdco === 1) ||
			($scope.current_product_in_modal === 'ebco' && $scope.total_folder_in_ebco === 1) ||
			accordion_id === 'null' || accordion_id == null
		) {
			return true;
		}

		return ($scope.open_matched_accordions && $scope.open_matched_accordions.includes(accordion_id));
	};

	$scope.addCommaInCurrency = function (price) {
		if(price === undefined){
			return;
		}
		if ($scope.currency_symbol === '₹') {
			return (price).toLocaleString('en-IN');
		} else {
			return (price).toLocaleString('en-US');
		}
	}

	$scope.getLiveClassCourseAllTeacherName = function(subjects) {
		return Object.values(subjects).map(array => array[1]).join(', ');
	}

	$scope.playDemoVideo = function(course_id, course_name, play_btn_node) {
		// Hide scroller
		document.body.style.overflow = 'hidden';
		$scope.package_loader_animation = true;
		let encoded_video_url = $(play_btn_node).attr("video-url-cache")
		if (encoded_video_url) {
			let digest = JSON.parse(atob((new URLSearchParams((new URL(decodeStringToObject(encoded_video_url))).search)).get('digest')));
			updateEgVideoPlayerHTML(digest, encodeDataToString(course_name));
			$scope.package_loader_animation = false;
			$('#video_player_modal').modal('show');
			$('#header_logo_img').addClass('navbar-brand-full');
		} else {
			let req = {
				method: 'POST',
				url: '/api/v2/android/generic_handler',
				data: $.param({
					action: 'get_live_class_course_dropbox_demo_video_play_url',
					course_id: course_id
				}),
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
			};
			$http(req).then(function (response) {
				let data = response.data;
				if (data.status) {
					let digest = JSON.parse(atob((new URLSearchParams((new URL(data.result.data)).search)).get('digest')));
					updateEgVideoPlayerHTML(digest, encodeDataToString(course_name));
					$(play_btn_node).attr("video-url-cache", encodeDataToString(data.result.data));
					$scope.package_loader_animation = false;
					$('#video_player_modal').modal('show');
					$('#header_logo_img').addClass('navbar-brand-full');
				}
			},
			function (error) {
				console.log("Something went wrong! Please try again later......!");
			});
		}
	}

	$scope.joinClass = function(schedule_id) {
		// Start live class
		let url = '/api/v1/android/generic_handler';
		let reg_body = {
			"action": "get_renewed_zoom_meeting_credentials",
			"live_class_schedule_id": schedule_id
		}
		$.post(url, reg_body).done(function(resp) {
			if (resp.status) {
				let url_data = resp.result.data;
				window.open(url_data, '_blank');
			} else {
				alert(resp.msg);
			}
		}).fail(function() {
			alert("Server side error!");
		});
	}

	$scope.joinLiveStream = function(live_stream_url) {
		if (live_stream_url) {
			window.open(live_stream_url, '_blank');
		}
	}

	$scope.scrollToDivNav = function(id) {
		// If exam info section then show exam info section
		if (id === 'about') {
			const exam_info_container  = document.getElementById(id);
			if (exam_info_container ) {
				exam_info_container .style.display = 'block';
			}
		}
		// L2 page nav bar click to scroll related to this id
		let offset_height_header = 0;
		let sticky_navbar_height = 0;
		let offset_top = 0;
		let tS_head_bg_l2 = 0;
		let normal_navbar_l2_page_heights = 0;

		offset_height_header = document.getElementById('Tst_Fixed_navbar').offsetHeight;
		offset_top = $(`#${id}`).offset().top;

		if($('#sticky_navbar:visible').length === 0) {
			tS_head_bg_l2 = document.getElementById('TS_head_bg_l2').offsetHeight - 50;
			normal_navbar_l2_page_heights = document.getElementById('navbar_l2_page').offsetHeight;
		}else {
			sticky_navbar_height =document.getElementById('sticky_navbar_l2_page').offsetHeight;
		}

		$('html,body').animate({scrollTop: offset_top - (offset_height_header + sticky_navbar_height + tS_head_bg_l2 - normal_navbar_l2_page_heights)},'slow');
	}

	$scope.langLoad = function() {
		$http.get('/static/json/languages_map.json', {headers:{'Cache-Control': 'no-cache'}}).then(function(response) {
			$scope.langObj = response.data;
		},
		function(error) {
			console.log(error);
		});
	};

	$scope.get_test_details = function(req_method, req_url, subject_name, show_loader = false) {
		let req = {
			method: req_method,
			url: req_url,
			headers: {
				'Content-Type': 'application/json'
			}
		};
		return $http(req).then(function(result) {
			let data = result.data;
			if (data.status) {
				data = data.result.data;
				$scope.is_first_view_api_called = true;
				if (subject_name === "all") {
					$rootScope.root_user_data = result.data.result.user;
					$scope.all_test = data;
					$scope.exam_stat = {
						tests_available: $scope.all_test.tests_available,
						tests_taken: $scope.all_test.tests_taken,
						students: $scope.all_test.students,
						test_and_quizes: ($scope.all_test.tests_available + $scope.all_test.quizes.length)
					};
					if ($scope.client_features_configurations.hide_total_users_count) {
						$scope.key_features_text = (getLanguageCode() !== '2') ? `${$scope.vernacularStaticTextContent["block_4_rem_text"][0] + $scope.vernacularStaticTextContent["block_4_rem_text"][1]}` : `${$scope.vernacularStaticTextContent["block_4_rem_text"][1] + $scope.vernacularStaticTextContent["block_4_rem_text"][0]}`;
					} else {
						$scope.key_features_text = (getLanguageCode() !== '2' ) ? `${$scope.vernacularStaticTextContent["block_4_rem_text"][0] + convertToIndianNumberSystem($scope.all_test.total_users_count) + $scope.vernacularStaticTextContent["block_4_rem_text"][1]}` : `${convertToIndianNumberSystem($scope.all_test.total_users_count) + $scope.vernacularStaticTextContent["block_4_rem_text"][1] + $scope.vernacularStaticTextContent["block_4_rem_text"][0]}`;
					}
					if ($scope.is_priveledged_client) { 
						$scope.exam_faq_data = JSON.parse($scope.all_test.faqs);
						if ($scope.exam_faq_data !== null ) {
							$scope.total_product_in_l2++;
						}
						$scope.show_article_individually = $scope.all_test.show_article_individually;
					}
					$scope.quizes=$scope.all_test.quizes;
					if ($scope.quizes.length > 0) {
						$scope.show_quizes_section = true;
						$timeout(function() {
							$('.quiz_details_sectoin').slick({
								infinite: true,
								slidesToShow: 4,
								slidesToScroll: 1,
								arrows: true,
								rtl: $scope.textDirectionCSS === 'rtl' ? true : false
							});
							$('.slick-prev, .slick-next').css('background','#B40000').css('border-radius','50%').css('color','white');
						}, 500)
					}
					if($scope.all_test.L3.length > 0) {
						$scope.sub_data = $scope.all_test.L3[0];
						$scope.toggle_div($scope.sub_data.name);
					}
					$('#quiz_cointaoner').show(50);
					$scope.show_exam_info_data = true;
					$('#about_exam').show(100);
					$('#no_pack_msg').show(100);
					$timeout(function() {
						$scope.main_min_height = ($(".snaks_sidebar_fixed").height() + 30) + 'px';
					}, 500);
				}
				else {
					let index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === subject_name);
					$scope.all_test.L3[index_id].L4 = data;
					$scope.sub_data = $scope.all_test.L3[index_id];
					$scope.toggle_div($scope.sub_data.name);
					$scope.updateCord(1);
				}
				if($scope.all_test.L3.length > 0) {
					if ($scope.all_test.L3[0].package_bought) {
						$scope.start_test_button_key = $scope.ft_active_creator_mode ? 'start_course' : 'start_test';
					} else {
						$scope.start_test_button_key = $scope.ft_active_creator_mode ? 'start_free_courses' : 'start_free_test';
					}
					if (!$scope.is_unlock_pkg_data_called ) {
						$scope.show_pk();
						$scope.is_unlock_pkg_data_called = true;
					}
					let temp = [];
					for (let i = 0; i < $scope.sub_data.L4.length; i++) {
						$scope.sub_data.L4[i].free = 0;
						if ($scope.sub_data.L4[i].L5.length > 0) {
							if (!$scope.sub_data.package_bought) {
								for (let j = 0; j < $scope.sub_data.L4[i].L5.length; j++) {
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
				if (show_loader) {
					$('#ajax_loading_base').css('display', 'none');
				} else {
					$scope.testseries_tab_internal_laoder = false;
				}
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
		for (let i = 0; i < $scope.sub_data.L4.length; i++) {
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
		let index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === sub_name);
		if ($scope.all_test.L3[index_id].L4.length > 0) {
			$scope.sub_data = $scope.all_test.L3[index_id];
			$scope.toggle_div($scope.sub_data.name);
			$scope.check_l5_zero();
			$scope.updateCord(1);
		}
		else {
			$scope.testseries_tab_internal_laoder = true;
			$timeout(function() {
				$scope.get_test_details("GET", next_url, sub_name);
			}, 1000);
		}
		$scope.goToUnlock('TS_exam_testSeries');
	}
	$scope.show_pk = function (scroll_to_package_section = false) {
		$scope.pk = true;
		current_subdata_id = $scope.sub_data.id;
		if(true) {
			$scope.freshPackageData = [];
			$scope.currentPackageIndex = 0;
			$scope.freshSinglePackageData = {};
			$scope.packPrice = null;
			$scope.load_packages(scroll_to_package_section);
		}
	}

	$scope.load_packages = function (scroll_to_package_section = false) {
		$scope.ajaxLoadingPk = true;
		let url = `/api/v2/ecatalog/unlock/${current_subdata_id ? current_subdata_id : `0?l2_id=${$scope.l2_id}`}`;
		
		$http({ method:'GET', url: url }).then(function(response) {
			let data = response.data;
			if (data.status) {
				let bundle_data = data.result.data.new_multi_type_bundle
				if (data.result.data.data.length == 0 && bundle_data.books.length == 0 && bundle_data.ebook_course.length == 0 && bundle_data.live_class_course.length == 0 && bundle_data.pi_packages.length == 0 && bundle_data.video_course.length == 0) {
					$scope.pk = false;
				}
				$scope.allow_clients_to_see_package = true;
				let rawPackages = data.result.data.data;
				let rawPackagesMeta = data.result.data.meta;
				$scope.bundlePackName = "";
				if(data.result.data.new_multi_type_bundle != null) {
					let rawMultiTypeBundlePackage = data.result.data.new_multi_type_bundle;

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
					if ($scope.bundlePackage.ebook_course.length) bundle_package_names.push($scope.vernacularStaticTextContent['products'][3]), refreshDataEBookDescription();
					if ($scope.bundlePackage.video_course.length) bundle_package_names.push($scope.vernacularStaticTextContent['products'][4]);
					if ($scope.bundlePackage.live_class_course.length) bundle_package_names.push($scope.vernacularStaticTextContent['products'][5]);
					$scope.bundle_packages_count = $scope.bundlePackage.ts_package_bundle_id != '' ? bundle_package_names.length - 1 : bundle_package_names.length;
					if ($scope.ft_active_creator_mode) bundle_package_names.push($scope.vernacularStaticTextContent['products'][6]);
					$scope.all_packages_combined_name = bundle_package_names.join(" + ");
					let language_code = getLanguageCode()
					$scope.package_header_text = (language_code !== '2' ) ? `${$scope.vernacularStaticTextContent["bundule_package_header"][0]} <span style="color: #57bd69;">${$scope.all_packages_combined_name}</span> ${$scope.vernacularStaticTextContent["bundule_package_header"][1]} <br/> ${ $scope.vernacularStaticTextContent["bundule_package_header"][2]}` : `${ $scope.vernacularStaticTextContent["bundule_package_header"][1]} <span style="color: #57bd69;">${$scope.all_packages_combined_name}</span> ${ $scope.vernacularStaticTextContent["bundule_package_header"][0]} <br/> ${ $scope.vernacularStaticTextContent["bundule_package_header"][2]}`;
					// Selected value of test series pack in bundle package is saved here
					$scope.selectedTsPack = {
						id: $scope.tsBundlePackageArray.length !== 0 ? $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length - 1][3] : 0,
						pack: $scope.tsBundlePackageArray.length !== 0 ? $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length - 1] : null
					}
					if ($scope.is_priveledged_client && $scope.tsBundlePackageArray.length !== 0) {	// Show cheapest package for priviledged client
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
						}
					} else {
						$scope.selectedVideoCoursePack = {
							id: rawMultiTypeBundlePackage.video_course[rawMultiTypeBundlePackage.video_course.length-1][0],
							pack: rawMultiTypeBundlePackage.video_course[rawMultiTypeBundlePackage.video_course.length-1],
							imageUrl : rawMultiTypeBundlePackage.video_course[rawMultiTypeBundlePackage.video_course.length-1][3]
						}
					}

					// Selected value of Ebook Course in bundle package is saved here
					if(rawMultiTypeBundlePackage.ebook_course.length === 0) {
						$scope.selectedebookCoursePack = {
							id: 0,
							pack: null,
							imageUrl: {}
						}
					} else {
						$scope.selectedebookCoursePack = {
							id: rawMultiTypeBundlePackage.ebook_course[rawMultiTypeBundlePackage.ebook_course.length-1][0],
							pack: rawMultiTypeBundlePackage.ebook_course[rawMultiTypeBundlePackage.ebook_course.length-1],
							imageUrl : rawMultiTypeBundlePackage.ebook_course[rawMultiTypeBundlePackage.ebook_course.length-1][3]
						}
					}
					// Selected value of Live Course in bundle package is saved here
					if(rawMultiTypeBundlePackage.live_class_course.length === 0) {
						$scope.selectedLiveCoursePack = {
							id: 0,
							pack: null,
							imageUrl : {}
						}
					} else {
						$scope.selectedLiveCoursePack = {
							id: rawMultiTypeBundlePackage.live_class_course[rawMultiTypeBundlePackage.live_class_course.length-1][0],
							pack: rawMultiTypeBundlePackage.live_class_course[rawMultiTypeBundlePackage.live_class_course.length-1],
							imageUrl : rawMultiTypeBundlePackage.live_class_course[rawMultiTypeBundlePackage.live_class_course.length-1][3]
						}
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
					//Seeking the packages selected by the user and displaying on the checkout section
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
						if(active_packages_arr.length > 1) {
							$scope.show_active_packages  = active_packages_arr.slice(0, -1).join(", ") + " & " + active_packages_arr.slice(-1).join("");
						} else {
							$scope.show_active_packages = active_packages_arr[0] || "";
						}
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
						$scope.testSeriesDescriptionBindHtml = $sce.trustAsHtml(refreshDataTsBundleDescription(rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].desc));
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
						let freshSinglePackage = {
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

				if (rawPackages.length !== 0) {
					$scope.freshSinglePackageData = $scope.freshPackageData[0];
					$scope.packPrice = $scope.freshSinglePackageData.varieties[0][3];
					$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
					$scope.setTestNo($scope.packPrice);
				}

				
				if ($scope.is_priveledged_client) {
					generateStructureData();
				}
				$scope.ajaxLoadingPk = false;
				$timeout(function(){
					$('.tsP_package').show(100);
					if (document.querySelector('#Nhm_content')) {
						if ($('#Nhm_content')[0].scrollWidth > $('#Nhm_content')[0].clientWidth) {
							$('#right-button').parent().show();
						}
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
							if (scroll_left > 0 ) {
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
					if (scroll_to_package_section) {
						$scope.goToUnlock('unlockTest');
					}
					// For disable the package wait animation after loading unlocktest. 
					$scope.removeLoaderAndMakeBodyBeneathVisibleModalUnscrollable();
				}, 1000);
			}
			else {
				$scope.noPackMsg = data.msg;
				$scope.removeLoaderAndMakeBodyBeneathVisibleModalUnscrollable();
			}
		},
        function(error) {
            console.log("Something went wrong! Please try again later!");
        });
	};
	// Show and Hide FAQs Angle Icon 
	$scope.toggleFaqAnswerAngleIcon = function(index) {
		$(`#faq_angle_down_${index}, #faq_angle_up_${index}`).toggle();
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
		$scope.checkbox.live_class_course = $scope.selectedLiveCoursePack.id !== 0;
		$scope.packPrice = $scope.freshSinglePackageData.varieties[0][3];
		$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
		$scope.setTestNo($scope.packPrice);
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
				location.href = val;
			}
		}
		if ($scope.is_priveledged_client) {
			CUSTOM_MOENGAGE_NAMESPACE.moengageBuyNow().then(() => {
				redirectPack();
			}).catch(err => {
				return err;
			});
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
		// I used this error handling because sometimes the moengage is not working and we are unable to redirect to the given URL.
		try {
			CUSTOM_MOENGAGE_NAMESPACE.moengageBuyNow().then(_ => location.href = url).catch(err => err);
		}
		catch (err) {
			console.log(err.message);
			location.href = url;
		}
	}
	let refreshDataTsBundleDescription = function(html) {
		if (!html) return;
		let result_html = "",
			column_count = 3,
			data = JSON.parse(html),
			rawData = data.descendents;
		if (Object.entries(rawData).length < 3) {
			column_count = Object.entries(rawData).length;
		}
		result_html += `<ul style="background: #fff;padding-left: 30px;border-radius: 0 0 2% 2%;" class="tsUn_ExamLevel_first tsUn_ExamList sub_package allBundle_examsTest">`;
		for (let [key, value] of Object.entries(rawData)) {
            result_html += `
                <li class="tsUn_ExamHover">
                    <span>
                        <i class="fa fa-check-circle"></i>${key}
                    </span>`;
				result_html += `<div class="Exam_Hoverblock">
				<ul class="Hover_allExam">`;
				for (let [key1, value1] of Object.entries(value)) {
					result_html += `<li title="${key1}">${key1}</li>`;
				}
				result_html += `</ul>
				</div>`;
			result_html += `</li>`;
		}
		result_html += `</ul>`;
		return result_html;
	}

	let refreshDataEBookDescription = function() {
		let eb_book_course_id = $scope.selectedebookCoursePack ? $scope.selectedebookCoursePack.id : $scope.bundlePackage.ebook_course[$scope.bundlePackage.ebook_course.length-1][0];
		let result_html = `<ul style="background: #fff;padding-left: 30px;border-radius: 0 0 2% 2%;" class="tsUn_ExamLevel_first tsUn_ExamList sub_package allBundle_examsTest">`;
		for (let ebook_data in $scope.bundlePackage.ebook_course) {
			if ($scope.bundlePackage.ebook_course[ebook_data][0] == eb_book_course_id) {
				for (let e_book in $scope.bundlePackage.ebook_course[ebook_data][7]) {
					result_html += `<li class="tsUn_ExamHover"><span title="${$scope.bundlePackage.ebook_course[ebook_data][7][e_book]}"><i class="fa fa-check-circle" style="transform: translateY(0px);"></i>${$scope.bundlePackage.ebook_course[ebook_data][7][e_book]}</span></li>`;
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
			column_count = 3,
			data = JSON.parse(html),
			rawData = data.descendents;
		if (Object.entries(rawData).length < 3) {
			column_count = Object.entries(rawData).length;
		}
		result_html += `<ul class="tsUn_ExamLevel_first tsUn_ExamList sub_package allBundle_examsTest">`;
		for (let [key, value] of Object.entries(rawData)) {
			result_html += `<li class="tsUn_ExamHover"><span title="${key}"><i class="fa fa-check-circle"></i>${key}</span>`;
				result_html += `<div class="Exam_Hoverblock">
				<ul class="Hover_allExam">`;
				for (let [key1, value1] of Object.entries(value)) {
					result_html += `<li title="${key1}">${key1}</li>`;
				}
				result_html += `</ul>
				</div>`;
			result_html += `</li>`;
		}
		result_html += `</ul>`;
		return result_html;
	}
	$scope.loadDesc = function() {
		let path_link = $("#descPath").text();
		let title = document.getElementById('L2_name').textContent;
		let brand_name = document.getElementById('brand_name').textContent;

		return $http.get(path_link).then(function(response) {
			$scope.about_exam_data = response.data.page_data;
			let meta_data = response.data.meta_data;
			if(meta_data && $("#descPath").text()) {
				$("head").append(meta_data);
				$timeout(function() {
					let meta_title = $('meta[name=title]').attr("content");
					let meta_description = $('meta[name=description]').attr("content");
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
			let page_data = response.data.page_data;
			getL2AllArticles(page_data);
			if (page_data[0]) {
				angular.forEach(page_data, function(value, index) {
					page_data[index].card_desc = getModifiedArticleDesc(value);
				});
			}
			
			if ($scope.about_exam_data.length > 0) {
				$scope.total_product_in_l2++;
			}
			getArticleDataMappingWithId();
			if (response.data.hide_breadcrumb) {
				$('.TSeries_Breadcrumb').hide();
			}
			else {
				$('.TSeries_Breadcrumb').show();
			}
		},
		function(error) {
			$("head").append(`<meta name="title" content="${title} Online Test Series | Free  Mock Tests  & Practice Paper Sets…">`);
			$("head").append(`<meta name="description" content="Prepare for ${title} with India's Best Online Test Series based on latest pattern. Get Free Mock Tests, Sample Papers and Study Materials. Boost your Preparation with ${brand_name} & Attempt your first test absolutely free, enroll now.">`);
			$('.TSeries_Breadcrumb').show();
			console.log("Something went wrong! Please try again later!");
		});
	}
	$scope.setSideBarPosition = function (aa=null) {
		$timeout(function() {
			if ($('#sidebar').length) {
				$scope.top = $('#sidebar').offset().top - parseFloat($('#sidebar').css('marginTop').replace(/auto/, 0));
			}
			if ($('#footer').length) {
				$scope.footTop = $('#footer').offset().top - parseFloat($('#footer').css('marginTop').replace(/auto/, 0));
			}
			$scope.maxY = $scope.footTop - $('#sidebar').outerHeight();
			let offset_height_header = document.getElementById('Tst_Fixed_navbar').offsetHeight;
			let nav_l2_page = document.getElementById('navbar_l2_page').offsetHeight;

			$(window).scroll(function(evt) {
				let y = $(this).scrollTop() + offset_height_header + nav_l2_page;
				if (y > $scope.top) {
					if (y < $scope.maxY) {
						$('#sidebar').addClass('fixed').removeAttr('style');
					} else {
						$('#sidebar').removeClass('fixed').css({
							position: 'absolute',
							top: ($scope.maxY - $scope.top) + 'px'
						});
					}
				} else {
					$('#sidebar').removeClass('fixed');
				}
			});
		}, 500);
	}
	$scope.transformSpace = function(data) {
		return data ? data.replace(/[^a-zA-Z0-9]/g,'_') : data;
	}
	$scope.parseYourJSON = function (arg) {
		return arg ? JSON.parse(arg) : arg;
	}
	$scope.updateCord = function () {
		$timeout(function(arg = null) {
			if ($('#footer').length) {
				$scope.footTop = $('#footer').offset().top - parseFloat($('#footer').css('marginTop').replace(/auto/, 0));
			}
			$scope.maxY = $scope.footTop - $('#sidebar').outerHeight();
			if(arg != null) {
				let y = $(this).scrollTop();
				if (y > $scope.top) {
					if (y < $scope.maxY) {
						$('#sidebar').addClass('fixed').removeAttr('style');
					} else {
						
						$('#sidebar').removeClass('fixed').css({
							position: 'absolute',
							top: ($scope.maxY - $scope.top) + 'px'
						});
					}
				} else {
					$('#sidebar').removeClass('fixed');
				}
			}
		}, 500);
	}
	$scope.setTestNo = function (arg) {
		if(!$scope.ft_allow_package_l5_test_limit) {
			return;
		}
		let index = $scope.freshSinglePackageData.varieties.findIndex(arr => arr[3] == arg);
		if (index > -1) {
			$scope.totalTestCount = $scope.freshSinglePackageData.varieties[index][6];
		}
	};
	$scope.defaultPackSelect = function (data) {
		if(!data || data.length == 0) return;
		return data[data.length-1][3];
	};
	let generateStructureData = function () {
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
		$(".intro_div").css('max-height', 'unset');
		$('#read_more').hide();
		$scope.setSideBarPosition();
	};
	// Get text data for different languages from json file to use on page
	function getVernacularTextContent(lang_code) {
		let json_file_path= 'static/json/final_static_text_json/ecatalog_L2Single_'+lang_code+'.json'
		$http.get(json_file_path).then(function Success(response) {
			$scope.vernacularStaticTextContent = response.data;
		},
		function Error(response) {
			if (response.status == 404) {
				getVernacularTextContent("1")
			}
		});
	}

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
					let event_listener_str = `showArticleDesc('${$scope.transformSpace($scope.articles_data[url_slug[url_slug.length - 1]])}')`;
					desc_str = desc_str.replaceAll(`href="${href_value}"`, `onclick="${event_listener_str}" style="cursor: pointer;"`);
				}
			}
		});
		$('#temp_div').remove();
		return desc_str;
	}

	// initialize language code
	function getLanguageCode() {
		let languageCode = $.cookie("lang") || getDefaultLang();
		if (!languageCode) {
			languageCode = "1"
		}
		return languageCode
	};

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

	$scope.copyTestUrl = (test_id) => {
		navigator.clipboard.writeText(location.origin + test_id)
		.then(() => {
			$scope.generateAlert(true, "Test URL copied to clipboard.");
		})
		.catch(err => {
			$scope.generateAlert(false, "Failed to copy");
		});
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
		angular.forEach($scope.about_exam_data, function(data, idx) {
			if (idx == 0) {
				$scope.current_article_id = $scope.transformSpace(data.sidebar_title);
			}
			mapping_data[$scope.transformSpace(data.sidebar_title)] = data;
		});
		$scope.article_mapping_with_side_bar_ids = mapping_data;
	}

	function changeStyleAccordingToLang() {
		// breadcrumb
		$("#TSeries_Breadcrumb_l2").css('text-align', 'right');
		$('#about_exam').css('display','flex');
		$('#side_bar_about_exam').css('margin-left','20px');
		// package container
		$('.tsPkg-option .nav').css({'padding-left':'','padding-right':'0px'});
		$('#package_banner_text').css({'display':'flex','justify-content':'end'});
		$('.tsUn_ExamLevel_first li .fa').css('margin-left','8px');
		$('.Hover_allExam').removeClass('Hover_allExam').addClass('Hover_arabic_allExam');
		$('.close').css('float','left');
		$('.as_seen_heading').css('text-align','right');
		$('.Nhm_Media').css('direction','ltr');
		// FAQ's container
		$('.faq_answer').each(function(){
			let elements = $(this).children()
			$(elements[0]).removeAttr('dir')
			$($(elements[1]).children().children().children()).each(function(){$(this).removeAttr('dir')});
		});
		$('.exams_description').css('right','20px');
		$('.bundle-package-header').css('transform','scaleX(-1)');
	}

	function isMobile() {
		let check = false;
		// For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
		(function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
		return check;
	}

	function convertToIndianNumberSystem(number) {
		if (number >= 10000000) {
			number = Math.floor(number / 10000000) + ' Crore+'
		}
		else if (number >= 100000) {
			number = Math.floor(number / 100000) + ' Lakh+'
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
	
	$scope.generateAlert = (status, msg) => {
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
}]);
})(angular);
