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
            $(".mobQS_closebtn").css('right', '278px');
            $(".mobQS_closebtn").css('transition', 'right 0.4s ease');
            $('.menu_overlay').css('display', 'block');
        });
        $(".mobQS_closebtn").click(function () {
            $("#mobQ_mobSidenav").css('width', '0');
            $(".mobQS_closebtn").css('right', '');
            $('.menu_overlay').css('display', 'none');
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
            $(".mobQS_closebtn").css('right', '');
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
    });
})();