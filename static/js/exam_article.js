(function () {

	TestSeries.config(['$locationProvider', function ($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);
	TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', function ($scope, $sce, $http) {
		$scope.toTrustedHTML = function (html) {
			return $sce.trustAsHtml(html);
		}
		$scope.sidebar_title = [];
		$scope.selected_article_slug = '';
		$scope.breadCrumb_title = '';
		$scope.load = function () {
			let slug = window.location.pathname.split('/'); //get url slug
			let url_slug = slug[slug.length - 1];
			$scope.get_article_details(url_slug, true);
		}
		// get sidebar links with article 
		$scope.get_article_details = function (url_slug, article_slug = false) {
			$scope.selected_article_slug = url_slug;
			let url = `/exam_preparation/${url_slug}?action=get_article_details`;
			if (!article_slug) {
				history.pushState({}, null, `/exam_preparation/${url_slug}`);
			}
			if (article_slug) {
				url += "&get_l2_article_links=1";
			}
			$http.get(url).then(function (response) {
				data = response.data;
				if (data.status) {
					$scope.api_result_ds = response.data.result.data;
					$scope.breadCrumb_title = $scope.api_result_ds.post_title;
					article_slug ? $scope.sidebar_title = response.data.result.data.article_links : "";
				}
			},
				function (error) {
					console.log("Something went wrong! Please try again later!");
				});
		}
	}]);
})(angular);
