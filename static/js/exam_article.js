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
		let slug = window.location.pathname.split('/'); //get url slug
		let url_slug = slug[slug.length - 1];
		$scope.ajaxLoading = true;
		$scope.load = function () {
			$scope.get_article_details(url_slug, true);
		}

		// When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
		function getCookie(key) {
			let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
			return keyValue ? keyValue[2].replace(/"/g, '') : null;
		}
		$scope.cookie_for_iPhone = getCookie("pextn");

		// To Open the article links outside of ios app
		if ($scope.cookie_for_iPhone) {
			const observer = new MutationObserver(() => {
				let anchor_array = document.getElementsByClassName('article_details')[0].getElementsByTagName('a');
				angular.forEach(anchor_array, function (node) {
					let href = node.href;
					// To check relative url
					if (href.indexOf('/') === 0) {
						href = window.location.origin + href;
					}
					node.removeAttribute("href");
					node.addEventListener('click', ((url) => {
						return function () {
							let message = {
								'if_action': 'article_link_clicked',
								'if_data': url
							};
							parent.postMessage(message, "*");
						}
					})(href));
				});
			});
			observer.observe(document.getElementById("article_details_container"), {
				childList: true,
				subtree: true
			});
		}

		// get sidebar links with article 
		$scope.get_article_details = function (url_slug, article_slug = false, scroll = false) {
			$scope.selected_article_slug = url_slug;
			let url_all_params = new URLSearchParams(window.location.search);
			let render = url_all_params.get('render');
			let url = `/exam-info/${url_slug}?action=get_article_details`;
			if (!article_slug) {
				let page_url = `/exam-info/${url_slug}`;
				if (render === 'preview') {
					page_url += `?render=preview`;
				}
				history.pushState({}, null, page_url);
			}
			if (article_slug) {
				url += "&get_l2_article_links=1";
			}
			if (render === 'preview') {
				url += `&render=preview`;
			}
			if (scroll) {
				scrollToSelectedArticle(url_slug);
			}
			$('#loading_article').show();
			$http.get(url).then(function (response) {
				data = response.data;
				if (data.status) {
					$scope.api_result_ds = response.data.result.data;
					$scope.breadCrumb_title = $scope.api_result_ds.post_sidebar_title;
					article_slug ? $scope.sidebar_title = response.data.result.data.article_links : "";
					$("title").html($scope.api_result_ds.seo_post_title);
					$("head").append($scope.api_result_ds.meta_tags_data);
					$scope.ajaxLoading = false;
					// Hiding iPhone loader after the page is loaded using post message
					if ($scope.cookie_for_iPhone !== null) {
						let msg_parent = {
							'if_action': 'page_loaded'
						}
						parent.postMessage(msg_parent, "*");
					}
					$('#loading_article').hide();
				}
			},
				function (error) {
					console.log("Something went wrong! Please try again later!");
				});
		}

		function scrollToSelectedArticle(id) {
			let navPosition = $('.sidebar_list_container').scrollLeft();
			if (!navPosition && navPosition != 0) return;
			let elemPosition = $('#' + id).offset().left;
			$(".sidebar_list_container").animate({ scrollLeft: (elemPosition + navPosition) - 100 });
		}

		function removeMenuAndScroll() {
			if ($('.TsH_rightMenu_nav ul .dropdown .dropdown-toggle').length) {
				$('.TsH_rightMenu_nav ul .dropdown').remove();
			}
			scrollToSelectedArticle(url_slug);
		}

		setTimeout(function () {
			removeMenuAndScroll();
		}, 1000);

		window.onload = function () {
			removeMenuAndScroll();
		}

	}]);
})(angular);
