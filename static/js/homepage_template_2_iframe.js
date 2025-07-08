(function() {
    TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
        $scope.load = function () {
            $scope.getData();
            $scope.getVernacularTextContent()
        }
        $scope.getData = function () {
            var req = {
                method: 'GET',
                url: '/api/v1/generic_handler?action=get_client_meta_and_feature_for_homepage',
                headers: {'Content-Type' : 'application/json'}
            };
            $http(req).then(function (response) {
                data = response.data;
                if (data.status) {
                    $rootScope.root_user_data = data.result.user;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.getVernacularTextContent = function (lang_code = null) {
            if(!lang_code) {
                lang_code = getLanguageCode();
            }
            let json_file_path = '/static/json/final_static_text_json/homepage_template_2_iframe_' + lang_code + '.json';
            fetch(json_file_path).then(response => {
                if (!response.ok) {
                    if (response.status === 404) {
                        return $scope.getVernacularTextContent("1");
                    }
                    throw new Error(`HTTP error! Status: ${response.status}`);
                }
                return response.json();
            }).then(data => {
                $('#chat_gpt_header_title').html(data.chatgpt_text[0]);
                $('#chat_gpt_welcome1').html(data['chatgpt_text'][1])
                $('#chat_gpt_welcome2').html(data['chatgpt_text'][2])
                $('#chat_gpt_text_input').attr("placeholder", data['chatgpt_text'][3])
            }).catch(error => console.error("Error fetching JSON:", error));
        }
    }]);
})(angular);