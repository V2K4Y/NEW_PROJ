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
    TestSeries.controller('AllTestCtrl', ['$scope', '$http', '$timeout', 'anchorSmoothScroll', '$location', '$q', '$rootScope', function($scope, $http, $timeout, anchorSmoothScroll, $location, $q, $rootScope){
        $scope.homeAjaxLoading = true;
        $scope.allData = {};
        $scope.allL0TopNames = [];
        $scope.allL0LastNames = [];
        $scope.activeL0 = {};
        $scope.activeL1 = [];
        $scope.currentL0Index = 0;
        $scope.currentL1Index = 0;
        $scope.examSearchStatus = false;
        $scope.searchExamResult = [];
        var ajaxSerchOngoing = false;
        var canceller = $q.defer();
        $scope.examSearchLoading = false;
        var l1Clicked = true;
        $scope.offerData = [];
        $scope.urlFWD = "";
        $scope.homeStripData = [];
        $scope.currentSearchTitle = "";
        $scope.currentSearchHref = "";
        $scope.currentAffairsData = [];
        $scope.singleCAdata = [];
        $scope.allVerticalData = {};
        $scope.verticalActiveL2 = [];
        $scope.vCurrentL1Index = [];
        $scope.fLoad = true;
        $scope.goToScroll = function () {
            var t = 100;
            $timeout(function(){
                $location.hash('scroll');
                anchorSmoothScroll.scrollTo('scroll');
            }, t);
        }
        $scope.load = function () {
            getFrontStripData(document.getElementById('homePageStripUrl').innerText);
            $scope.getOfferData();
            $scope.getCurrentAffairsData();
            $scope.getData("GET", "/api/v1/ecatalog/L0", "all", 0);
            if(location.host == 'testseries.javatpoint.com') {
                $scope.getVerticalData();
            }
        }
        $scope.getData = function (method, url, type, indexId) {
            $scope.homeAjaxLoading = true;
            var req = {method: method, url: url, headers: {'Content-Type': 'application/json'}};
            $http(req).then(function(response){
                var data = response.data;
			    if (data.status) {
                    data = data.result.data;
                    if (type == 'all') {
                        $scope.allData = data;
                        $rootScope.root_user_data = response.data.result.user;
                        for (var i = 0; i < $scope.allData.L0.length; i++) {
                            if (i < 7) {
                                $scope.allL0TopNames[i] = $scope.allData.L0[i].name;
                            }
                            else {
                                $scope.allL0LastNames[i-7] = $scope.allData.L0[i].name;
                            }
                        }

                        var pid =  $location.search().pid;
                        if(pid){
                            var index = $scope.allData.L0.findIndex(function(element, index, array){
                                return element.id == pid;
                            });
           
                            if(index > -1){
                                $scope.activeL0 = $scope.allData.L0[index];
                                $scope.getL1Data(index);
                            } else{
                                $scope.activeL0 = $scope.allData.L0[0];
                                $scope.getL1Data(0);
                            } 
                        }
                        else
                            $scope.activeL0 = $scope.allData.L0[0];
            
                        if($scope.allData.L0.length > 0 && !pid) {
                            $scope.getL2data(0);
                        }
                    }
                    else if (type == 'L1') {
                        $scope.allData.L0[indexId].L1 = data;

                        var l1id = $location.search().id;
                        if(l1id){
                          
                            $scope.currentL1Index = $scope.allData.L0[indexId].L1.findIndex(function(element, index, array){
                                return element.id == l1id;
                            });
                        }
                        $scope.currentL1Index = ($scope.currentL1Index == -1)?0:$scope.currentL1Index; 
                        $scope.activeL0 = $scope.allData.L0[indexId];
                        $scope.getL2data($scope.currentL1Index);
                    }
                    else if (type == 'L2') {
                        $scope.allData.L0[$scope.currentL0Index].L1[indexId].L2 = data;
                        $scope.activeL1 = $scope.allData.L0[$scope.currentL0Index].L1[indexId];
                        if(!$scope.fLoad){
                            history.pushState(null,"",'?pid='+$scope.activeL0.id+'&id='+$scope.activeL1.id);
                        }
                        $scope.fLoad = false;
                    }
                    $scope.homeAjaxLoading = false;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.getL1Data = function (index) {
            l1Clicked = true;
            $scope.currentL0Index = index;
            var l1id = $location.search().id;
            if(l1id){
                
                var i = $scope.allData.L0[index].L1.findIndex(function(element, index, array){
                    return element.id == l1id;
                });
                if( i > -1 ) $scope.currentL1Index = i;
                else $scope.currentL1Index = 0;
            } else{
                $scope.currentL1Index = 0;
            }
            if ($scope.allData.L0[index].L1.length > 0) {
                $scope.activeL0 = $scope.allData.L0[index];
                $scope.getL2data($scope.currentL1Index);
            }
            else {
                $scope.getData("GET", "/api/v1/ecatalog/L1/"+$scope.allData.L0[index].id, "L1", index);
            }
        }
        $scope.getL2data = function (index) {
            $scope.currentL1Index = index;
            if ($scope.allData.L0[$scope.currentL0Index].L1[index].L2.length > 0) {
                $scope.activeL1 = $scope.allData.L0[$scope.currentL0Index].L1[index];
                history.pushState(null,"",'?pid='+$scope.activeL0.id+'&id='+$scope.activeL1.id);
            }
            else {
                $scope.getData("GET", "/api/v1/ecatalog/L2/"+$scope.allData.L0[$scope.currentL0Index].L1[index].id, "L2", index);
            }
            if (!l1Clicked) {
                $scope.goToScroll();
            }
            l1Clicked = false;
        }
        $scope.getVerticalData = function () {
            $scope.homeAjaxLoading = true;
            $http.get('static/json/homepage_vertical_design/89.json').then(function(response) {
                $scope.allVerticalData = response.data;
                $scope.homeAjaxLoading = false;
            });
        }
        $scope.examAjaxSearch = function (arg, e) {
            if (!arg) {
                $scope.examSearchStatus = false;
                return;
            }
            if (e.key == "Enter") {
                if ($scope.currentSearchHref) {
                    window.location.href = $scope.currentSearchHref;
                }
                return;
            }
            if (e.key == "ArrowDown" || e.key == "ArrowUp") {
                var all_li = $(".list_full_home li");
                var active_li = $(".li_active_home");
                if (active_li.length == 0) {
                    all_li.eq(0).addClass("li_active_home");
                }
                else {
                    if(e.key == "ArrowDown"){
                        if(all_li.length > active_li.index() + 1) {
                            active_li.removeClass("li_active_home");
                            active_li.next().addClass("li_active_home");
                        }
                    }
                    else {
                        if(active_li.index() > 0) {
                            active_li.removeClass("li_active_home");
                            active_li.prev().addClass("li_active_home");
                        }
                    }
                }
                $scope.currentSearchTitle = $(".li_active_home a").text();
                $scope.currentSearchHref = $(".li_active_home a").attr('href');
            }
            else {
                if (arg.length < 3) {
                    $scope.examSearchStatus = false;
                    return;
                }
                if (ajaxSerchOngoing) {
                    canceller.resolve();
                    canceller = $q.defer();
                    ajaxSerchOngoing = false;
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
                $timeout(function() {
                    $('.slick_slider1').slick({
                        accessibility: true,
                        arrows: false,
                        dots: $scope.offerData.length > 1 ? true: false,
                        autoplay: true,
                        autoplaySpeed: 3000,
                    });
                    $(".offerSlide_desktop").fadeIn();
                }, 500);
                setInterval(function(){
                    angular.forEach($scope.offerData, function(_, index) {
                        var eid = '#menu_'+index;
                        var rid = '#offer_listShow_'+index;
                        $(eid).hover(function () {
                            $(rid).removeClass('offerHidden');
                        }, function () {
                            $(rid).addClass('offerHidden');
                        });
                    })
                }, 1000);
            }, 
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.findDiscount = function(pack1, pack2) {
            return parseInt(((pack2 - pack1)*100)/pack2);
        }

        var getFrontStripData = function (url) {
            $http.get(url).then(function(response) {
                $scope.homeStripData = response.data;
                $timeout(function() {
                    var element = $(".ts_header_seriesName > .selector-page > .selector > ul");
                    if(element[0].clientWidth + element.scrollLeft() < element[0].scrollWidth ) {
                        $(".right-ts_paddle").show();
                    }
                    else {
                        $(".right-ts_paddle").hide();
                    }

                    $("#head_pkg_prev").click(function(){
                        $(".ts_header_seriesName > .selector-page > .selector > ul").animate({scrollLeft: "-="+$(".ts_header_seriesName > .selector-page > .selector > ul > li")[0].offsetWidth});
                    });
                    $("#head_pkg_next").click(function(){
                        $(".ts_header_seriesName > .selector-page > .selector > ul").animate({scrollLeft: "+="+$(".ts_header_seriesName > .selector-page > .selector > ul > li")[0].offsetWidth});
                    });
                    $(".ts_header_seriesName > .selector-page > .selector > ul").scroll(function(){
                        if(element.scrollLeft() > 0) {
                            $(".ts_header_seriesName ul").css('margin-left', '35px');
                            $(".left-ts_paddle").show();
                        }
                        else {
                            $(".ts_header_seriesName ul").css('margin-left', '0px');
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
        
        $scope.getLIfromData = function(html, name, t_type) {
            if (!html) return;
            var rHTML = '',
                sHTML = '',
                data = JSON.parse(html),
                rawData = data.descendents;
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
            return t_type ? sHTML.replace(', ', '') : rHTML;
        };
        $scope.getCurrentAffairsData = function() {
            $http.get('/api/v1/current_affairs/homepage').then(function(response){
                var data = response.data.result.data;
                for(var i=0; i<data.length; i++) {
                    data[i][2] = JSON.parse(data[i][2]);
                }
                $scope.currentAffairsData = data;
                $timeout(function() {
                    var showChar = 100;
                    var ellipsestext = "...";
                    var moretext = "more";
                    var lesstext = "less";
                    $('.more').each(function() {
                        var content = $(this).html();
                        if(content.length > showChar) {
                            var c = content.substr(0, showChar);
                            var h = content.substr(showChar-1, content.length - showChar);

                            var html = c + '<span class="moreellipses">' + ellipsestext+ '&nbsp;</span><span class="CAf_morecontent"><span>' + h + '</span>&nbsp;&nbsp;<a href="" class="morelink">' + moretext + '</a></span>';
                            $(this).html(html);
                        }
                    });
                    $(".morelink").click(function(){
                        if($(this).hasClass("less")) {
                            $(this).removeClass("less");
                            $(this).html(moretext);
                        } else {
                            $(this).addClass("less");
                            $(this).html(lesstext);
                        }
                        $(this).parent().prev().toggle();
                        $(this).prev().toggle();
                        return false;
                    });
                    $('.desktop_GkSlide').slick({
                        autoplay: true,
                        autoplaySpeed: 3000,
                        speed: 1000,
                        arrows: false
                    });
                    $('.CurrentAff_Slider > .MS-controls > .MS-left').click(function(){
                        $('.desktop_GkSlide').slick('slickPrev');
                    });
                    $('.CurrentAff_Slider > .MS-controls > .MS-right').click(function(){
                        $('.desktop_GkSlide').slick('slickNext');
                    });
                
                    $(".TS_socialShare").hover(function() {
                        $(this).children().eq(1).css('visibility', 'visible');
                    }, function () {
                        $(this).children().eq(1).css('visibility', 'hidden');
                    });
                }, 500);
            }, function(error) {
                console.log(error);
            });
        };
        $scope.getUsableDate = function(arg) {
            var d = new Date(arg);
            var options = {year: 'numeric', month: 'long', day: 'numeric'};
            return d.toLocaleDateString("en-IN", options);
        }
        $scope.openCApopUp = function (index) {
            $('.desktop_GkSlide').slick("slickPause");
            $scope.singleCAdata = $scope.currentAffairsData[index];
        }
        $scope.closeCApopUp = function () {
            $('.desktop_GkSlide').slick("slickPlay");
        }
        $(".TS_CAf_Modal").click(function(e) {
            if (e.target.id == 'CAf_details_Modal') {
                $('.desktop_GkSlide').slick("slickPlay");
            }
        });
    }]);
})(angular);