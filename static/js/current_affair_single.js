(function() {

    function format_html_content(str) {
        try {
            var final_element= '<div class= "ca_html_content">';
            var json_str = JSON.parse(str);
            json_str.forEach(element => {
                final_element += `<p>${element}<\/p><hr>`;
            });
            final_element += '<\/div>';
            return final_element;
        } catch (error) {
            return str;
        }
    }
      
    TestSeries.controller("CurrentAffairSingleCtrl", [
        "$scope",
        "$http",
        "$sce",
        function($scope, $http, $sce) {
            
            $scope.content_html = null;
            $scope.content_title = null;
            $scope.posted_on = null;
            $scope.last_updated = '';

            $scope.load = function() {
                let url = location.href;
                let ca_id = url.split('/')[4];
                $scope.get_ca_content(
                    "GET",
                    "/api/v1/currentAffairs?action=get_single_current_affair_by_id&id=" + `${ca_id}`,
                );
            };

            $scope.get_ca_content = function(req_method, req_url) {
                var req = {
                    method: req_method,
                    url: req_url,
                    headers: {
                        "Content-Type": "application/json"
                    }
                };

                $http(req).then(
                    function(response) {
                        if (response.data.status) {
                            let date = new Date(response.data.result.data.date_created);

                            //format the html if in desired format and set as trusted html for frontend to consume.
                            $scope.content_html =  $sce.trustAsHtml(format_html_content(response.data.result.data.content_1));
                            $scope.content_title = response.data.result.data.title_1;

                            // check to show the Last updated component only if date is present in correct format.
                            if (date.toDateString() != 'Invalid Date') {
                                $scope.last_updated = `Last updated: ${date.toDateString()}`;
                            }
                        }
                    },
                    function(error) {
                        console.log("Something went wrong! Please try again later!");
                    }
                );
            };
        }
    ]);
})(angular);