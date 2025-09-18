import argparse
import os
import traceback

import tornado.ioloop
import tornado.web

import handlers
import settings
import signal
import asyncio

_original_execute = tornado.web.RequestHandler._execute


class Application(tornado.web.Application):
    def __init__(self, config, port):
        routes = [
            (r"/", handlers.common.HomePage),
            (r"/login", handlers.common.Login),
            (r"/daily_news", handlers.common.DailyNews),
            (r"/current_affairs", handlers.common.CurrentAffairs),
            (r"/current_affair/\d+", handlers.common.CurrentAffairSingle),
            (r"/signup", handlers.common.Signup),
            (r"/logout", handlers.common.Logout),
            # Below 3 routes have been updated to support all characters except whitespace because its not in our control and the client can rename it with any unicode character.
            (r"/exams/([\S]+)/(\d+)", handlers.common.ECatalog_L0Single),
            (r"/ecatalog/(\d+)/[\S]+", handlers.common.ECatalog_L1Single),
            (r"/tests/(\d+)/[\S]+", handlers.common.ECatalog_L2Single),
            (r"/exams", handlers.common.ECatalog_L0_Page),
            #############################################################
            (r"/succeed-in/[0-9a-zA-Z-]+", handlers.common.CampaignLandingPage),
            (r"/newb2c", handlers.common.CampaignNewLandingPage),
            (r"/exam-info/([0-9a-zA-Z-_]+)", handlers.common.ExamArticle),
            (r"/testapp/(\d+)", handlers.common.TestApp),
            (r"/quizapp/(\d+)", handlers.common.QuizApp),
            (r"/my_tests", handlers.common.MyTests),
            (r"/edit_profile", handlers.common.EditProfile),
            (r"/my_profile", handlers.common.MyProfile),
            (r"/my_report/\d+/(\d+)", handlers.common.MyReport),
            (r"/my_report/pdf/(\d+)", handlers.common.MyReportPDF),
            (r"/quiz_report/(\d+)", handlers.common.QuizReport),
            (r"/cart/exam_package/(\d+)", handlers.common.PackageDetails),
            (r"/exams/recruitment_test_status", handlers.common.RecruitmentTestStatus),
            (r"/exams/restrict_test_report_access", handlers.common.RestrictTestReportAccess),
            (r"/instant_offers/mega-pack", handlers.common.AllOffers),
            (r"/live_classes", handlers.common.LiveClasses),
            (r"/about_us", handlers.common.AboutUs),
            (r"/contact_us", handlers.common.ContactUs),
            (r"/privacy_policy", handlers.common.PrivacyPolicyPage),
            (r"/terms_and_conditions", handlers.common.TermsAndConditionsPage),
            (r"/disclaimer", handlers.common.DisclaimerPage),
            (r"/refund_policy", handlers.common.RefundPolicyPage),
            (r"/exam_calendar", handlers.common.ExamCalendar),
            # Route for whitelabel landing page
            (r"/whitelabel_enquiry", handlers.common.WhitelabelEnquiryLandingPage),
            (r"/test-series-solution-for-coaching-classes", handlers.common.WhitelabelEnquiryNewLandingPage),
            # Route for promotional landing page
            (r"/free-tests", handlers.common.PromotionalLandingPage),
            # route for agent dashboard
            (r"/agent_dashboard", handlers.common.AgentDashboard),
            (r"/book_query", handlers.common.BookQueryLandingPage),
            (r"/institute", handlers.common.Institute),

            ##################
            # API : Ecatalog
            (r"/api/v1/ecatalog/L0", handlers.api.EC_L0),
            (r"/api/v1/ecatalog/L1/(\d+)", handlers.api.EC_L1),
            (r"/api/v1/ecatalog/L2/(\d+)", handlers.api.EC_L2),
            (r"/api/v(\d)/ecatalog/L3/(\d+)", handlers.api.EC_L3),
            (r"/api/v(\d)/ecatalog/L4/(\d+)/(\d+)", handlers.api.EC_L4),
            (r"/api/v1/ecatalog/L2_L5/(\d+)", handlers.api.EC_L2_L5),
            (r"/api/v(\d)/ecatalog/unlock/(\d+)", handlers.api.EC_UnlockAjax),
            (r"/api/v1/ecatalog/examajaxsearch", handlers.api.ExamNameAjaxSearch),
            # API : Offers
            (r"/api/v(\d)/offers", handlers.api.Offers),
            # API: Testapp
            (r"/api/v(\d)/testapp/testget/(\d+)", handlers.api.TestLoad),
            (r"/api/v1/testapp/teststart", handlers.api.TestStart),
            (r"/api/v(\d)/testapp/testsubmit", handlers.api.TestEvaluation),
            (r"/api/v1/testapp/questionerrorreport", handlers.api.QuestionErrorReport),
            (r"/api/v1/testapp/testreport/(\d+)", handlers.api.TestReport),
            (r"/api/v1/testapp/testreport/question_quality_check", handlers.api.SubmitQuestionQualityCheckData),
            (r"/api/v1/mytests/test_report_data_for_pdf", handlers.api.TestReportDataForPdf),
            # API: Quizapp
            (r"/api/v1/quizapp/quizget/(\d+)", handlers.api.QuizLoad),
            (r"/api/v1/quizapp/quizsubmit", handlers.api.QuizEvaluate),
            (r"/api/v1/quizapp/quizreport/(\d+)", handlers.api.QuizReport),
            (r"/api/v1/quizapp/get_test_id_sec_id_of_question_in_quiz", handlers.api.GetTestIdSecIdOfQuestionInQuiz),
            # API: Profile Edit
            (r"/api/v1/profile/profileupdate", handlers.api.ProfileUpdate),
            (r"/api/v1/profile/passwordupdate", handlers.api.PasswordUpdate),
            # API: Mytests page
            (r"/api/v1/mytests/attempted", handlers.api.MyTestsAttempted),
            (r"/api/v1/mytests/transaction_details", handlers.api.PackageInfoByTransaction),
            (r"/api/v(\d)/mytests/profilecard", handlers.api.MyTestsProfileCard),
            # API: Miscellaneous
            (r"/api/v1/get_parent_data", handlers.api.GetParentData),
            # User Profile
            (r"/api/v(\d)/userprofile", handlers.api.UserProfileHandler),
            (r"/api/v2/get_update_coi", handlers.api.GetUpdateCOI),
            # API: Whitelabel Landing Page
            (r"/api/v1/gen_freshdesk_ticket", handlers.api.GenFreshdeskTicket),
            # API: Test Report Page
            (r"/api/v(\d)/mytests/submitdata", handlers.api.TestReportSubmissionData),
            (r"/api/v1/mytests/submit_review_data", handlers.api.SubmitReviewData),
            # API: Login / Signup
            (r"/api/v1/auth/login", handlers.api.LoginHandler),
            (r"/api/v1/auth/forgotpasswordst1", handlers.api.ForgotPassword_ST1),
            (r"/api/v(\d)/auth/forgotpasswordst2", handlers.api.ForgotPassword_ST2),
            (r"/api/v(\d)/auth/signup/st1", handlers.api.Signup_ST1),
            (r"/api/v1/auth/signup/resendotp", handlers.api.Signup_ResendOTP),
            (r"/api/v1/auth/signup/st2", handlers.api.Signup_ST2),
            (r"/api/v1/auth/signup/getL1", handlers.api.Signup_GetL1),
            (r"/api/v(\d)/auth/loginsignup/fb/go/st1", handlers.api.LoginSignupGoogleFacebookTruecaller_ST1),
            (r"/api/v1/auth/loginsignup/fb/go/st2", handlers.api.LoginSignupGoogleFacebook_ST2),
            (r"/api/v1/auth/loginsignup/fb/go/st3", handlers.api.LoginSignupGoogleFacebook_ST3),
            (r"/api/v1/add_phone_no", handlers.api.UpdatePhoneWithWithoutVerifyOTP),
            (r"/api/v1/add_email", handlers.api.UpdateEmailWithVerifyOTP),
            (r"/api/v1/auth/otp_login_signup", handlers.api.LoginSignUpWithWithoutOTPHandler),
            (r"/api/v1/auth/crypt_cbc_login", handlers.api.CryptCBCLogin),
            # API: Cart
            (r"/api/v(\d)/cart/exam_package/(\d+)", handlers.api.PackageDetailsAjax),
            # API: Payment
            (r"/payment", handlers.api.PaymentHandler),
            (r"/payment/gateways/offline_mode", handlers.api.OfflineModePrePayment),
            (r"/payment_transition_nologin", handlers.api.PaymentTransitionNologin),
            (r"/payment/gateways/zero_amount_bypass", handlers.api.ZeroAmountPostPayment),
            (r"/payment/gateways/apple_inapp_postpayment", handlers.api.AppleInAppPostPayment),
            (r"/payment/gateways/payu", handlers.api.PayUMoneyPostPayment),
            (r"/payment/gateways/razor", handlers.api.RazorPayPostPayment),
            (r"/payment/gateways/googleInApp", handlers.api.GoogleInAppPostPayment),
            (r"/payment/gateways/paytm", handlers.api.PayTMPostPayment),
            (r"/payment/gateways/mobikwik", handlers.api.MobiKwikPostPayment),
            (r"/payment/gateways/paypal", handlers.api.PaypalPostPayment),
            (r"/payment/gateways/stripe", handlers.api.StripePostPayment),
            (r"/payment/gateways/edwaar", handlers.api.EdwaarPostPayment),
            (r"/payment/gateways/phonepe", handlers.api.PhonePePostPayment),
            (r"/payment/success", handlers.common.PaymentSuccess),
            (r"/payment/failure", handlers.common.PaymentFailure),
            (r"/payment/webhook/5c5294562b90a/([a-z_]+)", handlers.api.PaymentWebhook),
            # API: Coupon
            (r"/api/v(\d)/couponApplyAjax", handlers.api.CouponApplyAjax),
            (r"/api/v1/packageActivationCodeAjax", handlers.api.PackageActivationCodeAjax),
            # API: Feedback
            (r"/api/v1/userfeedback", handlers.api.TakeFeedBack_FromUsers),
            # API: Current Affairs
            (r"/api/v1/currentAffairs", handlers.api.CurrentAffairs),
            (r"/api/v1/currentNews", handlers.api.CurrentNews),
            ##################
            # Classroom Assistance
            (r"/api/v1/classroomAssistance", handlers.api.ClassroomAssistance),
            ##################
            # TODO: This was a wrong app route created in android. This has to be removed by 20th June (deadline given to AndroidTeam)
            (r"/api/v1/couponPackagesAjax", handlers.api.PackageActivationCodeAjax),
            # Social Signin Credentials
            (r"/api/v1/social_signin_credentials", handlers.api.SocialSigninCredentials),
            # Firebase Topic to Subscribe
            (r"/api/v1/firebase_topics_to_subscribe", handlers.api.FirebaseAppTopic),
            # Site Live Stats Handler
            (r"/api/v2/live_stats", handlers.api.LiveStatsHandler),
            # Generic handler
            (r"/api/v(\d)/generic_handler", handlers.api.GenericHandler),
            # Public API to fetch the student purchased package details
            (r"/api/v1/edugorilla_client_api", handlers.api.EdugorillaClientsAPI),
            # Zoom Webhook endpoint
            (r"/api/v1/zoom_webhook", handlers.api.ZoomWebhook),
            # iOS Asset Linking Endpoint
            (r"/\.well-known/apple-app-site-association", handlers.api.AssetLinksHandlerIOS),
            # Android Asset Linking Endpoint
            (r"/\.well-known/assetlinks\.json", handlers.api.AssetLinksHandlerAndroid),

            # robots file Endpoint
            (r"/robots", handlers.api.RobotsTxtFileHandler),
            ##########################################################################################
            ##################
            # WL Admin
            (r"/wl_admin", handlers.wl_admin.HomePage),
            (r"/wl_admin/support", handlers.wl_admin.Support),
            (r"/wl_admin/live_classes", handlers.wl_admin.LiveClasses),
            (r"/wl_admin/erp", handlers.wl_admin.ERP),
            (r"/wl_admin/content/import_from_edugorilla", handlers.wl_admin.ImportFromEduGorilla),
            (r"/wl_admin/content/import_from_doc", handlers.wl_admin.ImportFromDoc),
            (r"/wl_admin/content/unsubscribe", handlers.wl_admin.ContentUnsubscribe),
            (r"/wl_admin/content/edit_test_properties", handlers.wl_admin.ContentEditTestProperties),
            (r"/wl_admin/content/all_test", handlers.wl_admin.ContentAllTest),
            (r"/wl_admin/content/edit_categories", handlers.wl_admin.EditCategories),
            (r"/wl_admin/content/add_question", handlers.wl_admin.AddQuestion),
            (r"/wl_admin/content/delete_question", handlers.wl_admin.DeleteQuestion),
            (r"/wl_admin/content/add_categories", handlers.wl_admin.TaxonomyCreateL3L4),
            (r"/wl_admin/content/add_test", handlers.wl_admin.TaxonomyCreateL5),
            (r"/wl_admin/content/dynamic_test_creation", handlers.wl_admin.DynamicTestCreation),
            (r"/wl_admin/content/duplicate_current_affairs", handlers.wl_admin.DuplicateCurrentAffairs),
            (r"/wl_admin/content/recent_exams", handlers.wl_admin.RecentExams),
            (r"/wl_admin/content/exams_calendar", handlers.wl_admin.ExamsCalendar),
            (r"/wl_admin/content/activity_history", handlers.wl_admin.ActivityHistory),
            (r"/wl_admin/packages/edit_price", handlers.wl_admin.PackagesEditPrice),
            (r"/wl_admin/orders", handlers.wl_admin.OrderStatus),
            (r"/wl_admin/packages/pi_packages", handlers.wl_admin.PiPackages),
            (r"/wl_admin/packages/video_course_packages", handlers.wl_admin.VideoCoursePackages),
            (r"/wl_admin/packages/e_library_packages", handlers.wl_admin.ELibraryPackages),
            (r"/wl_admin/coupons/status", handlers.wl_admin.CouponsStatus),
            (r"/wl_admin/coupons/allot_activation_key", handlers.wl_admin.AllotActivationKey),
            (r"/wl_admin/coupons/discount_coupons", handlers.wl_admin.DiscountCoupons),
            (r"/wl_admin/customize_website/offers", handlers.wl_admin.CreateOffers),
            (r"/wl_admin/customize_website/current_affairs", handlers.wl_admin.CurrentAffairs),
            (r"/wl_admin/customize_website/current_news", handlers.wl_admin.CurrentNews),
            (r"/wl_admin/customize_website/customize_web_pages", handlers.wl_admin.CustomizeWebPages),
            (r"/wl_admin/seo/l2_page_title_examname", handlers.wl_admin.SEO_L2PageTitleExamname),
            (r"/wl_admin/customize_website/add_exam_images", handlers.wl_admin.AddExamImages),
            (r"/wl_admin/customize_website/customize_extra_pages", handlers.wl_admin.CustomizeExtraPages),
            (r"/wl_admin/customize_website/exam_reordering", handlers.wl_admin.ExamReordering),
            (r"/wl_admin/settings/update_site_info", handlers.wl_admin.UpdateSiteInfo),
            (r"/wl_admin/settings/social_login_sso", handlers.wl_admin.SocialLogin_SSO),
            (r"/wl_admin/analytics/payment", handlers.wl_admin.PaymentAnalytics),
            (r"/wl_admin/payment_offline", handlers.wl_admin.PaymentOffline),
            (r"/wl_admin/test_series_print_kit", handlers.wl_admin.TestSeriesPrintKit),
            (r"/wl_admin/do_it_yourself_kit", handlers.wl_admin.DIYKit),
            (r"/wl_admin/chatgpt_prompts", handlers.wl_admin.ChatGPTPrompts),
            (r"/wl_admin/excel_templates", handlers.wl_admin.ExcelTemplates),
            (r"/wl_admin/marketing_tools", handlers.wl_admin.MarketingTools),
            (r"/wl_admin/business_tool_kit", handlers.wl_admin.BusinessToolKit),
            (r"/wl_admin/webinar_toolkit", handlers.wl_admin.WebinarToolkit),
            (r"/wl_admin/purchase_add_on", handlers.wl_admin.PurchaseAddOn),
            (r"/wl_admin/single_test_result", handlers.wl_admin.SingleTestReport),
            (r"/wl_admin/certificate", handlers.wl_admin.GenerateCertificate),
            (r"/wl_admin/analytics/signups", handlers.wl_admin.SignupsAnalytics),
            (r"/wl_admin/analytics/revenue", handlers.wl_admin.RevenueAnalytics),
            (r"/wl_admin/analytics/android", handlers.wl_admin.AndroidAnalytics),
            (r"/wl_admin/analytics/free_test_user_details", handlers.wl_admin.FreeTestUserDetails),
            (r"/wl_admin/analytics/exam_summary", handlers.wl_admin.L2ExamSummary),
            (r"/wl_admin/analytics/book_details", handlers.wl_admin.BookAnalytics),
            (r"/wl_admin/classroom_assist/users", handlers.wl_admin.ClassroomAssistUsers),
            (r"/wl_admin/classroom_assist/create_user", handlers.wl_admin.ClassroomAssistCreateUser),
            (r"/wl_admin/classroom_assist/edit_user", handlers.wl_admin.ClassroomAssistEditUser),
            (r"/wl_admin/classroom_assist/groups", handlers.wl_admin.ClassroomAssistGroups),
            (r"/wl_admin/classroom_assist/schedules", handlers.wl_admin.ClassroomAssistSchedules),
            (r"/wl_admin/classroom_assist/add_open_tests", handlers.wl_admin.ClassroomAssistAddOpenTests),
            (r"/wl_admin/firebase_notification/manage", handlers.wl_admin.FirebaseFetchSendNotification),
            (r"/wl_admin/notification", handlers.wl_admin.Notification),
            # WL Admin Ajax Handlers
            (r"/api/v1/wl_admin/ajax_update_siteinfo", handlers.wl_admin.ajaxUpdateSiteInfo),
            (r"/api/v1/wl_admin/analytics/ajax_revenue", handlers.wl_admin.ajaxRevenueAnalytics),
            (r"/api/v1/wl_admin/ajax_packages", handlers.wl_admin.ajaxPackages),
            (r"/api/v1/wl_admin/classroom_assist/create_user", handlers.wl_admin.ajaxClassroomCreateUser),
            (r"/api/v1/wl_admin/classroom_assist/groups", handlers.wl_admin.ajaxClassroomGroups),
            (r"/api/v1/wl_admin/ajax_offers", handlers.wl_admin.ajaxOffers),
            (r"/api/v1/wl_admin/ajax_current_affairs", handlers.wl_admin.ajaxCurrentAffairs),
            (r"/wl_admin/daily_news", handlers.wl_admin.ajaxDailyNews),
            (r"/api/v1/wl_admin/ajax_allot_activation_key", handlers.wl_admin.ajaxAllotActivationKey),
            ##################
            # Broadcast Handlers
            (r"/wl_admin/memrefresh/wlclient", handlers.broadcast.WLClientRefresh),
            ##################
            # Admin handlers
            (r"/admin", handlers.admin.HomePage),
            (r"/admin/user_create", handlers.admin.UserCreate),

            (r"/admin/add_exam_users", handlers.admin.addUserForExam),
            (r"/admin/render_test", handlers.admin.RenderTest),
            (r"/admin/get_que_shuffle_map", handlers.admin.GetQueShuffleMap),
            (r"/admin/edit_question_continuity_data", handlers.admin.EditQueContinuityData),
            (r"/admin/get_sorting_group_signature", handlers.admin.getSortingGroupSignature),
            (r"/admin/local_service_download_test_config_data", handlers.admin.LocalServiceDownloadTestConfigData),
            (r"/admin/rename_test_section", handlers.admin.RenameTestSection),
            (r"/admin/pluggable_import_from_json", handlers.admin.PluggableImportFromJSON),
            (r"/admin/get_questions_pdf", handlers.admin.GetQuestionPDF),
            (r"/admin/l2_app_not_released",handlers.admin.L2AppNotReleased),
            (r"/admin/get_android_app_metrics",handlers.admin.AndroidAppMetrics),
            (r"/admin/get_all_exam_details",handlers.admin.AllExamDetails),
            (r"/admin/get_openfreshdesk_tickets",handlers.admin.OpenFreshdeskTickets),
            (r"/admin/get_open_duplicate_freshdesk_tickets",handlers.admin.OpenDuplicateFreshdeskTickets),
            (r"/admin/que_and_qc_analytics", handlers.admin.QUEnQCAnalytics),
            (r"/admin/fix_passage_order_sign", handlers.admin.FixPassageOrderSign),
            (r"/admin/update_test_answer", handlers.admin.UpdateTestAnswer),
            (r"/admin/activate_all_tests", handlers.admin.ActivateAllTests),
            (r"/admin/reported_questions_analytics", handlers.admin.ReportedQuestionsAnalytics),
            (r"/admin/import_external_site_data", handlers.admin.importExternalSiteData),

            # Admin handlers : Coupons
            (r"/admin/coupons_home", handlers.admin.CouponsHome),
            (r"/admin/coupons_home/coupon_groups", handlers.admin.CouponsGroupCheck),
            (r"/admin/coupons_home/coupon_status", handlers.admin.CouponCheckBySerialRange),
            (r"/admin/coupons_home/change_coupon_group", handlers.admin.ChangeCouponGroup),
            # Admin handlers : Add / Rename taxonomy
            (r"/admin/l3_tagging", handlers.admin.L3Tagging),
            (r"/admin/global_tagging", handlers.admin.GlobalTagging),
            (r"/admin/taxonomy_home", handlers.admin.TaxonomyCreateHome),
            (r"/admin/taxonomy_create/L1", handlers.admin.TaxonomyCreateL1),
            (r"/admin/taxonomy_create/L2", handlers.admin.TaxonomyCreateL2),
            (r"/admin/taxonomy_rename/L1", handlers.admin.TaxonomyRenameL1),
            (r"/admin/taxonomy_rename/L2", handlers.admin.TaxonomyRenameL2),
            (r"/admin/taxonomy_rename/L5", handlers.admin.TaxonomyRenameL5),
            (r"/admin/taxonomy_reorder", handlers.admin.TaxonomyReorder),
            (r"/admin/taxonomy_delete/L3L4", handlers.admin.TaxonomyDeleteL3L4),
            (r"/admin/taxonomy_delete/L5", handlers.admin.TaxonomyDeleteL5),
            (r"/admin/taxonomy_duplicate", handlers.admin.TaxonomyDuplicate),
            (r"/admin/taxonomy_relocate", handlers.admin.TaxonomyRelocate),
            (r"/admin/taxonomy_add_language_L5", handlers.admin.AddLanguageToL5),
            # Admin
            (r"/admin/notification", handlers.admin.NotificationHome),
            (r"/admin/freshdesk_get_question_details", handlers.admin.FreshDeskGetQuestionDetails),
            (r"/admin/freshdesk_get_client_details", handlers.admin.FreshDeskGetClientDetails),
            (r"/admin/android_social_login_credentials", handlers.admin.AndroidSocialLoginCredentials),
            (r"/admin/tech_team", handlers.admin.TechTeam),
            # Admin AJAX Handlers
            (r"/admin/updateAjaxL0", handlers.admin.UpdateAjaxL0),
            (r"/admin/updateAjaxL1", handlers.admin.UpdateAjaxL1),
            (r"/admin/updateAjaxL2", handlers.admin.UpdateAjaxL2),
            (r"/admin/updateAjaxL3", handlers.admin.UpdateAjaxL3),
            (r"/admin/updateAjaxL4", handlers.admin.UpdateAjaxL4),
            (r"/admin/updateAjaxL5", handlers.admin.UpdateAjaxL5),
            (r"/admin/updateAjaxL5_Section", handlers.admin.UpdateAjaxL5_Section),
            (r"/admin/updateAjaxL5_SectionMarks", handlers.admin.UpdateAjaxL5_SectionMarks),
            (r"/admin/updateAjaxQuePreload", handlers.admin.updateAjaxQuePreload),
            (r"/admin/updateAjaxL5_SectionQuestion", handlers.admin.UpdateAjaxL5_SectionQuestion),
            (r"/admin/updateAjaxTaxonomyReorder", handlers.admin.updateAjaxTaxonomyReorder),
            (r"/admin/updateAjaxUserInfo", handlers.admin.updateAjaxUserInfo),
            (r"/admin/feedbackCallAssistance", handlers.admin.feedbackCallAssistance),
            (r"/admin/ajaxtogglefeature", handlers.admin.ajaxToggleFeature),
            (r"/admin/ajaxtogglegooglebilling", handlers.admin.ajaxToggleGoogleBilling),
            (r"/admin/ajaxtogglecurrentaffairs", handlers.admin.ajaxToggleCurrentAffairs),
            (r"/admin/generic_handler", handlers.admin.GenericHandler),
            (r"/admin/map_app_packages_to_exams", handlers.admin.mapAppPackagesToExams),
            (r"/admin/que_location_from_string_and_l4", handlers.admin.QueLocationFromStringAndL4),
            (r"/admin/duplicate_question_report", handlers.admin.DuplicateQuestionReport),
            (r"/admin/update_user_access_level", handlers.admin.UpdateUserAccessLevel),
            (r"/admin/switch_package_refund_transaction", handlers.admin.SwitchPackageRefundPayment),
            ##########################################################################################
            # Android popup form submit
            (r"/api/v1/leads/form_1_submit", handlers.api.LeadsForm1Submit),
            ##########################################################################################
            # Global users
            (r"/global_user/login", handlers.global_user_common.Login),
            (r"/global_user/logout", handlers.global_user_common.Logout),
            (r"/global_user", handlers.global_user_common.Homepage),
            (r"/global_user/clients", handlers.global_user_common.Clients),
            (r"/global_user/post_sales_automation", handlers.global_user_common.PostSalesAutomation),
            (r"/global_user/post_sales_automation_support", handlers.global_user_common.PostSalesAutomationSupport),
            (r"/global_user/pending_settlements", handlers.global_user_common.ClientsPendingSettlement),
            (r"/global_user/revenue", handlers.global_user_common.Revenue),
            (r"/global_user/add_client", handlers.global_user_common.AddClient),
            (r"/global_user/wl_client_analytics/sales", handlers.global_user_common.WL_Client_Analytics_Sales),
            (r"/global_user/wl_client_analytics/earnings", handlers.global_user_common.WL_Client_Analytics_Earnings),
            (r"/global_user/sales_team/target", handlers.global_user_common.Sales_Team_Target),
            (r"/global_user/sales_team/performance", handlers.global_user_common.Sales_Team_Performance),
            (r"/global_user/analytics/payment", handlers.global_user_common.PaymentAnalytics),
            (r"/global_user/analytics/cohort", handlers.global_user_common.CohortAnalytics),
            (r"/global_user/analytics/exam_based", handlers.global_user_common.ExamBasedAnalytics),
            # API Handlers
            (r"/api/execute_iap", handlers.api.executeIAP),
            (r"/api/v1/global_user/login", handlers.global_user_api.LoginHandler),
            (r"/api/v1/global_user/ajax_homepage", handlers.global_user_api.Homepage),
            (r"/api/v1/global_user/ajax_clients", handlers.global_user_api.Clients),
            (r"/api/v1/global_user/pending_settlements", handlers.global_user_api.ClientsPendingSettlement),
            (r"/api/v1/global_user/revenue", handlers.global_user_api.Revenue),
            (r"/api/v1/global_user/addClient", handlers.global_user_api.AddClient),
            (r"/api/v1/global_user/post_sales_automation", handlers.global_user_api.PostSalesAutomation),
            (r"/api/v1/global_user/wl_client_analytics/sales", handlers.global_user_api.WL_Client_Analytics_Sales),
            (r"/api/v1/global_user/wl_client_analytics/settlement", handlers.global_user_api.WL_Client_Analytics_Settle_iOS_Transactions),
            (r"/api/v1/global_user/wl_client_analytics/earnings", handlers.global_user_api.WL_Client_Analytics_Earnings),
            (r"/api/v1/global_user/sales_team/target", handlers.global_user_api.Sales_Team_Target),
            (r"/api/v1/global_user/sales_team/performance", handlers.global_user_api.Sales_Team_Performance),
            (r"/api/v1/global_user/analytics/payment", handlers.global_user_api.PaymentAnalytics),
            (r"/api/v1/global_user/analytics/cohort", handlers.global_user_api.CohortAnalytics),
            (r"/api/v1/global_user/analytics/exam_based", handlers.global_user_api.ExamBasedAnalytics),
            ##########################################################################################
            # SSO Internal use apis
            (r"/sso_client/login_initiate", handlers.openid_client.SSO_Login_Initiate),
            (r"/sso_client/auth_callback", handlers.openid_client.SSO_Auth_Callback),
            (r"/sso_client/user_details_from_cookie", handlers.openid_client.SSO_User_Details_From_Cookie),     # This should be moved to a SSO public api after updating the plugin for Oswal
            # SSO Public use apis
            (r"/sso_client/api/v1/activate_package", handlers.openid_client.SSO_ActivatePackage),
            ##########################################################################################
            # YouTube Project API
            (r"/api/youtube_project/general", handlers.youtube_project_api.General),
            ##########################################################################################
            # Android API
            (r"/api/v1/android/check_prestigious_exam_id", handlers.android_handlers.CheckIfExamPrestigioius),
            (r"/api/v1/android/app_update_version", handlers.android_handlers.AppVersionCheck),
            (r"/api/v1/android/get_l2_details_from_l0_id/(\d+)", handlers.android_handlers.AndroidLandingAfterAuthentication),
            (r"/api/v(\d)/android/single_app_offers", handlers.android_handlers.SingleAppOffers),
            (r"/api/v1/android/coi_based_offers", handlers.android_handlers.COIBasedOffers),
            (r"/api/v1/android/get_l0_details_from_l2_id/(\d+)", handlers.android_handlers.GetL0DetailFromL2),
            (r"/api/v(\d)/android/generic_handler", handlers.android_handlers.GenericHandler),
            ##########################################################################################
            # handlers to provide data to cron service in broadcast reciever
            (r"/api/v1/cronservices", handlers.admin.CronServicesList),
            ##########################################################################################
            (r"/api/v1/android/in_app_billing_status", handlers.android_handlers.GoogleInAppBillingStatus),
            (r"/api/v1/android/app_feature_status", handlers.android_handlers.AppFeatureAndFeatureStatus),
            (r"/api/v1/android/my_tests", handlers.android_handlers.MyTestsList),
            ##########################################################################################
            # handlers to manage book_query
            (r"/api/v1/book_query", handlers.api.ManageBookQuery),
            ##########################################################################################
            # handlers to manage whitelabel_enquiry by leadsquared
            (r"/api/v1/gen_leadsquared_lead", handlers.api.GenLeadsquaredLead),
            
            # handlers to manage the Test JSON zip
            (r"/api/v1/book/manage_book_details", handlers.books.ManageBookDetails),
            (r"/api/v1/book/manage_book_operations", handlers.books.ManageBookOperations),
            (r"/api/v1/book/chapter_quality_check", handlers.books.ChapterQualityCheckData),
            ##########################################################################################
            # handlers to manage local service data
            (r"/api/v1/local_service_operation", handlers.admin.LocalServiceOperation),
            # API to insert  student lead from college_dunia
            (r"/api/v1/insert_student_lead", handlers.api.InsertStudentLead),
            ##########################################################################################
            (r"/api/v1/gram_haat/user_login", handlers.api.GramHaatUseCase),
            ##########################################################################################
            (r"/analytics/used_coupons", handlers.common.UsedCouponAnalytics),
            ##########################################################################################
            (r"/api/v1/vle_operations", handlers.api.VLEOperations)
        ]
        config['routes'] = routes
        super(Application, self).__init__(handlers=routes, **config)
        # For the world to exist peacefully, this application should always listen on localhost.
        http_server = self.listen(port, address='127.0.0.1')
        # Set "xheaders" as true. Currently we are using this so that the over-write behaviour on "remote_ip" can be done
        # using the request headers present "X-Real-Ip" / "X-Forwarded-For". This is important as in our architecture Tornado sits behind a proxy server
        http_server.xheaders = True
        self.http_server_instance = http_server
        self.shutdown_flag = False
        self.active_count = 0
        self.thread_lock = asyncio.Lock()
        patchHttpServer(self)


