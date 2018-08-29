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
        }
        else {
            $("#myaccountbtn").hide();
            $("#loginbtn").show();
            $("#signupbtn").show();
        }
	});
})();