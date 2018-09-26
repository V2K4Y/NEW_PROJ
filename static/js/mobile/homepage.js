(function() {

var AllTest = angular.module('AllTestApp', []);
AllTest.config(['$locationProvider',function($locationProvider) {
    $locationProvider.html5Mode(true);
}]);

AllTest.run(['$rootScope', '$sce', function($rootScope, $sce) {
    $rootScope.toTrustedHTML = function(html) {
        return $sce.trustAsHtml(html);
    }

    $rootScope.min_converter = function(sec_) {
        var min = Math.floor(sec_/60);
        var sec = Math.floor(sec_ - (min*60));
        return min + " Min " + ((sec>0) ? sec + " Sec": "");
    }
}]);

AllTest.filter("ucwords", function () {
    return function (input){
        if(input) {
            input = input.replace("_", " ");
            input = input.toLowerCase().replace(/\b[a-z]/g, function(letter) {
                return letter.toUpperCase();
            });
        }
        return input; 
    }    
});

AllTest.service('anchorSmoothScroll', function(){
    
    this.scrollTo = function(eID) {
        var startY = currentYPosition();
        var stopY = elmYPosition(eID);
        var distance = stopY > startY ? stopY - startY : startY - stopY;
        if (distance < 100) {
            scrollTo(0, stopY); return;
        }
        var speed = 20; //Math.round(distance / 100);
        // if (speed >= 20) speed = 20;
        var step = Math.round(distance / 25);
        var leapY = stopY > startY ? startY + step : startY - step;
        var timer = 0;
        if (stopY > startY) {
            for ( var i=startY; i<stopY; i+=step ) {
                setTimeout("window.scrollTo(0, "+leapY+")", timer * speed);
                leapY += step; if (leapY > stopY) leapY = stopY; timer++;
            } return;
        }
        for ( var i=startY; i>stopY; i-=step ) {
            setTimeout("window.scrollTo(0, "+leapY+")", timer * speed);
            leapY -= step; if (leapY < stopY) leapY = stopY; timer++;
        }
        
        function currentYPosition() {
            if (self.pageYOffset) return self.pageYOffset;
            if (document.documentElement && document.documentElement.scrollTop)
                return document.documentElement.scrollTop;
            if (document.body.scrollTop) return document.body.scrollTop;
            return 0;
        }
        
        function elmYPosition(eID) {
            var elm = document.getElementById(eID);
            var y = elm.offsetTop;
            var node = elm;
            while (node.offsetParent && node.offsetParent != document.body) {
                node = node.offsetParent;
                y += node.offsetTop;
            } return y;
        }

    };
    
});

AllTest.controller('AllTestCtrl', ['$scope', '$http', '$timeout', 'anchorSmoothScroll', '$location', function($scope, $http, $timeout, anchorSmoothScroll, $location){
    $scope.testData = {};
    $scope.showData = {};
    $scope.ajaxLoading = false;
    $scope.update_conf = true;
    $scope.currentIndex = 0;
    $scope.currentShowIndex = 0;
    $scope.load = function () {
        $scope.getData("GET", "/api/v1/ecatalog/L0", "all", 0);
    }
    $scope.getData = function (method, url, type, indexId) {
        $scope.ajaxLoading = true;
        var req = {
            method: method,
            url: url,
            headers: {
                'Content-Type': 'application/json'
            }
        };
        $http(req).then(function(response){
            var data = response.data;
            if (type == "all") {
                $scope.testData = data;
                $scope.showData = $scope.testData.L0[0];
                $scope.update_conf = false;

                var _id = $location.search().pid;
                if (_id) {
                    var index_id = $scope.testData.L0.findIndex(a_key => a_key.id === Number(_id));
                    if (index_id > -1) {
                        $scope.currentShowIndex = null;
                        $scope.getSubData(index_id, $scope.testData.L0[index_id].url);
                    }
                }
            }
            else {
                $scope.testData.L0[indexId].L1 = data;
                $scope.showData = $scope.testData.L0[indexId];
            }
            $scope.ajaxLoading = false;
        },
        function(error) {
            console.log("Something went wrong! Please try again later!");
        });
    }
    $scope.getSubData = function (indexId, url) {
        $scope.currentIndex = indexId;
        var checkIndex = ($scope.testData.L0[indexId].L1.length>0)?true:false;
        if (checkIndex) {
            $scope.showData = $scope.testData.L0[indexId];
        }
        else {
            $scope.getData("GET", url, "sub", indexId);
        }
        $scope.toggleDiv(indexId);
        $scope.goToScroll($scope.testData.L0[indexId].id);
    }
    $scope.goToScroll = function (_hash) {
        var t = 100;
        $timeout(function(){
            $location.hash(_hash);
            anchorSmoothScroll.scrollTo(_hash);
        }, t);
    }
    $scope.toggleDiv = function (index) {
        if ($scope.currentShowIndex == index) {
            $scope.currentShowIndex = null;
        }
        else {
            $scope.currentShowIndex = index;
        }
    }
}]);
})(angular);