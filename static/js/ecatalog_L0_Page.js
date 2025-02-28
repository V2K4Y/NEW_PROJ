(function() {
    TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
        $scope.allData = [];
        $scope.whitelabel_priviledge_client = WHITELABEL_PRIVILEDGE_CLIENT;

        $scope.getData = function () {
            let req = {
                method: 'GET',
                url: "/exams?action=get_l0_data",
                headers: {
                    'Content-Type': 'application/json'
                },
                action: "get_l0_data"
            };
            $http(req).then(function (response) {
                data = response.data;
                if (data.status) {
                    $scope.allData = data.result.data;
                    removeBaseLoader();
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
    }]);
    })(angular);

    



