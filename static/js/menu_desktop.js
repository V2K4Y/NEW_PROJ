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
        }
        else {
            $("#myaccountbtn").hide();
            $("#loginbtn").show();
            $("#signupbtn").show();
            $("#signup_big_btn").show();
        }
        $("#p_year").html(new Date().getFullYear());
	});
})();