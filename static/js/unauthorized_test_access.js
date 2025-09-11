(function() {
    TestSeries.controller('unauthorizedTestAccessCtrl', ['$scope', '$http', '$window', '$interval', '$timeout', function($scope, $http, $window, $interval, $timeout){
        $scope.vernacularStaticTextContent = null;
        $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
        $scope.cookie_for_iPhone = getCookieValueByName("pextn");
        $('body').on('language_set', function() {
            $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
            getVernacularTextContent(getLanguageCode());
        });
        $scope.load = function () {
            getVernacularTextContent(getLanguageCode());
            // When "pextn" cookie is available, customizations according to WebView are done
            if ($scope.cookie_for_iPhone !== null) {
                let msg_parent = {
                    'if_action': 'test_start_link_page_loaded'
                }
                parent.postMessage(msg_parent, "*");
            }
        }
        // Get text data for different languages from json file to use on page
        function getVernacularTextContent(lang_code) {
            let json_file_path= 'static/json/final_static_text_json/unauthorized_test_access_'+lang_code+'.json';
            $http.get(json_file_path).then(function Success(response) {
                $scope.vernacularStaticTextContent = response.data;
            },
            function Error(response) {
                if (response.status == 404) {
                    getVernacularTextContent("1");
                }
            });
        }

        // initialize language code
        function getLanguageCode() {
            let languageCode = $.cookie("lang") || getDefaultLang();
            if (!languageCode) {
                languageCode = "1";
            }
            return languageCode;
        }

        $scope.error414Hanlder = function(url) {
            // Redirect to the report page when clicked on 'View Analytics'.
            if ($scope.cookie_for_iPhone !== null) {
                // If opened in iPhone, then we are sending the event of 'test submitted' as it will show the loader until report page is loaded.
                let msg_parent = {
                    'if_action': 'test_submitted_proceed_to_report'
                }
                parent.postMessage(msg_parent, "*");
            }
            // Report Page url.
            window.location.href = url;
        }

        $scope.error412Hanlder = function(mail_id) {
            // Open the mail if clicked on 'Contact Administrator'.
            if ($scope.cookie_for_iPhone !== null) {
                let msg_parent = {
                    'if_action': 'contact_administrator',
                    'if_data': mail_id
                }
                parent.postMessage(msg_parent, "*");
            } else {
                window.location.href = `mailto:${mail_id}`;
            }
        }

        $scope.handleBack = function() {
            let msg_parent = {
                'if_action': 'unauthorized_back_button_clicked'
            }
            parent.postMessage(msg_parent, "*");
        }
    }]);
})(angular);