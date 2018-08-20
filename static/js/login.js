(function() {
    var login = angular.module("loginApp", ['ngAnimate']);
    login.controller('loginCtrl', ['$scope', '$http', '$window', function($scope, $http, $window){
        $scope.logedin = 0;
        $scope.signin = function() {
            var f_data = {
                "username": $scope.username,
                "password": $scope.password
            };
            var req = {
                method: 'POST',
                url: "/api/v1/auth/login",
                data: f_data,
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            };
            $http(req).then(function(response){
                if (response.status == 200) {
                    if (response.data == 1) {
                        $scope.logedin = 1;
                        $window.location.href = '/';
                    }
                    else {
                        $scope.logedin = 2;
                    }
                }
            });
        }
    }]);
})(angular);