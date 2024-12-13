(function () {
  TestSeries.config(['$locationProvider', function ($locationProvider) {
    $locationProvider.html5Mode(true);
  }]);
  TestSeries.controller('TestDetailsCtrl', ['$scope', '$sce', '$http', function ($scope, $sce, $http) {
    $scope.toTrustedHTML = function (html) {
      return $sce.trustAsHtml(html);
    }
    $scope.month_list = {};
    $scope.card_data = {};
    $scope.current_month = {};
    $scope.target_mnth = {};
    $scope.exam_calendar_data = {};
    $scope.vernacular_static_text_content = null;
    $scope.ajax_loading = true;
    // When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
    $scope.cookie_for_iPhone = getCookieValueByName("pextn");
    $('body').on('language_set', function() {
      getVernacularTextContent(getLanguageCode());
    });
    $scope.load = function () {
      $scope.getCalendarDetails();
      getVernacularTextContent(getLanguageCode());
    }

    $scope.getCalendarDetails = function () {
      let url = ` /exam_calendar?action=get_exam_calendar_data `;
      $http.get(url).then(function (response) {
        $exam_calendar_data = response.data;
        $scope.month_list = response.data.result.data.month_list;
        $scope.current_month = response.data.result.data.curr_month;
        $scope.card_data = response.data.result.data.month_cal;
        $scope.card_data = response.data.result.data.curr_month_cal;
        $scope.ajax_loading = false;
        
        if ($scope.cookie_for_iPhone !== null) {
          // If opened in iPhone, then send event to React that exam calendar page is loaded.
          let msg_parent = {
            'if_action': 'page_loaded_exam_calendar'
          }
          parent.postMessage(msg_parent, "*");

          $scope.openL2Page = function (l2_id, l2_name) {
            // When clicked on exams, then send event to React to open L2 Test Page.
            let msg_parent = {
              'if_action': 'open_L2_test_page',
              'if_data': {
                'l2_id': l2_id,
                'l2_name': l2_name
              }
            }
            parent.postMessage(msg_parent, "*");
          }
        }
      },
        function (error) {
          console.log("Something went wrong! Please try again later!");
        });
    }

    // function to decode and get query argument in url based on key, if present
    function getUrlArgument(arg) {
      var vars = {};
      var parts = window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
      });
      if (arg in vars) {
        return decodeURIComponent(vars[arg]);
      }
      return "";
    }

    $scope.generateExamDateRange = function (date1, date2) {
      return Array.from(new Set([$scope.localDatetimeString(date1), $scope.localDatetimeString(date2)])).join(' - ');
    }

    // Get text data for different languages from json file to use on page
    function getVernacularTextContent(lang_code) {
      let json_file_path = '/static/json/final_static_text_json/exam_calendar_' + lang_code + '.json';
      $http.get(json_file_path).then(function Success(response) {
        $scope.vernacular_static_text_content = response.data;
      },
        function Error(response) {
          if (response.status == 404) {
            getVernacularTextContent("1");
          }
        });
    }

    if ($scope.cookie_for_iPhone === null) {
      // When "pextn" is in url, it implies page is opened in Andoid app, we update UI accordingly
      $scope.exam_calendor_padding_top = getUrlArgument('pextn')  ? '15px' : document.getElementById('mob_nav_menu').offsetHeight + 10;
    }

    $scope.localDatetimeString = function (date) {
      // Generate a user friendly, readable & local time from a string version of standard timestamp

      // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
      // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
      // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
      // be omitted.
      let options = { month: 'short', day: 'numeric' };
      // Changing Date object into ISO string first so that it support iOS also alog with web.
      return new Date(new Date(date).toISOString()).toLocaleDateString("en-US", options);

    }

    $scope.renderCalendarData = function (calendar_index_id, target_month = '') {
      if (calendar_index_id in $scope.exam_calendar_data) {
        return;
      }
      else {
        let url = `/exam_calendar?action=get_exam_calendar_data`;
        if (target_month !== '') {
          url += `&target_month=${target_month}`;
          $scope.target_mnth = target_month;
        }
        $http.get(url).then(function (response) {
          $scope.exam_calendar_data[calendar_index_id] = response.data.result.data.month_cal;
        },
          function (error) {
            console.log("Something went wrong! Please try again later!");
          });
      }
    }

    // initialize language code
    function getLanguageCode() {
      let languageCode = $.cookie("lang") || getDefaultLang();
      if (!languageCode) {
        languageCode = "1";
      }
      return languageCode;
    };

  }]);
})(angular);
