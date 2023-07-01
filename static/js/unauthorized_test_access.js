(function() {
    TestSeries.controller('unauthorizedTestAccessCtrl', ['$scope', '$http', '$window', '$interval', '$timeout', function($scope, $http, $window, $interval, $timeout){
        $scope.vernacularStaticTextContent = null;
        $scope.load = function () {
            getVernacularTextContent(getLanguageCode());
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
            let languageCode = $.cookie("lang");
            if (!languageCode) {
                languageCode = "1";
            }
            return languageCode;
        }
    }]);
})(angular);