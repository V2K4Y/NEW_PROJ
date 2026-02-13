import json, jwt, os, re, aiohttp, base64, hmac, time, hashlib, sys
from tornado import escape
from tornado.web import authenticated
from settings import getFormattedXDAHeaders, getCurrentTime, getDeviceIdsUsingXDAHeaders, getCurrencyDetailsByCurrencyId, getDropboxTempLink, getDropboxAppsBasePaths, getAppleTierClosestValue, getLiveStreamURLFromId, getCoursesDefaultHighlights
from .base import BaseHandler, MULTIUSE_AUTH_MODES, XDA_MECHANISMS
from datetime import datetime, timedelta
from .api import L4Details, getExamsCalendarEventTypeDefinition

from tornado.ioloop import IOLoop

class CheckIfExamPrestigioius(BaseHandler):
    '''
    This handler is just meant to make an android app aware whether it belongs to Type A category.
    Currently this feature is used to prevent showing Type B offers getting displayed in Type A apps.
    The way Android decides to show offer is based on 2 logic as we have a single API handler for offers used across all platforms:

        1. Decide whether the package belongs to Type A
            This is done based on the static JSON file: statis/json/prestigious_exam_package_ids.json
            Type A packages are very less.

        2. Decide whether app itself is Type A
            As we can't store so many exam ids in JSON file statically, its resolved using the handler below.

    This handler expects below arguments in POST body:
        • level
            The level of the "exam_id"
        • exam_id
            The primary key for the exam / section

    Also even though we might check in "eg_sections" table we have kept the query argument as "exam_id" so as
    to keep naming convention simple for Android Team.

    Note: There can be an argument whether we could have made the offer handler versatile to deal with all situation.
          And the only thing that prevented me from doing so was to keep the offer handler as light as possible,
          because its directly called on "homepage of Website" and "first landing Activity of Android.
    '''
    async def post(self):
        level = self.get_body_argument('level', None)
        exam_id = self.get_body_argument('exam_id', None)
        if level is None or exam_id is None:
            return self.write_api_response("", False, "Incomplete POST body")
        if level not in ["2", "3"] or not exam_id.isdigit():
            return self.write_api_response("", False, "Invalid POST body values")

        exam_id = int(exam_id)
        # Get the L0 id and check if it is Type A
        l0_id = None
        async with self.settings['pool'].acquire() as connection:
            if level == "2":
                q = '''
                    SELECT L0.ID
                    FROM eg_exams AS L2
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L2.level=2 AND L2.ID = $1
                    '''
                l0_id = await connection.fetchval(q, exam_id)

            if level == "3":
                q = '''
                    SELECT L0.ID
                    FROM eg_sections AS L3
                    INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L3.level=3 AND L3.ID = $1
                    '''
                l0_id = await connection.fetchval(q, exam_id)

        if not l0_id:
            # Return invalid respose if no ID matches with the level description
            return self.write_api_response("", False, "No 'exam_id' present at this 'level'")
        else:
            if l0_id in self.settings['prestigious_exam_l0_ids']:
                # Return true response for Type A
                return self.write_api_response(True)
            else:
                # Return false response as its not in Type A
                return self.write_api_response(False)


