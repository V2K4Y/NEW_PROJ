$(document).ready(function () { $("#Comment_testimonial").lightSlider({ loop: true, keyPress: true, item: 5, auto: true, speed: 500, responsive: [{ breakpoint: 1380, settings: { item: 4, slideMove: 1, slideMargin: 6, } }, { breakpoint: 800, settings: { item: 3, slideMove: 1, slideMargin: 6, } }, { breakpoint: 480, settings: { item: 1, slideMove: 1 } } ] }); $(".set > a").on("click", function () { if ($(this).hasClass("active")) { $(this).removeClass("active"); $(this) .siblings(".content") .slideUp(200); $(".set > a i") .removeClass("fa-times") .addClass("fa-plus"); } else { $(".set > a i") .removeClass("fa-times") .addClass("fa-plus"); $(this) .find("i") .removeClass("fa-plus") .addClass("fa-times"); $(".set > a").removeClass("active"); $(this).addClass("active"); $(".content").slideUp(200); $(this) .siblings(".content") .slideDown(200); } }); });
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
TestSeries.controller('Offer', ['$scope', '$http', '$timeout', 'anchorSmoothScroll', '$location', '$q', '$rootScope', function($scope, $http, $timeout, anchorSmoothScroll, $location, $q, $rootScope){
    $scope.allData = {};
    $scope.showL2Datas = [];
    $scope.L2PopUpStatus = false;
    $scope.activeL1Name = "";
    $scope.ajaxHomeLoading = true;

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
    $scope.packClick = function () {
		location.href = '/cart/exam_package/982?q=RUdNRUdBNDA=';
	}
}]);