(function() {
    TestSeries.controller('loginCtrl', ['$scope', '$http', '$window', '$interval', '$timeout', function($scope, $http, $window, $interval, $timeout){
        $scope.vernacularStaticTextContent = null;
        $scope.autofill = null;
        $scope.international_no = false;
        $scope.remove_login_portion_for_client = ['assess.c2hire.com', 'exam.testseriespro.com'].includes(window.location.host);
        $scope.is_international = false;
        $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
        $('body').on('client_features_status_created', function() {
            $scope.setCountryCode();
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
        });
        $('body').on('language_set', function() {
            getVernacularTextContent(getLanguageCode());
            $scope.textDirectionCSS = ['15'].includes(getLanguageCode()) ? 'rtl' : 'ltr';
        });
        $scope.load = function () {
            $scope.loadder();
            let url = new URL(window.location.href);
            if (window.location.href.includes('email')) {
                $scope.autofill = url.searchParams.get('email');
            }
            
            setTimeout(() => {
                let client_features_value = localStorage.getItem('client_features_status');
                let api_response_data = JSON.parse(client_features_value);
                if (api_response_data['ft_allow_sso']) {
                    $('.sso_block').show();
                }
            },0);
        }
        $scope.loadder = function () {
            function delete_cookie(name) {
                document.cookie = name +'=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
            }
            // Clear the input field on close modal
            $('#email_non_priviledge_client').val('');
            $('#forgot_phone_no').val('');
            // Clear the error message on close modal
            $scope.forgot_pwd_error_msg = ''; 
            $scope.setCountryCode();
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
            getVernacularTextContent(getLanguageCode())
            $scope.logedin = $scope.fp = $scope.rot = $scope.rot_r = $scope.rot_v = $scope.sl = $scope.ph = 0;
            $scope.timer = '(60)';
            $scope.s = $scope.wrong_otp = '';
            $scope.o_data = {};
            var phone = 0;
            var otp_data = '';
            $scope.msg = '';
            $scope.username = $scope.password = "";
            $('#wrong_input_message').text("");
            if ($scope.interval_count) {
                $interval.cancel($scope.interval_count);
            }
            delete_cookie('gram_hatt_special_user');

            // When "pextn" cookie is present, it implies page is opened in iOS app and we update UI accordingly
            function getCookie(key) {
                let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
                return keyValue ? keyValue[2].replace(/"/g, '') : null;
            }
            $scope.cookie_for_iPhone = getCookie("pextn");
            if ($scope.cookie_for_iPhone !== null) {
                // Event received from React to check whether to show Apple and Google Social Login in app or not.
                window.addEventListener('message', function (e) {
                    if (e.data.if_action === 'ios_app_build_version_and_google_config_client_id') {
                        // Array includes the client portals who don't want Apple Login in their portal.
                        const hide_apple_login_for_client = ["studententrance.com"].includes(window.location.host);
                        $scope.$apply(() => {
                            // Will show Apple Login only if app is updated and 'hide_apple_login_for_client' value is false.
                            $scope.is_apple_login_allowed = $scope.cookie_for_iPhone === '1' && e.data.if_data.is_app_updated && !hide_apple_login_for_client;
                            // Will show google login only either if client id stored in DB and client id configured in XCode are same or if priviledged client.
                            const gcid = e.data.if_data.eg_google_client_id;
                            const db_gcid = $('.db_google_client_id').text().trim();
                            $scope.is_google_login_allowed = (gcid && db_gcid && gcid === db_gcid) || WHITELABEL_PRIVILEDGE_CLIENT;
                        });
                        // Send msg to parent that login page laoded.
                        let msg_parent = {
                            'if_action': 'login_page_loaded',
                            'if_data': getUrlArgument("next")
                        }
                        parent.postMessage(msg_parent, "*");
                    }
                });
            }
        }

        // Function used to update content Exam to Course for selected string
        $scope.updateStringContentExamToCourse = function(content) {
            if ($scope.ft_active_creator_mode && typeof(content) == 'string') {
                return updateContentExamToCourse(content, getLanguageCode());
            } else {
                return content;
            }
        }

        $scope.enableLoginButton = function () {
            let enable_login = true;
            if (!$scope.is_international) {
                if (!$('#user_name').val()) {   // if phone_no is empty
                    enable_login = false;
                }
            } else {
                if (!$('#phone_no').val() && !$('#email_id').val()) {   // if both phone_no and email_id are empty
                    enable_login = false;
                }
            }
            return enable_login;
        }

        $scope.showCountryCodeDropdownForgotPassword = function() {
            $scope.fp = 1
            const node_forgot_phone_no = $("#forgot_phone_no")[0];
            initialiseCountryCodeDropdown(node_forgot_phone_no);
        }
        $scope.setCountryCode = function () {
            let client_features_value = localStorage.getItem('client_features_status');
            $scope.is_international = client_features_value !== null && JSON.parse(client_features_value).hasOwnProperty('currency_symbol');
            if ($scope.is_international) {
                const phone_no_input = $("#phone_no")[0];
                initialiseCountryCodeDropdown(phone_no_input);
                phone_no_input.addEventListener('keyup', () => { $scope.checkIntCharInput(phone_no_input.value) });
                
                phone_no_input.addEventListener("countrychange", function() {
                    if ($scope.is_international) {
                        $scope.checkIntCharInput(phone_no_input.value);
                    }
                });
                if ($scope.textDirectionCSS === 'rtl') {
                    $('.iti--allow-dropdown .iti__flag-container').css({"right": 0, "left": "auto"});
                    $('#phone_no').css({"padding-left": 0, "padding-right": "40px"});
                }
    
                $scope.checkIntCharInput = function (username) {
                    const username_is_numeric = !isNaN(username);
                    $scope.username = $scope.autofill ? $scope.autofill : username;
                    if (username_is_numeric && !$scope.autofill) {
                        $("#phone_no").show().val(username).prop('required', true).attr('title', $scope.vernacularStaticTextContent['tooltip_text']);
                        $(".iti").show();
                        $("#email_id").hide().prop('required', false);
                        $("#phone_no").focus();
                    } else {
                        $("#email_id").show().val($scope.username);
                        $("input[name='password']").val('');
                        $("#phone_no").hide().prop('required', false);
                        $(".iti").hide();
                        $("#email_id").focus();
                    }
                }
            }
        }
        
        function checkInternationalNumber() {
            let country_data = $scope.intl_tel_input.getSelectedCountryData();
            $scope.country_code = country_data.dialCode;
            $scope.international_no = $scope.country_code === '91' ? false : true;
        }

        function initialiseCountryCodeDropdown(phone_no_input) {
            // Initialise plugin
            $scope.intl_tel_input = $window.intlTelInput(phone_no_input, {
                initialCountry: "auto",
                placeholder:"off",
                customPlaceholder: function() {
                    return $scope.vernacularStaticTextContent['placeholder'][2];
                },
                geoIpLookup: function (callback) {
                    $.get('https://ipinfo.io', function () { }, "jsonp").always(function (resp) {
                        let countryCode = (resp && resp.country) ? resp.country : "IN";
                        callback(countryCode);
                    });
                },
                utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.18/js/utils.min.js"
            });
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
        $scope.signin = function(formName) {
            if ($scope.password.length < 6) {
                $('#eg_error_message').css('display', 'block')
                return;
            }
            if($scope.sl == 0) {
                $scope.sl = 1;
                $scope.logedin = 0;
                var f_data = {"username": $scope.username, "password": $scope.password};
                localStorage.removeItem('client_features_status');
                if ($scope.is_international) {
                    checkInternationalNumber();
                }
                if ($scope.country_code) {
                    f_data['country_code'] = $scope.country_code;
                }
                var req = {method:'POST',url:"/api/v1/auth/login",data:f_data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
                $http(req).then(function(response){
                    $scope.sl = 0;
                    let auth_type = "login";
                    data = response.data;
                    if (data.status) {
                        if (data.result.data === 1) {
                            notify_mo_engage_user_login_signup(auth_type, "edugorilla", true);
                            $scope.logedin = 1;
                        }
                        else if (data.result.data === 2) {
                            $scope.error_msg = $scope.vernacularStaticTextContent['not_registered_msg'];
                            notify_mo_engage_user_login_signup(auth_type, "edugorilla", false, data.msg);
                            $scope.logedin = 2;
                        }
                        else if (data.result.data === 3) {
                            $scope.error_msg = $scope.vernacularStaticTextContent['already_logged_in'];
                            notify_mo_engage_user_login_signup(auth_type, "edugorilla", false, data.msg);
                            $scope.logedin = 2;
                        }
                        else {
                            $scope.error_msg = $scope.vernacularStaticTextContent['text_danger'];
                            notify_mo_engage_user_login_signup(auth_type, "edugorilla", false, data.msg);
                            $scope.logedin = 2;
                        }
                    }
                },
                function(error) {
                    console.log("Something went wrong! Please try again later!");
                });
            }
            else {
                return false;
            }
        }
        
        $scope.checkInputFormat = function () {
            let value = $scope.verification_data || "";
            if ($scope.enabled_mobile_otp) {
                if (!/^[0-9]{10}$/.test(value)) {
                    $('#wrong_input_message').text($scope.vernacularStaticTextContent['wrong_input_msg'][0]);
                } else {
                    $('#wrong_input_message').text("");
                }
            } else {
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                    $('#wrong_input_message').text($scope.vernacularStaticTextContent['wrong_input_msg'][1]);
                } else{
                    $('#wrong_input_message').text("");
                }
            }
        };

        $scope.send_otp = function (){
            $scope.forgot_pwd_error_msg = ''; 
            phone = $scope.phone_no;
            $scope.rot = 1;
            $scope.s = '';
            let data = {'phone': ''}
            // Passing the below optinal keys makes the server identify if the OTP has to be sent via email or phone
            if ($('#email_non_priviledge_client').length !== 0) {
                data['email'] = $scope.verification_data;
            } else {
                if ($scope.is_international) {
                    checkInternationalNumber();
                }
                data['phone'] = $scope.verification_data;
                if ($scope.country_code) {
                    data['country_code'] = $scope.country_code;
                }
                data['international_no'] = $scope.international_no;
            }
            let req = {method:'POST',url:'/api/v1/auth/forgotpasswordst1',data:data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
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
            console.log(net_time);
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
            let data = {'otp': $scope.otp};
            // Passing the below optinal keys makes the server identify if the OTP was sent via email or phone
            if ($('#email_non_priviledge_client').length !== 0) {
                data['email'] = $scope.verification_data;
            } else {
                data['phone'] = $scope.verification_data;
            }
            let req = {method:'POST',url:'/api/v2/auth/forgotpasswordst2?type=verify_OTP',data:data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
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
            let data = {'phone': ''}
            // Passing the below optinal keys makes the server identify if the OTP has to be sent via email or phone
            if ($('#email_non_priviledge_client').length !== 0) {
                data['email'] = $scope.verification_data;
            } else {
                if ($scope.is_international) {
                    checkInternationalNumber();
                }
                data['phone'] = $scope.verification_data;
                if ($scope.country_code) {
                    data['country_code'] = $scope.country_code;
                }
                data['international_no'] = $scope.international_no;
            }
            let req = {method:'POST',url:'/api/v1/auth/forgotpasswordst1',data:data,headers:{'Content-Type': 'application/x-www-form-urlencoded'}};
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

        $scope.iosGoogleLogin = function() {
            let msg_parent = {
                'if_action': 'ios_google_login_clicked'
            }
            parent.postMessage(msg_parent, "*");
        }

        $scope.iosAppleLogin = function() {
            let msg_parent = {
                'if_action': 'ios_apple_login_clicked'
            }
            parent.postMessage(msg_parent, "*");
        }

        $scope.createSignup = function () {
            var url = "/signup"
            next = getUrlArgument("next");
            if (next != "") {
                url = "/signup" + "?next=" + encodeURIComponent(next)
            }
            if ($scope.cookie_for_iPhone === '1') {
                // Send the app live status in signup page url in case of iOS
                const is_app_live = getUrlArgument('is_app_live');
                url += next != "" ? `&is_app_live=${is_app_live}` : `?is_app_live=${is_app_live}`;
            }
            return url;
        }

        $scope.signupIphone = function () {
            let msg_parent = {
                'if_action': 'goto_signup_page'
            }
            parent.postMessage(msg_parent, "*");
            window.location = $scope.createSignup();
        }

        $scope.togglePass = false;
        $scope.togglePassword = function () {
            $scope.togglePass = !$scope.togglePass;
        }
        $scope.setNewPassword = function () {
            $scope.rot_v = 1;
            let data = {
                'otp': otp_data,
                'password': $scope.new_password,
                'confirm_password': $scope.confirm_new_password
            }
            // Passing the below optinal keys makes the server identify if the OTP was sent via email or phone
            if ($('#email_non_priviledge_client').length !== 0) {
                data['email'] = $scope.verification_data;
            } else {
                data['phone'] = $scope.verification_data;
            }
            let req = {method:'POST',url:'/api/v2/auth/forgotpasswordst2?type=update_password',data:data,headers:{'Content-Type': 'application/json'}};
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

        // Get text data for different languages from json file to use on page
        function getVernacularTextContent(lang_code) {
            var json_file_path= 'static/json/final_static_text_json/login_'+lang_code+'.json'
            $http.get(json_file_path).then(function Success(response) {
                $scope.vernacularStaticTextContent = response.data;
                setHeadingsText();
            },
            function Error(response) {
                if (response.status == 404) {
                    getVernacularTextContent("1")
                }
            });
        }

        // initialize language code
        function getLanguageCode() {
            var languageCode = $.cookie("lang") || getDefaultLang();
            if (!languageCode) {
                languageCode = "1"
            }
            return languageCode
        }
        function setHeadingsText() {
            let url = '/signup?action=get_login_singup_features';
            $http({url: url}).then(function (response) {
				if (response.data.status) {
                    response_data = response.data.result.data.tag_line ? JSON.parse(response.data.result.data.tag_line) : {};
                    $scope.enabled_mobile_otp = response.data.result.data['enabled_sms_provider'] === 1;
                    if ('heading_1' in response_data){
                        $('#heading_1').html(response_data['heading_1']);
                    } else {
                        $('#heading_1').html($scope.vernacularStaticTextContent['lg_heading']);
                    }
                    if ('heading_2' in response_data){
                        $('#heading_2').html(response_data['heading_2']);
                    } else {
                        $('#heading_2').html($scope.vernacularStaticTextContent['lg_text']);
                    }
				} else {
                    $('#heading_1').html($scope.vernacularStaticTextContent['lg_heading']);
                    $('#heading_2').html($scope.vernacularStaticTextContent['lg_text']);
                }
                if ($scope.cookie_for_iPhone !== null) {
                    let msg_parent = {
                        'if_action': 'get_ios_app_build_version_and_google_config_client_id'
                    }
                    parent.postMessage(msg_parent, "*");
                }
                removeBaseLoader();
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }
    }]);
})(angular);