class AppVersionCheck(BaseHandler):
    '''
    The idea of this handler is to get the last force update version details of app for the given package name
    '''
    async def get(self):
        xda_device = getFormattedXDAHeaders(self)
        xda_package_name = xda_device.split(" | ")[2]

        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT EAFUVD.version_code, EAFUVD.version_name, EAFUVD.version_feature
                FROM eg_android_force_update_version_detail AS EAFUVD
                INNER JOIN eg_android_app_packages AS EAAP ON EAFUVD.ID = EAAP.force_update_version_id
                WHERE EAAP.package_name = $1
                '''
            app_version_detail = await connection.fetchrow(q, xda_package_name)

        if app_version_detail is not None:
            return_ds = {
                'features_updated': json.loads(app_version_detail['version_feature']),
                'latest_version': app_version_detail['version_name'],
                'build_number': int(app_version_detail['version_code'])
            }
            self.write_api_response(return_ds)
        else:
            self.write_api_response("", False, "Force update not needed")


class AndroidLandingAfterAuthentication(BaseHandler):
    '''
    This handler is used to fetch L1 and L2 data of a specific L0 according to coi.
    Currently we are using this in android app landing page after login/signup.
    '''
    @authenticated
    async def get(self, L0_id):
        if not L0_id:
            return self.write_api_response("", False, "Invalid L2 Ids.")
        L0_id = int(L0_id)

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT meta_value FROM eg_%s_usermeta WHERE meta_key=$1 AND user_id=$2" % self.eg_hosttable_prefix
            coi = await connection.fetchval(q, 'coi', self.current_user)
            if not coi or coi == '[]':      # Future proof against convention changes
                return self.write_api_response("", False, "Course of interest not updated")
            coi = json.loads(coi)

            allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
            q = '''
                SELECT L1.exam_name as l1_name, ARRAY_AGG(L2.ID) AS l2_ids, ARRAY_AGG(L2.exam_name) AS l2_names, ARRAY_AGG(l2_test_count.l5_count::INTEGER) AS l5_count
                FROM eg_exams AS L1
                INNER JOIN eg_exams AS L2 ON L2.parent_id=L1.ID
                INNER JOIN (
                    SELECT L4.exam_id, COUNT(1) AS l5_count
                    FROM eg_sections AS L4
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID=L4.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id=L4.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                    WHERE ETM.visibility=9 AND ETM.origin_wl_id=ANY($1::int[])
                    GROUP BY L4.exam_id
                ) AS l2_test_count ON l2_test_count.exam_id = L2.ID
                WHERE L1.parent_id=$2 AND L2.ID=ANY($3::int[])
                GROUP BY L1.ID
                ORDER BY L1.exam_name
                ''' % self.eg_hosttable_prefix
            res = await connection.fetch(q, allowed_origin_wl_ids, L0_id, coi)

        # [l1_name, l2_ids, l2_names, l5_count]
        return_ds = [[_['l1_name'], _['l2_ids'], _['l2_names'], _['l5_count']] for _ in res]
        self.write_api_response(return_ds)


class SingleAppOffers(BaseHandler):
    '''
    The idea of this handler is to return offers relvent to a single app based on its L2 id or L3 id.
    Hence its different from the Offers handler defined in api.py which is used by below audience (because they don't need selective filtering of offers):
        1. Main app
        2. Whitelabel app
        3. Website
    Therefore current handler is made for exclusive use by Single App as they need app based filtering.
    '''
    async def post(self, version):
        level = self.get_body_argument('level', None)
        exam_id = self.get_body_argument('exam_id', None)

        # Checks for sanity
        if level is None or exam_id is None:
            return self.write_api_response("", False, "Incomplete POST body")
        if level not in ["2", "3"] or not exam_id.isdigit():
            return self.write_api_response("", False, "Invalid POST body values")

        # Typecast for consistency
        level, exam_id = int(level), int(exam_id)

        async with self.settings['pool'].acquire() as connection:
            # Get filtered offers based on app requirements
            if level == 2:
                # Get DB offers
                q = '''
                    SELECT DISTINCT ON (EO.ID)
                           EO.offer_info, EO.offer_type::INTEGER, EO.offer_name, EO.package_id, EO.book_package_id, EO.mi_package_id, EO.popularity, EP.pack_type
                    FROM eg_%s_offers AS EO
                    LEFT JOIN eg_exam_packages AS EP ON EP.ID = EO.package_id
                    LEFT JOIN eg_l3_id_package_map AS LIPM ON LIPM.package_id = EP.ID
                    LEFT JOIN eg_sections AS L3 ON L3.ID = LIPM.l3_id
                    LEFT JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                    LEFT JOIN eg_book_details AS BD ON BD.ID = EO.book_package_id
                    LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = EO.mi_package_id
                    WHERE EO.offer_type = 1 OR (
                        (EO.package_id IS NOT NULL AND L3.exam_id = $1 AND L3.level=3) OR
                        (EO.book_package_id IS NOT NULL AND BD.l2_id = $1 AND BD.flipkart_pod_status) OR
                        (EO.mi_package_id IS NOT NULL AND PIP.l2_id = $1 AND PIP.active)
                    );
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                db_result_offers = await connection.fetch(q, exam_id)
                # Get L0 if applicable
                q = '''
                    SELECT L1.parent_id AS l0_id
                    FROM eg_exams AS L1
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    WHERE L2.ID = $1;
                    '''
                current_l0_id = await connection.fetchval(q, exam_id)

            elif level == 3:
                # TODO: Update the below query to also do "LEFT JOINS" on tables "eg_book_details" and "eg_personal_interview_packages"
                #       like it is happening for preveious query when selected exam is of level 2
                # Get DB offers
                q = '''
                    SELECT DISTINCT ON (EO.ID)
                           EO.offer_info, EO.offer_type::INTEGER, EO.offer_name, EO.package_id, EO.book_package_id, EO.mi_package_id, EO.popularity
                    FROM eg_%s_offers AS EO
                    LEFT JOIN eg_l3_id_package_map AS LIPM ON LIPM.package_id = EO.package_id
                    WHERE EO.offer_type != 3 AND (EO.package_id IS NULL OR LIPM.l3_id = $1);
                    ''' % self.eg_hosttable_prefix
                db_result_offers = await connection.fetch(q, exam_id)
                # Get L0 if applicable
                q = '''
                    SELECT L1.parent_id AS l0_id
                    FROM eg_exams AS L1
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    WHERE L3.ID = $1;
                    '''
                current_l0_id = await connection.fetchval(q, exam_id)

            else:
                db_result_offers, current_l0_id = [], None

        '''
        For priviledge client we are experimenting with sending selective offers. This filtering occurs in below ways:
            1. In some L2s we want to only promote L2 package offers as we want them to operate outside Type A/Type B
            2. Some L0s we want them to not come in Type B (hence MegaPackage shouldn't cover it), but due to business problems
               we couldn't directly move them in Type A, hence handling it in this way
        '''
        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            if level == 2 and exam_id in self.settings['l2_ids_that_must_show_only_l2_package']:
                # There can be situations when after filtering the offers count will become 0. That is ok because the offer slider in Android can handle 0 offer cases.
                # This is different than the filtering we did in "api.py" because in that place if after filtering the packages count becomes 0, then the user will not be able to buy anything.
                # Therefore when an offer is Package based, then we check if its L2 or not. 'PT_4' meaning as defined in createTables.py is to select package that "Unlocks 1 L2"
                db_result_offers = list(filter(lambda db_row: db_row['pack_type'] == 'PT_4' or db_row['offer_type'] != 2, db_result_offers))

            if current_l0_id in self.settings['l0_ids_that_must_not_show_mega_pack']:
                # If the considered exams falls in an L0 which is marked as to not show "Mega Package", then we remove the offer if it might come
                # "Mega Package" has type "PT_3"
                db_result_offers = list(filter(lambda db_row: db_row['pack_type'] != 'PT_3' or db_row['offer_type'] != 2, db_result_offers))

        db_result_offers = sorted(db_result_offers, key=lambda x: x['popularity'])
        # Now ts package, book package & mi package can be added in the offer slider.
        # To give support to the old android apps we have devided the api into version 1 & 2
        # 1: Old android apps
        # 2: New android apps
        if version == '1':
            response_ds = [[_['offer_info'], _['offer_type'], _['package_id']] for _ in db_result_offers]
        elif version == '2':
            response_ds = [[_['offer_info'], _['offer_type'], _['package_id'], _['book_package_id'], _['mi_package_id'], _['offer_name']] for _ in db_result_offers]
        else:
            return self.write_api_response("", False, "Invalid request!")

        self.write_api_response(response_ds)


class GoogleInAppBillingStatus(BaseHandler):
    '''
    The idea of this handler is to return the state of googleInAppBilling. That is whether in app billing should be activated for the app or not.
    '''
    async def get(self):
        xda_device = getFormattedXDAHeaders(self)
        xda_package_name = xda_device.split(" | ")[2]

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT active_google_billing FROM eg_android_app_packages WHERE package_name = $1;"
            is_active = await connection.fetchval(q, xda_package_name)
        response_ds = {'active_in_app_billing':is_active}
        self.write_api_response(response_ds)


class AppFeatureAndFeatureStatus(BaseHandler):
    '''
    The idea of this handler is to return the state of toggleable features like currentAffairs. That is whether these features are enabled in app or not.
    and data which can be used in app once loaded in splash screen like contact_no and contact_email
    '''
    '''
    TODO : remove the handler for GoogleInAppBillingStatus after a forced update has been sent for the version containing this endpoint.
    '''
    async def get(self):
        xda_device = getFormattedXDAHeaders(self)
        xda_device_splits = xda_device.split(" | ")
        if len(xda_device_splits) >= 2:
            xda_package_name = xda_device.split(" | ")[2]
        else:
            # We have chosen the value '-' because when "X-Device-App-package-name" header is not present in request, the function "getFormattedXDAHeaders" assigns the default value '-' to package name, and we are following the same convention here.
            xda_package_name = '-'

        # Out of the multiple feature keys in variable "response_ds", the "active_current_affairs" key primarily depends on the exam and not package name like other feature keys.
        # This is because after exam switching feature was enabled, exam from another package can start reflecting in currently active package.
        # Therefore when "l2_id" is passed, then we calculate the value of "active_current_affairs" according to it and not package name.
        app_active_l2_id = self.get_argument("l2_id", None)
        also_send_l2_name = self.get_argument("also_send_l2_name", None)
        get_features_count = self.get_argument("get_features_count", None)
        if app_active_l2_id is not None:
            app_active_l2_id = int(app_active_l2_id)

        # General response DS structure
        response_ds = {
            'active_current_affairs' : False,
            'active_google_billing' : False,
            'active_classroom_assistant' : False,
            'contact_no' : None,
            'contact_email' : None,
            'ft_allow_l2_single': False,
            'ft_hide_popular_exams': False,
            'ft_show_news_and_current_affairs': False,
            'ft_show_quizes': False,
            'ft_hide_android_paid_tests': False,
            'ft_allow_live_classes': False,
            'live_classes_allotted': True,    # TODO: To be removed once all the client's android app gets force updates.
            'ft_allow_video_course': False,
            'ft_allow_e_library': False,
            'ft_exam_calendar': False,
            # TODO: Temporarily having key "video_course_id" in the API for backward comptaibility of old apps. Remove once force update has been sent.
            'video_course_id': None,
            'video_course_ids': [],
            'tests_available': False,
            'ft_active_creator_mode': False
        }

        # Handled here since Android expects an integer when app_active_l2_id is present.
        if app_active_l2_id:
            response_ds['ft_allow_e_library'] = 0

        async with self.settings['pool'].acquire() as connection:
            '''
            Desciption of below query for the 2nd sub-query to pick current affairs.
                - For calculating the value of "active_current_affairs", when "l2_id" is passed, then we make decision on it, otherwise we fall back to package name.
                  All the lastet version of android apps will be sending both "l2_id" and "package_name", where "package_name" will exclusively 
                  be used to make decision of "active_google_billing" and "l2_id" will exclusively be used to make decisions for "active_current_affairs".

                  This is because when deciding the nature of current affair at package level, the key which matters is "ft_show_news_and_current_affairs", and inside that
                  we also need to refer to "l2_id" because an app can have it enabled but the choosen "l2_id" wouldn't support it.

                - Also it can happen that some "l2_id" are not created by EduGorilla and we don't know if that l2_id should have "active_current_affairs".
                  Therefore we are also using "COALESCE" to automatically conclude such cases to not show current affair.

                - You will also notice that for subquery "x2", we needed to use LIMIT inside  1st sub-query of "COALESCE". This is because in some cases for SEO advanatage,
                  more than 1 L2 app was created for the same L2, which will lead to error as multiple rows will get returned by that query, if we don't use LIMIT.
                  Also, an outcome of this design is that even if "active_current_affairs" is marked on only 1 app of that L2, it will get enabled for all apps of that L2.
            '''
            # For calculating the value of "active_current_affairs", when l2_id is passed, then we make decision on it, otherwise we fall back to package name.
            q = '''
                SELECT x1.active_google_billing, x2.active_current_affairs
                FROM (
                    SELECT active_google_billing
                    FROM eg_android_app_packages
                    WHERE package_name = $1
                ) AS x1, (
                    SELECT COALESCE(
                        (
                            SELECT active_current_affairs
                            FROM eg_android_app_packages
                            WHERE (($2::INT IS NOT NULL AND l2_id = $2) OR ($2::INT IS NULL AND package_name = $1)) AND active_current_affairs IS TRUE
                            LIMIT 1
                        ),
                        (SELECT FALSE)
                    ) AS active_current_affairs
                ) AS x2;
                '''
            db_result_package_config = await connection.fetchrow(q, xda_package_name, app_active_l2_id)
            response_ds['active_current_affairs'] = db_result_package_config['active_current_affairs']
            response_ds['active_google_billing'] = db_result_package_config['active_google_billing']

            if app_active_l2_id and get_features_count and self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                # Provide status of FAQ and exam calendar data in L2 on available otherwise empty list as per existing scenario
                q = '''
                    SELECT L2.faq_data IS NOT NULL AS faqs_feature_status, EEC.event_type AS event_id, EEC.date_start::TEXT, EEC.date_end::TEXT, EEC.tentative_date, EEC.reference_url
                    FROM eg_exams AS L2
                    LEFT JOIN eg_exams_calendar AS EEC ON EEC.l2_id = L2.ID AND EEC.event_type = ANY($1::INT[]) AND EEC.date_end >= NOW() AT TIME ZONE 'UTC'
                    WHERE L2.level = 2 AND L2.ID = $2;
                    '''
                db_result_exam_data = await connection.fetch(q, [1, 3, 4], app_active_l2_id)
                if db_result_exam_data:
                    exam_calender_data = dict()
                    for row in db_result_exam_data:
                        response_ds['faqs_feature_status'] = row['faqs_feature_status']
                        if row['event_id']:
                            exam_calender_data[row['event_id']] = [
                                row['tentative_date'],
                                row['date_start'],
                                row['date_end'],
                                row['reference_url']
                            ]
                    response_ds['exam_calender'] = [exam_calender_data, getExamsCalendarEventTypeDefinition()] if exam_calender_data else []

            q = '''
                SELECT meta_key, meta_value
                FROM eg_whitelabel_client_meta
                WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                '''
            meta_keys = ['contact_no', 'contact_email']
            db_result_rows_client_meta = await connection.fetch(q, self.eg_hosttable_prefix, meta_keys)
            for row in db_result_rows_client_meta:
                if row['meta_key'] == 'contact_no' and row['meta_value'] != '':
                    response_ds['contact_no'] = row['meta_value']
                elif row['meta_key'] == 'contact_email' and row['meta_value'] != '':
                    response_ds['contact_email'] = row['meta_value']

            q = '''
                SELECT meta_key, meta_value
                FROM eg_whitelabel_client_features
                WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                '''
            meta_keys = ['ft_hide_popular_exams', 'ft_show_news_and_current_affairs', 'ft_show_quizes', 'ft_hide_android_paid_tests', 'ft_allow_live_classes', 'ft_allow_video_course', 'ft_allow_e_library', 'ft_allow_international_currency', 'show_client_owned_content_quiz', 'ft_exam_calendar', 'ft_app_theme_color_codes', 'ft_test_security_mechanisms', 'ft_refer_and_earn', 'ft_hide_packages', 'ft_active_creator_mode']
            db_result_rows_client_features = await connection.fetch(q, self.eg_hosttable_prefix, meta_keys)
            for row in db_result_rows_client_features:
                # We are directly making the value "True" because the design assumption of table "eg_whitelabel_client_features" is such that
                # the key is only present when the feature is enabled
                if row['meta_key'] == 'ft_allow_international_currency':
                    supported_currency = await getCurrencyDetailsByCurrencyId(connection, row['meta_value'])
                    response_ds['currency'] = supported_currency['symbol']
                if row['meta_key'] == 'ft_app_theme_color_codes':
                    response_ds[row['meta_key']] = row['meta_value']
                else:
                    response_ds[row['meta_key']] = True 

            q = '''
                SELECT ft_allow_clap, ft_allow_l2_single
                FROM eg_whitelabel_clients
                WHERE ID = $1;
                '''
            db_result_row_client_features_main_table = await connection.fetchrow(q, self.eg_hosttable_prefix)
            response_ds['active_classroom_assistant'] = db_result_row_client_features_main_table['ft_allow_clap']
            response_ds['ft_allow_l2_single'] = db_result_row_client_features_main_table['ft_allow_l2_single']

            if response_ds['ft_allow_live_classes'] and app_active_l2_id:
                q = '''
                    SELECT COUNT(DISTINCT LCC.ID) AS live_class_courses_count
                    FROM eg_live_class_courses AS LCC
                    INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                    WHERE LCC.l2_id = $1 AND LCC.origin_wl_id = $2 AND LCC.active;
                    '''
                if self.isMobile() == 'ios' or self.isMobile() == 'android' or self.isMobile() == 'ios_web_mobile' or get_features_count:
                    response_ds['ft_allow_live_classes'] = await connection.fetchval(q, app_active_l2_id, self.eg_hosttable_prefix)
                else:
                    response_ds['ft_allow_live_classes'] = await connection.fetchval(q, app_active_l2_id, self.eg_hosttable_prefix) > 0

            if response_ds['ft_show_quizes'] and app_active_l2_id:
                q = '''
                    SELECT COUNT(1)
                    FROM eg_quizes AS EQ
                    INNER JOIN eg_quiz_meta AS EQM ON EQM.ID = EQ.ID
                    WHERE EQM.visibility = 9 AND EQ.l2_id = $1 AND EQM.origin_wl_id = $2;
                    '''
                origin_wl_id = self.eg_hosttable_prefix if response_ds.get('show_client_owned_content_quiz') is not None else self.settings['whitelabel_priviledge_client_id']
                quizes_count = await connection.fetchval(q, app_active_l2_id, origin_wl_id)
                # Limit Quizzes count to max 25 hence there is a data limit set for quizzes in L2 page.
                response_ds['ft_show_quizes'] = min(quizes_count, 25) if get_features_count else quizes_count > 0

                
            if response_ds['ft_allow_video_course'] and app_active_l2_id:
                if get_features_count:
                    q = '''
                        SELECT COUNT(DISTINCT VC.ID)
                        FROM eg_video_courses AS VC
                        INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                        INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                        WHERE VC.origin_wl_id = $1 AND VC.l2_id = $2 AND VC.active AND CDV.active;
                        '''
                    response_ds['ft_allow_video_course'] = await connection.fetchval(q, self.eg_hosttable_prefix, app_active_l2_id)
                else:
                    # In this case we have intentionally connected video courses with the live classes feature as it's not sure
                    # at the moment how we will bundle it and we just want to enable it with live classes feature
                    q = '''
                        SELECT VC.ID, COUNT(CASE WHEN CDV.active THEN 1 END) as videos_count
                        FROM eg_video_courses AS VC
                        INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                        INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                        WHERE VC.origin_wl_id = $1 AND VC.l2_id = $2 AND VC.active
                        GROUP BY VC.ID
                        ORDER BY VC.date_created DESC;
                        '''
                    # TODO: Temporarily having key "video_course_id" in the API for backward comptaibility of old apps. Remove once force update has been sent.
                    response_ds['video_course_id'] = await connection.fetchval(q, self.eg_hosttable_prefix, app_active_l2_id)
                    response_ds['video_course_ids'] = [vdco_id['id'] for vdco_id in await connection.fetch(q, self.eg_hosttable_prefix, app_active_l2_id) if vdco_id['videos_count'] > 0]

            if response_ds['ft_allow_e_library'] and app_active_l2_id:
                # In this case we are getting the count of the course when 'ft_allow_e_library' is true.
                q = '''
                    SELECT COUNT(DISTINCT EBC.ID)
                    FROM eg_ebook_courses AS EBC
                    INNER JOIN eg_ebook_course_and_ebook_mapping AS EBCM ON EBCM.course_id = EBC.ID
                    INNER JOIN eg_ebook_courses_dropbox_ebooks AS ECDE ON ECDE.ID = EBCM.ebook_id
                    WHERE EBC.origin_wl_id = $1 AND EBC.l2_id = $2 AND EBC.active AND ECDE.active;
                    '''
                response_ds['ft_allow_e_library'] = await connection.fetchval(q, self.eg_hosttable_prefix, app_active_l2_id)

            if self.eg_hosttable_meta.get('ft_disable_testseries') is None and app_active_l2_id:
                q = '''
                    SELECT COUNT(1) FROM eg_tests AS L5
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L4.exam_id
                    WHERE ETM.visibility = 9 AND L4.exam_id = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                db_result_total_test = await connection.fetchval(q, app_active_l2_id)
                response_ds['tests_available'] = db_result_total_test if get_features_count else (db_result_total_test > 0)
            if app_active_l2_id and (also_send_l2_name or get_features_count):
                q = '''
                    SELECT COALESCE(LL2.exam_name, L2.exam_name) as l2_name, COALESCE(LL2.image_url, L2.image_url) AS l2_image
                    FROM eg_exams AS L2
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    WHERE L2.ID = $1;
                    ''' % self.eg_hosttable_prefix
                l2_details = await connection.fetchrow(q, app_active_l2_id)
                if l2_details:
                    if also_send_l2_name:
                        response_ds['l2_name'] = l2_details['l2_name']
                    if get_features_count:
                        response_ds['l2_image'] = l2_details['l2_image'] if l2_details['l2_image'] else '/static/images/default_exam.png'

        self.write_api_response(response_ds)


class GenericHandler(BaseHandler):
    async def get(self, request):
        action = self.get_argument('action', None)

        if action == 'get_default_video_course_data':
            vdco_id = 147
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT VC.ID, VC.course_name, VC.course_logo_desktop, VC.course_logo_mobile, VC.orig_price::FLOAT, VC.curr_price::FLOAT, ARRAY_AGG(CDV.ID ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_ids, ARRAY_AGG(CDV.video_name ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_names, ARRAY_AGG(CDV.duration::FLOAT ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_durations, ARRAY_AGG(CDV.dropbox_video_thumbnail_preview_url ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_thumbnails, ARRAY_AGG(CVM.is_free IS TRUE ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_free_status, ARRAY_AGG(CDV.study_material ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS study_material, ARRAY_AGG(CVC.ID ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS folder_ids, ARRAY_AGG(CVC.parent_name ORDER BY CVM.popularity = 0, CVM.popularity, CDV.date_created) AS folder_names, VC.validity, VC.description
                    FROM eg_video_courses AS VC
                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                    LEFT JOIN eg_course_videos_classification AS CVC ON CVC.ID = CVM.parent_id
                    WHERE VC.active IS TRUE AND CDV.active IS TRUE AND CDV.share_with_other_domains IS TRUE AND CVM.is_free IS TRUE AND VC.ID = $1
                    GROUP BY VC.ID;
                    '''
                db_result_video_course_details = await connection.fetchrow(q, vdco_id)

                video_course_purchased = False
                video_course_validity = db_result_video_course_details["validity"]
                if self.current_user:
                    # Check if video course purchased by user
                    additional_q = ""
                    arguments_list = [vdco_id, self.current_user]
                    if db_result_video_course_details['validity'] is not None:
                        additional_q = "AND CURRENT_DATE <= date_created + (INTERVAL '1 DAY' * $3)"
                        arguments_list.append(db_result_video_course_details['validity'])
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_%s_payment_transactions
                        WHERE video_course_id = $1 AND user_id = $2 %s;
                        ''' % (self.eg_hosttable_prefix, additional_q)
                    video_course_purchased = bool(await connection.fetchval(q, *arguments_list))
                    if video_course_purchased and video_course_validity is not None:
                        q = '''
                            SELECT date_created + (INTERVAL '1 DAY' * $1) AS video_course_expiry_date
                            FROM eg_%s_payment_transactions AS PT
                            WHERE video_course_id = $2 AND user_id = $3;
                            ''' % self.eg_hosttable_prefix
                        video_course_expiry = await connection.fetchval(q, video_course_validity, vdco_id, self.current_user)
                        video_course_validity = video_course_expiry.strftime('%Y-%m-%d %H:%M:%S')     # We send the Video Course Expiry date in place of validity when the course is purchased and version == '3'.

                response_ds = dict()
                if db_result_video_course_details:
                    response_ds['video_course_details'] = [
                        db_result_video_course_details["id"],
                        db_result_video_course_details["course_name"],
                        db_result_video_course_details["course_logo_desktop"],
                        db_result_video_course_details["course_logo_mobile"],
                        db_result_video_course_details["curr_price"],
                        db_result_video_course_details["orig_price"],
                        [
                            [
                                db_result_video_course_details["video_ids"][idx_row],
                                db_result_video_course_details["video_names"][idx_row],
                                db_result_video_course_details["video_durations"][idx_row],
                                db_result_video_course_details["video_thumbnails"][idx_row],
                                db_result_video_course_details["video_free_status"][idx_row],
                                [[data[0], data[1]] for data in escape.json_decode(db_result_video_course_details["study_material"][idx_row])] if db_result_video_course_details["study_material"][idx_row] is not None else None,
                                db_result_video_course_details["folder_ids"][idx_row]
                            ]
                            for idx_row in range(len(db_result_video_course_details["video_ids"]))
                        ],
                        video_course_purchased,
                        video_course_validity,
                        db_result_video_course_details["description"],
                        getCoursesDefaultHighlights('video_course')
                    ]
                self.write_api_response(response_ds)

        if action == 'get_default_ebook_course_data':
            ebco_id = 4734
            async with self.settings['pool'].acquire() as connection:
                # Get ebook course details
                q = '''
                    SELECT EBC.ID, EBC.course_name, EBC.course_logo_desktop, EBC.course_logo_mobile, EBC.orig_price::FLOAT, EBC.curr_price::FLOAT, ARRAY_AGG(CDEB.dropbox_ebook_file_id ORDER BY CEBM.popularity, CDEB.date_created) AS dropbox_ebook_file_ids, ARRAY_AGG(CDEB.ebook_name ORDER BY CEBM.popularity, CDEB.date_created) AS ebook_names, ARRAY_AGG(CEBM.is_free IS TRUE ORDER BY CEBM.popularity, CDEB.date_created) AS ebook_free_status, ARRAY_AGG(CEBC.ID ORDER BY CEBM.popularity, CDEB.date_created) AS folder_ids, ARRAY_AGG(CEBC.parent_name ORDER BY CEBM.popularity, CDEB.date_created) AS folder_names
                    FROM eg_ebook_courses AS EBC
                    INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                    INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.ID = CEBM.ebook_id
                    LEFT JOIN eg_ebook_course_classification AS CEBC ON CEBC.ID = CEBM.parent_id
                    WHERE EBC.ID = $1 AND CDEB.active AND CDEB.share_with_other_domains IS TRUE
                    GROUP BY EBC.ID;
                    '''
                db_result_ebook_course_details = await connection.fetchrow(q, ebco_id)
                
                ebook_course_purchased = False
                if self.current_user:
                    # Check if ebook course purchased by user
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_%s_payment_transactions
                        WHERE ebook_course_id = $1 AND user_id = $2;
                        ''' % self.eg_hosttable_prefix
                    ebook_course_purchased = bool(await connection.fetchval(q, ebco_id, self.current_user))
                response_ds = dict()
                if ebco_id:
                    response_ds['ebook_course_details'] = [
                        db_result_ebook_course_details["id"],
                        db_result_ebook_course_details["course_name"],
                        db_result_ebook_course_details["course_logo_desktop"],
                        db_result_ebook_course_details["course_logo_mobile"],
                        db_result_ebook_course_details["curr_price"],
                        db_result_ebook_course_details["orig_price"],
                        [
                            [
                                db_result_ebook_course_details["dropbox_ebook_file_ids"][idx_row],
                                db_result_ebook_course_details["ebook_names"][idx_row],
                                db_result_ebook_course_details["ebook_free_status"][idx_row],
                                db_result_ebook_course_details["folder_ids"][idx_row]
                            ]
                            for idx_row in range(len(db_result_ebook_course_details["dropbox_ebook_file_ids"]))
                        ],
                        ebook_course_purchased
                    ]
                    if db_result_ebook_course_details["folder_ids"][0] is not None:
                        # Add key 'folder_details' if folders is present
                        response_ds['folder_details'] = dict()
                        for idx_row in range(len(db_result_ebook_course_details["folder_ids"])):
                            response_ds['folder_details'][db_result_ebook_course_details["folder_ids"][idx_row]] = db_result_ebook_course_details["folder_names"][idx_row]
                    # Check E-Books allowed to download, if feature key 'ft_allow_e_library' meta value will be 2.
                    async with self.settings['pool'].acquire() as connection:
                        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_e_library';"
                        feature_key_meta_value = await connection.fetchval(q, self.eg_hosttable_prefix)
                        if feature_key_meta_value and feature_key_meta_value == '2':
                            response_ds['allow_e_books_download'] = True
                self.write_api_response(response_ds)

        if action == 'get_default_live_class_details':
            sub_action = self.get_argument('sub_action', None)
            if sub_action ==  'get_default_live_class_course':
                # We have used staging LCC ID  please update it with live server id
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT LCC.ID, LCC.course_name, LCC.description, LCC.lang_code, LCC.course_logo_desktop, LCC.course_logo_mobile, LCC.orig_price::FLOAT, LCC.curr_price::FLOAT, LCC.course_start_date::TEXT, LCC.course_end_date::TEXT, PT.live_class_course_id IS NOT NULL AS live_class_course_purchased, LCC.demo_video_file_ds IS NOT NULL AS is_demo_available, COUNT(SLC.ID) AS total_classes, COUNT(SLC.is_free) AS free_classes
                        FROM eg_live_class_courses AS LCC
                        INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                        LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $1
                        WHERE LCC.ID = 2941
                        GROUP BY LCC.ID, PT.live_class_course_id;
                        ''' % (self.eg_hosttable_prefix)
                    db_result_live_class_course_details = await connection.fetch(q, self.current_user)

                    q = '''
                        SELECT SLC.ID, LCC.description ->> 'subjects' AS subjects, SLC.lecture_name, SLC.course_id, LCC.course_name, SLC.subject_id, SLC.zoom_meeting_id, SLC.zoom_meeting_password, SLC.meeting_scheduled_date::TEXT, SLC.duration_minutes, SLC.live_stream_id, PT.live_class_course_id IS NOT NULL AS live_class_course_purchased, SLC.is_free IS NOT NULL AS is_free, COUNT(SCAD.attendee_user_id) AS attendee_count
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        LEFT JOIN eg_zoom_scheduled_class_attendee_data AS SCAD ON SCAD.zoom_schedule_id = SLC.ID
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $1
                        WHERE LCC.ID = 2941 AND (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW())))
                        GROUP BY SLC.ID, PT.live_class_course_id, LCC.course_name, subjects
                        ORDER BY SLC.meeting_scheduled_date;
                        ''' % (self.eg_hosttable_prefix)
                    db_result_upcoming_events = await connection.fetch(q, self.current_user)

                upcoming_events_list = [
                    [
                        _["id"], 
                        _["subject_id"],
                        _["course_id"],
                        _["lecture_name"],
                        _["zoom_meeting_id"],
                        _["zoom_meeting_password"],
                        _["meeting_scheduled_date"],
                        _["duration_minutes"],
                        _["live_class_course_purchased"],
                        _['is_free'],
                        None if not _['live_stream_id'] else (getLiveStreamURLFromId(_['live_stream_id'], _["meeting_scheduled_date"], self.eg_hosttable_meta['fqdn'], _["duration_minutes"]))[0],
                        _['course_name'],
                        _['attendee_count'],
                        escape.json_decode(_['subjects'])[_['subject_id']] if _['subject_id'] and _['subjects'] else None
                    ] for _ in db_result_upcoming_events
                ]
                response_ds = {
                    'live_class_course_details': [[_["id"], _["course_name"], _["description"], _['lang_code'], _["course_logo_desktop"], _["course_logo_mobile"], _["curr_price"], _["orig_price"], _["course_start_date"], _["course_end_date"], _["live_class_course_purchased"], _['is_demo_available'], _['total_classes'],  _['free_classes']] for _ in db_result_live_class_course_details],
                    'upcoming_events': upcoming_events_list
                }
                return self.write_api_response(response_ds)
            
            if sub_action == 'get_default_live_class_course_details':
                lcco_id = int(self.get_argument('lcco_id'))
                # Get live class course details
                response_ds = dict()
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT LCC.ID, LCC.course_name, LCC.description, LCC.course_logo_desktop, LCC.course_logo_mobile, LCC.orig_price::FLOAT, LCC.curr_price::FLOAT, LCC.course_start_date::TEXT, LCC.course_end_date::TEXT, LCC.demo_video_file_ds, LCC.demo_video_thumbnail_preview_url, LCC.lang_code,
                            ARRAY_AGG(
                                (
                                    SLC.lecture_name,
                                    SLC.meeting_scheduled_date::TEXT,
                                    SLC.subject_id,
                                    SLC.duration_minutes,
                                    SLC.ID,
                                    SLC.zoom_meeting_id,
                                    SLC.zoom_meeting_password,
                                    SLC.dropbox_recorded_video_id IS NOT NULL,
                                    SLC.is_free IS NOT NULL AND SLC.is_free IS TRUE,
                                    (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.live_stream_id IS NOT NULL OR SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))),
                                    SLC.live_stream_id
                                ) ORDER BY SLC.meeting_scheduled_date DESC
                            ) AS scheduled_class_data
                        FROM eg_live_class_courses AS LCC
                        INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                        WHERE LCC.ID = $1
                        GROUP BY LCC.ID;
                        '''
                    db_result_live_class_course_details = await connection.fetchrow(q, lcco_id)
                    if db_result_live_class_course_details is None:
                        return self.write_api_response("", False, "Invalid live class course id")
                    # The loop is to replace live_stream_id with live_stream_url
                    for scheduled_class_data_index in range(len(db_result_live_class_course_details['scheduled_class_data'])):
                        updated_scheduled_class_data  = list(db_result_live_class_course_details['scheduled_class_data'][scheduled_class_data_index ])
                        if updated_scheduled_class_data[10]:
                            updated_scheduled_class_data[10], updated_scheduled_class_data[9] = getLiveStreamURLFromId(updated_scheduled_class_data[10],updated_scheduled_class_data[1], self.eg_hosttable_meta['fqdn'], updated_scheduled_class_data[3])
                        db_result_live_class_course_details['scheduled_class_data'][scheduled_class_data_index ] = updated_scheduled_class_data
                    live_class_course_purchased = False
                    if self.current_user:
                        # Check if ebook course purchased by user
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions
                            WHERE live_class_course_id = $1 AND user_id = $2;
                            ''' % self.eg_hosttable_prefix
                        live_class_course_purchased = bool(await connection.fetchval(q, lcco_id, self.current_user))
                    db_result_live_class_course_details = dict(db_result_live_class_course_details)
                    response_ds['live_class_course_details'] = [
                        db_result_live_class_course_details["id"],
                        db_result_live_class_course_details["course_name"],
                        db_result_live_class_course_details["description"],
                        db_result_live_class_course_details["course_logo_desktop"],
                        db_result_live_class_course_details["course_logo_mobile"],
                        db_result_live_class_course_details["curr_price"],
                        db_result_live_class_course_details["orig_price"],
                        db_result_live_class_course_details["course_start_date"],
                        db_result_live_class_course_details["course_end_date"],
                        db_result_live_class_course_details["demo_video_file_ds"],
                        db_result_live_class_course_details["demo_video_thumbnail_preview_url"],
                        db_result_live_class_course_details["scheduled_class_data"],
                        live_class_course_purchased,
                        db_result_live_class_course_details["lang_code"]
                    ]
                self.write_api_response(response_ds)

            if sub_action == 'get_dropbox_recorded_default_video_play_url':
                live_class_schedule_id = int(self.get_argument('live_class_schedule_id'))
                start_time = float(self.get_argument('start_time', 0))            # This value is in second and can have decimal values
                request_for_download = self.get_argument('request_for_download', None)         # This variable is optional and serves to include L2 ID and name within the response URL.
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.dropbox_recorded_video_path, x2.multi_quality_data, x2.l2_id, x2.exam_name
                        FROM (
                            SELECT meta_value
                            FROM eg_general_configurations_data
                            WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                        ) AS x1, (
                            SELECT SLC.dropbox_recorded_video_path, SLC.multi_quality_data, LCC.l2_id, EE.exam_name
                            FROM eg_zoom_scheduled_live_classes AS SLC
                            INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                            INNER JOIN eg_exams AS EE ON EE.ID = LCC.l2_id
                            WHERE SLC.ID = $1
                        ) AS x2;
                        '''
                    db_row_dropbox_data = await connection.fetchrow(q, live_class_schedule_id)
                if db_row_dropbox_data is None:
                    return self.write_api_response("", False, "Invalid schedule data")
                else:
                    if db_row_dropbox_data['dropbox_recorded_video_path'] is None:
                        return self.write_api_response("", False, "Video not recorded for this class")
                    # Extract information encoded in filename
                    file_name_properties = re.search("- ([0-9.]+)\.([a-zA-Z0-9]+)", db_row_dropbox_data['dropbox_recorded_video_path'])
                    video_duration_seconds = float(file_name_properties.group(1))
                    video_container_format = file_name_properties.group(2)
                    dropbox_videos_ds = dict()
                    if request_for_download is not None:
                        dropbox_videos_ds['l2_id'] = db_row_dropbox_data['l2_id']
                        dropbox_videos_ds['l2_name'] = db_row_dropbox_data['exam_name']
                    if db_row_dropbox_data['multi_quality_data'] is not None:
                        # Get multi quality links for the video
                        dropbox_videos_ds['multi_temp_links_ds'] = []
                        multi_quality_data = escape.json_decode(db_row_dropbox_data["multi_quality_data"])
                        for video_data in multi_quality_data:
                            # 480p was not working for live class recorded videos on mobile devices
                            if video_data[0] == 480:
                                continue
                            # 540p video will be the source for the player when 480p is selected by the user
                            if video_data[0] == 540:
                                video_data[0] = 480
                            dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], video_data[2])
                            if not dropbox_temp_link:
                                return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
                            elif dropbox_temp_link == "not_found":
                                return self.write_api_response('', False, 'File does not exist')
                            dropbox_videos_ds['multi_temp_links_ds'].append([video_data[0], dropbox_temp_link])
                    # Get temporary share link for the video
                    dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_recorded_video_path'])
                    if not dropbox_temp_link:
                        return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
                    elif dropbox_temp_link == "not_found":
                        return self.write_api_response('', False, 'File does not exist')
                    dropbox_videos_ds['temp_link'] = dropbox_temp_link
                    url_info = {
                        'duration_seconds': video_duration_seconds,
                        'container_format': video_container_format,
                        'start_time': start_time,
                        'logo_url': self.eg_hosttable_meta['logo_header'],
                        **dropbox_videos_ds
                    }
                    encoded_info = base64.b64encode(escape.json_encode(url_info).encode("utf-8")).decode("utf-8")
                    url = "%s/static/media/dropbox_live_class_recording_player_android_webview.html?digest=%s" % (self.eg_hosttable_meta['fqdn'], encoded_info)
                    return self.write_api_response(url)

    async def post(self, version):
        action = self.get_body_argument('action', None)
        if action == 'get_about_exam_url':
            # TODO: Depreceate this "action" after updates in app are live which use the "get_homedashboard_screen_details" action
            # This action gets the first article of that exam as per the sorting decided by Content Writing team
            # TODO: Add user login check after consulting with Android team
            l2_id = int(self.get_body_argument('l2_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT post_url_slug
                    FROM eg_l2_exam_article_data
                    WHERE l2_id = $1 AND visibility = 9
                    ORDER BY popularity
                    LIMIT 1;
                    '''
                about_exam_url = await connection.fetchval(q, l2_id)
            if not about_exam_url:
                return self.write_api_response("", False, "No exam article published for this exam yet")
            else:
                absolute_url = "%s/exam-info/%s?pextn=true" % (self.eg_hosttable_meta['fqdn'], about_exam_url)
                return self.write_api_response(absolute_url)

        elif action == 'get_zoom_sdk_initialization_credentials':
            def generateJWTToken(api_key, api_secret):
                payload = {
                    "appKey": api_key,
                    "iat": round(datetime.utcnow().timestamp()),
                    "exp": round(datetime.utcnow().timestamp()) + 24*60*60,
                    "tokenExp": round(datetime.utcnow().timestamp()) + 24*60*60,
                }
                encoded_jwt  = jwt.encode(payload, api_secret, algorithm="HS256")
                return encoded_jwt.decode()

            if not self.current_user:
                return self.write_api_response("", False, "User not logged in")

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ZAP.zoom_sdk_client_id, ZAP.zoom_sdk_client_secret
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.ID = SLC.zoom_account_id
                    WHERE LCC.origin_wl_id = $1 AND SLC.zoom_account_id IS NOT NULL;
                    '''
                db_result_active_account = await connection.fetchrow(q, self.eg_hosttable_prefix)

            if db_result_active_account is None:
                return self.write_api_response("", False, "Please wait for host to join the meeting")

            response_ds = {
                'zoom_android_sdk_key': db_result_active_account['zoom_sdk_client_id'],
                'zoom_android_sdk_secret': db_result_active_account['zoom_sdk_client_secret']
            }
            jwt_token = await IOLoop.current().run_in_executor(None, generateJWTToken, response_ds['zoom_android_sdk_key'], response_ds['zoom_android_sdk_secret'])
            response_ds['jwt_token'] = jwt_token
            return self.write_api_response(response_ds)

        elif action == 'get_meeting_autorenew_time':
            # TODO: Remove this action once force update has been pushed. This action has been depreceated in favor of action "get_meeting_autorenew_time_and_zoom_host_id"
            if not self.current_user:
                return self.write_api_response("", False, "User not logged in")
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            async with self.settings['pool'].acquire() as connection:
                # The query is written with much extra "WHERE" arguments than just "ID" because it serves as
                # an extra security measure from exploits happening by API
                q = '''
                    SELECT SLC.host_join_time
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    INNER JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID
                    WHERE SLC.ID = $1 AND PT.user_id = $2;
                    ''' % self.eg_hosttable_prefix
                db_result_host_join_time = await connection.fetchrow(q, live_class_schedule_id, self.current_user)
            if db_result_host_join_time is None:
                return self.write_api_response("", False, "Invalid schedule data")
            elif db_result_host_join_time['host_join_time'] is None:
                return self.write_api_response("", False, "Please wait for host to join the meeting")
            else:
                meeting_autorenew_time =  db_result_host_join_time['host_join_time'] + timedelta(seconds=int(os.getenv('MAX_ZOOM_MEETING_SECONDS_BEFORE_AUTORENEW')))
                return self.write_api_response(str(meeting_autorenew_time))

        elif action == 'get_meeting_autorenew_time_and_zoom_host_id':
            if not self.current_user:
                return self.write_api_response("", False, "User not logged in")
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))

            async with self.settings['pool'].acquire() as connection:
                # The query is written with much extra "WHERE" arguments than just "ID" because it serves as
                # an extra security measure from exploits happening by API
                q = '''
                    SELECT ZAP.zoom_user_id, SLC.host_join_time, ZAP.is_account_paid
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $2
                    INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.ID = SLC.zoom_account_id
                    WHERE SLC.ID = $1;
                    ''' % self.eg_hosttable_prefix
                db_result_meeting_data = await connection.fetchrow(q, live_class_schedule_id, self.current_user)

                # Update the attendee count in the table
                q = '''
                    SELECT COUNT(1)
                    FROM eg_zoom_scheduled_class_attendee_data
                    WHERE zoom_schedule_id = $1 AND attendee_user_id = $2;
                    '''
                user_already_added = await connection.fetchval(q, live_class_schedule_id, self.current_user)
                if not user_already_added:
                    q = '''
                        INSERT INTO eg_zoom_scheduled_class_attendee_data(zoom_schedule_id, attendee_user_id)
                        VALUES($1, $2);
                        '''
                    await connection.execute(q, live_class_schedule_id, self.current_user)

            if db_result_meeting_data is None:
                return self.write_api_response("", False, "Invalid schedule data")
            elif db_result_meeting_data['host_join_time'] is None:
                return self.write_api_response("", False, "Please wait for host to join the meeting")
            else:
                if db_result_meeting_data['is_account_paid']:
                    # When the account is paid, then there is no need to autorenew the meeting. Therefore for reverse compatibility reasons
                    # we are keeping the renew time so large (2 days) that existing apps will also work without needing any force update.
                    meeting_autorenew_time = db_result_meeting_data['host_join_time'] + timedelta(seconds=172800)
                else:
                    meeting_autorenew_time = db_result_meeting_data['host_join_time'] + timedelta(seconds=int(os.getenv('MAX_ZOOM_MEETING_SECONDS_BEFORE_AUTORENEW')))

                response_ds = {
                    'host_zoom_user_id': db_result_meeting_data['zoom_user_id'],
                    'meeting_autorenew_time': str(meeting_autorenew_time)
                }
                return self.write_api_response(response_ds)

        elif action == 'get_renewed_zoom_meeting_credentials':
            def generateJWTToken(api_key, api_secret):
                payload = {
                    "appKey": api_key,
                    "iat": round(datetime.utcnow().timestamp()),
                    "exp": round(datetime.utcnow().timestamp()) + 24*60*60,
                    "tokenExp": round(datetime.utcnow().timestamp()) + 24*60*60,
                }
                encoded_jwt  = jwt.encode(payload, api_secret, algorithm="HS256")
                return encoded_jwt.decode()
            async def getZoomSDKCredentials(zoom_meeting_id, zoom_meeting_password, zoom_sdk_client_id, zoom_sdk_client_secret):
                response_ds = {
                    'meeting_id': zoom_meeting_id,
                    'meeting_password': zoom_meeting_password,
                    'zoom_android_sdk_key': zoom_sdk_client_id,
                    'zoom_android_sdk_secret': zoom_sdk_client_secret
                }
                jwt_token = await IOLoop.current().run_in_executor(None, generateJWTToken, zoom_sdk_client_id, zoom_sdk_client_secret)
                response_ds['jwt_token'] = jwt_token
                return response_ds
            '''
            CASE 1- This API is required to get zoom meeting credentials when joining a live class associated with the existing "live_class_schedule_id"
            CASE 2- This API is called by android devices after "MAX_ZOOM_MEETING_SECONDS_BEFORE_AUTORENEW" interval
            to obatin the new zoom meeting credentials associated with the existing "live_class_schedule_id".
            '''
            if not self.current_user:
                return self.write_api_response("", False, "User not logged in")
            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            # is_meeting_host is specially used for android and IOS for host to join the live class.
            is_meeting_host = self.get_body_argument('is_meeting_host', None)
            async with self.settings['pool'].acquire() as connection:
                # TODO: We have removed the check for now to achieve quick URL sharing. Its will be removed immediately after Vaibhav updates the Android code.
                # The query is written with much extra "WHERE" arguments than just "ID" because it serves as
                # an extra security measure from exploits happening by API
                q = '''
                    SELECT SLC.zoom_meeting_id, SLC.zoom_meeting_password, SLC.host_join_time, SLC.lecture_name, SLC.host_explicitly_ended_meeting, SLC.zoom_account_id, SLC.is_free, SLC.last_ping_from_host, ZAP.is_meeting_active, LCC.ID AS live_class_course_id, PT.user_id AS user_purchased_live_class, ZAP.zoom_sdk_client_id, ZAP.zoom_sdk_client_secret
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $1
                    LEFT JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.ID = SLC.zoom_account_id
                    WHERE SLC.ID = $2;
                    ''' % self.eg_hosttable_prefix
                db_result_data = await connection.fetchrow(q, self.current_user, live_class_schedule_id)

            if db_result_data is None:
                return self.write_api_response("", False, "Invalid schedule data")
            else:
                # is_meeting_host` implies that the request came from Android or iOS to host a live class.
                if is_meeting_host:
                    if db_result_data['host_explicitly_ended_meeting']:
                        return self.write_api_response("", False, "Meeting has already ended")
                    if db_result_data['zoom_sdk_client_id'] is None or db_result_data['zoom_sdk_client_secret'] is None:
                        return self.write_api_response("", False, "Meeting credentials not available")
                    # Resetting the 'eg_user' cookie to extend its expiry for host.
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT token
                            FROM eg_%s_login_session
                            WHERE user_id = $1;
                            ''' % self.eg_hosttable_prefix
                        token = await connection.fetchval(q, self.current_user)
                    self.auth_data_set(self.current_user, token, mode=1)
                    response_ds = await getZoomSDKCredentials(db_result_data['zoom_meeting_id'], db_result_data['zoom_meeting_password'], db_result_data['zoom_sdk_client_id'], db_result_data['zoom_sdk_client_secret'])
                    return self.write_api_response(response_ds)
                if db_result_data['last_ping_from_host'] is None:
                    return self.write_api_response("", False, "Please wait for host to join the meeting")
                elif db_result_data['zoom_account_id'] is None or db_result_data['host_explicitly_ended_meeting']:
                    return self.write_api_response("", False, "Meeting has already ended")
                else:
                    if db_result_data['zoom_sdk_client_id'] is None or db_result_data['zoom_sdk_client_secret'] is None:
                        return self.write_api_response("", False, "Meeting credentials not available")

                    # Restrict live class access to users who have not purchased or obtained free access and access level above 7.
                    async with self.settings['pool'].acquire() as connection:
                        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                        all_live_class_courses_id = await connection.fetchval(q, 'all_live_class_courses_id')
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions AS PT
                            WHERE live_class_course_id = $1 AND user_id = $2;
                            ''' % self.eg_hosttable_prefix
                        all_live_class_course_purchased = await connection.fetchval(q, int(all_live_class_courses_id), self.current_user)
                    if not all_live_class_course_purchased and not db_result_data['user_purchased_live_class'] and not db_result_data["is_free"] and self.access_level > 7:
                        return self.write_api_response("", False, "", db_result_data['live_class_course_id'])
                        
                    if self.x_device_auth_mech == 'header_based' or self.isMobile() == 'ios' or self.isMobile() == 'android':
                        # Control here implies that request came from android app
                        response_ds = await getZoomSDKCredentials(db_result_data['zoom_meeting_id'], db_result_data['zoom_meeting_password'], db_result_data['zoom_sdk_client_id'], db_result_data['zoom_sdk_client_secret'])
                        return self.write_api_response(response_ds)
                    else:
                        # Control here implies that request came from browser
                        def getSignature(api_key, api_secret, meeting_id, role):
                            payload = {
                                'sdkKey': api_key,
                                'appKey': api_key,
                                'mn': meeting_id,
                                'role': role,
                                "iat": round(datetime.utcnow().timestamp()),
                                "exp": round(datetime.utcnow().timestamp()) + 24*60*60
                            }
                            return jwt.encode(payload, api_secret, algorithm='HS256').decode(encoding="utf-8")

                        role = "0"                      # 0 stands for "Participiant"
                        signature = await IOLoop.current().run_in_executor(None, getSignature, db_result_data['zoom_sdk_client_id'], db_result_data['zoom_sdk_client_secret'], db_result_data['zoom_meeting_id'], role)
                        url_info = {
                            'zoom_sdk_client_id': db_result_data['zoom_sdk_client_id'],
                            'signature': signature,
                            'zoom_meeting_id': db_result_data['zoom_meeting_id'],
                            'user_name': self.current_user_name,
                            'zoom_meeting_password': db_result_data['zoom_meeting_password'],
                            'live_class_schedule_id': live_class_schedule_id,
                            'lecture_name': db_result_data['lecture_name'],
                            'recording_enabled': False,
                            'role': role
                        }
                        encoded_info = base64.b64encode(escape.json_encode(url_info).encode("utf-8")).decode("utf-8")
                        response_ds = "/api/v1/generic_handler?action=live_class&sub_action=host_live_class&digest=%s" % encoded_info
                        return self.write_api_response(response_ds)

        elif action == 'get_l2_exam_details_on_homedashboard':
            # TODO: Add user login check after consulting with Android team
            l2_id = int(self.get_body_argument('l2_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT post_url_slug
                    FROM eg_l2_exam_article_data
                    WHERE l2_id = $1 AND visibility = 9
                    ORDER BY popularity
                    LIMIT 1;
                    '''
                db_result_value_about_exam_url = await connection.fetchval(q, l2_id)

                q = '''
                    SELECT L0.ID AS l0_id, L0.exam_name AS l0_name, L2.extra_exam_data AS extra_exam_data
                    FROM eg_exams AS L2
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L2.ID = $1;
                    '''
                db_result_row_exam_data = await connection.fetchrow(q, l2_id)
                if db_result_row_exam_data is None:
                    return self.write_api_response("", False, "Invalid L2 Id")

            about_exam_url, exam_rating, selected_students = None, None, None
            if db_result_value_about_exam_url:
                about_exam_url = "%s/exam-info/%s?pextn=true" % (self.eg_hosttable_meta['fqdn'], db_result_value_about_exam_url)

            if db_result_row_exam_data['extra_exam_data']:
                extra_exam_data_decoded = escape.json_decode(db_result_row_exam_data['extra_exam_data'])
                # Currently the way the logic is written to store "extra_exam_data" in backend is to not check empty values of
                # keys "exam_rating" and "selected_students". Hence we are checking here until that logic is fixed.
                if extra_exam_data_decoded.get('exam_rating'):
                    exam_rating = extra_exam_data_decoded['exam_rating']
                if extra_exam_data_decoded.get('selected_students'):
                    selected_students = extra_exam_data_decoded['selected_students']

            response_ds = {
                'l0_name': db_result_row_exam_data['l0_name'],
                'l0_id': db_result_row_exam_data['l0_id'],
                'about_exam_url': about_exam_url,
                'exam_rating': exam_rating,
                'selected_students': selected_students
            }
            return self.write_api_response(response_ds)

        elif action == 'decode_login_cookie_data':
            login_auth_mode = 1
            # Below is the same mechanism to retrieve "auth_data_raw" as defined in function "auth_data_get" in "base.py".
            # However we are not using the function here because it returns an decode structured array of "auth_data_get", when we only needed the raw string.
            # Also we didn't prefer to use the same function here and then later merge it back to raw string, because that would have assumption of original raw format.
            # The primary reason for making this handler was to assist Android app to decode the login cookie obtained via the web-view SSO implementation.
            # Additionally because "Android" passes the header 'X-Device-Accept', therefore we cannot use "self.x_device_auth_mech" to obtain "auth_mech_value" as the data is retrieved via "cookie"
            auth_mech_value = MULTIUSE_AUTH_MODES[login_auth_mode][XDA_MECHANISMS["DEFAULT"]]
            cookie_data = self.get_secure_cookie(auth_mech_value, max_age_days=MULTIUSE_AUTH_MODES[login_auth_mode]['lifetime'])
            if cookie_data:
                auth_data_raw = cookie_data.decode()
                return self.write_api_response(auth_data_raw)
            else:
                return self.write_api_response("", False, "Invalid cookie data")

        elif action == 'get_dropbox_recorded_video_play_url':
            if not self.current_user:
                return self.write_api_response("", False, "Please login or sign up to access this recorded class.")

            live_class_schedule_id = int(self.get_body_argument('live_class_schedule_id'))
            start_time = float(self.get_body_argument('start_time', 0))            # This value is in second and can have decimal values
            request_for_download = self.get_body_argument('request_for_download', None)         # This variable is optional and serves to include L2 ID and name within the response URL.
            additional_select_q1, additional_select_q2, additional_join_q = "", "", ""
            if request_for_download is not None:
                additional_select_q1 = ", x2.l2_id, x2.exam_name"
                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    additional_select_q2 = ", LCC.l2_id, EE.exam_name"
                    additional_join_q = "INNER JOIN eg_exams AS EE ON EE.ID = LCC.l2_id"
                else:
                    additional_select_q2 = ", LCC.l2_id, COALESCE(EES.exam_name, EE.exam_name) AS exam_name"
                    additional_join_q = '''
                        INNER JOIN eg_exams AS EE ON EE.ID = LCC.l2_id
                        INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                        ''' % self.eg_hosttable_prefix
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(PT.ID) AS is_purchased, SLC.is_free, SLC.course_id
                    FROM eg_live_class_courses AS LCC
                    INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $1
                    WHERE SLC.ID = $2
                    GROUP BY SLC.course_id, SLC.is_free;
                    ''' % self.eg_hosttable_prefix
                user_authorized = await connection.fetchrow(q, self.current_user, live_class_schedule_id)

                if not user_authorized:
                    return self.write_api_response("", False, "Invalid schedule data")    # error msg for invalid schedule live class id.

                # If users with an access level of above 7, check user is authorized to play live class recorded video or not.
              
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                all_video_courses_id = await connection.fetchval(q, 'all_video_courses_id')
                q = '''
                    SELECT COUNT(1)
                    FROM eg_%s_payment_transactions AS PT
                    WHERE video_course_id = $1 AND user_id = $2;
                    ''' % self.eg_hosttable_prefix
                all_video_course_purchased = await connection.fetchval(q, int(all_video_courses_id), self.current_user)
                
                if not all_video_course_purchased and not user_authorized['is_purchased'] and not user_authorized['is_free'] and self.access_level > 7:
                    return self.write_api_response("", False, "", user_authorized['course_id'])
                
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.dropbox_recorded_video_path, x2.multi_quality_data %s
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT SLC.dropbox_recorded_video_path, SLC.multi_quality_data %s
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        %s
                        WHERE SLC.ID = $1 AND LCC.origin_wl_id = $2
                    ) AS x2;
                    ''' % (additional_select_q1, additional_select_q2, additional_join_q)
                db_row_dropbox_data = await connection.fetchrow(q, live_class_schedule_id, self.eg_hosttable_prefix)
            if db_row_dropbox_data is None:
                return self.write_api_response("", False, "Invalid schedule data")
            else:
                if db_row_dropbox_data['dropbox_recorded_video_path'] is None:
                    return self.write_api_response("", False, "Video not recorded for this class")
                # Extract information encoded in filename
                file_name_properties = re.search("- ([0-9.]+)\.([a-zA-Z0-9]+)", db_row_dropbox_data['dropbox_recorded_video_path'])
                video_duration_seconds = float(file_name_properties.group(1))
                video_container_format = file_name_properties.group(2)
                dropbox_videos_ds = dict()
                if request_for_download is not None:
                    dropbox_videos_ds['l2_id'] = db_row_dropbox_data['l2_id']
                    dropbox_videos_ds['l2_name'] = db_row_dropbox_data['exam_name']
                if db_row_dropbox_data['multi_quality_data'] is not None:
                    # Get multi quality links for the video
                    dropbox_videos_ds['multi_temp_links_ds'] = []
                    multi_quality_data = escape.json_decode(db_row_dropbox_data["multi_quality_data"])
                    for video_data in multi_quality_data:
                        # 480p was not working for live class recorded videos on mobile devices
                        if video_data[0] == 480:
                            continue
                        # 540p video will be the source for the player when 480p is selected by the user
                        if video_data[0] == 540:
                            video_data[0] = 480
                        dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], video_data[2])
                        if not dropbox_temp_link:
                            return self.write_api_response('', False, "An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it")
                        elif dropbox_temp_link == "not_found":
                            return self.write_api_response('', False, 'File does not exist')
                        dropbox_videos_ds['multi_temp_links_ds'].append([video_data[0], dropbox_temp_link])
                # Get temporary share link for the video
                dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_recorded_video_path'])
                if not dropbox_temp_link:
                    return self.write_api_response('', False, "An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it")
                elif dropbox_temp_link == "not_found":
                    return self.write_api_response('', False, 'File does not exist')
                dropbox_videos_ds['temp_link'] = dropbox_temp_link

                async with self.settings['pool'].acquire() as connection:
                    xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_zoom_live_class_recorded_video_play_analytics (live_class_schedule_id, origin_wl_id, user_id, xda_device_id)
                            VALUES ($1, $2, $3, $4);
                            '''
                        await connection.execute(q, live_class_schedule_id, self.eg_hosttable_prefix, self.current_user, xda_device_ids_ds['xda_device_id'])

                url_info = {
                    'duration_seconds': video_duration_seconds,
                    'container_format': video_container_format,
                    'start_time': start_time,
                    'logo_url': self.eg_hosttable_meta['logo_header'],
                    **dropbox_videos_ds
                }
                encoded_info = base64.b64encode(escape.json_encode(url_info).encode("utf-8")).decode("utf-8")
                url = "%s/static/media/dropbox_live_class_recording_player_android_webview.html?digest=%s" % (self.eg_hosttable_meta['fqdn'], encoded_info)
                return self.write_api_response(url)

        elif action == 'get_video_course_selected_video_play_url':
            if not self.current_user:
                return self.write_api_response("", False, "Please login or sign up to access this video.")

            course_id = int(self.get_body_argument('course_id'))
            video_id = int(self.get_body_argument('video_id'))
            start_time = float(self.get_body_argument('start_time', 0))            # This value is in second and can have decimal values
            request_for_download = self.get_body_argument('request_for_download', None)
            dropbox_videos_ds = dict()
            additional_select_q1 = ""
            additional_select_q2 = ""
            additional_join_q = ""
            if request_for_download is not None:
                additional_select_q1 = ", x2.l2_id, x2.exam_name"
                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    additional_select_q2 = ", VC.l2_id, EE.exam_name"
                    additional_join_q = "INNER JOIN eg_exams AS EE ON EE.ID = VC.l2_id"
                else:
                    additional_select_q2 = ", VC.l2_id, COALESCE(EES.exam_name, EE.exam_name) AS exam_name"
                    additional_join_q = '''
                        INNER JOIN eg_exams AS EE ON EE.ID = VC.l2_id
                        INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EE.ID
                        ''' % self.eg_hosttable_prefix
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.is_free, x2.dropbox_video_path, x2.duration::FLOAT, x2.multi_quality_data, x2.validity %s
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT CVM.is_free IS TRUE AS is_free, CDV.dropbox_video_path, CDV.duration, CDV.multi_quality_data, VC.validity %s
                        FROM eg_video_courses AS VC
                        %s
                        INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                        INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                        WHERE (VC.origin_wl_id = $1 OR CDV.share_with_other_domains IS TRUE) AND VC.ID = $2 AND CDV.ID = $3 AND CDV.active
                    ) AS x2;
                    ''' % (additional_select_q1, additional_select_q2, additional_join_q)
                db_row_dropbox_data = await connection.fetchrow(q, self.eg_hosttable_prefix, course_id, video_id)
                if db_row_dropbox_data is None:
                    return self.write_api_response("", False, "Invalid video and course id")
                else:
                    additional_q = ""
                    optional_select_q = "COUNT(1)"
                    arguments_list = [[course_id], self.current_user]
                    if db_row_dropbox_data['validity'] is not None:
                        optional_select_q = "date_created + (INTERVAL '1 DAY' * $3) AS video_course_expiry_date"
                        additional_q = "AND CURRENT_DATE <= date_created + (INTERVAL '1 DAY' * $4)"
                        arguments_list.append(db_row_dropbox_data['validity'])
                        arguments_list.append(db_row_dropbox_data['validity'])
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                    all_video_courses_id = await connection.fetchval(q, 'all_video_courses_id')
                    if all_video_courses_id:
                        arguments_list[0].append(int(all_video_courses_id))
                    q = '''
                        SELECT %s
                        FROM eg_%s_payment_transactions AS PT
                        WHERE video_course_id = ANY($1::INT[]) AND user_id = $2 %s;
                        ''' % (optional_select_q, self.eg_hosttable_prefix, additional_q)
                    user_has_subscription = await connection.fetchval(q, *arguments_list)
                    # If users with an access level of above 7, check user is authorized to play video or not.
                    if not user_has_subscription and not db_row_dropbox_data["is_free"] and self.access_level > 7:
                        return self.write_api_response("", False, "Video is not free and you don't have the subscription to play.")
                    if request_for_download is not None:
                        dropbox_videos_ds['l2_id'] = db_row_dropbox_data['l2_id']
                        dropbox_videos_ds['l2_name'] = db_row_dropbox_data['exam_name']
                        dropbox_videos_ds['video_course_expiry'] = None
                        if user_has_subscription and db_row_dropbox_data['validity'] is not None:
                            dropbox_videos_ds['video_course_expiry'] = user_has_subscription.strftime('%Y-%m-%d %H:%M:%S')

            if db_row_dropbox_data['multi_quality_data'] is not None:
                # Get multi quality links for the video
                dropbox_videos_ds['multi_temp_links_ds'] = []
                multi_quality_data = escape.json_decode(db_row_dropbox_data["multi_quality_data"])
                for video_data in multi_quality_data:
                    # 480p was not working for live class recorded videos on mobile devices
                    if video_data[0] == 480:
                        continue
                    # 540p video will be the source for the player when 480p is selected by the user
                    if video_data[0] == 540:
                        video_data[0] = 480
                    dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], video_data[2])
                    if not dropbox_temp_link:
                        return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
                    elif dropbox_temp_link == "not_found":
                        return self.write_api_response('', False, 'File does not exist')
                    dropbox_videos_ds['multi_temp_links_ds'].append([video_data[0], dropbox_temp_link])
            # Get temporary share link for the video
            dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_video_path'])
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
            elif dropbox_temp_link == "not_found":
                return self.write_api_response('', False, 'File does not exist')
            dropbox_videos_ds['temp_link'] = dropbox_temp_link
            # Update database with video play count if the share URL was successfully generated, because in case of api errors it will prevent wrongful increment.
            # We an consider getting URL as a temporary good measure of the play count because all the client devices are created such that they ask for video play URL only when its getting played.
            async with self.settings['pool'].acquire() as connection:
                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                async with connection.transaction():
                    q = '''
                        UPDATE eg_video_courses_dropbox_videos
                        SET total_views = total_views + 1
                        WHERE ID = $1;
                        '''
                    await connection.execute(q, video_id)

                    q = '''
                        INSERT INTO eg_dropbox_video_play_analytics (video_id, origin_wl_id, user_id, xda_device_id)
                        VALUES ($1, $2, $3, $4);
                        '''
                    await connection.execute(q, video_id, self.eg_hosttable_prefix, self.current_user, xda_device_ids_ds['xda_device_id'])

            # Encode information in URL and send back the response
            url_info = {
                'duration_seconds': db_row_dropbox_data["duration"],
                'container_format': db_row_dropbox_data['dropbox_video_path'].rsplit(".", 1)[1],
                'start_time': start_time,
                'logo_url': self.eg_hosttable_meta['logo_header'],
                **dropbox_videos_ds
            }
            encoded_info = base64.b64encode(escape.json_encode(url_info).encode("utf-8")).decode("utf-8")
            url = "%s/static/media/dropbox_live_class_recording_player_android_webview.html?digest=%s" % (self.eg_hosttable_meta['fqdn'], encoded_info)
            return self.write_api_response(url)

        elif action == 'get_video_course_details_for_multi_course_dashboard_ui':
            course_ids = escape.json_decode(self.get_body_argument('course_ids'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT VC.ID, VC.course_name, VC.course_logo_mobile, COUNT(1) AS total_videos, VC.validity
                    FROM eg_video_courses AS VC
                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                    WHERE VC.origin_wl_id = $1 AND VC.ID = ANY($2::INT[]) AND CDV.active
                    GROUP BY VC.ID
                    ORDER BY VC.date_created DESC;
                    '''
                db_result_video_course_details = await connection.fetch(q, self.eg_hosttable_prefix, course_ids)
            if version == "1":
                response_ds = [[db_row['id'], db_row['course_name'], db_row['course_logo_mobile'], db_row['total_videos'], db_row['validity']] for db_row in db_result_video_course_details]
            elif version == "2":
                response_ds = []
                for db_row in db_result_video_course_details:
                    video_course_purchased = False
                    validity = db_row['validity']
                    if self.current_user:
                        additional_q = ""
                        arguments_list = [[db_row['id']], self.current_user]
                        async with self.settings['pool'].acquire() as connection:
                            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                            all_video_courses_id = await connection.fetchval(q, 'all_video_courses_id')
                        if all_video_courses_id:
                            arguments_list[0].append(int(all_video_courses_id))
                        if validity is not None:
                            additional_q = "AND CURRENT_DATE <= date_created + (INTERVAL '1 DAY' * $3)"
                            arguments_list.append(validity)
                        async with self.settings['pool'].acquire() as connection:
                            q = '''
                                SELECT COUNT(1)
                                FROM eg_%s_payment_transactions AS PT
                                WHERE video_course_id = ANY($1::INT[]) AND user_id = $2 %s;
                                ''' % (self.eg_hosttable_prefix, additional_q)
                            video_course_purchased = bool(await connection.fetchval(q, *arguments_list))
                            if video_course_purchased and validity is not None:
                                q = '''
                                    SELECT date_created + (INTERVAL '1 DAY' * $1) AS video_course_expiry_date
                                    FROM eg_%s_payment_transactions AS PT
                                    WHERE video_course_id = ANY($2::INT[]) AND user_id = $3;
                                    ''' % self.eg_hosttable_prefix
                                video_course_expiry = await connection.fetchval(q, validity, arguments_list[0], self.current_user)
                                validity = video_course_expiry.strftime('%Y-%m-%d %H:%M:%S')  # We send the Video Course Expiry date in place of validity when the course is purchased.
                    response_ds.append([db_row['id'], db_row['course_name'], db_row['course_logo_mobile'], db_row['total_videos'], validity, video_course_purchased])
            return self.write_api_response(response_ds)

        elif action == 'get_study_material_dropbox_file_url':
            if not self.current_user:
                return self.write_api_response("", False, "User not logged in")

            course_id = int(self.get_body_argument('course_id'))
            video_id = int(self.get_body_argument('video_id'))
            dropbox_file_id = self.get_body_argument('dropbox_file_id')

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.is_free, x2.study_material, x2.validity, x2.l2_id, x2.l2_name
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT CVM.is_free IS TRUE AS is_free, CDV.study_material, VC.validity, L2.id AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name
                        FROM eg_video_courses AS VC
                        INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                        INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                        INNER JOIN eg_exams AS L2 ON L2.id = VC.l2_id
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE VC.origin_wl_id = $1 AND VC.ID = $2 AND CDV.ID = $3 AND CDV.active
                    ) AS x2;
                    ''' % self.eg_hosttable_prefix
                db_row_dropbox_data = await connection.fetchrow(q, self.eg_hosttable_prefix, course_id, video_id)
                if db_row_dropbox_data is None:
                    return self.write_api_response("", False, "Invalid video and course id")
                else:
                    # If user access level is greater than 7, check the video is free or not then check if the use has bought the course
                    if not db_row_dropbox_data["is_free"] and self.access_level > 7:
                        additional_q = ""
                        arguments_list = [[course_id], self.current_user]
                        if db_row_dropbox_data['validity'] is not None:
                            additional_q = "AND CURRENT_DATE <= date_created + (INTERVAL '1 DAY' * $3)"
                            arguments_list.append(db_row_dropbox_data['validity'])
                        
                        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                        all_video_courses_id = await connection.fetchval(q, 'all_video_courses_id')
                        if all_video_courses_id:
                            arguments_list[0].append(int(all_video_courses_id))
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions AS PT
                            WHERE video_course_id = ANY($1::INT[]) AND user_id = $2 %s;
                            ''' % (self.eg_hosttable_prefix, additional_q)
                        user_has_subscription = await connection.fetchval(q, *arguments_list)
                        if not user_has_subscription:
                            return self.write_api_response("", False, "Video is not free and you don't have the subscription to view.")

                study_material_data = escape.json_decode(db_row_dropbox_data['study_material'])
                for file_data in study_material_data:
                    if dropbox_file_id in file_data:
                        dropbox_study_material_file_path = file_data[2]

            # Get temporary share link for the video
            dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], dropbox_study_material_file_path)
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
            elif dropbox_temp_link == "not_found":
                return self.write_api_response('', False, 'File does not exist')
            return self.write_api_response(
                {
                    "dropbox_temp_link" : dropbox_temp_link, 
                    "l2_id" : db_row_dropbox_data["l2_id"], 
                    "l2_name" : db_row_dropbox_data["l2_name"]
                }
            )

        elif action == 'get_live_class_study_material_dropbox_file_url':
            if not self.current_user:
                return self.write_api_response("", False, "User not logged in")

            course_id = int(self.get_body_argument('course_id'))
            live_class_id = int(self.get_body_argument('live_class_id'))
            dropbox_file_id = self.get_body_argument('dropbox_file_id')

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.is_free, x2.study_material, x2.l2_id, x2.l2_name
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT SLC.is_free IS TRUE AS is_free, SLC.study_material, L2.id AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        INNER JOIN eg_exams AS L2 ON L2.id = LCC.l2_id
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE LCC.origin_wl_id = $1 AND LCC.ID = $2 AND SLC.ID = $3
                    ) AS x2;
                    ''' % self.eg_hosttable_prefix
                db_row_dropbox_data = await connection.fetchrow(q, self.eg_hosttable_prefix, course_id, live_class_id)
                if db_row_dropbox_data is None:
                    return self.write_api_response("", False, "Invalid live class id and course id")
                else:
                    # If user access level is greater than 7, check the video is free or not then check if the use has bought the course
                    if not db_row_dropbox_data["is_free"] and self.access_level > 7:
                        lcco_ids_list = [course_id]
                        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                        all_live_class_courses_id = await connection.fetchval(q, 'all_live_class_courses_id')
                        if all_live_class_courses_id:
                            lcco_ids_list.append(int(all_live_class_courses_id))
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions AS PT
                            WHERE live_class_course_id = ANY($1::INT[]) AND user_id = $2;
                            ''' % (self.eg_hosttable_prefix)
                        user_has_subscription = await connection.fetchval(q, lcco_ids_list, self.current_user)
                        if not user_has_subscription:
                            return self.write_api_response("", False, "Live class is not free and you don't have the subscription to view.")

                study_material_data = escape.json_decode(db_row_dropbox_data['study_material'])
                for file_data in study_material_data:
                    if dropbox_file_id in file_data:
                        dropbox_study_material_file_path = file_data[2]

            # Get temporary share link for the live class
            dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], dropbox_study_material_file_path)
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
            elif dropbox_temp_link == "not_found":
                return self.write_api_response('', False, 'File does not exist')
            return self.write_api_response(
                {
                    "dropbox_temp_link" : dropbox_temp_link, 
                    "l2_id" : db_row_dropbox_data["l2_id"], 
                    "l2_name" : db_row_dropbox_data["l2_name"]
                }
            )

        elif action == 'get_ebook_course_selected_ebook_open_url':
            if not self.current_user:
                return self.write_api_response("", False, "Please login or sign up to access this E-Book.")

            course_id = int(self.get_body_argument('course_id'))
            dropbox_ebook_file_id = self.get_body_argument('dropbox_ebook_file_id')
            request_for_download = self.get_body_argument('request_for_download', None)
            default_ebook = self.get_body_argument('default_ebook', None)

            async with self.settings['pool'].acquire() as connection:
                additional_join = ""
                additional_select_q1 = ""
                additional_select_q2 = ""
                if request_for_download is not None:
                    additional_select_q1 = ', x2.l2_id, x2.l2_name'
                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id'] or default_ebook == 'true':
                        additional_join = 'INNER JOIN eg_exams AS EGE ON EGE.id = EBC.l2_id'
                        additional_select_q2 = ', EGE.id AS l2_id, EGE.exam_name AS l2_name'
                    else:
                        additional_join = '''
                            INNER JOIN eg_exams AS EGE ON EGE.id = EBC.l2_id
                            INNER JOIN eg_%s_exam_subscription AS EES ON EES.ID = EGE.ID
                            ''' % self.eg_hosttable_prefix
                        additional_select_q2 = ', EGE.id AS l2_id, COALESCE(EES.exam_name, EGE.exam_name) AS l2_name'

                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.is_free, x2.dropbox_ebook_path %s
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT CEBM.is_free IS TRUE AS is_free, CDEB.dropbox_ebook_path %s
                        FROM eg_ebook_courses AS EBC
                        INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                        INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.ID = CEBM.ebook_id
                        %s
                        WHERE (EBC.origin_wl_id = $1 OR CDEB.share_with_other_domains IS TRUE) AND EBC.ID = $2 AND CDEB.dropbox_ebook_file_id = $3 AND EBC.active
                    ) AS x2;
                    '''% (additional_select_q1, additional_select_q2, additional_join)
                db_row_dropbox_data = await connection.fetchrow(q, self.eg_hosttable_prefix, course_id, dropbox_ebook_file_id)
                if db_row_dropbox_data is None:
                    return self.write_api_response("", False, "Invalid ebook and course id")
                else:
                    # If user access level is greater than 7, check the ebook is free or not then check if the use has bought the course
                    if not db_row_dropbox_data["is_free"] and self.access_level > 7:
                        ebco_ids_list = [course_id]
                        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                        all_e_book_courses_id = await connection.fetchval(q, 'all_ebook_courses_id')
                        if all_e_book_courses_id:
                            ebco_ids_list.append(int(all_e_book_courses_id))
                        user_has_subscription = False
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions AS PT
                            WHERE ebook_course_id = ANY($1::INT[]) AND user_id = $2;
                            ''' % self.eg_hosttable_prefix
                        user_has_subscription = await connection.fetchval(q, ebco_ids_list, self.current_user)
                        if not user_has_subscription:
                            return self.write_api_response("", False, "Ebook is not free and you don't have the subscription to open.")
            # Get temporary share link for the ebook
            dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_ebook_path'])
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
            elif dropbox_temp_link == "not_found":
                return self.write_api_response('', False, 'File does not exist')
            # Update database with ebook play count if the share URL was successfully generated, because in case of api errors it will prevent wrongful increment.
            # We an consider getting URL as a temporary good measure of the play count because all the client devices are created such that they ask for ebook opening URL only when its getting opened.
            async with self.settings['pool'].acquire() as connection:
                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                async with connection.transaction():
                    q = '''
                        UPDATE eg_ebook_courses_dropbox_ebooks
                        SET total_views = total_views + 1
                        WHERE dropbox_ebook_file_id = $1
                        RETURNING ID;
                        '''
                    ebook_id = await connection.fetchval(q, dropbox_ebook_file_id)

                    q = "INSERT INTO eg_dropbox_ebook_analytics(ebook_id, origin_wl_id, user_id, xda_device_id) VALUES ($1, $2, $3, $4);"
                    await connection.execute(q, ebook_id, self.eg_hosttable_prefix, self.current_user, xda_device_ids_ds['xda_device_id'])
            if request_for_download is not None:
                return self.write_api_response({"dropbox_temp_link":dropbox_temp_link, "l2_id":db_row_dropbox_data["l2_id"], "l2_name":db_row_dropbox_data["l2_name"]})
            return self.write_api_response(dropbox_temp_link)

        elif action == 'get_testseries_data_with_l1_id':
            l1_id = self.get_body_argument('l1_id', None)
            if l1_id is None:
                return self.write_api_response("", False, "Invalid action")
            else:
                l1_id = int(l1_id)

            allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
            allowed_visiblity = [9]
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                show_in_review_tests = await connection.fetchval(q, 'ft_show_in_review_tests', self.eg_hosttable_prefix)
                if show_in_review_tests:
                    allowed_visiblity.append(7)

            if l1_id == -1:
                # -1 value of L1 id represents a special case because we know IDs cannot be negative. We went for this design to prevent having the complexity of a new argument in request.
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT key_name, key_value
                        FROM eg_cached_data_per_portal
                        WHERE key_name = ANY($1::TEXT[]) AND origin_wl_id = $2;
                        '''
                    db_result_cached_data = await connection.fetch(q, ['total_tests', 'total_quizes_count'], self.eg_hosttable_prefix)
                test_cached_data = {_['key_name'] : _['key_value'] for _ in db_result_cached_data}
                response_ds = {
                    'tag_wise_test_count': escape.json_decode(test_cached_data.get('total_tests', '{}')),
                    'quizes_count': test_cached_data['total_quizes_count']
                }
                return self.write_api_response(response_ds)

            else:
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT L2.ID, COALESCE(LL2.exam_name, L2.exam_name) AS exam_name, COALESCE(LL2.image_url, L2.image_url) AS image_url, COUNT(ETM.ID) AS total_tests_count
                        FROM eg_exams AS L2
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        INNER JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
                        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                        INNER JOIN eg_tests AS ET ON ET.section_ID = LL4.ID
                        INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID AND ETM.visibility = ANY($2::INT[]) AND ETM.origin_wl_id = ANY($3::INT[])
                        WHERE L2.parent_id = $1
                        GROUP BY L2.ID, LL2.ID
                        ORDER BY LL2.popularity;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    db_result_testseries_details = await connection.fetch(q, l1_id, allowed_visiblity, allowed_origin_wl_ids)
                response_ds = []
                for db_row in db_result_testseries_details:
                    response_ds.append([
                        db_row['id'],
                        db_row['exam_name'],
                        db_row['image_url'] if db_row['image_url'] else '/static/images/default_exam.png',
                        db_row['total_tests_count']
                    ])
                return self.write_api_response(response_ds)

        elif action == 'get_video_courses_with_l2_id':
            l2_id = self.get_body_argument('l2_id', None)
            l1_id = self.get_body_argument('l1_id', None)
            video_course_id = self.get_body_argument('video_course_id', None)
            if l1_id is None and l2_id is None:
                return self.write_api_response("", False, "Invalid action")
            optional_select_q, optional_join_q, conditional_where_q, optional_group_by_q, optional_limit_q = "", "", "", "", ""
            exam_id, q_arguments = None, [self.eg_hosttable_prefix, self.current_user]
            if l1_id is not None:
                optional_select_q = ", L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name"
                optional_join_q = "INNER JOIN eg_exams AS L2 ON L2.ID = VC.l2_id INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID" % self.eg_hosttable_prefix
                optional_group_by_q = ", L2.ID, l2_name"
                # -1 value of L1 id represents a special case because we know IDs cannot be negative. We went for this design to prevent having the complexity of a new argument in request.
                if l1_id == '-1':
                    optional_limit_q = "LIMIT 10"
                    if video_course_id is not None:
                        conditional_where_q = "AND VC.ID = ANY($3::INT[])"
                        q_arguments.append(escape.json_decode(video_course_id))
                else:
                    conditional_where_q = "AND L2.parent_id = $3"
                    exam_id = int(l1_id)
            else:
                conditional_where_q = " AND VC.l2_id = $3"
                exam_id = int(l2_id)
            if exam_id is not None:
                q_arguments.append(exam_id)
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT VC.ID, VC.course_name, VC.course_logo_desktop, VC.course_logo_mobile, VC.orig_price::FLOAT, VC.curr_price::FLOAT, VC.validity, COUNT(DISTINCT(CVM.ID)) AS total_videos, PT.video_course_id IS NOT NULL AS video_course_purchased, SUM(CDV.duration::FLOAT) AS course_duration, BOOL_AND(CVM.is_free IS TRUE) AS video_course_free_status %s
                    FROM eg_video_courses AS VC
                    INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                    INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.video_course_id = VC.ID AND PT.user_id = $2
                    %s
                    WHERE VC.origin_wl_id = $1 %s AND VC.active AND CDV.active
                    GROUP BY VC.ID, PT.video_course_id %s
                    ORDER BY VC.l2_id, VC.date_created DESC %s;
                    ''' % (optional_select_q, self.eg_hosttable_prefix, optional_join_q, conditional_where_q, optional_group_by_q, optional_limit_q)
                db_result_video_courses_details = await connection.fetch(q, *q_arguments)
                if self.isMobile() == 'ios':
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
                    portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)
            # If the device is iOS, we need to change the package price to one of the available iOS price tiers
            # The reason we went with the design to apply slab matching at an individual product level and not just on the final amount is to optimize for cases when the user purchase happens with only 1 product in the cart, in which case user will pay without realizing final price is getting changed.
            # This case was choosen for optimization, because it accounts for more than 80% of all transactions on portal.
            if self.isMobile() == 'ios':
                # Converting data into 'dict' type, as 'asyncpg.Record' is immutable
                db_result_video_courses_details = list(map(lambda row: dict(row), db_result_video_courses_details))
                for row in db_result_video_courses_details:
                    row['orig_price'] = getAppleTierClosestValue(row['orig_price'], portal_active_currency_code)
                    row['curr_price'] = getAppleTierClosestValue(row['curr_price'], portal_active_currency_code)
            response_ds = []
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                all_video_courses_id = await connection.fetchval(q, 'all_video_courses_id')
                q = '''
                    SELECT COUNT(1)
                    FROM eg_%s_payment_transactions AS PT
                    WHERE video_course_id = $1 AND user_id = $2;
                    ''' % (self.eg_hosttable_prefix)
                all_video_course_purchased =  await connection.fetchval(q, int(all_video_courses_id), self.current_user)
            for db_row in db_result_video_courses_details:
                video_course_validity = db_row['validity']
                if db_row['video_course_purchased'] and video_course_validity:
                    async with self.settings['pool'].acquire() as connection:
                        q = '''
                            SELECT date_created + (INTERVAL '1 DAY' * $1) AS video_course_expiry_date
                            FROM eg_%s_payment_transactions AS PT
                            WHERE video_course_id = ANY($2::INT[]) AND user_id = $3;
                            ''' % self.eg_hosttable_prefix
                        video_course_expiry = await connection.fetchval(q, video_course_validity, [db_row['id'], int(all_video_courses_id)], self.current_user)
                    video_course_validity = video_course_expiry.strftime('%Y-%m-%d %H:%M:%S')     # We send the Video Course Expiry date in place of validity when the course is purchased.
                data_list = [
                    db_row['id'],
                    db_row['course_name'],
                    db_row['course_logo_mobile'],
                    db_row['course_logo_desktop'],
                    db_row['total_videos'],
                    db_row['orig_price'],
                    db_row['curr_price'],
                    video_course_validity,
                    True if self.current_user and self.access_level <= 7 or self.current_user and all_video_course_purchased else db_row['video_course_purchased'],       # Allow access to users with an access level of 7 or below.
                    db_row['course_duration'],
                    db_row['video_course_free_status']
                ]
                if l1_id is not None:
                    data_list.extend([db_row['l2_id'], db_row['l2_name']])
                response_ds.append(data_list)
            return self.write_api_response(response_ds)

        elif action == 'get_ebook_courses_with_l2_id':
            l2_id = self.get_body_argument('l2_id', None)
            l1_id = self.get_body_argument('l1_id', None)
            ebook_id = self.get_body_argument('ebook_id', None)
            if l1_id is None and l2_id is None:
                return self.write_api_response("", False, "Invalid action")

            optional_select_q, optional_join_q, conditional_where_q, optional_group_by_q, optional_limit_q = "", "", "", "", ""
            exam_id, q_arguments = None, [self.eg_hosttable_prefix, self.current_user]
            if l1_id is not None:
                optional_select_q = ", L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name"
                optional_join_q = "INNER JOIN eg_exams AS L2 ON L2.ID = EBC.l2_id INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID" % self.eg_hosttable_prefix
                optional_group_by_q = ", L2.ID, l2_name"
                 # -1 value of L1 id represents a special case because we know IDs cannot be negative. We went for this design to prevent having the complexity of a new argument in request.
                if l1_id == '-1':
                    optional_limit_q = "LIMIT 10"
                    if ebook_id is not None:
                        conditional_where_q = "AND EBC.ID = ANY($3::INT[])"
                        q_arguments.append(escape.json_decode(ebook_id))
                else:
                    conditional_where_q = "AND L2.parent_id = $3"
                    exam_id = int(l1_id)
            else:
                conditional_where_q = "AND EBC.l2_id = $3"
                exam_id = int(l2_id)
            if exam_id is not None:
                q_arguments.append(exam_id)

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EBC.ID, EBC.course_name, EBC.course_logo_mobile, COUNT(DISTINCT(CEBM.ID)) AS total_ebooks, EBC.course_logo_desktop, EBC.orig_price::FLOAT, EBC.curr_price::FLOAT, PT.ebook_course_id IS NOT NULL AS ebook_course_purchased, BOOL_AND(CEBM.is_free IS TRUE) AS e_book_course_free_status %s
                    FROM eg_ebook_courses AS EBC
                    INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                    INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.ID = CEBM.ebook_id
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.ebook_course_id = EBC.ID AND PT.user_id = $2
                    %s
                    WHERE EBC.origin_wl_id = $1 %s AND EBC.active AND CDEB.active
                    GROUP BY EBC.ID, PT.ebook_course_id %s
                    ORDER BY EBC.date_created DESC %s;
                    ''' % (optional_select_q, self.eg_hosttable_prefix, optional_join_q, conditional_where_q, optional_group_by_q, optional_limit_q)
                db_result_ebook_courses_details = await connection.fetch(q, *q_arguments)
                if self.isMobile() == 'ios':
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
                    portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)
                
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                all_ebook_courses_id = await connection.fetchval(q, 'all_ebook_courses_id')
                q = '''
                    SELECT COUNT(1)
                    FROM eg_%s_payment_transactions AS PT
                    WHERE ebook_course_id = $1 AND user_id = $2;
                    ''' % (self.eg_hosttable_prefix)
                all_e_book_course_purchased =  await connection.fetchval(q, int(all_ebook_courses_id), self.current_user) #10622 is the id of 'All E-Books'.

            # If the device is iOS, we need to change the package price to one of the available iOS price tiers
            # The reason we went with the design to apply slab matching at an individual product level and not just on the final amount is to optimize for cases when the user purchase happens with only 1 product in the cart, in which case user will pay without realizing final price is getting changed.
            # This case was choosen for optimization, because it accounts for more than 80% of all transactions on portal.
            if self.isMobile() == 'ios':
                # Converting data into 'dict' type, as 'asyncpg.Record' is immutable
                db_result_ebook_courses_details = list(map(lambda row: dict(row), db_result_ebook_courses_details))
                for row in db_result_ebook_courses_details:
                    row['orig_price'] = getAppleTierClosestValue(row['orig_price'], portal_active_currency_code)
                    row['curr_price'] = getAppleTierClosestValue(row['curr_price'], portal_active_currency_code)

            response_ds = []
            for db_row in db_result_ebook_courses_details:
                data_list = [
                    db_row['id'],
                    db_row['course_name'],
                    db_row['course_logo_mobile'],
                    db_row['total_ebooks'],
                    db_row['course_logo_desktop'],
                    db_row['orig_price'],
                    db_row['curr_price'],
                    True if self.current_user and self.access_level <= 7 or self.current_user and all_e_book_course_purchased else db_row['ebook_course_purchased'],       # Allow access to users with an access level of 7 or below.
                    db_row['e_book_course_free_status']
                ]
                if l1_id is not None:
                    data_list.extend([db_row['l2_id'], db_row['l2_name']])
                response_ds.append(data_list)
            return self.write_api_response(response_ds)

        elif action == 'get_live_class_courses_with_l2_id':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                all_live_class_courses_id = await connection.fetchval(q, 'all_live_class_courses_id')
                q = '''
                    SELECT COUNT(1)
                    FROM eg_%s_payment_transactions AS PT
                    WHERE live_class_course_id = $1 AND user_id = $2;
                    ''' % (self.eg_hosttable_prefix)
                all_live_class_course_purchased =  await connection.fetchval(q, int(all_live_class_courses_id), self.current_user)
            
            if version == '3':
                l2_id = self.get_body_argument('l2_id', None)
                l1_id = self.get_body_argument('l1_id', None)
                live_class_course_id = self.get_body_argument('live_class_course_id', None)
                if l1_id is None and l2_id is None:
                    return self.write_api_response("", False, "Invalid action")

                optional_select_q, optional_join_q, conditional_where_q, optional_group_by_q, optional_limit_q = "", "", "", "", ""
                exam_id, q_arguments = None, [self.eg_hosttable_prefix, self.current_user]
                if l1_id is not None:
                    optional_select_q = ", L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name"
                    optional_join_q = "INNER JOIN eg_exams AS L2 ON L2.ID = LCC.l2_id INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID" % self.eg_hosttable_prefix
                    optional_group_by_q = ", L2.ID, l2_name"
                     # -1 value of L1 id represents a special case because we know IDs cannot be negative. We went for this design to prevent having the complexity of a new argument in request.
                    if l1_id == '-1':
                        optional_limit_q = "LIMIT 10"
                        if live_class_course_id is not None:
                            conditional_where_q = "AND LCC.ID = ANY($3::INT[])"
                            q_arguments.append(escape.json_decode(live_class_course_id))
                    else:
                        conditional_where_q = "AND L2.parent_id = $3"
                        exam_id = int(l1_id)
                else:
                    conditional_where_q = "AND LCC.l2_id = $3"
                    exam_id = int(l2_id)
                if exam_id is not None:
                    q_arguments.append(exam_id)

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT LCC.ID, LCC.course_name, LCC.lang_code, LCC.description, LCC.course_logo_mobile, LCC.course_logo_desktop, LCC.course_start_date::TEXT, LCC.course_end_date::TEXT, COUNT(DISTINCT(SLC.ID)) AS total_classes, LCC.orig_price::FLOAT, LCC.curr_price::FLOAT, PT.live_class_course_id IS NOT NULL AS live_course_purchased, BOOL_AND(SLC.is_free IS TRUE) AS live_course_free_status %s
                        FROM eg_live_class_courses AS LCC
                        INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                        LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $2
                        %s
                        WHERE LCC.origin_wl_id = $1 %s AND LCC.active
                        GROUP BY LCC.ID, PT.live_class_course_id %s
                        ORDER BY LCC.date_created DESC %s;
                        ''' % (optional_select_q, self.eg_hosttable_prefix, optional_join_q, conditional_where_q, optional_group_by_q, optional_limit_q)
                    db_result_live_courses_details = await connection.fetch(q, *q_arguments)
                    if self.isMobile() == 'ios':
                        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
                        portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)
                # If the device is iOS, we need to change the package price to one of the available iOS price tiers
                # The reason we went with the design to apply slab matching at an individual product level and not just on the final amount is to optimize for cases when the user purchase happens with only 1 product in the cart, in which case user will pay without realizing final price is getting changed.
                # This case was choosen for optimization, because it accounts for more than 80% of all transactions on portal.
                if self.isMobile() == 'ios':
                    # Converting data into 'dict' type, as 'asyncpg.Record' is immutable
                    db_result_live_courses_details = list(map(lambda row: dict(row), db_result_live_courses_details))
                    for row in db_result_live_courses_details:
                        row['orig_price'] = getAppleTierClosestValue(row['orig_price'], portal_active_currency_code)
                        row['curr_price'] = getAppleTierClosestValue(row['curr_price'], portal_active_currency_code)

                response_ds = []
                for db_row in db_result_live_courses_details:
                    data_list = [
                        db_row['id'],
                        db_row['course_name'],
                        db_row['lang_code'],
                        db_row['description'],
                        db_row['course_logo_mobile'],
                        db_row['course_logo_desktop'],
                        db_row['course_start_date'],
                        db_row['course_end_date'],
                        db_row['total_classes'],
                        db_row['orig_price'],
                        db_row['curr_price'],
                        True if self.current_user and self.access_level <= 7 or self.current_user and all_live_class_course_purchased else db_row['live_course_purchased'],        # Allow access to users with an access level of 7 or below.
                        db_row['live_course_free_status']
                    ]
                    if l1_id is not None:
                        data_list.extend([db_row['l2_id'], db_row['l2_name']])
                    response_ds.append(data_list)
                return self.write_api_response(response_ds)
            else:
                l2_id = int(self.get_body_argument('l2_id'))

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT LCC.ID, LCC.course_name, LCC.description, LCC.lang_code, LCC.course_logo_desktop, LCC.course_logo_mobile, LCC.orig_price::FLOAT, LCC.curr_price::FLOAT, LCC.course_start_date::TEXT, LCC.course_end_date::TEXT, PT.live_class_course_id IS NOT NULL AS live_class_course_purchased, LCC.demo_video_file_ds IS NOT NULL AS is_demo_available, COUNT(SLC.ID) AS total_classes, COUNT(SLC.is_free) AS free_classes
                        FROM eg_live_class_courses AS LCC
                        INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                        LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $3
                        WHERE LCC.l2_id = $1 AND LCC.origin_wl_id = $2 AND LCC.active
                        GROUP BY LCC.ID, PT.live_class_course_id
                        ORDER BY LCC.date_created DESC;
                        ''' % (self.eg_hosttable_prefix)
                    db_result_live_class_course_details = await connection.fetch(q, l2_id, self.eg_hosttable_prefix, self.current_user)

                    # Version 1 should be removed after pushing the force update.
                    additional_select_q = ""
                    if version == "1":
                        additional_select_q = ", (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active"
                        additional_where_q = "AND SLC.meeting_scheduled_date >= NOW()"
                    else:
                        additional_where_q = " AND (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW())))"

                    q = '''
                        SELECT SLC.ID, LCC.description ->> 'subjects' AS subjects, SLC.lecture_name, SLC.course_id, LCC.course_name, SLC.subject_id, SLC.zoom_meeting_id, SLC.zoom_meeting_password, SLC.meeting_scheduled_date::TEXT, SLC.duration_minutes, SLC.live_stream_id, PT.live_class_course_id IS NOT NULL AS live_class_course_purchased, SLC.is_free IS NOT NULL AS is_free, COUNT(SCAD.attendee_user_id) AS attendee_count, LCC.lang_code
                            %s
                        FROM eg_zoom_scheduled_live_classes AS SLC
                        LEFT JOIN eg_zoom_scheduled_class_attendee_data AS SCAD ON SCAD.zoom_schedule_id = SLC.ID
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                        LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $3
                        WHERE LCC.l2_id = $1 AND LCC.origin_wl_id = $2 AND LCC.active %s
                        GROUP BY SLC.ID, PT.live_class_course_id, LCC.course_name, subjects, LCC.lang_code
                        ORDER BY SLC.meeting_scheduled_date;
                        ''' % (additional_select_q, self.eg_hosttable_prefix, additional_where_q)
                    db_result_upcoming_events = await connection.fetch(q, l2_id, self.eg_hosttable_prefix, self.current_user)
                    if self.isMobile() == 'ios':
                        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
                        portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)
                    
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                    all_live_class_courses_id = await connection.fetchval(q, 'all_live_class_courses_id')
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_%s_payment_transactions AS PT
                        WHERE live_class_course_id = $1 AND user_id = $2;
                        ''' % (self.eg_hosttable_prefix)
                    all_live_class_course_purchased =  await connection.fetchval(q, int(all_live_class_courses_id), self.current_user)
                # If the device is iOS, we need to change the package price to one of the available iOS price tiers
                # The reason we went with the design to apply slab matching at an individual product level and not just on the final amount is to optimize for cases when the user purchase happens with only 1 product in the cart, in which case user will pay without realizing final price is getting changed.
                # This case was choosen for optimization, because it accounts for more than 80% of all transactions on portal.
                if self.isMobile() == 'ios':
                    # Converting data into 'dict' type, as 'asyncpg.Record' is immutable
                    db_result_live_class_course_details = list(map(lambda row: dict(row), db_result_live_class_course_details))
                    for row in db_result_live_class_course_details:
                        row['orig_price'] = getAppleTierClosestValue(row['orig_price'], portal_active_currency_code)
                        row['curr_price'] = getAppleTierClosestValue(row['curr_price'], portal_active_currency_code)

                # Allow access to users with an access level of 7 or below.
                if version == "1":
                    upcoming_events_list = [[_["id"], _["subject_id"], _["course_id"], _["lecture_name"], _["zoom_meeting_id"], _["zoom_meeting_password"], _["meeting_scheduled_date"], _["duration_minutes"], True if self.current_user and self.access_level <= 7 or self.current_user and all_live_class_course_purchased else _["live_class_course_purchased"], _['is_schedule_active'], _['is_free']] for _ in db_result_upcoming_events]
                else:
                    upcoming_events_list = [
                        [
                            _["id"], 
                            _["subject_id"],
                            _["course_id"],
                            _["lecture_name"],
                            _["zoom_meeting_id"],
                            _["zoom_meeting_password"],
                            _["meeting_scheduled_date"],
                            _["duration_minutes"],
                            True if self.current_user and self.access_level <= 7 or self.current_user and all_live_class_course_purchased else _["live_class_course_purchased"],       # Allow access to users with an access level of 7 or below.
                            _['is_free'],
                            None if not _['live_stream_id'] else (getLiveStreamURLFromId(_['live_stream_id'], _["meeting_scheduled_date"], self.eg_hosttable_meta['fqdn'], _["duration_minutes"]))[0],
                            _['course_name'],
                            _['attendee_count'],
                            escape.json_decode(_['subjects'])[_['subject_id']] if _['subject_id'] and _['subjects'] else None,
                            _['lang_code']
                        ] for _ in db_result_upcoming_events
                    ]
                
                response_ds = {
                    # Allow access to users with an access level of 7 or below.
                    'live_class_course_details': [[_["id"], _["course_name"], _["description"], _['lang_code'], _["course_logo_desktop"], _["course_logo_mobile"], _["curr_price"], _["orig_price"], _["course_start_date"], _["course_end_date"], True if self.current_user and self.access_level <= 7 or self.current_user and all_live_class_course_purchased else  _["live_class_course_purchased"], _['is_demo_available'], _['total_classes'],  _['free_classes']] for _ in db_result_live_class_course_details],
                    'upcoming_events': upcoming_events_list
                }
                return self.write_api_response(response_ds)

        elif action == 'get_scheduled_classes_in_course':
            if not self.current_user:
                return self.write_api_response("", False, "User not logged in")

            course_id = int(self.get_body_argument('course_id'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT description
                    FROM eg_live_class_courses
                    WHERE ID = $1 AND origin_wl_id = $2;
                    '''
                course_description = await connection.fetchval(q, course_id, self.eg_hosttable_prefix)

                q = '''
                    SELECT SLC.ID, SLC.lecture_name, SLC.subject_id, SLC.zoom_meeting_id, SLC.zoom_meeting_password, SLC.meeting_scheduled_date::TEXT, SLC.duration_minutes, SLC.dropbox_recorded_video_id IS NOT NULL AS dropbox_video_available, COUNT(SCAD.attendee_user_id) AS attendee_count, SLC.live_stream_id, SLC.study_material,
                        (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.live_stream_id IS NOT NULL OR SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active, SLC.last_ping_from_host IS NOT NULL AND SLC.recording_enabled IS TRUE AS recording_enabled
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $3
                    LEFT JOIN eg_zoom_scheduled_class_attendee_data AS SCAD ON SCAD.zoom_schedule_id = SLC.ID
                    WHERE LCC.ID = $1 AND LCC.origin_wl_id = $2
                    GROUP BY SLC.ID
                    ORDER BY SLC.meeting_scheduled_date;
                    ''' % self.eg_hosttable_prefix
                db_result_scheduled_classes_in_course = await connection.fetch(q, course_id, self.eg_hosttable_prefix, self.current_user)

            scheduled_classes_in_course = []
            for course_scheduled_class in db_result_scheduled_classes_in_course:
                if course_scheduled_class['live_stream_id']:
                    live_stream_url, is_schedule_active = getLiveStreamURLFromId(course_scheduled_class['live_stream_id'], course_scheduled_class['meeting_scheduled_date'], self.eg_hosttable_meta['fqdn'], course_scheduled_class['duration_minutes'])
                else:
                    live_stream_url = None
                    is_schedule_active = course_scheduled_class['is_schedule_active']
                scheduled_classes_in_course.append([course_scheduled_class["id"], course_scheduled_class["subject_id"], course_scheduled_class["lecture_name"], course_scheduled_class["zoom_meeting_id"], course_scheduled_class["zoom_meeting_password"], course_scheduled_class["meeting_scheduled_date"], course_scheduled_class["duration_minutes"], course_scheduled_class['dropbox_video_available'], course_scheduled_class['attendee_count'], is_schedule_active, live_stream_url, [[data[0], data[1]] for data in escape.json_decode(course_scheduled_class['study_material'])] if course_scheduled_class['study_material'] else None, course_scheduled_class['recording_enabled']])
            response_ds = {
                'course_description': course_description,
                'scheduled_classes_in_course': scheduled_classes_in_course
            }
            return self.write_api_response(response_ds)

        elif action == 'get_live_class_course_dropbox_demo_video_play_url':
            course_id = int(self.get_body_argument('course_id'))
            start_time = float(self.get_body_argument('start_time', 0))            # This value is in second and can have decimal values

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT x1.meta_value AS dropbox_live_class_video_upload_access_token, x2.demo_video_file_ds, x2.dropbox_demo_video_file_path
                    FROM (
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_live_class_video_upload_access_token'
                    ) AS x1, (
                        SELECT demo_video_file_ds, dropbox_demo_video_file_path
                        FROM eg_live_class_courses
                        WHERE origin_wl_id = $1 AND ID = $2
                    ) AS x2;
                    '''
                db_row_dropbox_data = await connection.fetchrow(q, self.eg_hosttable_prefix, course_id)
                if db_row_dropbox_data is None:
                    return self.write_api_response("", False, "Invalid course id")

            demo_video_file_ds = escape.json_decode(db_row_dropbox_data['demo_video_file_ds'])
            # Get temporary share link for the video
            dropbox_temp_link = await getDropboxTempLink(self.eg_hosttable_prefix, db_row_dropbox_data['dropbox_live_class_video_upload_access_token'], db_row_dropbox_data['dropbox_demo_video_file_path'])
            if not dropbox_temp_link:
                return self.write_api_response('', False, 'An issue with our third-party vendors is causing this problem. Our team is actively working to resolve it')
            elif dropbox_temp_link == "not_found":
                return self.write_api_response('', False, 'File does not exist')
            # Encode information in URL and send back the response
            url_info = {
                'duration_seconds': demo_video_file_ds[1],
                'container_format': db_row_dropbox_data['dropbox_demo_video_file_path'].rsplit(".", 1)[1],
                'temp_link': dropbox_temp_link,
                'start_time': start_time,
                'logo_url': self.eg_hosttable_meta['logo_header']
            }
            encoded_info = base64.b64encode(escape.json_encode(url_info).encode("utf-8")).decode("utf-8")
            url = "%s/static/media/dropbox_live_class_recording_player_android_webview.html?digest=%s" % (self.eg_hosttable_meta['fqdn'], encoded_info)
            return self.write_api_response(url)

        elif action == 'get_client_domain_with_id':
            if self.x_device_auth_mech != 'header_based':
                return self.write_api_response("", False, "Invalid request")

            client_id = int(self.get_body_argument('client_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT fqdn
                    FROM eg_whitelabel_clients
                    WHERE ID = $1;
                    '''
                client_fqdn = await connection.fetchval(q, client_id)
                if client_fqdn is None:
                    return self.write_api_response("", False, "Invalid client id")
                return self.write_api_response(client_fqdn)
            
        elif action == 'get_client_info_with_org_code':
            if self.x_device_auth_mech != 'header_based':
                return self.write_api_response("", False, "Invalid request")

            org_code = self.get_body_argument('org_code')
            async with self.settings['pool'].acquire() as connection:
                query = '''
                        SELECT C.id AS client_id, C.fqdn AS client_base_url, M.meta_key, M.meta_value
                        FROM eg_whitelabel_clients AS C
                        LEFT JOIN eg_whitelabel_client_meta AS M ON M.client_id = C.id AND M.meta_key IN ('name_registered', 'logo_header')
                        WHERE C.org_code = $1;
                        '''
                db_result_client_info = await connection.fetch(query, org_code)
                if not db_result_client_info:
                    return self.write_api_response("", False, "Invalid organization code")
                
                organization_data = {
                    "client_id": db_result_client_info[0]["client_id"],
                    "client_base_url": db_result_client_info[0]["client_base_url"] or ""
                }
                for data in db_result_client_info:
                    if data['meta_key'] == 'logo_header':
                        organization_data['client_app_logo'] = data['meta_value']
                    else:
                        organization_data['client_app_name'] = data['meta_value']

                return self.write_api_response(organization_data)

        elif action == 'convert_webm_to_mp4':
            # Converting webm to mp4 as iOS is incapable of playing webm
            video_id_or_linked_live_class_schedule_id = int(self.get_body_argument('video_id_or_linked_live_class_schedule_id'))
            from_live_class = self.get_body_argument('from_live_class', False) == 'True'

            async with self.settings['pool'].acquire() as connection:
                if from_live_class is True:
                    q = '''
                        SELECT dropbox_recorded_video_path, dropbox_recorded_video_id
                        FROM eg_zoom_scheduled_live_classes
                        WHERE ID = $1;
                        '''
                    db_result_dropbox_video_path_and_id = await connection.fetchrow(q, video_id_or_linked_live_class_schedule_id)
                    if not db_result_dropbox_video_path_and_id:
                        return self.write_api_response('', False, 'Invalid Live Class ID')
                    dropbox_recorded_video_path, dropbox_recorded_video_id = db_result_dropbox_video_path_and_id['dropbox_recorded_video_path'], db_result_dropbox_video_path_and_id['dropbox_recorded_video_id']
                else: 
                    q = '''
                        SELECT dropbox_video_path, dropbox_video_file_id
                        FROM eg_video_courses_dropbox_videos
                        WHERE ID = $1;
                        '''
                    db_result_dropbox_video_path_and_id = await connection.fetchrow(q, video_id_or_linked_live_class_schedule_id)
                    if not db_result_dropbox_video_path_and_id:
                        return self.write_api_response('', False, 'Invalid Video ID')
                    dropbox_recorded_video_path, dropbox_recorded_video_id = db_result_dropbox_video_path_and_id['dropbox_video_path'], db_result_dropbox_video_path_and_id['dropbox_video_file_id']

            if (os.path.splitext(dropbox_recorded_video_path)[1]).lower() == '.mp4':
                return self.write_api_response('', False, 'Video file already has mp4 extension')
            
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = ANY($1::TEXT[]);
                    '''
                db_row_dropbox_data = await connection.fetch(q, ['dropbox_live_class_video_upload_access_token', 'multi_video_quality_helper_service_config'])
            dropbox_data_dict = {_['meta_key']:_['meta_value'] for _ in db_row_dropbox_data}

            multi_video_config = escape.json_decode(dropbox_data_dict['multi_video_quality_helper_service_config'])
            async with aiohttp.ClientSession() as session:
                url = "%s/api/v1/webm_to_mp4" % multi_video_config['url']
                dropbox_apps_base_paths = await getDropboxAppsBasePaths(self.settings['pool'])
                payload = {
                    'dropbox_base_path_live_folder': dropbox_apps_base_paths['dropbox_base_path_live_folder'],
                    'video_id': video_id_or_linked_live_class_schedule_id,
                    'access_key': multi_video_config['access_key'],
                    'dropbox_live_class_video_upload_access_token': dropbox_data_dict['dropbox_live_class_video_upload_access_token'],
                    'dropbox_video_file_id': dropbox_recorded_video_id,
                    'dropbox_video_path': dropbox_recorded_video_path,
                    'from_live_class': from_live_class
                }
                if self.eg_hosttable_meta['fqdn'] == 'https://stgtestseries.edugorilla.com':
                    payload['is_stg'] = True
                await session.post(url, data=payload)
            return self.write_api_response(1)

        elif action == 'get_user_name_using_phone':
            phone_number = self.get_body_argument('phone_number')
            country_code = self.get_body_argument('country_code', None)
            additional_q, args = "", [phone_number]
            if country_code and int(country_code) != 91:
                additional_q = ' AND phone_country_code = $2'
                args.append(country_code)

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT user_name 
                    FROM eg_%s_users 
                    WHERE user_phone = $1 %s
                    ''' % (self.eg_hosttable_prefix, additional_q)
                user_name = await connection.fetchval(q, *args)
            if not user_name:
                return self.write_api_response('', False, "User doesn't exist")
            return self.write_api_response(user_name)

        elif action == 'get_testing_emails':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                client_testing_emails = await connection.fetchval(q, 'android_testing_email_ids', self.eg_hosttable_prefix)
                if client_testing_emails is not None:
                    client_testing_emails = escape.json_decode(client_testing_emails)
                else:
                    client_testing_emails = []
                default_testing_credentials = ["androiddemosupport@testseries.com", "androidsupports@learningsolutions.com", "smartlearning@learn.com", "edusphere@sphere.com", "educationdemo@education.com", "demoadvanceeducation@education.com", "learningera@learning.com", "shikshasansthan@shiksha.com", "studymate@study.com", "galaxyeducation@galaxy.com", "cosmiclearningcenter@cosmic.com", "studentsolution@student.com", "nexgeneducation@nexgen.com", "edueducation@edu.com", "educationmantra@mantra.com", "insightbox@insight.com", "visionbox@vision.com", "wisdomvault@wisdom.com"]
                client_testing_emails.extend(default_testing_credentials)
            if not client_testing_emails:
                return self.write_api_response('', False, "No testing email registered.")
            return self.write_api_response(client_testing_emails)

        else:
            # We are using non-presence of action as a special case to conditionally handle PayU payments for android WebView.
            # Unfortunately as extra POST arguments were not mangeable for PayU redirects in the limited time, we had to resort to this way.
            # The file referenced in render has functions in JS to invoke Android functions using WebView interfaces.
            if self.get_argument('payu', None) is not None:
                required_data, payment_status = dict(), self.get_argument('eg_status')
                if payment_status == '1':
                    required_data = {
                        'txnid': self.get_body_argument('txnid'),
                        'status': self.get_body_argument('status'),
                        'amount': self.get_body_argument('amount'),
                        'email': self.get_body_argument('email'),
                        'firstname': self.get_body_argument('firstname'),
                        'productinfo': self.get_body_argument('productinfo'),
                        'hash': self.get_body_argument('hash')
                    }
                r_data = repr(escape.json_encode(required_data))
                return self.render('payu_android_return.html', r_data=r_data)
            else:
                return self.write_api_response("", False, "Invalid action")


class COIBasedOffers(BaseHandler):
    '''
    The idea of this handler is to return offers relvent to a user's COI. Hence its independant of app.
    COI's can only be L2 ids.
    '''
    @authenticated
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            # Get user's course of interest
            q = "SELECT meta_value FROM eg_%s_usermeta WHERE meta_key=$1 AND user_id=$2" % self.eg_hosttable_prefix
            coi = await connection.fetchval(q, 'coi', self.current_user)
            if not coi or coi == '[]':      # Future proof against convention changes
                return self.write_api_response("", False, "Course of interest not updated")
            coi = json.loads(coi)

            # Get offers relevant to user's course of interest
            q = '''
                SELECT DISTINCT ON (EO.ID)
                       EO.offer_info, EO.offer_type::INTEGER, EO.package_id, EO.popularity
                FROM eg_%s_offers AS EO
                LEFT JOIN eg_l3_id_package_map AS LIPM ON LIPM.package_id = EO.package_id
                WHERE EO.offer_type != 3 AND (
                    EO.package_id IS NULL OR LIPM.l3_id IN (
                    SELECT L3.ID
                    FROM eg_%s_section_subscription AS LL3
                    INNER JOIN eg_sections AS L3 ON L3.ID = LL3.ID
                    WHERE L3.exam_id = ANY($1::int[]) AND L3.level=3
                ));
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            results = await connection.fetch(q, coi)

        results = sorted(results, key=lambda x: x['popularity'])
        response_ds = [[_['offer_info'], _['offer_type'], _['package_id']] for _ in results]
        self.write_api_response(response_ds)


class GetL0DetailFromL2(BaseHandler):
    '''
    This handler is used for analytics purpose to get the L0_id from L2_id hardcoded in app.
    This handler was supposed to be called from Splash Screeen Hence it was 
    '''
    async def get(self, L2_id):
        if not L2_id:
            return self.write_api_response("", False, "Invalid L2 Id.")
        L2_id = int(L2_id)

        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT L0.id FROM eg_exams AS L2
                INNER JOIN eg_exams AS L1 ON L2.parent_id = L1.id
                INNER JOIN eg_exams AS L0 ON L1.parent_id = L0.id
                WHERE L2.id = $1
                '''
            l0_id = await connection.fetchval(q, L2_id)

        response_ds = {'l0_id': l0_id}
        self.write_api_response(response_ds)


class MyTestsList(BaseHandler):
    '''
    This handler is used for fetching the data for my test activity of android app.
    a seperate API handler and endpoint was neede as multiple API calls slows down the activity
    '''
    async def get(self):
        action = self.get_argument('action', None)
        if action == 'get_l2_data':
            L2_id = self.get_argument('l2_id', None)
            if not L2_id.isdigit():
                return self.write_api_response("", False, "Invalid Value")
            L2_id = int(L2_id)
        else:
            return self.write_api_response("", False, "Invalid Action")

        allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]

        data = {
            'name': '',
            'tests_taken': 0,
            'tests_available': 0,
            'students': 0,
            'L3': [],
        }
        async with self.settings['pool'].acquire() as connection:
            # Get a general list
            '''
            The "ORDER BY" clause of this query should exactly match the "ORDER BY" clause of query in "api.py > EC_L3".
            There is an assumption in Android code for the same ordering and hence we need to honor that until its made more robust.

            Apart from just "popularity" we are also using "ID" because for cases when all values of "popularity" are same then same ordeing cannot be guaranteed.
            '''
            q = '''
                SELECT L1.parent_id AS l0_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name, L2.image_url AS l2_image, L3.ID AS l3_id, COALESCE(SS.section_name, L3.section_name) AS l3_name, L3.more_tests_coming, PB.l3_id IS NOT NULL AS pack_bought
                FROM eg_exams AS L1
                INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                INNER JOIN eg_sections AS L3 ON L3.exam_id=L2.ID
                INNER JOIN eg_%s_section_subscription AS SS ON SS.ID=L3.ID
                LEFT JOIN (
                    SELECT LIPM.l3_id
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_l3_id_package_map AS LIPM ON LIPM.package_id = UIPM.package_id
                    WHERE UIPM.user_id=$1
                ) AS PB ON PB.l3_id=L3.ID
                WHERE L2.ID=$2 AND L3.level=3
                ORDER BY SS.popularity, SS.ID;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            L3s = await connection.fetch(q, self.current_user, L2_id)
            # Getting stats data for tests_available & tests_taken
            stat = [0, 0, 0] # [tests_available, tests_taken, total users]
            q = '''
                SELECT x1.tests_available, x2.tests_taken FROM
                    (
                        SELECT COUNT(1) AS tests_available
                        FROM eg_sections AS L4
                        INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
                        INNER JOIN eg_tests AS L5 ON L4.ID=L5.section_id
                        INNER JOIN eg_test_meta AS ETM ON ETM.ID=L5.ID
                        WHERE ETM.visibility=9 AND L4.exam_id=$1 AND ETM.origin_wl_id=ANY($2::int[])
                    ) AS x1,
                    (
                        SELECT SUM(ETM.test_submitted_count) AS tests_taken
                        FROM eg_test_meta AS ETM
                        INNER JOIN eg_tests AS ET ON ET.ID=ETM.ID
                        INNER JOIN eg_sections AS ES ON ET.section_id=ES.ID
                        INNER JOIN eg_%s_section_subscription AS ESS ON ESS.ID=ES.ID
                        WHERE ES.exam_id=$1
                    ) AS x2;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            res_stat = await connection.fetchrow(q, L2_id, allowed_origin_wl_ids)
            # Re-attempt setting of the wl_client
            q = 'SELECT ID IS NOT NULL FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2;'
            disallow_reattempt = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_disallow_test_reattempt')

        if res_stat is None:
            # This happens when the L2 is newly created and we don't have any L5s listed in it.
            stat = [0, 0, 0]
        else:
            # Increase the test count & students count
            # The count should be realistic
            calculated_tests_taken = (5000+7*res_stat['tests_taken']) if res_stat['tests_taken'] and res_stat['tests_taken'] != 0 else 5028
            calculated_total_users = int((calculated_tests_taken//2.92) + ((datetime.now().timestamp()*2)/1000000))
            stat = [res_stat['tests_available'], calculated_tests_taken, calculated_total_users]

        if L3s:
            # Preparing Data for standard L3 format
            data['name'] = L3s[0]['l2_name']
            data['image'] = L3s[0]['l2_image'] if L3s[0]['l2_image'] else '/static/images/default_exam.png'
            data['tests_available'] = stat[0]
            data['tests_taken'] = stat[1]
            data['students'] = stat[2]
            data['disallow_reattempt'] = disallow_reattempt
            data['l0_image'] = '/static/images/L0_Images/%s.png' % L3s[0]['l0_id']
            ##############################################################
            for L3 in L3s:
                data['L3'].append({
                    'name': L3['l3_name'],
                    'id': L3['l3_id'],
                    'url': '/api/v1/ecatalog/L4/%s/%s' % (L2_id, L3['l3_id']),
                    'mt_coming': L3['more_tests_coming'],
                    'package_bought': L3['pack_bought'],
                    'L4': await L4Details(self, L3['l3_id'])
                })
        ###############################################################
        self.write_api_response(data)