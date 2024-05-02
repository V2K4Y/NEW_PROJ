(function () {

	
	var isWebView = false;
	var userAgent = navigator.userAgent;
	
	if (/Android/.test(userAgent)) {
		// Check the Android version to determine how to differentiate WebView from Chrome
		var androidVersion = parseFloat(userAgent.slice(userAgent.indexOf("Android") + 8));
		if (androidVersion >= 10) {
			// For Android 10 and above, check for the "wv" field in the user-agent string
			isWebView = /(wv)/.test(userAgent);
		} else {
			// For versions of Android below 10, check for the "Version/_X.X_" string in the user-agent string
			isWebView = userAgent.includes("Version/");
		}
	} else if (/iPhone|iPad|iPod/.test(userAgent)) {
		// Check if the user is using an iOS device (iPhone, iPad, iPod)
		// Since iOS does not use a WebView-like identifier, we assume it's a WebView if it's not Safari
		isWebView = !/Safari/.test(userAgent);
	}
	
	if (isWebView) {
		window.onload = function () {
			// document.querySelector(".getTs_About_div").style.top = "5px"; 	
			document.querySelector(".getTs_About_div").style.padding = "0px";
			// document.querySelector(".TSeries_Breadcrumb").style.zIndex = "99999";
			// document.querySelector(".ng_cotroller_div").style.top = "0px";
			document.querySelector(".history_fallback").style.display = "none";
			document.querySelector(".getTs_About_div").style.top ="-25px";
			document.querySelector(".getTs_About_div").style.position ="absolute";
	
		   var elements = document.querySelectorAll(".history_fallback");
		   for (var i = 0; i < elements.length; i++) {
			   elements[i].style.display = "none";
		   }
		   // Remove navigation bar
		   var navBar = document.querySelector("nav");
		   if (navBar) {
			   navBar.style.display = "none";
		   }
	   };
	} else {
		// For non-WebView browsers (regular browsers), you can put any fallback logic here if needed.
		// For example, if you want the back buttons to be visible in regular browsers, you don't need to do anything here.
	}
	
		TestSeries.config(['$locationProvider', function ($locationProvider) {
			$locationProvider.html5Mode(true);
		}]);
	
		TestSeries.service('anchorSmoothScroll', function () {
	
			this.scrollTo = function (eID) {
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
					for (let i = startY; i < stopY; i += step) {
						setTimeout("window.scrollTo(0, " + leapY + ")", timer * speed);
						leapY += step; if (leapY > stopY) leapY = stopY; timer++;
					} return;
				}
				for (let i = startY; i > stopY; i -= step) {
					setTimeout("window.scrollTo(0, " + leapY + ")", timer * speed);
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
		TestSeries.filter('packagePrice', function () {
			return function (pack_price, duration) {
				let pack_price_per_month = parseFloat(pack_price) / Math.round((parseInt(duration) / 30));
				let pack_price_string = `₹${Math.round(pack_price_per_month)}/Month`;
				return pack_price_string;
			};
		});
	
		TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', '$window', '$location', '$timeout', 'anchorSmoothScroll', function ($scope, $sce, $http, $window, $location, $timeout, anchorSmoothScroll) {
			$scope.toTrustedHTML = function (html) {
				return $sce.trustAsHtml(html);
			}
	
			$scope.goToUnlock = function (arg) {
				$scope.planScreen = true;
				// $(".exam_course_pattern").css("padding", "10px 0 0 0");
				// var t = 100;
				// $timeout(function(){
				// 	$location.hash(arg);
				// 	anchorSmoothScroll.scrollTo(arg);
				// 	$scope.scrollToSelectedNavigation('navi_bar_' + arg)
				// }, t);
			}
	
	
			// $scope.goToUnlock = function (arg) {
			// 	$scope.planScreen = true;
			// 	$timeout(function() {
			// 		$location.hash(arg);
			// 		anchorSmoothScroll.scrollTo(arg);
			// 	}, 100);
			// }
			// $(window).scroll(function() {
			// 	let about_exam_top_positin = $("#about_exam").position().top - window.visualViewport.pageTop;
			// 	let about_exam_sidebar_height = $("#side_bar_about_exam").outerHeight(true);
			// 	let test_series_package_position = $("#unlockTest").position().top - window.visualViewport.pageTop - 75;
			// 	if((about_exam_top_positin < 70) && (about_exam_sidebar_height < test_series_package_position)) {
			// 		$("#side_bar_about_exam").css('position','fixed');
			// 		$('#side_bar_about_exam').css('top','70px');
			// 		$('.exams_description').css('left','285px');
			// 	}else {
			// 		$("#side_bar_about_exam").css('position','relative');
			// 		$('#side_bar_about_exam').css('top','0px');
			// 		$('.exams_description').css('left','0px');
			// 	}
			// });
			// $scope.show_individually = false;
			// $scope.current_article_id = null;
			// $scope.slide_to_next_heading = function (id) {
			// 	$(".sidebar_about").removeClass("active");
			// 	$(`#side_bar_${id}`).addClass("active");
			// 	$scope.goToUnlock(id);
			// }
	
			$scope.showArticle = function (id) {
				$(".sidebar_about").removeClass("active");
				$(`#side_bar_${id}`).addClass("active");
				$scope.goToUnlock("exam_course_test_section_id")
				// Here use $evalAsync to update the variable without angular event calling
				// For more info visit: https://stackoverflow.com/questions/23128220/angularjs-scope-apply-gives-this-error-error-rootscopeinprog/33585706
				$scope.$evalAsync(function () {
					$scope.current_article_id = id;
				});
			}
			$scope.min_converter = function (sec_) {
				let min = Math.floor(sec_ / 60);
				let sec = Math.floor(sec_ - (min * 60));
				return min + " Min " + ((sec > 0) ? sec + " Sec" : "");
			}
			$scope.all_packages_combined_name = "";
			$scope.show_name = "";
			$scope.zero_test = 0;
			$scope.all_test = {};
			$scope.sub_data = $scope.package_data = [];
			$scope.showValue = $scope.moreValue = $scope.pk = ajaxLoadingPk = $scope.zero_L5 = false;
			$scope.ajaxLoading = true;
			$scope.planScreen = false;
			$scope.noPackMsg = "";
			let current_subdata_id = 0;
			$scope.FirstElement = [];
			$scope.main_min_height = "";
			$scope.top = "";
			$scope.footTop = "";
			$scope.maxY = "";
			$scope.maxDiscount = 0;
			$scope.ft_allow_package_l5_test_limit = false;
			$scope.packMinPrice = '';
			$scope.categoryName = '';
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
			$scope.limit = 0;
			$scope.dropdown = 0;
			$scope.show_more_quizes = 1;
			$scope.show_quizes_section = false;
			$scope.begin = 0;
			$scope.bookImagesOrder = ['cover_page_minified_image_path', 'second_front_page_image_path', 'back_page_image_path', 'copyright_image_path'];    // Order of pages of Book bundle for sliding
			$scope.book_project_url = 'https://testseriesbooksproject.edugorilla.com/';
			$scope.about_exam_data = []; // Test Series Data
			$scope.host_name = window.location.host;
			$scope.articles_data = [];
			$scope.article_mapping_with_side_bar_ids = null;
			//Checking if the user is priveleged client
			$scope.is_priveledged_client = window.location.host === 'testseries.edugorilla.com';
			// Improve CLS score
			$scope.exam_stat = {
				tests_available: 0,
				tests_taken: 0,
				students: 0
			};
			$scope.show_all_data = function () {
				$scope.moreValue = true;
			}
			$scope.active_packages = '';
			$scope.Load_more_quizes = function () {
				$scope.limit += 10;
				$scope.begin = 0;
				if ($scope.limit >= $scope.quizes.length) {
					$scope.show_more_quizes = 0;
				}
			}
	
			$scope.load = function () {
				getVernacularTextContent(getLanguageCode());
				$scope.langLoad();
				$scope.loadDesc();
				$scope.get_test_details("GET", "/api/v1/ecatalog/L3/" + location.pathname.split('/')[2], "all");
			}
	
			$scope.langLoad = function () {
				$http.get('/static/json/languages_map.json', { headers: { 'Cache-Control': 'no-cache' } }).then(function (response) {
					$scope.langObj = response.data;
				},
					function (error) {
						console.log(error);
					});
			};
	
			$scope.hidePlan = function () {
				$scope.planScreen = false
			}
	
			$scope.get_test_details = function (req_method, req_url, subject_name) {
				let req = {
					method: req_method,
					url: req_url,
					headers: {
						'Content-Type': 'application/json'
					}
				};
				$http(req).then(function (result) {
					let data = result.data;
					if (data.result.data.name != null) {
	
						$scope.categoryName = data.result.data.name;
						
					}
					if (data.status) {
						data = data.result.data;
						if (subject_name === "all") {
							$scope.all_test = data;
							$scope.exam_stat = {
								tests_available: $scope.all_test.tests_available,
								tests_taken: $scope.all_test.tests_taken,
								students: $scope.all_test.students
							};
							$scope.quizes = $scope.all_test.quizes;
							if ($scope.quizes.length > 0) {
								$scope.show_quizes_section = true;
								$scope.Load_more_quizes();
								$timeout(function () {
									$('.quiz_details_sectoin').slick({
										infinite: true,
										slidesToShow: 4,
										slidesToScroll: 1,
										arrows: true
									});
									$('.slick-prev').css('background', '#e4e4e4');
									$('.slick-prev').css('border-radius', '50%');
									$('.slick-next').css('background', '#e4e4e4');
									$('.slick-next').css('border-radius', '50%');
								}, 500)
							}
							if ($scope.all_test.L3.length > 0) {
								$scope.sub_data = $scope.all_test.L3[0];
								$scope.toggle_div($scope.sub_data.name);
							}
							$('#quiz_cointaoner').show(50);
							$('#testseries_container').show(100);
							$('#about').show(100);
							$('#about_exam').show(100);
							$('#no_pack_msg').show(100);
							$timeout(function () {
								$scope.main_min_height = ($(".snaks_sidebar_fixed").height() + 30) + 'px';
							}, 500);
							$scope.setSideBarPosition();
							angular.element('footer').slideDown(500);
						}
						else {
							let index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === subject_name);
							$scope.all_test.L3[index_id].L4 = data;
							$scope.sub_data = $scope.all_test.L3[index_id];
							$scope.toggle_div($scope.sub_data.name);
							$scope.updateCord(1);
						}
						if ($scope.all_test.L3.length > 0) {
							$scope.show_pk();
							let temp = [];
							for (let i = 0; i < $scope.sub_data.L4.length; i++) {
								$scope.sub_data.L4[i].free = 0;
								if ($scope.sub_data.L4[i].L5.length > 0) {
									if (!$scope.all_test.package_bought) {
										for (let j = 0; j < $scope.sub_data.L4[i].L5.length; j++) {
											if ($scope.sub_data.L4[i].L5[j][5]) {
												++$scope.sub_data.L4[i].free;
											}
										}
									}
									temp.push($scope.sub_data.L4[i]);
								}
							}
							$scope.check_l5_zero();
							$scope.sub_data.L4 = temp;
						}
						$scope.ajaxLoading = false;
					}
				},
					function (error) {
						console.log("Something went wrong! Please try again later!");
					});
			}
	
			$scope.check_l5_zero = function () {
				if ($scope.sub_data.L4.length == 0) {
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
	
			$scope.load_another_data = function (sub_name, next_url) {
				$scope.zero_test = 0;
				$scope.moreValue = $scope.ajaxLoading = false;
				let index_id = $scope.all_test.L3.findIndex(a_key => a_key.name === sub_name);
				if ($scope.all_test.L3[index_id].L4.length > 0) {
					$scope.sub_data = $scope.all_test.L3[index_id];
					$scope.toggle_div($scope.sub_data.name);
					$scope.check_l5_zero();
					$scope.show_pk();
					$scope.updateCord(1);
				}
				else {
					$scope.ajaxLoading = true;
					$timeout(function () {
						$scope.get_test_details("GET", next_url, sub_name);
					}, 1000);
				}
				// $scope.goToUnlock('TS_exam_testSeries');
			}
			$scope.show_pk = function () {
				$scope.pk = true;
				current_subdata_id = $scope.sub_data.id;
				if (true) {
					$scope.freshPackageData = [];
					$scope.currentPackageIndex = 0;
					$scope.freshSinglePackageData = {};
					$scope.packPrice = null;
					$scope.load_packages();
				}
			}
	
			$scope.load_packages = function (arg) {
				$scope.ajaxLoadingPk = true;
				let url = "/api/v1/ecatalog/unlock/" + current_subdata_id;
				if ($scope.is_priveledged_client) {
					url = "/api/v2/ecatalog/unlock/" + current_subdata_id;
				}
	
				$http({ method: 'GET', url: url }).then(function (response) {
					let data = response.data;
					if (data.status) {
						let rawPackages = data.result.data.data;
						let rawPackagesMeta = data.result.data.meta;
						$scope.bundlePackName = "";
						if (data.result.data.new_multi_type_bundle != null) {
							let rawMultiTypeBundlePackage = data.result.data.new_multi_type_bundle;
	
							// Deep cloning of rawPackages array
							let clone_raw_package = JSON.parse(JSON.stringify(rawPackages));
	
							// Filters test series packages available for multi-type bundle package
							let filteredTestSeriesMultiTypeBundlePackage = clone_raw_package.filter(package => package[5] === rawMultiTypeBundlePackage.ts_package_bundle_id);
	
							// Extracts test series id from  3rd index String of filteredTestSeriesMultiTypeBundlePackage
							filteredTestSeriesMultiTypeBundlePackage.forEach((data) => data[3] = parseInt(data[3].split('/')[3]));
	
							$scope.tsBundlePackageArray = filteredTestSeriesMultiTypeBundlePackage;
							$scope.bundlePackage = rawMultiTypeBundlePackage;
	
							let bundle_package_names = [];
							if ($scope.bundlePackage.ts_package_bundle_id != '') bundle_package_names.push('Test Series');
							if ($scope.bundlePackage.books.length) bundle_package_names.push('Books');
							if ($scope.bundlePackage.pi_packages.length) bundle_package_names.push('Mock Interview');
							$scope.all_packages_combined_name = bundle_package_names.join(" + ");
	
							// Selected value of test series pack in bundle package is saved here
							$scope.selectedTsPack = {
								id: $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length - 1][3],
								pack: $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length - 1]
							}
	
							// Selected value of test series pack in bundle package is saved here
							if (rawMultiTypeBundlePackage.books.length === 0) {
								$scope.selectedBookPack = {
									id: 0,
									pack: null,
									imageUrlsJson: {}
								}
							} else {
								$scope.selectedBookPack = {
									id: rawMultiTypeBundlePackage.books[rawMultiTypeBundlePackage.books.length - 1][0],
									pack: rawMultiTypeBundlePackage.books[rawMultiTypeBundlePackage.books.length - 1],
									imageUrlsJson: JSON.parse(rawMultiTypeBundlePackage.books[rawMultiTypeBundlePackage.books.length - 1][3])
								}
							}
	
							// Selected value of test series pack in bundle package is saved here
							if (rawMultiTypeBundlePackage.pi_packages.length === 0) {
								$scope.selectedPiPack = {
									id: 0,
									pack: null
								}
							} else {
								$scope.selectedPiPack = {
	
									id: rawMultiTypeBundlePackage.pi_packages[rawMultiTypeBundlePackage.pi_packages.length - 1][0],
									pack: rawMultiTypeBundlePackage.pi_packages[rawMultiTypeBundlePackage.pi_packages.length - 1]
	
								}
							}
	
							//Variables to store the previous value of the ids
							let prevTest = $scope.selectedTsPack.id;
							let prevBook = $scope.selectedBookPack.id;
							let prevMockTest = $scope.selectedPiPack.id;
							$scope.checkbox = {
								test: $scope.selectedTsPack.id !== 0,
								book: $scope.selectedBookPack.id !== 0,
								mockInterview: $scope.selectedPiPack.id !== 0,
							};
	
							//Detecting checkbox state in the following functions
							$scope.onClickTestCheckbox = () => {
								if (!$scope.checkbox.test) {
									$scope.selectedTsPack.id = 0;
								} else {
									$scope.selectedTsPack.id = prevTest;
								}
								$scope.onChangeTsPack();
							};
							$scope.onClickBookCheckbox = () => {
								if (!$scope.checkbox.book) {
									$scope.selectedBookPack.id = 0;
								} else {
									$scope.selectedBookPack.id = prevBook;
								}
								$scope.onChangeBookPack();
							};
							$scope.onClickMockInterviewCheckbox = () => {
								if (!$scope.checkbox.mockInterview) {
									$scope.selectedPiPack.id = 0;
								} else {
									$scope.selectedPiPack.id = prevMockTest;
								}
								$scope.onChangePiPack();
							};
	
							//Seeking the packages selected by the user and displaying on the checkout section
							let getSelectedPackageName = () => {
								let active_packages_arr = [];
								if ($scope.selectedTsPack.id != 0) {
									active_packages_arr.push('Test Series');
								}
								if ($scope.selectedBookPack.id != 0) {
									active_packages_arr.push('Books');
								}
								if ($scope.selectedPiPack.id != 0) {
									active_packages_arr.push('Mock Interviews');
								}
								$scope.active_packages = active_packages_arr.join(" + ");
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
	
							$scope.ts_bundle_pack_meta = JSON.parse(rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].desc);
							$scope.bundlePackName = rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].name;
							$scope.ts_test_count = rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].test_total;
							$scope.testSeriesDescriptionBindHtml = $sce.trustAsHtml(refreshDataTsBundleDescription(rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].desc));
						}
						rawPackages.forEach(function (rawPackage, _) {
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
								if (freshSinglePackage.name !== $scope.bundlePackName) {
									$scope.freshPackageData.push(freshSinglePackage);
								}
								// else if freshSinglePackage is equal to  bundle package name then bring the object to the 0th location of array and shift the other objects by one place to the right
								else {
									$scope.freshPackageData.unshift(freshSinglePackage);
								}
							}
						});
	
						$scope.freshSinglePackageData = $scope.freshPackageData[0];
						$scope.packPrice = $scope.freshSinglePackageData.varieties[0][3];
						$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
						$scope.setTestNo($scope.packPrice);
	
						if ($scope.is_priveledged_client) {
							generateStructureData();
						}
						$scope.ajaxLoadingPk = false;
						$timeout(function () {
							$('.tsP_package').show(100);
							// if ($('#Nhm_content')[0].scrollWidth > $('#Nhm_content')[0].clientWidth) {
							// 	$('#right-button').parent().show();
							// }
							$('#right-button').click(function () {
								event.preventDefault();
								$('#Nhm_content').animate({ scrollLeft: "+=300px" }, "slow");
							});
							$('#left-button').click(function () {
								event.preventDefault();
								$('#Nhm_content').animate({ scrollLeft: "-=300px" }, "slow");
							});
							$('#Nhm_content').scroll(function () {
								if ($('#Nhm_content')[0].scrollLeft > 0) {
									$('#left-button').parent().show();
								}
								else {
									$('#left-button').parent().hide();
								}
	
								if ($('#Nhm_content')[0].scrollWidth > $('#Nhm_content')[0].scrollLeft + $('#Nhm_content')[0].clientWidth) {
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
									if (!isDown) return;
									e.preventDefault();
									const x = e.pageX - slider.offsetLeft;
									const walk = (x - startX);
									slider.scrollLeft = scrollLeft - walk;
								});
							}
						}, 1000);
					}
					else {
						$scope.noPackMsg = data.msg;
					}
	
				},
					function (error) {
						console.log("Something went wrong! Please try again later!");
					});
			};
			// Fetch single package data from freshPackageData
			$scope.fetchSinglePackage = function (index) {
				if (index === 0 && $scope.is_priveledged_client) {
					$scope.checkbox.test = $scope.selectedTsPack.id !== 0;
					$scope.checkbox.book = $scope.selectedBookPack.id !== 0;
					$scope.checkbox.mockInterview = $scope.selectedPiPack.id !== 0;
				}
				$scope.currentPackageIndex = index;
				$scope.freshSinglePackageData = $scope.freshPackageData[index];
				$scope.packPrice = $scope.freshSinglePackageData.varieties[0][3];
				$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
				$scope.setTestNo($scope.packPrice);
			};
			$scope.pack_discount = function (price, orig_price) {
				return Math.round(((orig_price - price) / orig_price) * 100);
			}
			$scope.max_discount = function () {
				let maximun_discount = 0;
				for (let single_element of $scope.freshSinglePackageData.varieties) {
					let discount = $scope.pack_discount(single_element[0], single_element[1]);
					maximun_discount = discount > maximun_discount ? discount : maximun_discount;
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
				let l2_id = $window.location.href.split('/tests/')[1].split('/')[0];
				Moengage.track_event('buy_now', {
					'type': 'success',
					'exam_id': l2_id
				});
				let val = $("input:radio[name=radio-group-normal]:checked").val();
				let redirect_cookie = getCookie('gram_hatt_special_user') || getCookie('vle_buy_package');
				if (redirect_cookie) {
					let decoded_data = atob(redirect_cookie);
					let pack_url_encoded = btoa(`${location.origin}${val}`);
					val = `${decoded_data}&p=${pack_url_encoded}`;
				}
				else {
					if (val.includes('?')) {
						val += "&source=exam&id=" + l2_id;
					}
					else {
						val += "?source=exam&id=" + l2_id;
					}
				}
				if (val) {
					location.href = val;
				}
			}
			$scope.redirectBundlePack = function () {
				let testSeriesPackId = $scope.selectedTsPack.id;
				let bookPackId = $scope.selectedBookPack.id;
				let piPackId = $scope.selectedPiPack.id;
				let l2_id = $window.location.href.split('/tests/')[1].split('/')[0];
				function encodeQueryData(query) {
					let url_param = [];
					for (let i in query)
						url_param.push(`${encodeURIComponent(i)}=${encodeURIComponent(query[i])}`);
					return url_param.join('&');
				}
				let query_parameters = {};
				if (testSeriesPackId !== 0) {
					query_parameters['ts_pack_id'] = testSeriesPackId;
				}
				if (bookPackId !== 0) {
					query_parameters['book_pack_id'] = bookPackId;
				}
				if (piPackId !== 0) {
					query_parameters['pi_pack_id'] = piPackId;
				}
				let url = `/cart/exam_package/0?source=exam&id=${l2_id}&${encodeQueryData(query_parameters)}`;
				location.href = url;
				Moengage.track_event('buy_now', {
					'type': 'success',
					'exam_id': l2_id
				});
			}
			let refreshDataTsBundleDescription = function (html) {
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
			let refreshData = function (html) {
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
			$scope.loadDesc = function () {
				let path_link = $("#descPath").text();
				let title = document.getElementById('titleL2').textContent;
				let brand_name = document.getElementById('brand_name').textContent;
	
				$http.get(path_link).then(function (response) {
					let meta_data = response.data.meta_data;
					if (meta_data && $("#descPath").text()) {
						$("head").append(meta_data);
						$timeout(function () {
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
					$scope.show_individually = response.data.show_individually;
					getL2AllArticles(page_data);
					if (page_data[0]) {
						angular.forEach(page_data, function (value, index) {
							page_data[index].card_desc = getModifiedArticleDesc(value);
						});
					}
					$scope.about_exam_data = response.data.page_data;
					getArticleDataMappingWithId();
					if (response.data.page_title) {
						$('title').text(response.data.page_title);
					}
					if (response.data.hide_breadcrumb) {
						$('.TSeries_Breadcrumb').hide();
					}
					else {
						$('.TSeries_Breadcrumb').show();
					}
					if (response.data.logo_redirect_url) {
						$('.TsH_logo_image a').attr('href', response.data.logo_redirect_url);
					}
	
				},
					function (error) {
						$("head").append(`<meta name="title" content="${title} Online Test Series | Free  Mock Tests  & Practice Paper Sets…">`);
						$("head").append(`<meta name="description" content="Prepare for ${title} with India's Best Online Test Series based on latest pattern. Get Free Mock Tests, Sample Papers and Study Materials. Boost your Preparation with ${brand_name} & Attempt your first test absolutely free, enroll now.">`);
						$('.TSeries_Breadcrumb').show();
						console.log("Something went wrong! Please try again later!");
					});
			}
			$scope.setSideBarPosition = function (aa = null) {
				$timeout(function () {
					// $scope.top = $('#sidebar').offset().top - parseFloat($('#sidebar').css('marginTop').replace(/auto/, 0));
					$scope.footTop = $('#footer').offset().top - parseFloat($('#footer').css('marginTop').replace(/auto/, 0));
					$scope.maxY = $scope.footTop - $('#sidebar').outerHeight();
					$(window).scroll(function (evt) {
						let y = $(this).scrollTop() + 62;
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
			$scope.transformSpace = function (data) {
				return data ? data.replace(/[^a-zA-Z0-9]/g, '_') : data;
			}
			$scope.parseYourJSON = function (arg) {
				return arg ? JSON.parse(arg) : arg;
			}
			$scope.updateCord = function () {
				$timeout(function (arg = null) {
					$scope.footTop = $('#footer').offset().top - parseFloat($('#footer').css('marginTop').replace(/auto/, 0));
					$scope.maxY = $scope.footTop - $('#sidebar').outerHeight();
					if (arg != null) {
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
				if (!$scope.ft_allow_package_l5_test_limit) {
					return;
				}
				let index = $scope.freshSinglePackageData.varieties.findIndex(arr => arr[3] == arg);
				if (index > -1) {
					$scope.totalTestCount = $scope.freshSinglePackageData.varieties[index][6];
				}
			};
			$scope.defaultPackSelect = function (data) {
				if (!data || data.length == 0) return;
				return data[data.length - 1][3];
			};
			let generateStructureData = function () {
				if ($scope.schemaGenerated) return;
				let title = document.getElementById('titleL2').textContent;
				let brand_name = document.getElementById('brand_name').textContent;
				let l2_id = document.getElementById('idL2').innerText;
				let sku_raw = '';
				let all_reviews = '';
				let all_offers = '';
				for (let i = 0; i < 7; i++) {
					sku_raw += l2_id;
					if (i > 3) continue;
					let temp_ratingValue = getRangeValue(4, 5);
					let r = `{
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
				all_reviews = all_reviews.slice(0, all_reviews.length - 1);
				for (let i = 0; i < $scope.freshPackageData.length; i++) {
					let f = `{
					"@type": "Offer",
					"url": "${location.origin + location.pathname}",
					"name": "${$scope.freshPackageData[i].name}",
					"priceCurrency": "INR",
					"price": "${$scope.freshPackageData[i].varieties[0][0]}",
					"priceValidUntil": "2021-05-29",
					"availability": "http://schema.org/InStock",
					"seller": {
						"@type": "Organization",
						"name": "${brand_name}"
					}
				},`;
					all_offers += f;
				}
				all_offers = all_offers.slice(0, all_offers.length - 1);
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
							"name": "${document.getElementById('brand_name').innerText} Testseries"
							}
						},
						{
							"@type": "ListItem",
							"position": 2,
							"item": {
							"@type": "WebPage",
							"@id": "${location.origin + '/exams/' + document.getElementById('L0_url').innerText + '/' + document.getElementById('idL2').innerText}",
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
						"name": "${document.getElementById('brand_name').innerText}",
						"url": "https://edugorilla.com/",
						"logo": {
							"@type": "ImageObject",
							"url": "${location.origin}/static/images/og_image.png"
						}
					},
					"description": "The most expected ${document.getElementById('titleL2').innerText} mock test questions - ${document.getElementById('titleL2').innerText} online test series by ${document.getElementById('brand_name').innerText}. Practice ${document.getElementById('titleL2').innerText} mock exam & pass in a single attempt. ✓Latest Exam Patterns. Enroll now!",
					"keywords": ["${document.getElementById('titleL2').innerText}","${document.getElementById('titleL2').innerText} Mock Test","${document.getElementById('titleL2').innerText} Mock Tests","${document.getElementById('titleL2').innerText} Test Series","${document.getElementById('titleL2').innerText} Online Test Series","${document.getElementById('titleL2').innerText} Practice Test","${document.getElementById('titleL2').innerText} Syllabus","Notification for ${document.getElementById('titleL2').innerText}","Application Details of ${document.getElementById('titleL2').innerText}","${document.getElementById('titleL2').innerText} Eligibility Criteria","${document.getElementById('titleL2').innerText} Exam Pattern","Vacancy Details for ${document.getElementById('titleL2').innerText}","${document.getElementById('titleL2').innerText} Exam Date","${document.getElementById('titleL2').innerText} Cut off]"]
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
						"ratingValue": "${parseFloat(((Math.random() * 0.9) + 4).toFixed(1))}",
						"reviewCount": "${parseInt(str.toString().slice(2, str.length) * 0.00000000009 * parseInt(l2_id))}"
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
					if (index === 0) { key = 'cover_page_image'; }
					let img_url = $scope.book_project_url + $scope.selectedBookPack.imageUrlsJson[key];
					$(item).attr('src', `${img_url}`);
				});
				$('.book-modal-main-image img').each((index, item) => {
					let key = $scope.bookImagesOrder[index];
					//Do not show the minified image if the index is 0. Rather go to the full version.
					if (index === 0) { key = 'cover_page_image'; }
					let img_url = $scope.book_project_url + $scope.selectedBookPack.imageUrlsJson[key];
					$(item).attr('src', `${img_url}`);
				});
			};
	
			let getRangeValue = function (min, max) {
				return Math.floor(Math.random() * (max - min + 1) + min);
			};
			$scope.readMore = function () {
				$(".intro_div").css('max-height', 'unset');
				$('#read_more').hide();
				$scope.setSideBarPosition();
			};
			// Get text data for different languages from json file to use on page
			function getVernacularTextContent(lang_code) {
				let json_file_path = 'static/json/final_static_text_json/ecatalog_L2Single_' + lang_code + '.json'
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
				angular.forEach(data, function (value, index) {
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
				angular.forEach(tags, function (value, index) {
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
				let languageCode = $.cookie("lang");
				if (!languageCode) {
					languageCode = "1"
				}
				return languageCode
			};
	
			function getCookie(key) {
				let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
				return keyValue ? keyValue[2].replace(/"/g, '') : null;
			}
	
			// Moengage event to send re-attempt test info
			$scope.re_attemptMoengageEvent = function (paper) {
				Moengage.track_event('re_attempt', {
					'type': 'success',
					'test_name': paper[0],
					'test_id': paper[5].split('/')[2]
				});
			}
			// Moengage event to send free test info
			$scope.freeTestMoengageEvent = function (paper) {
				if (paper[9]) {
					Moengage.track_event('free_test', {
						'type': 'success',
						'test_name': paper[0],
						'test_id': paper[5].split('/')[2]
					});
				}
			}
	
			$scope.historyFallback = function (){
				window.history.back()
			}
	
			function getArticleDataMappingWithId() {
				let mapping_data = {};
				angular.forEach($scope.about_exam_data, function (data, idx) {
					if (idx == 0) {
						$scope.current_article_id = $scope.transformSpace(data.sidebar_title);
					}
					mapping_data[$scope.transformSpace(data.sidebar_title)] = data;
				});
				$scope.article_mapping_with_side_bar_ids = mapping_data;
			}
	
		}]);
	})(angular);
	
	