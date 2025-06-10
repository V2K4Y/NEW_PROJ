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
                            video_is_processing_text: "Video is Processing..."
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
                            activation_key: "Activation Key"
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
                            video_is_processing_text: "جاري معالجة الفيديو..."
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
                            activation_key: "مفتاح التنشيط"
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
            }
        }
    })

export default i18n;