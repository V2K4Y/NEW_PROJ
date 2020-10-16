// This function is exposed globally to be used by global js functions.
let notify_mo_engage_user_login_signup = function(source, event_success, error_msg='') {
    // source can also be equal to "google","facebook" this is used to differentiate the type of login
    // NOTE : This function is also used in response of google and facebook login so on removing this function keep in mind to remove from there as well.
    if (event_success) {
        $.get("/api/v2/mytests/profilecard", function(response){
            if (response.status) {
                try {
                    Moengage.add_user_name(response.result.data.name);
                    Moengage.add_email(response.result.data.email);
                    Moengage.add_mobile(response.result.data.phone_no);
                    Moengage.add_user_attribute("address", response.result.data.address);
                    Moengage.add_unique_user_id(response.result.data.user_id);
                    Moengage.track_event('login', {
                        'type': 'success',
                        'source': source
                    });
                } catch(err) {
                    console.log("Moengage Error : " + err);
                }
            }
            setTimeout(function() {
                window.location.href = getUrlArgument("next");
            }, 500); // Timeout to let the above moengage request complete.
        }).fail(function(error) {
            Moengage.track_event('login', {
                'type': 'failed',
                'error': `Error HTTP Status: ${error.status}`,
                'source': source
            });
            console.log("Something went wrong! Please try again later!");
        });
    }
    else {
        Moengage.track_event('login', {
            'type': 'failed',
            'error': error_msg,
            'source': source
        });
    }
};

(function() {
    TestSeries.controller('loginCtrl', ['$scope', '$http', '$window', '$interval', '$timeout', function($scope, $http, $window, $interval, $timeout){
        $scope.go_fb_login = 1;
		$scope.go_fb_login_error = "";
		$scope.phoneVerifyProgress = false;
		$scope.go_fb_login_error_otp = "";
		$scope.resent_fb_go = false;
		$scope.resend_fb_go_msg = "";
        $scope.fb_go_otp_verified = false;
        $scope.forgot_pwd_error_msg = "";
        $scope.msg = '';
        $scope.vernacularStaticTextContent = null;
        $scope.load = function () {
            $scope.loadder();
        }
        $scope.loadder = function () {
            function delete_cookie(name) {
                document.cookie = name +'=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
            }
            getVernacularTextContent(getLanguageCode())
            $scope.logedin = $scope.fp = $scope.rot = $scope.rot_r = $scope.rot_v = $scope.sl = $scope.ph = 0;
            $scope.timer = '(60)';
            $scope.s = $scope.wrong_otp = '';
            $scope.o_data = {};
            var phone = 0;
            var otp_data = '';
            if ($scope.interval_count) {
                $interval.cancel($scope.interval_count);
            }
            delete_cookie('gram_hatt_special_user');
        }
        // function to decode and get query argument in url based on key, if present
        function getUrlArgument(arg) {
            var vars = {};
            var parts = window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
                vars[key] = value;
            });
            if (arg in vars) {
                return decodeURIComponent(vars[arg]);
            }
            return "";
        }
        $scope.signin = function() {
            if($scope.username && $scope.password && $scope.sl == 0) {
                $scope.sl = 1;
                $scope.logedin = 0;
                var f_data = {"username": $scope.username,"password": $scope.password};
                var req = {method:'POST',url:"/api/v1/auth/login",data:f_data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
                $http(req).then(function(response){
                    $scope.sl = 0;
                    data = response.data;
			        if (data.status) {
                        if (data.result.data == 1) {
                            notify_mo_engage_user_login_signup("edugorilla", true);
                            $scope.logedin = 1;
                        }
                        else {
                            notify_mo_engage_user_login_signup("edugorilla", false, data.msg);
                            $scope.logedin = 2;
                        }
                    }
                },
                function(error) {
                    Moengage.track_event('login', {
                        'type': 'failed',
                        'error': `Error HTTP Status: ${error.status}`,
                        'source': source
                    });
                    console.log("Something went wrong! Please try again later!");
                });
            }
            else {
                return false;
            }
        }
        
        $scope.send_otp = function (){
            $scope.forgot_pwd_error_msg = ''; 
            phone = $scope.phone_no;
            $scope.rot = 1;
            $scope.s = '';
            var req = {method:'POST',url:'/api/v1/auth/forgotpasswordst1',data:{'phone':phone},headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
            $http(req).then(function (response) {
                data = response.data;
                if (data.status) {
                    $scope.o_data = data.result;
                    if ($scope.o_data.data == 1) {
                        $scope.ph = 1;
                        set_timer(60);
                    }
                    $scope.rot = 0;
                }
                else{
                    $scope.rot = 0;
                    $scope.forgot_pwd_error_msg = data.msg;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        var set_timer = function(net_time) {
            $scope.interval_count = $interval(function() {
                if (net_time < 1) {
                    $interval.cancel($scope.interval_count);
                }
                $scope.timer = "("+net_time+")";
                net_time --;
            }, 1000);
        }
        $scope.verify_otp = function (){
            $scope.rot_v = 1; $scope.s = $scope.wrong_otp = '';
            otp_data = $scope.otp;
            var req = {method:'POST',url:'/api/v2/auth/forgotpasswordst2?type=verify_OTP',data:{'phone':phone,'otp':$scope.otp},headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
            $http(req).then(function (response) {
                data = response.data;
                if (data.status) {
                    $scope.ph = 2;
                }
                else {
                    $scope.wrong_otp = "Invalid OTP!!";
                }
                $scope.rot_v = 0;
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.resend_otp = function (){
            $scope.rot_r = 1; $scope.s = $scope.wrong_otp = '';
            var req = {method:'POST',url:'/api/v1/auth/forgotpasswordst1',data:{'phone':phone},headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
            $http(req).then(function (response) {
                if (response.data.status) {
                    if (response.data.result.data == 1) {
                        $scope.s = "Success";
                        set_timer(60);
                    }
                    $scope.rot_r = 0;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
        $scope.setNewPassword = function () {
            $scope.rot_v = 1;
            var req = {method:'POST',url:'/api/v2/auth/forgotpasswordst2?type=update_password',data:{'otp':otp_data, 'password': $scope.new_password, 'confirm_password': $scope.confirm_new_password},headers:{'Content-Type': 'application/json'}};
            $http(req).then(function (response) {
                data = response.data;
                if (data.status) {
                    $scope.ph = 3;
                }
                else {
                    $scope.msg = data.msg;
                }
                $scope.rot_v = 0;
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        };
        $scope.createSignup = function () {
            var url = "/signup"
            next = getUrlArgument("next");
            if (next != "") {
                url = "/signup" + "?next=" + encodeURIComponent(next)
            }
            return url;
        }

        $scope.togglePass = false;
        $scope.togglePassword = function () {
            $scope.togglePass = !$scope.togglePass;
        }

        // Get text data for different languages from json file to use on page
        function getVernacularTextContent(lang_code) {
            var json_file_path= 'static/json/final_static_text_json/login_'+lang_code+'.json'
            $http.get(json_file_path).then(function Success(response) {
                $scope.vernacularStaticTextContent = response.data;
            },
            function Error(response) {
                if (response.status == 404) {
                    getVernacularTextContent("1")
                }
            });
        }

        // initialize language code
        function getLanguageCode() {
            var languageCode = $.cookie("lang");
            if (!languageCode) {
                languageCode = "1"
            }
            return languageCode
        }
    }]);
})(angular);