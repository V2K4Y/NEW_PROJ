(function() {

TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
	$scope.allData = [];
	$scope.ajaxLoading = true;

	$scope.load = function () {
		$scope.getData();
	}
	$scope.getData = function () {
		var req = {
			method: 'GET',
			url: '/api/v1/ecatalog/L1/'+location.pathname.split('/')[3],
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
    var element = document.getElementById("tsnHeadOne");
    // for (var i = 0; i < elements.length; i++) {
		element.style.display = "none";
    // }
  };
} else {
  // For non-WebView browsers (regular browsers), you can put any fallback logic here if needed.
  // For example, if you want the back buttons to be visible in regular browsers, you don't need to do anything here.
}