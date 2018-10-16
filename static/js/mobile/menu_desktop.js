var TestSeries = angular.module('TestSeries', []);
(function () {
	jQuery(document).ready(function($) {
		function getCookie(key) {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
        }
        if (getCookie('eg_user') !== null) {
        	$(".logout_btn").show();
        	$(".login_signup").hide();
            $("#signup_big_btn").hide();
            $("#join_now").css("visibility", "hidden");
        }
        else {
            $(".logout_btn").hide();
            $(".login_signup").show();
            $("#signup_big_btn").show();
            $("#join_now").show();
        }
        $(".p_year").html(new Date().getFullYear());
        $('.eg_footer_menu_heading').click( function() {
            $(this).find('i.fa').toggleClass('fa-angle-down').toggleClass('fa-angle-up');
            $(this).siblings('ul.sub_menu').slideToggle();
        });
        $(".mobQS_mobbars").click(function () {
            $("#mobQ_mobSidenav").css('width', '276px');
            // $(".mobQS_closebtn").css('right', '278px');
            // $(".mobQS_closebtn").css('transition', 'right 0.4s ease');
            $('.menu_overlay').css('display', 'block');
        });
        // $(".mobQS_closebtn").click(function () {
        //     $("#mobQ_mobSidenav").css('width', '0');
        //     $(".mobQS_closebtn").css('right', '');
        //     $('.menu_overlay').css('display', 'none');
        // });
        $(document).click(function (e) {
            if ($("#mobQ_mobSidenav").width() > 0) {
                $("#mobQ_mobSidenav").css('width', '0');
                // $(".mobQS_closebtn").css('right', '');
                $('.menu_overlay').css('display', 'none');
            }
        });
        $("#mobQ_mobSidenav").click(function (e) {
            e.stopPropagation();
        });
        $("#exams_tab").click(function() {
            $(this).find('i.fa').toggleClass('fa-angle-down').toggleClass('fa-angle-up');
            $(".mob_ts_exam_name").slideToggle();
        });
        $(".l0_name").click(function() {
            $(this).find('i.fa').toggleClass('fa-angle-down').toggleClass('fa-angle-up');
            $(this).siblings('ul.ts_mob_examlist_one').slideToggle();
        });

        // Get the modal
        var modal = document.getElementById('more_examModal');

        // Get the button that opens the modal
        var btn = document.getElementById("ex_exams");

        // Get the <span> element that closes the modal
        var span = document.getElementsByClassName("exam_popupclose")[0];

        // When the user clicks the button, open the modal 
        btn.onclick = function() {
            modal.style.display = "block";
            $("#mobQ_mobSidenav").css('width', '0');
            // $(".mobQS_closebtn").css('right', '');
            $('.menu_overlay').css('display', 'none');
        }

        // When the user clicks on <span> (x), close the modal
        span.onclick = function() {
            modal.style.display = "none";
        }

        // When the user clicks anywhere outside of the modal, close it
        window.onclick = function(event) {
            if (event.target == modal) {
                modal.style.display = "none";
            }
        }        
        $(".Ts_more_sublist").hide();
        $(".Ts_more_exm_name").show();
        
        $('.Ts_more_exm_name').click(function(){
            $( this ).find(".Ts_more_sublist").slideToggle();
            $( this ).children('a').toggleClass('active');
        });
        $('.TSMoB_PromoMmodal').css('display', 'block');
    });

    TestSeries.controller('MenuCtrl', ['$scope', '$http', function($scope, $http){
        $scope.rmodel = false;
        $scope.rmodel_sub = 1;
        $scope.couponResponse = [];
        $scope.errorMsg = "";
        $scope.packageId = "";
        $scope.successCoupon = "";
        $scope.btnStatus = true;
        function getCookie(key) {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
        }
        $scope.isLoggedIn = function () {
            return getCookie('eg_user') ? true : false;
        }
        $scope.red_link = function (pid) {
            window.location.href='/?pid='+pid;
        }
        $scope.open_redeem_promo = function () {
            $scope.rmodel = true;
            $scope.rmodel_sub = 1;
        }
        $scope.close_rmodel_sub = function () {
            $scope.rmodel = false;
            $scope.rmodel_sub = 1;
            $scope.headerCouponCode = null;
            $scope.couponResponse = [];
            $scope.errorMsg = "";
            $scope.packageId = "";
            $scope.successCoupon = "";
            $scope.btnStatus = true;
        }
        $scope.fetchRedeemPacks = function () {
            var couponCode = $scope.headerCouponCode;
            var req = {method:'POST',url:'/api/v1/couponPackagesAjax',data:{'coupon':couponCode.toLowerCase()},headers:{'Content-Type':'application/json'}};
                $http(req).then(function(response){
                    var data = response.data;
                    if (data.status) {
                        var req = {
                            method: 'GET',
                            url: data.json_url,
                            headers: {
                                'Content-Type': 'application/json'
                            }
                        };
                        $http(req).then(function(response){
                            var data_j = response.data;
                            $scope.couponResponse = data_j;
                            $scope.rmodel_sub = 2;
                            $scope.successCoupon = couponCode;
                        },
                        function(error) {
                            console.log("Something went wrong! Please try again later!");
                        });
                    }
                    else {
                        $scope.errorMsg = data.error;
                    }
                },
                function(error) {
                    console.log("Something went wrong! Please try again later!");
                });
        }
        $scope.getPackCid = function(coupon_radio) {
            $scope.packageId = coupon_radio;
            if ($scope.packageId) {
                $scope.btnStatus = false;
            }
        }
        $scope.unlockCouponCode = function () {
            $scope.rmodel_sub = 3;
        }
    }]);
})();