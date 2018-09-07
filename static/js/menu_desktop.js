(function () {
	jQuery(document).ready(function($) {
		function getCookie(key) {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
        }
        if (getCookie('eg_user') !== null) {
        	$(".myaccountbtn").show();
        	$(".loginbtn").hide();
        	$(".signupbtn").hide();
            $("#signup_big_btn").hide();
            $("#join_now").css("visibility", "hidden");
        }
        else {
            $(".myaccountbtn").hide();
            $(".loginbtn").show();
            $(".signupbtn").show();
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
            $(".kill_menu_close").css('right', '300px');
            $('.lazyloading').css('filter','blur(5px)');
        });
        $(".mobQS_closebtn").click(function () {
            $("#mobQ_mobSidenav").css('width', '0');
            $(".kill_menu_close").css('right', '-50px');
            $('.lazyloading').css('filter','');
        });
        $("#exams_tab").click(function() {
            $(this).find('i.fa').toggleClass('fa-angle-down').toggleClass('fa-angle-up');
            $(".mob_ts_exam_name").slideToggle();
        });
        $(".l0_name").click(function() {
            $(this).find('i.fa').toggleClass('fa-angle-down').toggleClass('fa-angle-up');
            $(this).siblings('ul.ts_mob_examlist_one').slideToggle();
        });
    });
})();