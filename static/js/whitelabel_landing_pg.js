(function(){
    TestSeries.controller('whitelabelLandingPg_cntrl',['$scope', '$http', function($scope, $http){
        $scope.msg = "";
        $scope.errorMsg = "";
        $scope.query_response = "";

        $scope.whitelabel_enquiry = function () {
        	$scope.ajaxLoading = true;
        	$scope.query_response = "";
            if(!$scope.name ||  !$scope.email || !$scope.phone || !$scope.ins_name)
                $scope.errorMsg = "Please fill out the mandatory fields";

            var msg_ = '<b><u>Message: </u></b><br>' + $scope.msg + '<br><b><u>Enquiry Details: </u></b><br><ul><li>Full Name: '+$scope.name+'</li><li>Phone: '+$scope.phone+'</li><li>Email: '+$scope.email+'</li><li>Institute Name: '+$scope.ins_name+'</li><li>No. of Students: '+$scope.stu_no+'</li><li>Website: '+$scope.ins_website+'</li></ul>';
            var postData = {
                name: $scope.name,
                email: $scope.email,
                phone: $scope.phone,
                ins_name: $scope.ins_name,
                msg: msg_
            };
            $http({method:'POST',url:'/api/v1/sendwhitelabelenquiry',data:postData,headers:{ 'Content-Type': 'application/json' }}).then(function (response) {
				if (response.data.status) {			
                    $scope.query_response = "Success!";
				}
				else {
					$scope.query_response = "Failed!!";
				}
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
    }]);
})(angular);