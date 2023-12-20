(function () {

	TestSeries.config(['$locationProvider', function ($locationProvider) {
		$locationProvider.html5Mode(true);
	}]);
	TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', '$timeout', function ($scope, $sce, $http, $timeout) {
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
					if (isMobile()) {
						$timeout(function () {
							let article_container = document.getElementsByClassName('article')[0];
							$(`.article`).css({
								'height': '635px',
								'overflow': 'hidden'
							});
							$scope.show_continue_reading_button = article_container.scrollHeight > article_container.offsetHeight;
						});
					}
				}
			},
				function (error) {
					console.log("Something went wrong! Please try again later!");
				});
		}

		$scope.readMoreArticle = function () {
			$(`.article`).css({
				'height': 'unset',
				'overflow': 'unset'
			});
			$scope.show_continue_reading_button = false;
		}

		function isMobile() {
			let check = false;
			// For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
			(function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
			return check;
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
