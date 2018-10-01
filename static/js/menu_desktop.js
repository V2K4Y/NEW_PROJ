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
        // Get the modal
        var modal = document.getElementById('more_examModal');

        // Get the button that opens the modal
        var btn = document.getElementById("more_exam_click");

        // Get the <span> element that closes the modal
        var span = document.getElementsByClassName("exam_popupclose")[0];

        // When the user clicks the button, open the modal 
        btn.onclick = function() {
            modal.style.display = "block";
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
        function build_brc (src) {
            var e = "";
            var a = document.getElementsByClassName('Ts_more_exm_list');
            for (var i = 0; i < a[0].children.length; i++) {
                var b = a[0].children[i].children[0].children[0].outerHTML;
                var c = b.search('pid='+src);
                if(c > -1) {
                    var d = a[0].children[i].children[0];
                    e = d.text;
                    break;
                }
            }
            document.getElementById('pBrc').text = e;
        }
        window.onload = function () {
            if (document.getElementById('pBrc')) {
                var src = getURLParameter(document.getElementById('pBrc').href, 'pid');
                build_brc(src);
            }
        }
        function getURLParameter(url, name) {
            return (RegExp(name + '=' + '(.+?)(&|$)').exec(url)||[,null])[1];
        }
    });
})();