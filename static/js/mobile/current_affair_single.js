(function() {

    function format_html_content(str) {
        // check to proceed only if html is in desired format.
        if ((str===null) || (str==='') || (str.search(/.\u2022./) == -1)) {
            return str;
        }

        else {
            str = str.toString();
            //remove all html tags
            str = str.replace(/<[^>]*>/g, '');

            //replace all occ. of "\u2022[any whitespace]" with just "\u2022"
            str = str.replace(/\u2022\s*\t*\r*\n*/g, '\u2022');
            str = str.replace(/\u2022\u2028/g, '\u2022');
            str = str.replace(/\u2022\u2029/g, '\u2022');

            // format and enclose in a div
            let final_element= '<div class= "ca_html_content">';
            str.split('\u2022').forEach((text, index, array) => {
                if (text != "") {
                    if (index < array.length - 1) {
                        final_element += `<p>${text}<\/p><hr>`;
                    }
                    else if (index === array.length - 1) {
                        final_element += `<p>${text}<\/p>`;
                    }
                }
            })
            final_element += '<\/div>';
            return final_element;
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
                            $scope.content_html =  $sce.trustAsHtml(format_html_content(response.data.result.data.content));
                            $scope.content_title = response.data.result.data.title;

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