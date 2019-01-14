(function() {
    TestSeries.config(['$locationProvider',function($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);

    TestSeries.run(['$rootScope', '$sce', function($rootScope, $sce) {
        $rootScope.toTrustedHTML = function(html) {
            return $sce.trustAsHtml(html);
        }

        $rootScope.min_converter = function(sec_) {
            var min = Math.floor(sec_/60);
            var sec = Math.floor(sec_ - (min*60));
            return min + " Min " + ((sec>0) ? sec + " Sec": "");
        }
    }]);

    TestSeries.filter("ucwords", function () {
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

    TestSeries.service('anchorSmoothScroll', function(){
        
        this.scrollTo = function(eID) {
            var startY = currentYPosition();
            var stopY = elmYPosition(eID);
            var distance = stopY > startY ? stopY - startY : startY - stopY;
            if (distance < 100) {
                scrollTo(0, stopY); return;
            }
            var speed = 20;//Math.round(distance / 100);
            // if (speed >= 20) speed = 20;
            // console.log(speed);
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

    TestSeries.controller('AllTestCtrl', ['$scope', '$http', '$timeout', 'anchorSmoothScroll', '$location', '$q', '$rootScope', function($scope, $http, $timeout, anchorSmoothScroll, $location, $q, $rootScope){
        $scope.allData = {};
        $scope.showL2Datas = [];
        $scope.L2PopUpStatus = false;
        $scope.activeL1Name = "";
        $scope.ajaxHomeLoading = true;
        $scope.examSearchStatus = false;
        $scope.searchExamResult = [];
        var ajaxSerchOngoing = false;
        var canceller = $q.defer();
        $scope.examSearchLoading = false;
        $scope.load = function () {
            $scope.getData("GET", "/api/v1/ecatalog/L0", "all", 0, 0);
        }
        $scope.getData = function (method, url, type, L0_indexId, L1_indexId) {
            $scope.ajaxHomeLoading = true;
            var req = {
                method: method,
                url: url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response) {
                var data = response.data;
                if (data.status) {
                    data = data.result.data;
                    if (type == 'all') {
                        $scope.allData = data;
                        $rootScope.root_user_data = response.data.result.user;
                    }
                    else if (type == 'L1') {
                        $scope.allData.L0[L0_indexId].L1 = data;
                    }
                    else if (type =='L2') {
                        $scope.allData.L0[L0_indexId].L1[L1_indexId].L2 = data;
                        $scope.showL2Datas = $scope.allData.L0[L0_indexId].L1[L1_indexId].L2;
                    }
                    $scope.ajaxHomeLoading = false;
                }
            });
        }
        $scope.getL1Data = function (L0_indexId) {
            $scope.currentL0Index = L0_indexId;
            if ($scope.allData.L0[L0_indexId].L1.length == 0) {
                $scope.getData("GET", "/api/v1/ecatalog/L1/"+$scope.allData.L0[L0_indexId].id, "L1", L0_indexId, 0);
            }
        }
        $scope.getL2Data = function (L0_indexId, L1_indexId) {
            $scope.activeL1Name = $scope.allData.L0[L0_indexId].L1[L1_indexId].name;
            $scope.toogleL2PopUp();
            if ($scope.allData.L0[L0_indexId].L1[L1_indexId].L2.length > 0) {
                $scope.showL2Datas = $scope.allData.L0[L0_indexId].L1[L1_indexId].L2;
            }
            else {
               $scope.getData("GET", "/api/v1/ecatalog/L2/"+$scope.allData.L0[L0_indexId].L1[L1_indexId].id, "L2", L0_indexId, L1_indexId); 
            }
        }
        $scope.toogleL2PopUp = function () {
            $scope.L2PopUpStatus = !$scope.L2PopUpStatus;
        }
        $scope.examAjaxSearch = function (arg) {
            if (arg.length < 3) {
                $scope.examSearchStatus = false;
                return;
            }
            if (ajaxSerchOngoing) {
                canceller.resolve();
                canceller = $q.defer();
                ajaxSerchOngoing = false;
                console.log(ajaxSerchOngoing);
            }
            
            $scope.examSearchLoading = true;
            var req = {
                method: 'POST',
                url: '/api/v1/ecatalog/examajaxsearch',
                timeout: canceller.promise,
                data: {
                    'keyword': arg
                }
            }
            ajaxSerchOngoing = true;
            $http(req).then(function(response){
                var data = response.data;
			    if (data.status) {
                    data = data.result.data;
                    $scope.examSearchStatus = true;
                    ajaxSerchOngoing = false;
                    $scope.searchExamResult = [];
                    for (var i = 0; i < data.length; i++) {
                        $scope.searchExamResult.push({
                            name: data[i].name,
                            url: data[i].url
                        });
                    }
                    $scope.examSearchLoading = false;
                }
            },
            function (error) {
                console.log("..");
            });
        }
        $scope.re_si = function () {
            window.location.href = '/signup';
        }
    }]);
})(angular);