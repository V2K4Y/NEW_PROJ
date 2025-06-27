(function() {
    TestSeries.controller('SingleCtrl', ['$scope', '$http', '$rootScope', function($scope, $http, $rootScope){
        $scope.allData = [];
        $scope.whitelabel_priviledge_client = WHITELABEL_PRIVILEDGE_CLIENT;

        $scope.getData = function () {
            let url = "/exams?action=get_l0_data";
            let params = window.location.href.split('?')[1];
            if (params.includes('mega')) {
                url =  `/exams?action=get_l0_data&${params}`;
            }
            let req = {
                method: 'GET',
                url: url ,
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

    



