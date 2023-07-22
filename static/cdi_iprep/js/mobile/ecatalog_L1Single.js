(function() {

	TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
		$scope.allData = [];
		$scope.ajaxLoading = true;
	
		$scope.showData = {};
		$scope.currentIndex = 0;
		$scope.firebaseData = [];
		$scope.categoryL0 =  '';
		$scope.categoryName = "";
	
		
	
		$scope.load = function () {
			$scope.getData();
		}
		$scope.getData = async function () {
	
			var url = window.location.href;
			var splitUrl = url.split('/');
			var index = splitUrl.indexOf('ecatalog') + 1
			$scope.categoryL0 = splitUrl[index];
			var arr = [];
			const firebaseConfig = {

				apiKey: "AIzaSyC5CfgoBpjI09nel7ON4m-JfM9n_pM9MAI",
				authDomain: "testprep-96355.firebaseapp.com",
				databaseURL: "https://testprep-96355-default-rtdb.firebaseio.com",
				projectId: "testprep-96355",
				storageBucket: "testprep-96355.appspot.com",
				messagingSenderId: "746715371704",
				appId: "1:746715371704:web:8c2725e067901ec028bc4d",
				measurementId: "G-P4DB4S55KQ"
				
			};
			firebase.initializeApp(firebaseConfig); 
			var messagesRef = firebase.database().ref('cbse');
			var newMessageRef = await messagesRef.once('value').then((snapshot) => {
			 Object.keys(snapshot.val()).forEach((key) => {
				arr.push(snapshot.val().english);
				$scope.firebaseData = arr[0];    
			
				for(let i =0; i < $scope.firebaseData.length; i++ ){
					for(let j = 0; j <$scope.firebaseData[i].length; j++ ){
						var data = 	$scope.firebaseData[i][j].sub_category.filter(x => x.id.toString() == $scope.categoryL0.toString())[0];
						if(data != undefined)
						$scope.categoryName = data.l0;
						break;
					}
				}
			return $scope.firebaseData;
			});
	
			});
			
			var req = {
				method: 'GET',
				url: '/api/v1/ecatalog/L2/'+location.pathname.split('/')[2],
				headers: {'Content-Type' : 'application/json'}
			};
			$http(req).then(function (response) {
				data = response.data;
				if (data.status) {
					$scope.allData = data.result.data;
					$rootScope.root_user_data = data.result.user;
					$scope.ajaxLoading = false;
					angular.element('footer').slideDown(500);
				}
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		}
		$scope.fetchSinglePackage = function(index) {
			debugger;
			if(index === 0 && $scope.is_priveledged_client) {
				$scope.checkbox.test = $scope.selectedTsPack.id !== 0;
				$scope.checkbox.book = $scope.selectedBookPack.id !== 0;
				$scope.checkbox.mockInterview = $scope.selectedPiPack.id !== 0;
			}
			$scope.currentPackageIndex = index;
			$scope.freshSinglePackageData = $scope.freshPackageData[index];
			$scope.packPrice = $scope.freshSinglePackageData.varieties[3][0];
			$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
			$scope.setTestNo($scope.packPrice);
			$timeout(function() {
				$(".mob_bundleListClose > span").click(function(){$(this).children().eq(1).toggleClass('fa-plus');$(this).children().eq(1).toggleClass('fa-minus');$(this).next().toggle('slow');});
			}, 500);
		};
	
		$scope.show_pk = function(){
			$scope.pk = true;
			$scope.showPlan = true;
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
			debugger;
			$scope.noPackMsg = "";
			$scope.ajaxLoadingPk = true;
			let url = "/api/v1/ecatalog/unlock/" + current_subdata_id;
			if ($scope.is_priveledged_client) {
				url = "/api/v2/ecatalog/unlock/" + current_subdata_id;
			}
			$http({ method:'GET', url: url }).then(function(response) {
				let data = response.data;
				if (data.status) {
					$(window).scroll(function() {
							var obj = document.getElementById("package_section")
							var rect = obj !=null ? obj.getBoundingClientRect() : '';
							var elemTop = rect.top;
							var elemBottom = rect.bottom;
							// Only completely visible elements return true:
							let isVisible = elemTop <= 0 && elemBottom >= 500 ;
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
	
						// Deep cloning of rawPackages array
						let clone_raw_package = JSON.parse(JSON.stringify(rawPackages));
	
						// Filters test series packages available for multi-type bundle package
						let filteredTestSeriesMultiTypeBundlePackage = clone_raw_package.filter(package => package[5] === rawMultiTypeBundlePackage.ts_package_bundle_id);
						
						// Extracts test series id from  3rd index String of filteredTestSeriesMultiTypeBundlePackage
						filteredTestSeriesMultiTypeBundlePackage.forEach((data)=> data[3] = parseInt(data[3].split('/')[3]));
	
						$scope.tsBundlePackageArray = filteredTestSeriesMultiTypeBundlePackage;
						$scope.bundlePackage = rawMultiTypeBundlePackage;
	
						let bundle_package_names = [];
						if ($scope.bundlePackage.ts_package_bundle_id != '') bundle_package_names.push('Test Series');
						if ($scope.bundlePackage.books.length) bundle_package_names.push('Books');
						if ($scope.bundlePackage.pi_packages.length) bundle_package_names.push('Mock Interview');
						$scope.all_packages_combined_name = bundle_package_names.join(" + ");
	
						// Selected value of test series pack in bundle package is saved here
						$scope.selectedTsPack = {
							id: $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length-1][3],
							pack:  $scope.tsBundlePackageArray[$scope.tsBundlePackageArray.length-1]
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
						
						//Variables to store the previous value of the ids
						let prevTest = $scope.selectedTsPack.id;
						let prevBook =  $scope.selectedBookPack.id;
						let prevMockTest = $scope.selectedPiPack.id;
						$scope.checkbox = {
							test: $scope.selectedTsPack.id !== 0,
							book: $scope.selectedBookPack.id !== 0,
							mockInterview: $scope.selectedPiPack.id !== 0,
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
	
						// Getting the packages selected by the user and displaying it in the checkout section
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
						$scope.testSeriesDescriptionBindHtml = $sce.trustAsHtml(refreshData(rawPackagesMeta[rawMultiTypeBundlePackage.ts_package_bundle_id].desc));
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
	
					$scope.freshSinglePackageData = $scope.freshPackageData[0];
					$scope.packPrice = $scope.freshSinglePackageData.varieties[0][3];
					$scope.totalTestCount = $scope.freshSinglePackageData.total_tests;
					$scope.setTestNo($scope.packPrice);
	
					// Slider related to the package information
					$timeout(function(){
						$('.tsP_package').show(100);
						// if ($('#Nhm_content')[0].scrollWidth > $('#Nhm_content')[0].clientWidth) {
						// 	$('#right-button').parent().show();
						// }
						$('#right-button').click(function() {
							event.preventDefault();
							$('#Nhm_content').animate({scrollLeft: "+=300px"}, "slow");
						});
						  $('#left-button').click(function() {
							event.preventDefault();
							$('#Nhm_content').animate({scrollLeft: "-=300px"}, "slow");
						});
						$('#Nhm_content').scroll(function() {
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
						}, 1000);
					}
					
					else {
						$scope.noPackMsg = data.msg;
					}
					$timeout(function(){
						observer.observe();
					}, 300);
			},
			function(error) {
				console.log("Something went wrong! Please try again later!");
			});
		};
	}]);
	})(angular);

//hide back button on webview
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
    var elements = document.querySelectorAll(".Mob_slctExam img");
    for (var i = 0; i < elements.length; i++) {
      elements[i].style.display = "none";
    }
  };
} else {
  // For non-WebView browsers (regular browsers), you can put any fallback logic here if needed.
  // For example, if you want the back buttons to be visible in regular browsers, you don't need to do anything here.
}