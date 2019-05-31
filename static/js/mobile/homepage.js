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
        $scope.allPacks = [];
        $scope.homeStripData = [];
        $scope.load = function () {
            getFrontStripData(document.getElementById('homePageStripUrl').innerText);
            $scope.getOfferData();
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

        $scope.findExamCount = function(html) {
            if (!html) return 0;
            var data = JSON.parse(html),
                rawData = data.descendents,
                i = 0;
            for (var [key, value] of Object.entries(rawData)) {
                for (var [key1, value1] of Object.entries(value)) {
                    if (value1.length == 0) {
                        ++i;
                    }
                    else {
                        value1.forEach(function(_, index) {
                            ++i;
                        });
                    }
                }
            }
            return i;
        }
        $scope.getOfferData = function() {
            var req = {
                method: 'GET',
                url: '/api/v1/offers'
            };
            $http(req).then(function(response) {
                var json_data = response.data.result.data;
                $scope.offerData = Object.keys(json_data).map(function(key) {
                    return json_data[key];
                });
                for(var i=0; i<$scope.offerData.length; i++) {
                    for(var j=0; j<$scope.offerData[i].packages.length; j++) {
                        $scope.offerData[i].packages[j].push([$scope.offerData[i].pack_name, $scope.offerData[i].l5_test_count, $scope.offerData[i].desc]);
                    }
                    $scope.allPacks.push(...$scope.offerData[i].packages);
                }
                $timeout(function() {
                    $('.slick_slider1').slick({
                        slidesToShow: 1,
                        variableWidth: true,
                        accessibility: true,
                        arrows: false,
                        // dots: $scope.offerData.length > 1 ? true: false,
                        autoplay: true,
                        autoplaySpeed: 3000,
                    });
                    $(".offerSlide_mobile").fadeIn();
                }, 500);
            }, 
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        var getFrontStripData = function (url) {
            $http.get(url).then(function(response) {
                $scope.homeStripData = response.data;
                $timeout(function() {
                    var element = $(".mbH_scrollmenu");
                    if(element[0].clientWidth + element.scrollLeft() < element[0].scrollWidth ) {
                        $(".right-ts_paddle").show();
                    }
                    else {
                        $(".right-ts_paddle").hide();
                    }

                    $("#head_pkg_prev").click(function(){
                        $(".mbH_scrollmenu").animate({scrollLeft: "-="+$(".mbH_scrollmenu a")[0].offsetWidth});
                    });
                    $("#head_pkg_next").click(function(){
                        $(".mbH_scrollmenu").animate({scrollLeft: "+="+$(".mbH_scrollmenu a")[0].offsetWidth});
                    });
                    $(".mbH_scrollmenu").scroll(function(){
                        if(element.scrollLeft() > 0) {
                            $(".left-ts_paddle").show();
                        }
                        else {
                            $(".left-ts_paddle").hide();
                        }
                    
                        if(element[0].clientWidth + element.scrollLeft() < element[0].scrollWidth ) {
                            $(".right-ts_paddle").show();
                        }
                        else {
                            $(".right-ts_paddle").hide();
                        }
                    });
                }, 500);
            },
            function(error) {
                console.log("File not found!");
            });
        }

        $scope.findDiscount = function(data1, data2) {
            return parseInt(((data2-data1)*100)/data2);
        }

        $scope.getLIfromData = function(html, name, t_type) {
            if (!html) return;
            var rHTML = '',
                sHTML = '',
                data = JSON.parse(html),
                rawData = data.descendents;
            // if (name != 'Mega Package') {
            //     rawData = data.descendents[Object.keys(rawData)[0]];
            //     for (var [key, value] of Object.entries(rawData)) {
            //         var i = 1;
            //         value.forEach(function(_, index) {
            //             i = index + 1;
            //         });
            //         rHTML += `<li title="${key}">${key}(${i})</li>`;
            //         var s_temp = sHTML + ', ' + key;
            //         if(s_temp.length < 36) {
            //             sHTML += ', ' + key;
            //         }
                    
            //     }
            // }
            // else {
                for (var [key, value] of Object.entries(rawData)) {
                    var i = 1;
                    for (var [key1, value1] of Object.entries(value)) {
                        if (value1.length == 0) {
                            i++;
                        }
                        else {
                            value1.forEach(function(_, index) {
                                i++;
                            });
                        }
                    }
                    rHTML += `<li title="${key}">${key}(${i})</li>`;
                    var s_temp = sHTML + ', ' + key;
                    if(s_temp.length < 36) {
                        sHTML += ', ' + key;
                    }
                }
            // }
            return t_type ? sHTML.replace(', ', '') : rHTML;
        }
        
        $scope.getSliderClass = function(index) {
            if(index % 4 == 1) {
                return 'card_One';
            }
            else if(index % 4 == 2) {
                return 'card_two';
            }
            else if(index % 4 == 3) {
                return 'card_three';
            }
            else {
                return 'card_four';
            }
        }
        $scope.checkIndexNo = function(url) {
            var index = $scope.offerData.findIndex(function(akey){
                for (var i=0; i<akey.packages.length; i++) {
                    if(akey.packages[i][3] == url) {
                        return true;
                    }
                }
            });
            if(index > -1) {
                return index;
            }
        }
    }]);
})(angular);