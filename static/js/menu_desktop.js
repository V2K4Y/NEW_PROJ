(function () {
	jQuery(document).ready(function($) {
		function getCookie(key) {
            var keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
            return keyValue ? keyValue[2] : null;
        }
        if (getCookie('eg_user') !== null) {
        	$("#myaccountbtn").show();
        	$("#loginbtn").hide();
        	$("#signupbtn").hide();
            $("#signup_big_btn").hide();
            $("#join_now").css("visibility", "hidden");
        }
        else {
            $("#myaccountbtn").hide();
            $("#loginbtn").show();
            $("#signupbtn").show();
            $("#signup_big_btn").show();
            $("#join_now").show();
        }
        $(".p_year").html(new Date().getFullYear());
        $('.eg_footer_menu_heading').click( function() {
            $(this).find('i.fa').toggleClass('fa-angle-down').toggleClass('fa-angle-up');
            $(this).siblings('ul.sub_menu').slideToggle();
        });
	});
})();