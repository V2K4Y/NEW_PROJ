(function() {
    TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
        $scope.load = function () {
            $scope.getData();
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
    }]);
})(angular);