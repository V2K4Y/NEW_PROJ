(function () {

	TestSeries.config(['$locationProvider', function ($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);
	TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', function ($scope, $sce, $http) {
		$scope.toTrustedHTML = function (html) {
			return $sce.trustAsHtml(html);
		}
		$scope.date_published = "";
		$scope.sidebar_title = [];
		let url = window.location.pathname;
		let slug = url.split('/'); //get url slug
		let url_slug = slug[slug.length - 1];
		$scope.load = function () {
			$scope.get_article_details(url_slug, "&get_l2_article_links=1");
		}

		// get sidebar links with article 
		$scope.get_article_details = function (url_slug, extra_args = '') {
			let url = `/exam_preparation/${url_slug}?action=get_article_details${extra_args}`;
			$http.get(url).then(function (response) {
				$scope.api_result_ds = response.data.result.data;
				extra_args ? $scope.sidebar_title = response.data.result.data.article_links : "";
				$scope.date_published = localDatetimeString($scope.api_result_ds.date_published);
			},
				function (error) {
					console.log("Something went wrong! Please try again later!");
				});
		}
		// generate user friendly date 
		function localDatetimeString(date) {
			// Generate a user friendly, readable & local time from a string version of standard timestamp
			// Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
			// browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
			// which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
			// be omitted.
			date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
			let options = { day: 'numeric', month: 'short', year: 'numeric' };
			return (new Date(date)).toLocaleDateString("en-US", options);
		}

		let button = document.getElementById('slide');
		button.onclick = function () {
			let container = document.getElementById('container');
			sideScroll(container, 'right', 25, 280, 10);
		};

		let back = document.getElementById('slideBack');
		back.onclick = function () {
			let container = document.getElementById('container');
			sideScroll(container, 'left', 25, 280, 10);
		};

		function sideScroll(element, direction, speed, distance, step) {
			scrollAmount = 0;
			let slideTimer = setInterval(function () {
				if (direction == 'left') {
					element.scrollLeft -= step;
				} else {
					element.scrollLeft += step;
				}
				scrollAmount += step;
				if (scrollAmount >= distance) {
					window.clearInterval(slideTimer);
				}
			}, speed);
		}
	}]);
})(angular);
