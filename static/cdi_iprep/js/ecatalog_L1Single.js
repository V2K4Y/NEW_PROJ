(function () {

	TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function ($scope, $http, $rootScope) {
		$scope.allData = [];
		$scope.showData = {};
		$scope.currentIndex = 0;
		$scope.firebaseData = [];
		$scope.ajaxLoading = true;
		$scope.categoryL0 = '';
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
					arr.push(snapshot.val()[1].english);
					$scope.firebaseData = arr[0];

					for (let i = 0; i < $scope.firebaseData.length; i++) {
						for (let j = 0; j < $scope.firebaseData[i].length; j++) {
							console.log($scope.firebaseData[i][j].sub_category.filter(x => x.id.toString() == $scope.categoryL0.toString()))
							var data = $scope.firebaseData[i][j].sub_category.filter(x => x.id.toString() == $scope.categoryL0.toString())[0];
							if (data !== undefined)
								$scope.categoryName = data.l0;
							break;
						}
					}
					return $scope.firebaseData;
				});

			});


			var req = {
				method: 'GET',
				url: '/api/v1/ecatalog/L2/' + location.pathname.split('/')[2],
				headers: { 'Content-Type': 'application/json' }
			};
			$http(req).then(function (response) {
				data = response.data;
				if (data.status) {
					$scope.allData = data.result.data;
					$rootScope.root_user_data = data.result.user;
					$scope.showData = $scope.allData[0];
					$scope.ajaxLoading = false;
					angular.element('footer').slideDown(500);
				}
			},
				function (error) {
					console.log("Something went wrong! Please try again later!");
				});
		}

		$scope.changeData = function (indexId) {
			$scope.showData = $scope.allData[indexId];
			$scope.currentIndex = indexId;
		}

		$scope.historyFallback = function () {
			window.history.back()
		}
	}]);
})(angular);