async def init():
    '''
    Does the common initial housework.
        > Generate tornado config from settings
        > Generate base.html from base.template for the static menu
        > Generate various static json
        > Generate in-memory whitelabel clientlist
    '''
    config = await settings.get_config()                                # Get config
    await settings.generate_external_common_menu_json(config['pool'])   # Generate taxonomy data for external common homepage
    await settings.generatePackageBundleLocationJSON(config['pool'])    # Generate JSON for package bundles location
    await settings.initializeWhiteLabelClientConfig(config)
    return config


async def _patchedExecute(self, *args, **kwargs):
    async with self.application.thread_lock:
        self.application.active_count += 1
    try:
        result = await _original_execute(self, *args, **kwargs)
        return result
    finally:
        async with self.application.thread_lock:
            self.application.active_count -= 1


# Reject new connections after shutdown signal
def patchHttpServer(self):
    original_handle_connection = self.http_server_instance._handle_connection
    def newHandleConnection(*args, **kwargs):
        if self.shutdown_flag:
            print("Ignoring new connections during shutdown.")
            return
        return original_handle_connection(*args, **kwargs)
    self.http_server_instance._handle_connection = newHandleConnection


async def shutDown(app):
    app.shutdown_flag = True

    io_loop = tornado.ioloop.IOLoop.current()

    if app.http_server_instance:
        print("Stopping HTTP server from accepting new connections...")
        app.http_server_instance.stop()

    # Show active requests count once
    async with app.thread_lock:
        if app.active_count > 0:
            print("Currently active requests: %s" % app.active_count)
        else:
            print("No active requests running.")

    # Wait up to 60s for active requests
    deadline = io_loop.time() + 60
    while io_loop.time() < deadline:
        async with app.thread_lock:
            if app.active_count == 0:
                break
        await asyncio.sleep(1)

    async with app.thread_lock:
        if app.active_count > 0:
            print("Warning: %s requests still active after timeout." % app.active_count)
        else:
            print("All active requests completed.")

    io_loop.stop()


def makeSigHandler(app):
    def sigHandler(signum, frame):
        io_loop = tornado.ioloop.IOLoop.instance()
        io_loop.add_callback_from_signal(shutDown, app)
    return sigHandler


def _patchedExecute_wrapper(self, *args, **kwargs):
    return asyncio.ensure_future(_patchedExecute(self, *args, **kwargs))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('-p', '--port', type=int, default=8001)
    args = parser.parse_args()

    # Initialize state and static resources
    config = tornado.ioloop.IOLoop.current().run_sync(init)
    # Start application
    application = Application(config, args.port)

    # Print after server is ready
    print("Server started on port {}".format(args.port))

    tornado.web.RequestHandler._execute = _patchedExecute_wrapper

    # Register signal handlers
    signal.signal(signal.SIGINT, makeSigHandler(application))
    signal.signal(signal.SIGTERM, makeSigHandler(application))
    
    # Start eventloop
    try:
        tornado.ioloop.IOLoop.current().start()
    except KeyboardInterrupt:
        pass
    except Exception:
        traceback.print_exc()
    finally:
        tornado.ioloop.IOLoop.current().stop()
