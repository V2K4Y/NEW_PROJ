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
      $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
      getVernacularTextContent(getLanguageCode());
    });
    $scope.load = function () {
      $scope.getCalendarDetails();
      getVernacularTextContent(getLanguageCode());
      $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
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
      const formatted_date = Array.from(new Set([$scope.localDatetimeString(date1), $scope.localDatetimeString(date2)]));
      return $scope.textDirectionCSS === 'rtl' ? formatted_date.reverse().join(' - ') : formatted_date.join(' - ');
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

    if (isMobile() && ($scope.cookie_for_iPhone === null)) {
      // In Mobile, if "pextn" is in url, it implies page is opened in Andoid webview, we update UI accordingly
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

    function isMobile() {
      let check = false;
      // For more info go ref: https://stackoverflow.com/questions/11381673/detecting-a-mobile-browser
      (function (a) { if (/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino|android|ipad|playbook|silk/i.test(a) || /1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0, 4))) check = true; })(navigator.userAgent || navigator.vendor || window.opera);
      return check;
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
