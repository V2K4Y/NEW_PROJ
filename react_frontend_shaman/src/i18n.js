import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        debug: false,
        lng: "en",
        fallbackLng: "en",
        resources: {
            en: {
                translation: {
                    courses: {
                        add_more_exams: {
                            header: "Choose your",
                            course_options: {
                                popular: "Popular",
                                all: "All",
                                category: "Category"
                            },
                            select_button: {
                                before_selection: "Start",
                                after_selection: "Start preparing",
                                select: 'Select'
                            }
                        },
                        course_or_exam_keyword: {
                            course: 'course',
                            Course: 'Course',
                            courses: 'courses',
                            Courses: 'Courses',
                            exam: 'exam',
                            Exam: 'Exam',
                            exams: 'exams',
                            Exams: 'Exams',
                            'an exam': 'an exam',
                            'an Exam': 'an Exam',
                            'a course': 'a course',
                            'a Course': 'a Course'
                        },
                        coi: {
                            header: 'Course of Interest',
                            add_more_exam_button: 'Add more'
                        },
                        stats: {
                            live: 'Live Classes',
                            video: 'Video Courses',
                            elib: 'E-Library',
                            quiz: 'Quizzes',
                            tests: 'Tests',
                            available: 'Available',
                            student: 'Students'
                        },
                        live_class: {
                            title: "LIVE COURSES",
                            sub_title: "Learn & Clear Doubts with Interactive LIVE classes",
                            classes: "Classes",
                            class: "Class",
                            free_demo: "Free Demo",
                            available_in: "Available in",
                            batch: "Batch",
                            to: "to",
                            off: "OFF",
                            description: "Description",
                            language: "Language",
                            buy_now: "BUY NOW",
                            upcoming_classes: "Upcoming Classes",
                            past_classes: "Past Classes",
                            group_by_subject: "Group by Subject",
                            no_upcoming_class: "No Upcoming Classes",
                            no_past_class: "No Past Classes",
                            live: "LIVE",
                            by: "By",
                            attendee: "Attendee",
                            join: "Join",
                            duration: "Duration",
                            free_class: "Free Live Classes",
                            sub: "Subjects",
                            lecture: "Lectures",
                            starts_on: "Starts on",
                            started_at: "Started at",
                            video_is_processing_text: "Video is Processing...",
                            upcoming_live_class_heading: "UPCOMING LIVE CLASSES",
                            today: 'Today',
                            tomorrow: 'Tomorrow'
                        },
                        video_course: {
                            title: 'VIDEO COURSES',
                            sub_title: 'Learn, Revise & Clear Doubts with Video Lessons',
                            video: "Video",
                            videos: "Videos",
                            validity: "Validity",
                            validity_unlimited: "Unlimited",
                            valid_till: "Valid till",
                            days: "Days",
                            day: "Day",
                            modules_completed: "Modules completed",
                            completed: "Completed"
                        },
                        elibrary: {
                            title: "E-LIBRARY",
                            sub_title: "Digital Books for Digital Education on the go",
                            pdfs: "PDFs",
                            pdf: "PDF",
                            ebook: "E-Book"
                        },
                        testseries: {
                            title: "TEST SERIES",
                            sub_title_part_1: "Complete prepration as per the latest",
                            sub_title_part_2: "pattern",
                            tests: "Tests",
                            test: "Test",
                            completed: "Completed",
                            start_btn_txt: "Start",
                            start_resume_txt: "Resume"
                        },
                        common_btn_txt: {
                            view_course: "View Course",
                            view_all: "View all",
                            start_btn: "Start",
                            resume_btn: "Resume",
                            result_btn: "Result",
                            view: "View"
                        },
                        dn_ca: {
                            title: "STAY UPDATED WITH THESE FEATURES"
                        },
                        current_affairs: {
                            title: "CURRENT AFFAIRS",
                            sub_title: "Latest events happening in country",
                        },
                        daily_news: {
                            title: "DAILY NEWS"
                        },
                        quizzes: {
                            title: "LATEST QUIZZES",
                            sub_title: "Quickly assess yourself with a new quiz daily",
                            questions: "Questions",
                            marks: "Marks",
                            mins: "Mins",
                        },
                        articles: {
                            about: 'ABOUT',
                            details: 'Details'
                        },
                        bottom_nav: {
                            dashboard: 'Dashboard',
                            live: "Live",
                            videos: "Videos",
                            elib: "E-Library",
                            tests: "Tests"
                        },
                        sidebar: {
                            login: "Log In",
                            signup: "Sign Up",
                            my_account: "My Account",
                            live_class_admin: "Live Class Admin",
                            admin_panel: "Admin Panel",
                            my_downloads: "My Downloads",
                            attempted_tests_and_quizzes: "Attempted Tests And Quizzes",
                            scheduled_tests: "Scheduled Tests",
                            calendar: "Calendar",
                            my_packages: "My Packages",
                            link_purchase: "Link Purchase",
                            live_class: "Live Class",
                            share_app: "Share App",
                            rate_us: "Rate us on App Store",
                            contact_us: "Contact Us",
                            settings: "Settings",
                            logout: "Logout",
                            allow_notifications: "Allow Notifications",
                            my_performance: "My Performance",
                            course_calendar: "Course Calendar",
                            exam_calendar: "Exam Calendar",
                            call: "Call",
                            message: "Message",
                            email: "Email",
                            delete_account: "Delete Account",
                            share_app_msg_privilege_client: "Ready to start your educational journey? Install the {{app_name}} app now and unlock a diverse range of learning resources, with seamless access to {{app_name}} Test Series, Previous Year Papers, Video Courses, e-Books, Mock Interviews, Daily Quizzes, and Daily Current Affairs, making learning enjoyable and effective.",
                            share_app_msg_whitelabel_client: "Are you prepared to immerse yourself in the world of learning? Embrace the opportunity and install the {{app_name}} app today, gaining access to a diverse range of learning resources with seamless ease, guaranteeing your learning journey is not only enjoyable but also highly effective.",
                            language: "Language",
                            current_lang: "Current language is",
                            refer_and_get_rewarded: "Refer And Get Rewarded",
                            activation_key: "Activation Key",
                            logout_confirmation_text: 'Do you really want to logout?',
                            not_confirm: 'No',
                        },
                        highlights_and_description: {
                            about_course: "About Course",
                            show_less: "Show Less",
                            show_more: "Show More"
                        },
                        search_exam: {
                            start_search: "Start searching for your",
                            exam_not_found_part1: "Oops! Wrong",
                            exam_not_found_part2: "name, please try again",
                            search: "Search",
                            start_preparing: "Start preparing for"
                        },
                        cart_page: {
                            confirm_purchase: "Confirm Purchase",
                            loader_texts: {
                                gather_product_details: "Gathering product details for purchase",
                                initiate_purchase: "Initiating Purchase",
                                server_validation: "Payment captured. Validating on server.",
                                validation_successful: "Successfully validated on server.",
                                finish_or_cancel_trans: "Wait for the transaction to finish or else cancel the transaction",
                                cancel_trans: "Cancelled",
                                finalising_trans: "Finalising"
                            },
                            continue_option: "Choose an Option to Continue",
                            confirmation_msg: "Please confirm whether you want to log in or proceed as a guest to complete your purchase.",
                            recommended: "Recommended",
                            login_purchase: "Purchase after Login",
                            guest_purchase: "Purchase as a Guest",
                            login_purchases_info: [
                                "Secure your purchases and restore access anytime, even after reinstalling.",
                                "Manage and access your content easily from any device.",
                                "Get robust support for resolving issues like accidental purchases or inaccessible content."
                            ],
                            guest_purchase_info: [
                                "Access purchased content on this device only.",
                                "Purchased content will be lost if the app is deleted.",
                                "To extend access to other devices in the future, first register on the same device and link purchase with your account."
                            ]
                        },
                        time: {
                            hr: 'hr',
                            hrs: 'hrs',
                            min: 'min',
                            mins: 'mins',
                            sec: 'sec',
                            secs: 'secs',
                            am: "AM",
                            pm: "PM"
                        },
                        langauge_selector: {
                            text_1: "Please select default language"
                        },
                        slider: {
                            start_learning: "START LEARNING"
                        },
                        search_placeholder: {
                            course: 'Search by course name...',
                            folder: 'Search by folder name...',
                            subject: 'Search by subject name...',
                            video: 'Search by video name...',
                            ebook: 'Search by e-book name...',
                            class: 'Search by class name...'
                        },
                        search_not_found: {
                            no_match_found: 'No matches found — try a different keyword!'
                        }
                    }
                }
            },
            ar: {
                translation: {
                    courses: {
                        add_more_exams: {
                            header: "اختر الخاص بك",
                            course_options: {
                                popular: "شائع",
                                all: "الجميع",
                                category: "فئة"
                            },
                            select_button: {
                                before_selection: "ابدأ",
                                after_selection: "ابدأ بالتحضير",
                                select: 'اختر'
                            }
                        },
                        course_or_exam_keyword: {
                            course: 'دورة',
                            Course: 'دورة',
                            courses: 'الدورات',
                            Courses: 'الدورات',
                            exam: 'امتحان',
                            Exam: 'امتحان',
                            exams: 'الامتحانات',
                            Exams: 'الامتحانات',
                            'an exam': 'امتحان',
                            'an Exam': 'امتحان',
                            'a course': 'دورة',
                            'a Course': 'دورة'
                        },
                        coi: {
                            header: ' الدورة المهتم فيها ',
                            add_more_exam_button: 'أضف المزيد'
                        },
                        stats: {
                            live: 'دروس مباشرة',
                            video: 'دورات مسجلة',
                            elib: 'المكتبة الإلكترونية',
                            quiz: 'مسابقات',
                            tests: 'الاختبارات',
                            available: 'متاح',
                            student: 'طلاب'
                        },
                        live_class: {
                            title: "دورات مباشرة",
                            sub_title: "تعلم وتخلص من الشكوك من خلال دروس تفاعلية مباشرة",
                            classes: "فصول",
                            class: "فصل",
                            free_demo: "نسخة تجريبية مجانية ",
                            available_in: "متوفر في",
                            batch: "حزمة",
                            to: "ل",
                            off: "ايقاف",
                            description: "وصف",
                            language: "لغة",
                            buy_now: "اشتري الآن",
                            upcoming_classes: "الفصول القادمة",
                            past_classes: "الفصول الماضية",
                            group_by_subject: "المجموعة حسب الموضوع",
                            no_upcoming_class: "لا توجد فصول قادمة",
                            no_past_class: "لا توجد فصول سابقة",
                            live: "مباشر",
                            by: "بواسطة",
                            attendee: "الحضور",
                            join: "انضمام",
                            duration: "المدة",
                            free_class: "دروس مباشرة مجانية",
                            sub: "المواد",
                            lecture: "محاضرات",
                            starts_on: "يبدأ يوم",
                            started_at: "بدأت في",
                            video_is_processing_text: "جاري معالجة الفيديو...",
                            upcoming_live_class_heading: "الفصول الدراسية المباشرة القادمة",
                            today: 'اليوم',
                            tomorrow: 'غداً'
                        },
                        video_course: {
                            title: 'دورات مسجلة ',
                            sub_title: 'تعلم وراجع وأزل الشكوك من خلال الدورات المسجلة ',
                            video: "فيديو",
                            videos: "فيديوهات",
                            validity: "صلاحية",
                            validity_unlimited: "غير محدود",
                            valid_till: "صالح حتى",
                            days: "أيام",
                            day: "يوم",
                            modules_completed: "اكتملت الوحدات",
                            completed: "مكتمل"
                        },
                        elibrary: {
                            title: "المكتبة الإلكترونية",
                            sub_title: "كتب الكترونية للتعليم الرقمي أثناء التنقل",
                            pdfs: "بي دي إف",
                            pdf: "بي دي إف",
                            ebook: "كتاب الكتروني"
                        },
                        testseries: {
                            title: "سلسلة الاختبارات",
                            sub_title_part_1: "التحضير الكامل وفقا لآخر نموذج",
                            sub_title_part_2: "نمط/نموذج",
                            tests: "الاختبارات",
                            test: "اختبار",
                            completed: "مكتمل",
                            start_btn_txt: "ابدأ",
                            start_resume_txt: "سيرة ذاتية"
                        },
                        common_btn_txt: {
                            view_course: "عرض الدورة",
                            view_all: "عرض الكل",
                            start_btn: "ابدأ",
                            resume_btn: "سيرة ذاتية",
                            result_btn: "نتيجة",
                            view: "عرض"
                        },
                        dn_ca: {
                            title: "ابق على اطلاع بهذه الميزات"
                        },
                        current_affairs: {
                            title: "الشؤون الجارية",
                            sub_title: "آخر الأحداث التي تحدث في البلاد",
                        },
                        daily_news: {
                            title: "الأخبار اليومية"
                        },
                        quizzes: {
                            title: "أحدث المسابقات",
                            sub_title: "قم بتقييم نفسك بسرعة من خلال اختبار جديد يوميًا",
                            questions: "الأسئلة",
                            marks: "الدرجات",
                            mins: "دقائق",
                        },
                        articles: {
                            about: 'عن',
                            details: 'تفاصيل'
                        },
                        bottom_nav: {
                            dashboard: 'لوحة التحكم',
                            live: "مباشر",
                            videos: "فيديوهات",
                            elib: "المكتبة الإلكترونية",
                            tests: "الاختبارات"
                        },
                        sidebar: {
                            login: "تسجيل الدخول",
                            signup: "اشتراك",
                            my_account: "حسابي",
                            live_class_admin: "مسؤول الدروس المباشرة",
                            admin_panel: "لوحة الإدارة",
                            my_downloads: "التنزيلات الخاصة بي",
                            attempted_tests_and_quizzes: "الاختبارات والمسابقات التي تمت المحاولة فيها",
                            scheduled_tests: "الاختبارات المجدولة",
                            calendar: "تقويم",
                            my_packages: "الباقات الخاصة بي",
                            link_purchase: "رابط الشراء",
                            live_class: "درس مباشر",
                            share_app: "مشاركة التطبيق",
                            rate_us: "قيمنا على متجر التطبيقات",
                            contact_us: "اتصل بنا",
                            settings: "إعدادات",
                            logout: "تسجيل الخروج",
                            allow_notifications: "السماح بالإشعارات",
                            my_performance: "أدائي",
                            course_calendar: "تقويم الدورة",
                            exam_calendar: "تقويم الامتحان",
                            call: "اتصال",
                            message: "رسالة",
                            email: "بريد الكتروني",
                            delete_account: "حذف الحساب",
                            share_app_msg_privilege_client: "هل أنت مستعد لبدء رحلتك التعليمية؟ قم بتثبيت تطبيق {{app_name}} الآن وافتح مجموعة متنوعة من موارد التعلم، مع إمكانية الوصول السلس إلى سلسلة اختبارات {{app_name}}، وأوراق السنوات السابقة، ودورات الفيديو، والكتب الإلكترونية، والمقابلات التجريبية، والاختبارات اليومية، والشؤون الجارية اليومية، مما يجعل التعلم ممتعًا وفعالًا",
                            share_app_msg_whitelabel_client: "هل أنت مستعد للانغماس في عالم التعلم؟ اغتنم الفرصة وقم بتثبيت تطبيق {{app_name}} اليوم، لتتمكن من الوصول إلى مجموعة متنوعة من موارد التعلم بسهولة تامة، مما يضمن أن رحلة التعلم الخاصة بك ليست ممتعة فحسب، بل فعالة للغاية أيضًا.",
                            language: "لغة",
                            current_lang: "اللغة الحالية هي",
                            refer_and_get_rewarded: "أحيل واحصل على المكافأة",
                            activation_key: "مفتاح التنشيط",
                            logout_confirmation_text: 'هل تريد حقًا تسجيل الخروج؟',
                            not_confirm: 'لا',
                        },
                        highlights_and_description: {
                            about_course: "حول الدورة",
                            show_less: "عرض أقل",
                            show_more: "عرض المزيد"
                        },
                        search_exam: {
                            start_search: "ابدأ بالبحث لنفسك",
                            exam_not_found_part1: "أُووبس! خطأ",
                            exam_not_found_part2: "الاسم، يرجى المحاولة مرة أخرى",
                            search: "ابحث",
                            start_preparing: "ابدأ بالتحضير ل"
                        },
                        cart_page: {
                            confirm_purchase: "تأكيد الشراء",
                            loader_texts: {
                                gather_product_details: "جمع تفاصيل المنتج للشراء",
                                initiate_purchase: "الشروع في الشراء",
                                server_validation: "تم الدفع. التحقق من صحته على الخادم.",
                                validation_successful: "تم التحقق من صحتها بنجاح على الخادم.",
                                finish_or_cancel_trans: "انتظر حتى تنتهي المعاملة أو قم بإلغاء المعاملة",
                                cancel_trans: "تم الإلغاء",
                                finalising_trans: "وضع اللمسات النهائية"
                            },
                            continue_option: "اختر خيارًا للمتابعة",
                            confirmation_msg: "يرجى تأكيد ما إذا كنت تريد تسجيل الدخول أو المتابعة كضيف لإكمال عملية الشراء.",
                            recommended: "موصى به",
                            login_purchase: "الشراء بعد تسجيل الدخول",
                            guest_purchase: "الشراء كضيف",
                            login_purchases_info: [
                                "قم بتأمين مشترياتك واستعادة الوصول إليها في أي وقت، حتى بعد إعادة التثبيت.",
                                "إدارة المحتوى الخاص بك والوصول إليه بسهولة من أي جهاز.",
                                "احصل على دعم قوي لحل مشكلات مثل عمليات الشراء غير المقصودة أو المحتوى الذي لا يمكن الوصول إليه."
                            ],
                            guest_purchase_info: [
                                "الوصول إلى المحتوى الذي تم شراؤه على هذا الجهاز فقط.",
                                "سيتم فقدان المحتوى الذي تم شراؤه إذا تم حذف التطبيق.",
                                "لتوسيع نطاق الوصول إلى الأجهزة الأخرى في المستقبل، قم أولاً بالتسجيل على نفس الجهاز وربط عملية الشراء بحسابك."
                            ]
                        },
                        time: {
                            hr: 'ساعة',
                            hrs: 'ساعات',
                            min: 'دقيقة',
                            mins: 'دقائق',
                            sec: 'ثانية',
                            secs: 'ثواني',
                            am: "صباحا",
                            pm: "مساءً"
                        },
                        langauge_selector: {
                            text_1: "الرجاء تحديد اللغة الافتراضية"
                        },
                        slider: {
                            start_learning: "ابدأ التعلم"
                        },
                        search_placeholder: {
                            course: 'البحث حسب اسم الدورة...',
                            folder: 'البحث حسب اسم المجلد...',
                            subject: 'البحث حسب اسم الموضوع...',
                            video: 'البحث حسب اسم الفيديو...',
                            ebook: 'البحث حسب اسم الكتاب الإلكتروني...',
                            class: 'البحث حسب اسم الفصل...'
                        },
                        search_not_found: {
                            no_match_found: 'لم يتم العثور على أي تطابقات - جرب كلمة رئيسية أخرى!'
                        }
                    }
                }
            },
            hi: {
                translation: {
                    courses: {
                        add_more_exams: {
                            header: "अपना चुनें",
                            course_options: {
                                popular: "लोकप्रिय",
                                all: "सभी",
                                category: "श्रेणी"
                            },
                            select_button: {
                                before_selection: "शुरू करें",
                                after_selection: "तैयारी शुरू करें",
                                select: 'चुनें'
                            }
                        },
                        course_or_exam_keyword: {
                            course: 'कोर्स',
                            Course: 'कोर्स',
                            courses: 'कोर्स',
                            Courses: 'कोर्स',
                            exam: 'परीक्षा',
                            Exam: 'परीक्षा',
                            exams: 'परीक्षाएँ',
                            Exams: 'परीक्षाएँ',
                            'an exam': 'एक परीक्षा',
                            'an Exam': 'एक परीक्षा',
                            'a course': 'एक कोर्स',
                            'a Course': 'एक कोर्स'
                        },
                        coi: {
                            header: 'रुचि का कोर्स',
                            add_more_exam_button: 'और जोड़ें'
                        },
                        stats: {
                            live: 'लाइव कक्षाएँ',
                            video: 'वीडियो कोर्स',
                            elib: 'ई-लाइब्रेरी',
                            quiz: 'प्रश्नोत्तरी',
                            tests: 'टेस्ट',
                            available: 'उपलब्ध',
                            student: 'छात्र'
                        },
                        live_class: {
                            title: "लाइव कोर्स",
                            sub_title: "इंटरैक्टिव लाइव कक्षाओं के साथ सीखें और संदेह दूर करें",
                            classes: "कक्षाएँ",
                            class: "कक्षा",
                            free_demo: "मुफ्त डेमो",
                            available_in: "उपलब्ध है",
                            batch: "बैच",
                            to: "से",
                            off: "बंद",
                            description: "विवरण",
                            language: "भाषा",
                            buy_now: "अभी खरीदें",
                            upcoming_classes: "आगामी कक्षाएँ",
                            past_classes: "पिछली कक्षाएँ",
                            group_by_subject: "विषय के आधार पर समूह",
                            no_upcoming_class: "कोई आगामी कक्षा नहीं",
                            no_past_class: "कोई पिछली कक्षा नहीं",
                            live: "लाइव",
                            by: "द्वारा",
                            attendee: "उपस्थित",
                            join: "जुड़ें",
                            duration: "अवधि",
                            free_class: "मुफ्त लाइव कक्षाएँ",
                            sub: "विषय",
                            lecture: "व्याख्यान",
                            starts_on: "शुरू होता है",
                            started_at: "शुरू हुआ",
                            video_is_processing_text: "वीडियो प्रोसेसिंग में है...",
                            upcoming_live_class_heading: "आगामी लाइव कक्षाएँ",
                            today: 'आज',
                            tomorrow: 'कल'
                        },
                        video_course: {
                            title: 'वीडियो कोर्स',
                            sub_title: 'वीडियो पाठों के साथ सीखें, संशोधन करें और संदेह दूर करें',
                            video: "वीडियो",
                            videos: "वीडियोज़",
                            validity: "वैधता",
                            validity_unlimited: "असीमित",
                            valid_till: "तक वैध",
                            days: "दिन",
                            day: "दिन",
                            modules_completed: "मॉड्यूल पूर्ण",
                            completed: "पूर्ण"
                        },
                        elibrary: {
                            title: "ई-लाइब्रेरी",
                            sub_title: "चलते-फिरते डिजिटल शिक्षा के लिए डिजिटल किताबें",
                            pdfs: "पीडीएफ",
                            pdf: "पीडीएफ",
                            ebook: "ई-बुक"
                        },
                        testseries: {
                            title: "टेस्ट सीरीज़",
                            sub_title_part_1: "नवीनतम पैटर्न के अनुसार पूर्ण तैयारी",
                            sub_title_part_2: "पैटर्न",
                            tests: "टेस्ट",
                            test: "टेस्ट",
                            completed: "पूर्ण",
                            start_btn_txt: "शुरू करें",
                            start_resume_txt: "पुनः शुरू करें"
                        },
                        common_btn_txt: {
                            view_course: "कोर्स देखें",
                            view_all: "सभी देखें",
                            start_btn: "शुरू करें",
                            resume_btn: "पुनः शुरू करें",
                            result_btn: "परिणाम",
                            view: "देखें"
                        },
                        dn_ca: {
                            title: "इन सुविधाओं के साथ अपडेट रहें"
                        },
                        current_affairs: {
                            title: "करंट अफेयर्स",
                            sub_title: "देश में हो रही नवीनतम घटनाएँ",
                        },
                        daily_news: {
                            title: "दैनिक समाचार"
                        },
                        quizzes: {
                            title: "नवीनतम प्रश्नोत्तरी",
                            sub_title: "रोज़ाना एक नए प्रश्नोत्तरी के साथ जल्दी से स्वयं का आकलन करें",
                            questions: "प्रश्न",
                            marks: "अंक",
                            mins: "मिनट",
                        },
                        articles: {
                            about: 'के बारे में',
                            details: 'विवरण'
                        },
                        bottom_nav: {
                            dashboard: 'डैशबोर्ड',
                            live: "लाइव",
                            videos: "वीडियोज़",
                            elib: "ई-लाइब्रेरी",
                            tests: "टेस्ट"
                        },
                        sidebar: {
                            login: "लॉग इन",
                            signup: "साइन अप",
                            my_account: "मेरा खाता",
                            live_class_admin: "लाइव क्लास एडमिन",
                            admin_panel: "एडमिन पैनल",
                            my_downloads: "मेरे डाउनलोड",
                            attempted_tests_and_quizzes: "प्रयास किए गए टेस्ट और प्रश्नोत्तरी",
                            scheduled_tests: "निर्धारित टेस्ट",
                            calendar: "कैलेंडर",
                            my_packages: "मेरे पैकेज",
                            link_purchase: "लिंक खरीद",
                            live_class: "लाइव क्लास",
                            share_app: "ऐप शेयर करें",
                            rate_us: "ऐप स्टोर पर हमें रेट करें",
                            contact_us: "संपर्क करें",
                            settings: "सेटिंग्स",
                            logout: "लॉगआउट",
                            allow_notifications: "सूचनाएँ अनुमति दें",
                            my_performance: "मेरा प्रदर्शन",
                            course_calendar: "कोर्स कैलेंडर",
                            exam_calendar: "परीक्षा कैलेंडर",
                            call: "कॉल",
                            message: "संदेश",
                            email: "ईमेल",
                            delete_account: "खाता हटाएँ",
                            share_app_msg_privilege_client: "क्या आप अपनी शैक्षिक यात्रा शुरू करने के लिए तैयार हैं? {{app_name}} ऐप अभी इंस्टॉल करें और विभिन्न शिक्षण संसाधनों तक निर्बाध पहुंच प्राप्त करें, जिसमें {{app_name}} टेस्ट सीरीज़, पिछले वर्ष के पेपर, वीडियो कोर्स, ई-बुक्स, मॉक इंटरव्यू, दैनिक क्विज़, और दैनिक करंट अफेयर्स शामिल हैं, जो सीखने को आनंददायक और प्रभावी बनाते हैं।",
                            share_app_msg_whitelabel_client: "क्या आप सीखने की दुनिया में डूबने के लिए तैयार हैं? अवसर को अपनाएँ और {{app_name}} ऐप आज ही इंस्टॉल करें, विभिन्न शिक्षण संसाधनों तक आसानी से पहुंच प्राप्त करें, जो आपकी सीखने की यात्रा को न केवल आनंददायक बल्कि अत्यधिक प्रभावी भी बनाए।",
                            language: "भाषा",
                            current_lang: "वर्तमान भाषा है",
                            refer_and_get_rewarded: "रेफर करें और पुरस्कार प्राप्त करें",
                            activation_key: "सक्रियण कुंजी",
                            logout_confirmation_text: 'क्या आप वाकई लॉगआउट करना चाहते हैं?',
                            not_confirm: 'नहीं'
                        },
                        highlights_and_description: {
                            about_course: "कोर्स के बारे में",
                            show_less: "कम दिखाएँ",
                            show_more: "अधिक दिखाएँ"
                        },
                        search_exam: {
                            start_search: "खोज शुरू करें",
                            exam_not_found_part1: "उफ़! गलत",
                            exam_not_found_part2: "नाम, कृपया फिर से कोशिश करें",
                            search: "खोजें",
                            start_preparing: "के लिए तैयारी शुरू करें"
                        },
                        cart_page: {
                            confirm_purchase: "खरीद की पुष्टि करें",
                            loader_texts: {
                                gather_product_details: "खरीद के लिए उत्पाद विवरण एकत्र करना",
                                initiate_purchase: "खरीद शुरू करना",
                                server_validation: "भुगतान प्राप्त हुआ। सर्वर पर सत्यापन।",
                                validation_successful: "सर्वर पर सफलतापूर्वक सत्यापित।",
                                finish_or_cancel_trans: "लेनदेन पूरा होने तक प्रतीक्षा करें या लेनदेन रद्द करें",
                                cancel_trans: "रद्द किया गया",
                                finalising_trans: "अंतिम रूप देना"
                            },
                            continue_option: "जारी रखने के लिए एक विकल्प चुनें",
                            confirmation_msg: "कृपया पुष्टि करें कि आप खरीद पूरी करने के लिए लॉग इन करना चाहते हैं या अतिथि के रूप में आगे बढ़ना चाहते हैं।",
                            recommended: "अनुशंसित",
                            login_purchase: "लॉग इन के बाद खरीद",
                            guest_purchase: "अतिथि के रूप में खरीद",
                            login_purchases_info: [
                                "अपनी खरीदारी को सुरक्षित करें और पुनः स्थापना के बाद भी कभी भी पहुंच बहाल करें।",
                                "किसी भी डिवाइस से अपनी सामग्री को आसानी से प्रबंधित करें और उस तक पहुंचें।",
                                "आकस्मिक खरीद या पहुंच योग्य सामग्री जैसी समस्याओं को हल करने के लिए मजबूत समर्थन प्राप्त करें।"
                            ],
                            guest_purchase_info: [
                                "केवल इस डिवाइस पर खरीदी गई सामग्री तक पहुंचें।",
                                "ऐप हटाए जाने पर खरीदी गई सामग्री खो जाएगी।",
                                "भविष्य में अन्य डिवाइसों तक पहुंच विस्तार करने के लिए, पहले उसी डिवाइस पर पंजीकरण करें और खरीद को अपने खाते से लिंक करें।"
                            ]
                        },
                        time: {
                            hr: 'घंटा',
                            hrs: 'घंटे',
                            min: 'मिनट',
                            mins: 'मिनट',
                            sec: 'सेकंड',
                            secs: 'सेकंड',
                            am: "सुबह",
                            pm: "शाम"
                        },
                        langauge_selector: {
                            text_1: "कृपया डिफ़ॉल्ट भाषा चुनें"
                        },
                        slider: {
                            start_learning: "सीखना शुरू करें"
                        },
                        search_placeholder: {
                            course: 'कोर्स के नाम से खोजें...',
                            folder: 'फ़ोल्डर के नाम से खोजें...',
                            subject: 'विषय के नाम से खोजें...',
                            video: 'वीडियो के नाम से खोजें...',
                            ebook: 'ई-बुक के नाम से खोजें...',
                            class: 'कक्षा के नाम से खोजें...'
                        },
                        search_not_found: {
                            no_match_found: 'कोई परिणाम नहीं मिला — कृपया कोई और कीवर्ड डालें।'
                        }
                    }
                }
            },
            es: {
                translation: {
                    courses: {
                        add_more_exams: {
                            header: "Elige tu",
                            course_options: {
                                popular: "Popular",
                                all: "Todos",
                                category: "Categoría"
                            },
                            select_button: {
                                before_selection: "Comenzar",
                                after_selection: "Comenzar a preparar",
                                select: 'Seleccionar'
                            }
                        },
                        course_or_exam_keyword: {
                            course: 'curso',
                            Course: 'Curso',
                            courses: 'cursos',
                            Courses: 'Cursos',
                            exam: 'examen',
                            Exam: 'Examen',
                            exams: 'exámenes',
                            Exams: 'Exámenes',
                            'an exam': 'un examen',
                            'an Exam': 'un Examen',
                            'a course': 'un curso',
                            'a Course': 'un Curso'
                        },
                        coi: {
                            header: 'Curso de interés',
                            add_more_exam_button: 'Agregar más'
                        },
                        stats: {
                            live: 'Clases en vivo',
                            video: 'Cursos en video',
                            elib: 'Biblioteca electrónica',
                            quiz: 'Cuestionarios',
                            tests: 'Pruebas',
                            available: 'Disponible',
                            student: 'Estudiantes'
                        },
                        live_class: {
                            title: "CURSOS EN VIVO",
                            sub_title: "Aprende y resuelve dudas con clases en vivo interactivas",
                            classes: "Clases",
                            class: "Clase",
                            free_demo: "Demostración gratuita",
                            available_in: "Disponible en",
                            batch: "Lote",
                            to: "a",
                            off: "APAGADO",
                            description: "Descripción",
                            language: "Idioma",
                            buy_now: "COMPRAR AHORA",
                            upcoming_classes: "Clases próximas",
                            past_classes: "Clases pasadas",
                            group_by_subject: "Agrupar por asignatura",
                            no_upcoming_class: "No hay clases próximas",
                            no_past_class: "No hay clases pasadas",
                            live: "EN VIVO",
                            by: "Por",
                            attendee: "Asistente",
                            join: "Unirse",
                            duration: "Duración",
                            free_class: "Clases en vivo gratuitas",
                            sub: "Asignaturas",
                            lecture: "Conferencias",
                            starts_on: "Comienza el",
                            started_at: "Comenzó en",
                            video_is_processing_text: "El video está procesando...",
                            upcoming_live_class_heading: "PRÓXIMAS CLASES EN VIVO",
                            today: 'Hoy',
                            tomorrow: 'Mañana'
                        },
                        video_course: {
                            title: 'CURSOS EN VIDEO',
                            sub_title: 'Aprende, revisa y resuelve dudas con lecciones en video',
                            video: "Video",
                            videos: "Vídeos",
                            validity: "Validez",
                            validity_unlimited: "Ilimitado",
                            valid_till: "Válido hasta",
                            days: "Días",
                            day: "Día",
                            modules_completed: "Módulos completados",
                            completed: "Completado"
                        },
                        elibrary: {
                            title: "BIBLIOTECA ELECTRÓNICA",
                            sub_title: "Libros digitales para una educación digital sobre la marcha",
                            pdfs: "PDFs",
                            pdf: "PDF",
                            ebook: "Libro electrónico"
                        },
                        testseries: {
                            title: "SERIES DE PRUEBAS",
                            sub_title_part_1: "Preparación completa según el último",
                            sub_title_part_2: "patrón",
                            tests: "Pruebas",
                            test: "Prueba",
                            completed: "Completado",
                            start_btn_txt: "Comenzar",
                            start_resume_txt: "Reanudar"
                        },
                        common_btn_txt: {
                            view_course: "Ver curso",
                            view_all: "Ver todos",
                            start_btn: "Comenzar",
                            resume_btn: "Reanudar",
                            result_btn: "Resultado",
                            view: "Ver"
                        },
                        dn_ca: {
                            title: "MANTENTE ACTUALIZADO CON ESTAS CARACTERÍSTICAS"
                        },
                        current_affairs: {
                            title: "ASUNTOS ACTUALES",
                            sub_title: "Últimos eventos que ocurren en el país",
                        },
                        daily_news: {
                            title: "NOTICIAS DIARIAS"
                        },
                        quizzes: {
                            title: "CUESTIONARIOS MÁS RECIENTES",
                            sub_title: "Evalúa rápidamente con un nuevo cuestionario diario",
                            questions: "Preguntas",
                            marks: "Puntos",
                            mins: "Minutos",
                        },
                        articles: {
                            about: 'ACERCA DE',
                            details: 'Detalles'
                        },
                        bottom_nav: {
                            dashboard: 'Tablero',
                            live: "En vivo",
                            videos: "Videos",
                            elib: "Biblioteca electrónica",
                            tests: "Pruebas"
                        },
                        sidebar: {
                            login: "Iniciar sesión",
                            signup: "Registrarse",
                            my_account: "Mi cuenta",
                            live_class_admin: "Administrador de clases en vivo",
                            admin_panel: "Panel de administración",
                            my_downloads: "Mis descargas",
                            attempted_tests_and_quizzes: "Pruebas y cuestionarios intentados",
                            scheduled_tests: "Pruebas programadas",
                            calendar: "Calendario",
                            my_packages: "Mis paquetes",
                            link_purchase: "Enlace de compra",
                            live_class: "Clase en vivo",
                            share_app: "Compartir aplicación",
                            rate_us: "Califícanos en la tienda de aplicaciones",
                            contact_us: "Contáctanos",
                            settings: "Configuraciones",
                            logout: "Cerrar sesión",
                            allow_notifications: "Permitir notificaciones",
                            my_performance: "Mi rendimiento",
                            course_calendar: "Calendario de cursos",
                            exam_calendar: "Calendario de exámenes",
                            call: "Llamar",
                            message: "Mensaje",
                            email: "Correo electrónico",
                            delete_account: "Eliminar cuenta",
                            share_app_msg_privilege_client: "¿Listo para comenzar tu viaje educativo? Instala la aplicación {{app_name}} ahora y desbloquea una amplia gama de recursos de aprendizaje, con acceso sin problemas a la serie de pruebas {{app_name}}, exámenes de años anteriores, cursos en video, libros electrónicos, entrevistas simuladas, cuestionarios diarios y asuntos actuales diarios, haciendo que el aprendizaje sea agradable y efectivo.",
                            share_app_msg_whitelabel_client: "¿Estás preparado para sumergirte en el mundo del aprendizaje? Aprovecha la oportunidad e instala la aplicación {{app_name}} hoy, obteniendo acceso a una amplia gama de recursos de aprendizaje con facilidad, garantizando que tu viaje de aprendizaje no solo sea agradable sino también altamente efectivo.",
                            language: "Idioma",
                            current_lang: "El idioma actual es",
                            refer_and_get_rewarded: "Refiere y obtén recompensas",
                            activation_key: "Clave de activación",
                            logout_confirmation_text: '¿Realmente quieres cerrar sesión?',
                            not_confirm: 'No'
                        },
                        highlights_and_description: {
                            about_course: "Acerca del curso",
                            show_less: "Mostrar menos",
                            show_more: "Mostrar más"
                        },
                        search_exam: {
                            start_search: "Comienza a buscar tu",
                            exam_not_found_part1: "¡Ups! Nombre",
                            exam_not_found_part2: "incorrecto, intenta de nuevo",
                            search: "Buscar",
                            start_preparing: "Comienza a preparar para"
                        },
                        cart_page: {
                            confirm_purchase: "Confirmar compra",
                            loader_texts: {
                                gather_product_details: "Recopilando detalles del producto para la compra",
                                initiate_purchase: "Iniciando compra",
                                server_validation: "Pago capturado. Validando en el servidor.",
                                validation_successful: "Validado exitosamente en el servidor.",
                                finish_or_cancel_trans: "Espera a que la transacción finalice o cancela la transacción",
                                cancel_trans: "Cancelado",
                                finalising_trans: "Finalizando"
                            },
                            continue_option: "Elige una opción para continuar",
                            confirmation_msg: "Por favor, confirma si deseas iniciar sesión o continuar como invitado para completar tu compra.",
                            recommended: "Recomendado",
                            login_purchase: "Comprar después de iniciar sesión",
                            guest_purchase: "Comprar como invitado",
                            login_purchases_info: [
                                "Asegura tus compras y restaura el acceso en cualquier momento, incluso después de reinstalar.",
                                "Administra y accede a tu contenido fácilmente desde cualquier dispositivo.",
                                "Obtén soporte robusto para resolver problemas como compras accidentales o contenido inaccesible."
                            ],
                            guest_purchase_info: [
                                "Accede al contenido comprado solo en este dispositivo.",
                                "El contenido comprado se perderá si se elimina la aplicación.",
                                "Para extender el acceso a otros dispositivos en el futuro, primero regístrate en el mismo dispositivo y vincula la compra con tu cuenta."
                            ]
                        },
                        time: {
                            hr: 'hora',
                            hrs: 'horas',
                            min: 'min',
                            mins: 'mins',
                            sec: 'seg',
                            secs: 'segs',
                            am: "AM",
                            pm: "PM"
                        },
                        langauge_selector: {
                            text_1: "Por favor, selecciona el idioma predeterminado"
                        },
                        slider: {
                            start_learning: "COMENZAR A APRENDER"
                        },
                        search_placeholder: {
                            course: 'Buscar por nombre del curso...',
                            folder: 'Buscar por nombre de la carpeta...',
                            subject: 'Buscar por nombre de la asignatura...',
                            video: 'Buscar por nombre del video...',
                            ebook: 'Buscar por nombre del libro electrónico...',
                            class: 'Buscar por nombre de la clase...'
                        },
                        search_not_found: {
                            no_match_found: 'No se encontraron coincidencias — ¡prueba con una palabra clave diferente!'
                        }
                    }
                }
            }
        }
    })

export default i18n;