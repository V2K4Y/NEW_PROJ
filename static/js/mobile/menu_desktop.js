var TestSeries = angular.module('TestSeries', ['ngAnimate']);
TestSeries.filter('ceil', function() {
    return function(input) {
        return Math.ceil(input);
    };
});
TestSeries.run(['$rootScope', '$location','$timeout', function($rootScope, $location, $timeout) {
     /* For user profile page */
    /*  $rootScope.showAcc = false;
     $rootScope.showAtt = false;
     $rootScope.showUpco = false;
     $rootScope.showPack = false; */
    if($location.url().includes('my_profile'))
        $rootScope.showMyTst = true;
    $rootScope.root_user_data;
    $rootScope.setAlertBoxTimeout = function (title, msg) {
        $rootScope.boughtPackageExpired = true;
        // Show the alert box
        $(".alert_container").css('display', 'table-cell');
        $rootScope.errorTitle = title;
        $rootScope.errorIMsg = msg;
        $timeout(function(){
            $rootScope.boughtPackageExpired = false;
        }, 3000);
    }
    $rootScope.setAlertBoxTimeoutClose = function () {
        $rootScope.boughtPackageExpired = false;
    }
    $rootScope.adjustStudentCount = function (no) {
        if (no > 10000000) {
            no = Math.floor(no/10000000) + ' Crore+'
        }
        else if (no > 10000000) {
            no = Math.floor(no/100000) + ' Lakh+'
        }
        else if (no) {
            no = no.toLocaleString('en-IN') + '+';
        }
        return no;
    }
}]);
(function () {
    jQuery(document).ready(function($) {

        // Check the 'pextn' is present int he url or not
        // Hide the breadcrumb if the condition satisfied
        let current_url = new URL(location.href);
        let req_from_android = current_url.searchParams.get('pextn');
        if (req_from_android) {
            $('.article_poster_img').css('top', 0);
            $('.article_poster_heading > .bread_crumb').hide();
        }

        function getCookie(key) {
            let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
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
        $(document).on('click touchend', function (e) {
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

        var modal = ""
        if(document.getElementById('more_examModal')) {
            modal = document.getElementById('more_examModal');
            window.addEventListener('click', function(event) {
                if (event.target == modal) {
                    modal.style.display = "none";
                }
            }, {passive: false});
            window.addEventListener('touchend', function(event) {
                if (event.target == modal) {
                    modal.style.display = "none";
                }
            }, {passive: false});
        }
        //langSwitcher header and footer
        let arrLang = {
            '1': {
              'mail': 'Mail:',
              'follow': 'Follow Us On',
              'about': 'ABOUT',
              'aboutus': 'About Us',
              'impact': 'Impact Stories',
              'media': 'Media',
              'help': 'HELP',
              'contact': 'CONTACT',
              'career': 'Career With Us',
              'examCalendar': 'Exam Calendar',
              'courseCalendar': 'Course Calendar',
              'support': 'Support',
              'student': 'STUDENT',
              'listofcoaching': 'List of Coachings',
              'listofschools': 'List of Schools',
              'forum': 'Forum',
              'allcareers': 'All Careers',
              'blog': 'Blog',
              'marketplace': 'Market Place',
              'business': 'BUSINESS',
              'onlineseries': 'Start Your Online Educational Academy',
              'edugorilla_publication': 'EduGorilla Publication',
              'download': 'Download Our App',
              'changelanguage': 'Change Language',
              'disclaimer': 'Disclaimer',
              'TndC': 'Terms and Conditions',
              'ethics': 'Our Code of ethics',
              'privacypolicy': 'Privacy Policy',
              'copyright': 'Copyright',
              'returnpolicy': 'Return Policy',
              'sitemap': 'Sitemap',
              'signin':'Sign in',
              'searchexams':'Search Exams',
              'bitsat':'"e.g. BITSAT, Bank, MBA"',
              'nrfound':'No Result Found',
              'login':'Log In',
              'signup':'Sign Up',
              'myprofile':'My Account',
              'admin':'Admin Panel',
              'logout':'Logout',
              'timings':'(10 AM to 7 PM)',
              'activation':'Activation Key',
              'diglogboxdata':'Please enter your 10 digit Activation Key below',
              'submit':'Apply',
              'contactus':'Contact Us',
              'exam_calendar':'Exam Calendar',
              'home':'Home',
              'exammenu':'Exam Menu',
              'coursemenu':'Course Menu',
              'search_exams': 'Search Exams',
              'search_courses': 'Search Courses',
              'refundpolicy': 'Refund Policy',
              'advertise': 'Advertise with us',
              'referandearn': 'Refer And Get Rewarded',
              'liveclass': 'Live Class',
              'mypackages': 'My Packages',
              'scheduledtests': 'Scheduled Tests',
              'attemptedtestsandquizes': 'Attempted Tests And Quizzes',
              'liveclassadmin': 'Live Class Admin',
              'settings': 'Settings',
              'shareapp': 'Share App',
              'rateus': 'Rate us on App Store',
              'mydownloads': 'My Downloads',
              'logout_confirmation_text': 'Do you really want to logout?',
              'not_confirm': 'No',
            },
            '2': {
                'mail': 'मेल:',
                'follow': 'हमारा अनुसरण करें',
                'about': 'बारे में',
                'aboutus': 'हमारे बारे में',
                'impact': 'प्रभाव कहानियां',
                'media': 'मीडिया',
                'help': 'मदद',
                'contact': 'संपर्क करें',
                'career': 'हमारे साथ करियर',
                'examCalendar': 'परीक्षा कैलेंडर',
                'courseCalendar': 'पाठ्यक्रम कैलेंडर',
                'support': 'सहयोग',
                'student': 'छात्र',
                'listofcoaching': 'कोचिंग की सूची',
                'listofschools': 'स्कूलों की सूची',
                'forum': 'मंच',
                'allcareers': 'सभी करियर',
                'blog': 'ब्लॉग',
                'marketplace': 'मार्केट प्लेस',
                'business': 'व्यापार',
                'onlineseries': 'अपनी ऑनलाइन शैक्षिक अकादमी शुरू करें',
                'edugorilla_publication': 'EduGorilla प्रकाशन',
                'download': 'हमारा ऐप डाउनलोड करें',
                'changelanguage': 'भाषा बदलें',
                'disclaimer': 'अस्वीकरण',
                'TndC': 'नियम और शर्तें',
                'ethics': 'हमारी आचार संहिता',
                'privacypolicy': 'गोपनीयता नीति',
                'copyright': ' कॉपीराइट',
                'returnpolicy': 'वापसी नीति',
                'sitemap': 'साइट मैप',
                'signin':'साइनइन',
                'searchexams':'परीक्षा खोज',
                'bitsat':'"उदाहरण.बिटसैट, बैंक, एमबीए"',
                'nrfound':'कोई परिणाम नहीं मिला',
                'login':'लॉगइन',
                'signup':'साइनअप',
                'myprofile':'मेरा एकाउंट',
                'admin':'प्रशासन',
                'logout':'लॉगआउट',
                'timings':'(सुबह 10 से शाम 7 बजे तक)',
                'activation':'सक्रियण कुंजी',
                'diglogboxdata':'कृपया नीचे अपनी १० अंकों की सक्रियकरण कुंजी दर्ज करें',
                'submit':'लागू',
                'contactus':'संपर्क करें',
                'exam_calendar':'परीक्षा कैलेंडर',
                'home':'घर',
                'exammenu':'परीक्षा मेनू',
                'coursemenu':'पाठ्यक्रम मेनू',
                'search_exams': 'परीक्षा खोजें',
                'search_courses': 'पाठ्यक्रम खोजें',
                'refundpolicy': 'भुगतान वापसी की नीति',
                'advertise' : 'हमारे साथ विज्ञापन करें',
                'referandearn': 'रेफर करें और इनाम पाएं',
                'liveclass': 'लाइव क्लास',
                'mypackages': 'मेरे पैकेज',
                'scheduledtests': 'निर्धारित परीक्षण',
                'attemptedtestsandquizes': 'प्रयास किए गए परीक्षण और प्रश्नोत्तरी',
                'liveclassadmin': 'लाइव क्लास एडमिन',
                'settings': 'सेटिंग्स',
                'shareapp': 'ऐप साझा करें',
                'rateus': 'ऐप स्टोर पर हमें रेटिंग दें',
                'mydownloads': 'मेरे डाउनलोड',
                'logout_confirmation_text': 'क्या आप वाकई लॉगआउट करना चाहते हैं?',
                'not_confirm': 'नहीं',
           },
           '14' : {
                'mail': 'Correo:',
                'follow': 'Siga con nosotros',
                'about': 'ACERCA DE',
                'aboutus': 'Sobre nosotras',
                'impact': 'Historias de impacto',
                'media': 'Medios de comunicación',
                'help': 'AYUDA',
                'contact': 'Contacto',
                'career': 'Carrera con nosotras',
                'examCalendar': 'Calendario de exámenes',
                'courseCalendar': 'Calendario de Cursos',
                'support': 'Apoyo',
                'student': 'ALUMNO',
                'listofcoaching': 'Lista de Entrenamientos',
                'listofschools': 'Lista de escuelas',
                'forum': 'Foro',
                'allcareers': 'Todas las carreras',
                'blog': 'Blog',
                'marketplace': 'Mercado',
                'business': 'NEGOCIO',
                'onlineseries': 'Inicie su academia educativa en línea',
                'edugorilla_publication': 'Publicación EduGorilla',
                'download': 'Descarga nuestra aplicación',
                'changelanguage': 'Cambiar idioma',
                'disclaimer': 'Descargo de responsabilidad',
                'TndC': 'Términos y condiciones',
                'ethics': 'Nuestro código de ética',
                'privacypolicy': 'política de privacidad',
                'copyright': 'Derechos de autor',
                'returnpolicy': 'Política de devoluciones',
                'sitemap': 'mapa del sitio',
                'signin': 'Iniciar sesión',
                'searchexams': 'Buscar exámenes',
                'bitsat': '"e.g. BITSAT, Bank, MBA"',
                'nrfound': 'No se han encontrado resultados',
                'login': 'Acceso',
                'signup': 'Inscribirse',
                'myprofile': 'Mi cuenta',
                'admin': 'Panel de administrador',
                'logout': 'Cerrar sesión',
                'timings': '(10 AM to 7 PM)',
                'activation': 'Clave de activación',
                'diglogboxdata': 'Ingrese su clave de activación de 10 dígitos a continuación',
                'submit': 'Aplicar',
                'contactus':'Contáctanos',
                'exam_calendar':'Calendario de examen',
                'home':'Hogar',
                'exammenu':'Menú de examen',
                'coursemenu':'Menú del curso',
                'search_exams': 'Buscar Exámenes',
                'search_courses': 'Buscar Cursos',
                'refundpolicy': 'Política de reembolso',
                'advertise' : 'Anúnciate con nosotros',
                'referandearn' : 'Referir y ser recompensado',
                'liveclass': 'Clase en vivo',
                'mypackages': 'Mis paquetes',
                'scheduledtests': 'Pruebas programadas',
                'attemptedtestsandquizes': 'Pruebas y cuestionarios intentados',
                'liveclassadmin': 'Administrador de clase en vivo',
                'settings': 'Ajustes',
                'shareapp': 'Compartir aplicación',
                'rateus': 'Califícanos en la App Store',
                'mydownloads': 'Mis descargas',
                'logout_confirmation_text': '¿Realmente quieres cerrar sesión?',
                'not_confirm': 'No',
            },
            '15': {
                'mail': ':بريد',
                'follow': 'تابعنا على',
                'about': 'عن',
                'aboutus': 'معلومات عنا',
                'impact': 'قصص التأثير',
                'media': 'وسائط',
                'help': 'يساعد',
                'contact': 'اتصل بنا',
                'career': 'مهنة معنا',
                'examCalendar': 'تقويم الامتحان',
                'courseCalendar': 'تقويم الدورة',
                'support': 'يدعم',
                'student': 'طالب',
                'listofcoaching': 'قائمة التدريبات',
                'listofschools': 'قائمة المدارس',
                'forum': 'المنتدى',
                'allcareers': 'جميع الوظائف',
                'blog': 'مدونة',
                'marketplace': 'مكان السوق',
                'business': 'عمل',
                'onlineseries': 'ابدأ أكاديميتك التعليمية عبر الإنترنت',
                'edugorilla_publication': 'EduGorilla النشر',
                'download': 'قم بتنزيل تطبيقنا',
                'changelanguage': 'تغيير اللغة',
                'disclaimer': 'تنصل',
                'TndC': 'الشروط والأحكام',
                'ethics': 'مدونة الأخلاقيات لدينا',
                'privacypolicy': 'سياسة الخصوصية',
                'copyright': 'حقوق الطبع والنشر',
                'returnpolicy': 'سياسة العائدات',
                'sitemap': 'خريطة الموقع',
                'signin': 'تسجيل الدخول',
                'searchexams': 'امتحانات البحث',
                'bitsat': '"على سبيل المثال بيتسات، بنك، ماجستير في إدارة الأعمال"',
                'nrfound': 'لم يتم العثور على نتيجة',
                'login': 'تسجيل الدخول',
                'signup': 'اشتراك',
                'myprofile': 'ملفي الشخصي',
                'admin': 'لوحة الإدارة',
                'logout': 'تسجيل الخروج',
                'timings': '(10 AM to 7 PM)',
                'activation': 'مفتاح التنشيط',
                'diglogboxdata': 'الرجاء إدخال مفتاح التنشيط المكون من 10 أرقام أدناه',
                'submit': 'يتقدم',
                'search_exams': 'امتحانات البحث',
                'search_courses': 'دورات البحث',
                'contactus':'اتصل بنا',
                'exam_calendar':'تقويم الامتحان',
                'home':'بيت',
                'exammenu':'قائمة الامتحان',
                'coursemenu':'قائمة الدورة',
                'refundpolicy': 'سياسة استرداد الأموال',
                'advertise' : 'أعلن معنا',
                'referandearn' : 'أحيل واحصل على المكافأة',
                'liveclass': 'درس مباشر',
                'mypackages': 'الباقات الخاصة بي',
                'scheduledtests': 'الاختبارات المجدولة',
                'attemptedtestsandquizes': 'الاختبارات والمسابقات التي تمت المحاولة فيها',
                'liveclassadmin': 'مسؤول الدروس المباشرة',
                'settings': 'إعدادات',
                'shareapp': 'مشاركة التطبيق',
                'rateus': 'قيمنا على متجر التطبيقات',
                'mydownloads': "التنزيلات الخاصة بي",
                'logout_confirmation_text': 'هل تريد حقًا تسجيل الخروج؟',
                'not_confirm': 'لا',
            }
          };
        let lang = getCookie('lang') || getDefaultLang();
        $('body').on('language_set', () => {
            lang = getDefaultLang();
            setLanguage()
            updateContentExamToCourse();
        });

        function setLanguage() {
            if (arrLang[lang]) {
            $(".mbH_examCourseBox").attr('placeholder', arrLang[lang]['search_exams']);
            $(".lang").each(function (index, element) {
                $(this).text(arrLang[lang][$(this).attr("key")]);
            });
            } else {
                console.log(`Language '${lang}' not found in arrLang.`);
            }
        }
        setLanguage()
        // Update content Exam to Course on creator mode active
        function updateContentExamToCourse() {
            if (checkCreatorModeStatus()) {
                $(".mbH_examCourseBox").attr('placeholder', arrLang[lang]['search_courses']);
                $(".lang").each(function (index, element) {
                    let key = $(this).attr("key");
                    if (key === 'examCalendar' || key === 'exam_calendar') {
                        $(this).text(arrLang[lang]['courseCalendar']);
                    }
                });
            }
        }
        $('body').on('client_features_status_created', function() {
            (checkCreatorModeStatus() ? $("#ex_exams") : $("#ex_courses")).remove();
            updateContentExamToCourse();
        });
        $(window).on('load', function() {
            if (localStorage.client_features_status && checkCreatorModeStatus()) {
                (checkCreatorModeStatus() ? $("#ex_exams") : $("#ex_courses")).remove();
            } 
            updateContentExamToCourse();
        });

        // Get the <span> element that closes the modal
        var span = "";
        if(document.getElementsByClassName("exam_popupclose")[0]){
            span = document.getElementsByClassName("exam_popupclose")[0];
            span.onclick = function() {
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
        $("#mob_ts_mobNob").click( function () {
            $("#mob_ts_mobNob_modal").toggle();
        });
        $(document).click(function (event) {
            if (event.target.className == "fa fa-phone" || event.target.className == "fa fa-envelope" || event.target.id == "phoneText") {
                return;
            }
            $("#mob_ts_mobNob_modal").hide();
        });
        $(".mobEx_Ts_search").click(function(event) {
            $(".TS_Search_Modal_head").show();
        });
        $(".TS_Search_Modal_head>.close").click(function(event) {
            $(".TS_Search_Modal_head").hide();
        });
        $(".TS_Search_Modal_head .testS_examSearch_list").show();
    });

    TestSeries.controller('MenuCtrl', ['$scope', '$http', '$q', '$timeout', '$rootScope', function($scope, $http, $q, $timeout, $rootScope){

        $scope.rmodel = false;
        $scope.rmodel_sub = 1;
        $scope.couponResponse = [];
        $scope.errorMsg = "";
        $scope.packageId = "";
        $scope.successCoupon = "";
        $scope.btnStatus = true;
        $scope.selectedPack = [];
        $scope.showCouponData = [];
        $scope.examsCount = "";
        $scope.examSearchStatusHead = false;
        $scope.searchExamResultHead = [];
        var ajaxSerchOngoing = false;
        var canceller = $q.defer();
        $scope.examSearchLoadingHead = false;

        $scope.go_fb_login = 1;
		$scope.go_fb_login_error = "";
		$scope.phoneVerifyProgress = false;
		$scope.go_fb_login_error_otp = "";
		$scope.resent_fb_go = false;
		$scope.resend_fb_go_msg = "";
		$scope.fb_go_otp_verified = false;
        $scope.showNoDataInSearchResult = false;
        // Hide footer section for client 'learn.noononline.net'
        const hide_footer_section_for_clients = ['learn.noononline.net'].includes(location.host);
        const footer = document.getElementsByTagName('footer')[0];
        if (footer && hide_footer_section_for_clients) {
            footer.style.display = 'none';
        }

        // Menu URL & response
        let EXAM_MENU_URL = null;

        $('body').on('client_features_status_created', function() {
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
        });
        $scope.load = function(){
            $scope.ft_active_creator_mode = checkCreatorModeStatus();
            generateMenu();
            $scope.getLiveStats();
        }
        $scope.getUserTransactions = function() {
            $rootScope.$emit("getUserTransactions", {});
        }
        $scope.getSchedule = function() {
            $rootScope.$emit("getSchedule", {});
        }
        $scope.getCitiesStates = function() {
            $rootScope.$emit("getCitiesStates", {});
        }
    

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
        $scope.checkCouponClick = function (event) {
            if (event.target.className == 'TSMoB_PromoMmodal') {
                $scope.close_rmodel_sub();
            }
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
            $scope.selectedPack = [];
            $scope.showCouponData = [];
        }
        $scope.fetchRedeemPacks = function () {
            var couponCode = $scope.headerCouponCode;
            var req = {method:'POST',url:'/api/v1/packageActivationCodeAjax',data:{'coupon':couponCode.toLowerCase()},headers:{'Content-Type':'application/json'}};
                $http(req).then(function(response){
                    var data = response.data;
                    if (data.status) {
                        var req = {
                            method: 'GET',
                            url: data.result.data,
                            headers: {
                                'Cache-Control': 'no-cache',
                                'Content-Type': 'application/json'
                            }
                        };
                        $http(req).then(function(response){
                            var data_j = response.data;
                            $scope.couponResponse = data_j;
                            $scope.rmodel_sub = 2;
                            $scope.successCoupon = couponCode;
                            Moengage.track_event('successfully_added_activation_key', {
                                'coupon_code': couponCode
                            });
                        },
                        function(error) {
                            console.log("Something went wrong! Please try again later!");
                            Moengage.track_event('failed_activation_key', {
                                'coupon_code': couponCode
                            });
                        });
                    }
                    else {
                        $scope.errorMsg = response.data.msg;
                        Moengage.track_event('failed_activation_key', {
                            'coupon_code': couponCode
                        });
                    }
                },
                function(error) {
                    console.log("Something went wrong! Please try again later!");
                    Moengage.track_event('failed_activation_key', {
                        'coupon_code': couponCode
                    });
                });
                Moengage.track_event('activation_key', {
                    'coupon_code': couponCode
                });
        }
        $scope.getPackCid = function(coupon_radio) {
            if (!coupon_radio) {
                return;
            }
            $scope.packageId = coupon_radio;
            if ($scope.packageId) {
                $scope.btnStatus = false;
                var index_id = $scope.couponResponse.findIndex(a_key => a_key[1] === $scope.packageId);
                if (index_id > -1) {
                    $scope.showCouponData = $scope.couponResponse[index_id][2];
                }
                else {
                    $scope.showCouponData = [];
                }
            }
            $scope.selectPack(coupon_radio);
        }
        $scope.unlockCouponCode = function () {
            $scope.rmodel_sub = 3;
            Moengage.track_event('unlock', {
                'coupon_code': $scope.headerCouponCode
            });
        }
        $scope.sanL2 = function (L2Data) {
            return L2Data.join(', ');
        }
        $scope.checkInArray = function (name) {
            if (name == 'Civil Services (Prelims)' || name == 'Engineering All India' || name == 'UG Medical Entrance (NEET, AIIMS, JIPMER)') {
                return true;
            }
            else {
                return false;
            }
        }
        $scope.selectPack = function (data) {
            var hId = 'radioH'+data;
            // var pId = 'radioP'+data;
            $scope.selectedPack[0] = document.getElementById(hId).innerText;
            // $scope.selectedPack[1] = document.getElementById(pId).innerText;
        }
        $scope.examAjaxSearchHead = function (arg) {
            if (!arg) {
                $scope.examSearchStatusHead = false;
                $scope.examSearchLoadingHead = false;
                return;
            }
            if (ajaxSerchOngoing) {
                canceller.resolve();
                canceller = $q.defer();
                ajaxSerchOngoing = false;
            }
            if (arg.length < 3) {
                $scope.examSearchStatusHead = false;
                return;
            }
            $scope.examSearchLoadingHead = true;
            var req = {
                method: 'POST',
                url: '/api/v1/ecatalog/examajaxsearch',
                timeout: canceller.promise,
                data: {
                    'keyword': arg
                }
            }
            ajaxSerchOngoing = true;
            $scope.examSearchStatusHead = true;
            $http(req).then(function(response){
                if(response.data.status) {
                    ajaxSerchOngoing = false;
                    let data = response.data.result.data;
                    // Hide L0 and L1 exams when Homepage is opened in apps
                    let hideL0L1FromSearch = new URLSearchParams(window.location.search).has('app_homepage');
                    // Filter data based on hideL0L1FromSearch
                    $scope.searchExamResultHead = data.filter(item => {
                        return !hideL0L1FromSearch || item.url.split("/")[1].includes("tests");
                    }).map(item => ({
                        name: item.name,
                        url: item.url,
                        image_url: item.image_url
                    }));
                    $scope.showNoDataInSearchResult = $scope.searchExamResultHead.length === 0;
                    $scope.examSearchLoadingHead = false;
                }
            },
            function (error) {
                console.log("Error occurred during exam search:", error);
            });
        }

        $scope.verify_go_fb_phone = function (phone_no) {
			var token = document.getElementById('temp').value;
			if(phone_no && token) {
				$scope.go_fb_login_error = "";
				$scope.go_fb_login_error_otp = "";
				$scope.phoneVerifyProgress = true;
				var req = {
					method: 'POST',
					url: '/api/v1/auth/loginsignup/fb/go/st2',
					data: {
						'phone_no': phone_no,
						'token': token
					},
					headers: {
						'Content-Type':'application/json'
					}
				};
				$http(req).then(function (response){
					if (response.data.status) {
						$scope.go_fb_login = 2;
						$scope.token_re = token;
						$scope.fb_go_phone_no_re = phone_no;
					}
					else {
						$scope.go_fb_login_error = response.data.msg;
					}
					$scope.phoneVerifyProgress = false;
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
			}
		}

		$scope.otp_verify_fb_go_user = function (otp, phone, token) {
			if (otp && phone && token) {
				$scope.go_fb_login_error_otp = "";
				$scope.fb_go_otp_verified = true;
				$scope.resend_fb_go_msg = "";
				var req = {
					method: 'POST',
					url: '/api/v1/auth/loginsignup/fb/go/st3',
					data: {
						'otp': otp,
						'phone_no': phone,
						'token': token
					},
					headers: {
						'Content-Type':'application/json'
					}
				};
				$http(req).then(function(response){
					if(response.data.status){
                        if(location.host == 'testseries.edugorilla.com') {
                            fbq('track', 'CompleteRegistration');
                        }
						$scope.go_fb_login = 3;
						$timeout(function(){
							next = getUrlArgument("next");
							if (next) {
								window.location.href = getUrlArgument("next");
							}
							else {
								location.reload();
							}
						}, 2000);
					}
					else {
						$scope.go_fb_login_error_otp = "Invalid OTP!";
					}
					$scope.fb_go_otp_verified = false;
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
			}
		}

		$scope.resend_otp_go_fb = function (phone_no, token) {
			if(phone_no && token) {
				$scope.resent_fb_go = true;
				$scope.resend_fb_go_msg = "";
				$scope.go_fb_login_error_otp = "";
				var req = {
					method: 'POST',
					url: '/api/v1/auth/loginsignup/fb/go/st2',
					data: {
						'phone_no': phone_no,
						'token': token
					},
					headers: {
						'Content-Type':'application/json'
					}
				};
				$http(req).then(function (response){
					if(response.data.status) {
						$scope.resent_fb_go = false;
						$scope.resend_fb_go_msg = "success";
					}
				},
				function(error) {
					console.log("Something went wrong! Please try again later!");
				});
			}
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
        $scope.createLogin = function () {
            var url = "/login"
            next = getUrlArgument("next");
            if (next != "") {
                url = "/login" + "?next=" + encodeURIComponent(next)
            }
            return url;
        }
        $scope.createSignup = function () {
            var url = "/signup"
            next = getUrlArgument("next");
            if (next != "") {
                url = "/signup" + "?next=" + encodeURIComponent(next)
            }
            return url;
        }
        $scope.sendCouponConf = function() {
            cou = document.getElementById('coupon_code_header').value;
            pac = document.getElementById('pack_id_header').value;
            var req = {
                method: 'POST',
                url: '/payment',
                data: {
                    'coupon_code': cou,
                    'pack_id': pac,
                    'gateway_type': 'razor'
                },
                headers :{
                    'Content-Type': 'application/json'
                }
            }
            $http(req).then(function(response){
                if(response.data.status) {
                    var paymentResponseData = response.data.result.data;
                    var payment_html_code = `
                        <form method="POST" action="${paymentResponseData.surl}" name="activation_code_success_form">
                            <input type="hidden" name="txnid" value="${paymentResponseData.txnid}">
                            <input type="hidden" name="status" value="success">
                            <input type="hidden" name="amount" value="${paymentResponseData.amount}">
                        </form>
                    `;
                    $("#activation_code_form_div").html(payment_html_code);
                    document.activation_code_success_form.submit();
                }
                console.log(response.data);
            },
            function(){
                console.log("Something went wrong! Please try again later!");
            });
        }

        $scope.getLiveStats = function (){
            var req = {method:'GET',url:'/api/v2/live_stats?p=homepage_stats',headers:{'Content-Type':'application/json'}};
            $http(req).then(function(response){
                if(response.status){
                    $scope.examsCount = response.data.result.data.total_exams;
                }
                else {
                    $scope.errorMsg = response.data.msg;
                }
            },
            function(error) {
                console.log("Something went wrong! Please try again later!");
            });
        }

        function generateMenu() {
            let check_menu_url = '/api/v1/generic_handler?action=get_exam_menu_json_url';
            $http.get(check_menu_url).then(function(response) {
                let data = response.data;
                if (data.status) {
                    EXAM_MENU_URL = data.result.data.exam_menu_url;
                    let element =  $scope.ft_active_creator_mode ? $("#ex_courses") : $("#ex_exams");
                    element.show();
                    initilizeMenuJs();
                }
            },
            function(error) {
                console.log('Something went wrong. Please try again later!');
            });
        }

        function generateHTMLforMenu(exam_data) {
            let html = '';
            if (Object.entries(exam_data).length > 0) {
                for (let [_, l0_exam] of Object.entries(exam_data)) {
                    let l0_html = `
                        <div class="heading-exam-div">
                            <a href="${generateExamLink(0, l0_exam[0], l0_exam[1][0])}" target="_self">
                                <img src="${l0_exam[1][1]}" alt="l0_logo" class="icon-img" />
                                <span class="heading-exam-big" title="${l0_exam[1][0]}">${l0_exam[1][0]}</span>
                            </a>
                        </div>
                    `;
                    let all_l1s_html = '';
                    for (let [l1_id, l1_exam] of Object.entries(l0_exam[1][2])) {
                        let l1_html = `
                            <div class="sub-heading-exam">
                                <a href="${generateExamLink(1, l1_id, l1_exam[0])}" target="_self">
                                    <span class="sub-heading-span" title="${l1_exam[0]}">${l1_exam[0]}</span>
                                    <span class="sub-heading-span-icon"> <i class="fa fa-chevron-right icon-sub-right" aria-hidden="true"></i></span>
                                </a>
                            </div>
                        `;
                        let l2_html = '';
                        for (let l2_exam of l1_exam[1]) {
                            l2_html += `
                                <span class="box-span">
                                    <a href="${generateExamLink(2, l2_exam[0], l2_exam[1])}" target="_self" class="box-anchor" title="${l2_exam[1]}">${l2_exam[1]}</a>
                                </span>
                            `;
                        }
                        l2_html = `
                            <div class="exam-list">
                                ${l2_html}
                            </div>
                        `;
                        all_l1s_html += l1_html + l2_html;
                    }
                    html += `
                        <div class="exam-div-content">
                            ${l0_html}
                            <div class="repeating-exam">
                                ${all_l1s_html}
                            </div>
                        </div>
                    `;
                }
                html = `
                    <div class="row">
                        <div class="col-xs-12 special_padding_top special_padding_bottom">
                            <div class="row">
                                <div class="col-sm-12">
                                    <h4 id="back_button">
                                        <i class="fa fa-chevron-left" aria-hidden="true" style="font-size: 15px; color: #646f79;"></i>
                                        <b> ${checkCreatorModeStatus() ? "Courses" : "Exams"}</b>
                                    </h4>
                                </div>
                            </div>
                            <div class="row special_padding_top">
                                <div class="col-xs-12" style="padding-left: 0 !important; padding-right: 0 !important;">
                                    <div class="main-exam-div-wrap">
                                        ${html}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }
            return html;
        }

        function generateExamLink(exam_level, exam_id, exam_name) {
            function seo_transform(name) {
                // Keeping only alphabets, numbers and space
                let t1 = name.split('').filter(function(ch){
                    if (ch.match(/^[0-9A-Za-z/ ]$/)) {
                        return ch;
                    }
                }).join('');

                // Remove consecutive space
                let t2 = t1.replace(/\s+/g, ' ');
                // (Converting space and '/' to '-') and (Converting overall to lowercase)
                let t3 = t2.replace(/\s/g, '-').replace(/\//g, '-');
                return t3;
            }

            let url = '';
            if (exam_level == 0) {
                url = `/exams/${seo_transform(exam_name)}/${exam_id}`;
            }
            else if(exam_level == 1){
                url = `/ecatalog/${exam_id}/${seo_transform(exam_name)}`;
            }
            else {
                url = `/tests/${exam_id}/${seo_transform(exam_name)}`;
            }
            return url.toLowerCase();
        }

        function initilizeMenuJs() {
            let element =  $scope.ft_active_creator_mode ? $("#ex_courses") : $("#ex_exams");
            element.click(function() {
                if($('#new_menu').children().length > 0) {
                    $('#new_menu').fadeIn();
                    return;
                }
                $('#ajaxLoadingSignUpBase').fadeIn();
                $http.get(EXAM_MENU_URL).then(function(response) {
                    if (response.data) {
                        let html = generateHTMLforMenu(response.data);
                        $('#new_menu').html(html);
                        $('#new_menu').fadeIn();
                        $('#back_button').click(function() {
                            $('#new_menu').fadeOut();
                        });
                    }
                },
                function(error) {
                    console.log("Something went wrong. Please try again later!");
                })
                .finally(function() {
                    $('#ajaxLoadingSignUpBase').fadeOut();
                });
            });

        }
    }]);
})();