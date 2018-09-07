(function() {

    var TestReport = angular.module('TestReportApp', ['ngAnimate']);
    
    TestReport.config(['$locationProvider',function($locationProvider) {
        $locationProvider.html5Mode(true);
    }]);
    
    TestReport.run(['$rootScope', '$sce', function($rootScope, $sce) {
        $rootScope.toTrustedHTML = function(html) {
            return $sce.trustAsHtml(html);
        }
    
        $rootScope.min_converter = function(sec_) {
            var min = Math.floor(sec_/60);
            var sec = Math.floor(sec_ - (min*60));
            return min + " Min " + ((sec>0) ? sec + " Sec": "");
        }
    }]);
    
    TestReport.filter("ucwords", function () {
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
    
    TestReport.controller('TestReportCtrl', ['$scope', '$http', '$window', function($scope, $http, $window){
    
        $scope.reviewed = $scope.show_one = true;
        $scope.report_data = {};
        $scope.your_data = [];
        $scope.topper_data = [];
        var a = b = c = d = e = f = g = h = hh = hhh = 0;
        $scope.comparison_data = {};
        $scope.active_class = "Overall";
    
        $scope.load = function() {
            $scope.get_test_details("GET", "/api/v1/testapp/testreport/" + location.pathname.split('/')[3]);
        }
        $scope.nu_ex = function (arg) {
            return isNaN(arg) ? 0 : arg;
        }
        $scope.get_test_details = function(req_method, req_url) {
            var req = {
                method: req_method,
                url: req_url,
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(result){
                if (result.status == 200) {
                    $scope.report_data = JSON.parse(JSON.stringify(result.data));
                    
                    for (var i = 0; i < $scope.report_data.scorecard.length; i++) {
                        a += $scope.report_data.scorecard[i][1];
                        b += $scope.report_data.scorecard[i][2];
                        c += $scope.report_data.scorecard[i][3];
                        d += $scope.report_data.scorecard[i][4];
                        e += $scope.report_data.scorecard[i][5];
                        f += $scope.report_data.scorecard[i][6];
    
                        g += $scope.report_data.comparison.topper[i][1];
                        h += $scope.report_data.comparison.topper[i][4];
                        hh += $scope.report_data.comparison.topper[i][5];
                        hhh += $scope.report_data.comparison.topper[i][2];

                        $scope.your_data[$scope.report_data.scorecard[i][0]] = {"your_score":$scope.report_data.scorecard[i][1],"total_score":$scope.report_data.scorecard[i][2],"accuracy":$scope.nu_ex(($scope.report_data.scorecard[i][5]*100)/$scope.report_data.scorecard[i][4]),"correct":$scope.report_data.scorecard[i][5],"incorrect":$scope.report_data.scorecard[i][4] - $scope.report_data.scorecard[i][5]};
                        $scope.topper_data[$scope.report_data.comparison.topper[i][0]] = {"score":$scope.report_data.comparison.topper[i][1],"total_score":$scope.report_data.comparison.topper[i][2],"accuracy":$scope.nu_ex(($scope.report_data.comparison.topper[i][5]*100)/$scope.report_data.comparison.topper[i][4]),"correct":$scope.report_data.comparison.topper[i][5],"incorrect":$scope.report_data.comparison.topper[i][4] - $scope.report_data.comparison.topper[i][5]};
                    }
                    $scope.your_data['Overall'] = {"your_score":a,"total_score":b,"total_questions":c,"attempted":d,"correct":e,"not_visited":f,"percentile":((($scope.report_data.overall_performance.air[1]-$scope.report_data.overall_performance.air[0])*100)/$scope.report_data.overall_performance.air[1]).toFixed(2),"percentage":((a * 100)/b).toFixed(2),"incorrect":d - e,"not_attempted":c - d - f,"avg_time":$scope.min_converter($scope.report_data.overall_performance.total_time/d),"accuracy":$scope.nu_ex(((e*100)/d).toFixed(2))};
                    $scope.topper_data['Overall'] = {"score":g,"total_score":hhh,"attempted":h,"correct":hh,"accuracy":$scope.nu_ex(((hh*100)/h).toFixed(2)),"incorrect":h - hh};
    
                    $scope.comparison_data = {"you":$scope.your_data['Overall'],"topper":$scope.topper_data['Overall']};
    
                    if ($scope.report_data.test_details.rating) {
                        $scope.reviewed = false;
                    }
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
    
        $scope.get_comparison_data = function (sec_name) {
            $scope.comparison_data = {
                "you": $scope.your_data[sec_name],
                "topper" : $scope.topper_data[sec_name]
            };
            $scope.active_class = sec_name;
        }
        $scope.get_class_name = function (str) {
            if (str == 'fastest_area') {return 'blue';}
            else if (str == 'slowest_area') {return 'yellow';}
            else if (str == 'weakness') {return 'red';}
            else if (str == 'strengths') {return 'green';}
        }
    
        $scope.send_review_data = function (tid, rate) {
            var req = {
                method: 'POST',
                url: '/submit_review_data',
                data: {
                    'test_id': tid,
                    'rating' : rate
                },
                headers: {
                    'Content-Type': 'application/json'
                }
            };
            $http(req).then(function(response) {
                if (response.status == 200) {
                    $scope.reviewed = false;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.get_details_analytics = function () {

        }
        $scope.toogle_div = function (arg) {
            $scope.show_one = ((arg=='open')?true:false);
        }
    }]);
    })(angular);