(function () {
    
	TestSeries.controller('EditProfileCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
		$scope.user_data = {};
		$scope.allStates = [];
		$scope.allCities = [];
		$scope.allCOI = [];
		$scope.showCities = [];
		$scope.COI = [];
		$scope.toggleStatus = false;
		$scope.passUpdate = false;
		$scope.passUpdateStr = "";
		$scope.ajaxLoading = true;
		$scope.profileUPdateResult = "";
		$scope.vernacularStaticTextContent = null;
		$('body').on('language_set', function() {
			getVernacularTextContent(getLanguageCode());
		});
		//loading initial data
		$scope.load = function () {
			getVernacularTextContent(getLanguageCode())
			$scope.getProfileData();
		}

		//loading profile data
		$scope.getProfileData = function () {
			var req = {
				method: 'GET',
				url: '/api/v1/mytests/profilecard',
				headers: {
                    'Content-Type': 'application/json'
                }
			};
			$http(req).then(function (response) {
				var data = response.data;
				if (data.status) {
					$scope.user_data = data.result.data;
					$rootScope.root_user_data = data.result.user;
                    $scope.updated_image = $scope.user_data.profile_image;
					$scope.u_name = $scope.user_data.name;
					
					$scope.getStatesCitiesCOI('states');
                }
			},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
		}

		//upload and show changed profile image
		$scope.upload_image = function (event) {
            var file = event.target.files[0];
            var reader = new FileReader();
            reader.onload = function (e) {
                $scope.$apply(function() {
                    $scope.updated_image = e.target.result;
                });
            };
            reader.readAsDataURL(file);
        }

        //get all states and cities
        $scope.getStatesCitiesCOI = function (type) {
        	var req = {
        		method: 'GET',
        		url: (type=='COI')?'/api/v1/auth/signup/getL1':'/static/json/' + type + '.json',
        		headers: {'Content-Type': 'application/json'}
        	};
        	$http(req).then(function (response) {
        		if (type == 'states') {
        			$scope.allStates = JP(response.data);
        			$scope.getStatesCitiesCOI('cities');
	        	}
	        	else if (type == 'cities') {
	        		$scope.allCities = JP(response.data);
	        		$scope.getStatesCitiesCOI('COI');
	        	}
	        	else {
					var data = response.data;
					if (data.status) {
	        			$scope.allCOI = data.result.data;
						$scope.savedSCC();
					}
	        	}
        	},
            function (error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        //JSON parser
        var JP = function (data) {
        	return JSON.parse(JSON.stringify(data));
        }

        //load cities according to the state
        $scope.loadCities = function(state){
            $scope.showCities = [];
            for (var i = 0; i < $scope.allCities.length; i++) {
                if (state.id == $scope.allCities[i].state_id) {
                    $scope.showCities.push($scope.allCities[i]);
                }
            }
        }

        //show saved states, cities and COIs
        $scope.savedSCC = function () {
        	var loc = $scope.user_data.address.split(",");

    		for (var i = 0; i < $scope.allStates.length; i++) {
    			if (loc[1].trim() == $scope.allStates[i].name.trim()) {
    				$scope.state = $scope.allStates[i];
    				break;
    			}
    		}

    		$scope.loadCities($scope.state);
    		for (var i = 0; i < $scope.showCities.length; i++) {
    			if (loc[0].trim() == $scope.showCities[i].name.trim()) {
    				$scope.city = $scope.showCities[i];
    				break;
    			}
    		}

    		for (var i = 0; i < $scope.user_data.coi.length; i++) {
                for (var j = 0; j < $scope.allCOI.length; j++) {
                    if ($scope.user_data.coi[i] == $scope.allCOI[j][1]) {
                       $scope.COI.push($scope.allCOI[j]);
                       break;
                    }
                }
            }
            $scope.ajaxLoading = false;
        }

        //update profile data
        $scope.update_data = function (event) {
			if (event.target.form[0].files[0] && event.target.form[0].files[0].size > 512000) {
				return $scope.profileUPdateResult = 'Selected image size is more than 500KB.';
			}
        	$scope.ajaxLoading = true;
        	$scope.profileUPdateResult = "";
            var coi_ids = [];
            for (var i=0; i<$scope.COI.length; i++) {
                coi_ids.push($scope.COI[i][0]);
            }
            var payload = new FormData();
            ((event.target.form[0].files.length > 0) ? payload.append('profile_pic', event.target.form[0].files[0]) : "");
            payload.append('name', $scope.u_name);
            payload.append('city', $scope.city.name);
            payload.append('state', $scope.state.name)
            payload.append('coi', coi_ids);
            $http({method:'POST',url:'/api/v1/profile/profileupdate',data:payload,headers:{ 'Content-Type': undefined }}).then(function (response) {
				data = response.data;
				if (data.status) {
					if (data.result.data == 1) {
						$scope.ajaxLoading = false;
						$scope.profileUPdateResult = "Success!";
					}
					else {
						$scope.profileUPdateResult = "Failed!";
					}
				}
				else {
					$scope.profileUPdateResult = data.msg;
				}
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        //toogle password
        $scope.toggle_password = function () {
        	$scope.toggleStatus = !$scope.toggleStatus;
            $scope.old_pass = $scope.new_pass = $scope.new_conf_pass = null;
        }

        //password update
        $scope.update_pass = function () {
        	$scope.passUpdate = true;
        	$scope.passUpdateStr = "";
        	var req = {
        		method: 'POST',
        		url: '/api/v1/profile/passwordupdate',
        		data: {
        			'old_pass': $scope.old_pass,
        			'new_pass': $scope.new_pass,
        			'new_conf_pass': $scope.new_conf_pass
        		},
        		headers: {
        			'Content-Type': 'application/json'
        		}
        	};
        	$http(req).then(function (response) {
        		data = response.data;
				if (data.status) {
					if (data.result.data == 1) {
        				$scope.passUpdateStr = "Success!";
					}
					else {
						$scope.passUpdateStr = "Old password didn't match!";
					}
					$scope.passUpdate = false;
				}
        	},
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
		}
		
		// Get text data for different languages from json file to use on page
		function getVernacularTextContent(lang_code) {
			var json_file_path= 'static/json/final_static_text_json/edit_profile_'+lang_code+'.json'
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
			var languageCode = $.cookie("lang") || getDefaultLang();
			if (!languageCode) {
				languageCode = "1"
			}
			return languageCode
		}
	}]);
})(angular);