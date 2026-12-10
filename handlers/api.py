import os, sys, re, random, calendar, urllib, imghdr, traceback, math
from base64 import b64encode, urlsafe_b64decode, urlsafe_b64encode, b64decode
from collections import OrderedDict
from .create_inapp_purchases import mainTask
from datetime import datetime, timedelta, timezone
from dateutil import tz
from os import getenv

from hashlib import sha256, sha512
import hmac, jwt
from uuid import uuid4
from Crypto.Cipher import AES
from Crypto.PublicKey import RSA
from Crypto.Signature import PKCS1_v1_5
from Crypto.Hash import SHA512
from Crypto.Util import Padding

import aiohttp, asyncio, asyncpg
from tornado import escape
from tornado.ioloop import IOLoop
from tornado.web import authenticated
from urllib.parse import urlparse

from settings import (getCurrentTime, getFormattedXDAHeaders, genPaySuccessAttrs, sendMailNotification, seo_transform, getDeviceIdsUsingXDAHeaders, requestHandlerErrorLogging, getDefaultUsers,
                      userTestAccessEligibility, insertNewUserInDB, sanitizePhoneNo, getIPAddress, getWhitelabelClientMediaLocation, saveImageFileUsingFileHandle, sendSMS,
                      checkTestAlreadySubmittedForDelayedShowResultClients, getCurrencyDetailsByCurrencyId, getAppleTierClosestValue, updateCouponPopupJSON, generateType3Coupons, 
                      getDropboxAppsBasePaths, getDropboxAppsBasePaths, getLiveStreamURLFromId, getCoursesDefaultHighlights, evaluateSubmittedTest, externalServices, updateTransactioAndRevenueEarning)

from .base import BaseHandler, USER_ROLES, userAccessByRole
from oauth2client.service_account import ServiceAccountCredentials
from .sso_utils import autoLoginSignupSSO
from handlers.services.notifications.main import Mail_Notification
from handlers.services.notifications.utils import paymentGatewayTypeReadable



async def L1Details(pool, eg_hosttable_prefix, L0_id, is_android_or_ios):
    async with pool.acquire() as connection:
        q = '''
            SELECT L1.ID, COALESCE(LL1.exam_name, L1.exam_name) AS exam_name
            FROM eg_exams AS L1
            INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
            INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
            WHERE L1.level = 1 AND L1.parent_id = $1
            GROUP BY L1.ID, LL1.ID
            ORDER BY LL1.popularity, L1.exam_name;
            ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
        L1_res = await connection.fetch(q, L0_id)

    L1 = [{
        'name': x['exam_name'],
        'url': '/ecatalog/%s/%s' % (x['id'], seo_transform( x['exam_name'])),
        'L2': [],
        'id': x['id']
    } for x in L1_res]
    return L1


async def L2Details(pool, eg_hosttable_prefix, current_user, L1_id, L2_ids=None, is_android_or_ios=False):
    privilage_clent_id = int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID'))
    allowed_origin_wl_ids = [privilage_clent_id, eg_hosttable_prefix]
    allowed_visiblity = [9]
    allowed_users_for_published_and_review = [303313, 1589712, 459306, 2602728, 1643538, 707928, 2490438, 2448355, 2211538, 554981, 2608424, 1824722, 2324339, 2535567, 2504042, 2212618, 351526, 1310656, 2694167, 2117495]
    async with pool.acquire() as connection:
        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2 "
        show_in_review_tests = await connection.fetchval(q, 'ft_show_in_review_tests', eg_hosttable_prefix)
    if show_in_review_tests or (eg_hosttable_prefix == privilage_clent_id and current_user in allowed_users_for_published_and_review):
        allowed_visiblity.append(7)
    async with pool.acquire() as connection:
        if L2_ids is None:
            q = 'SELECT ID, exam_name FROM eg_exams WHERE level=2 AND parent_id=$1;'
            L2_ids = [x['id'] for x in await connection.fetch(q, L1_id)]

        '''
        TODO: In the below query we are explcitly taking count of "ETM.ID" instead of "ET.ID" because there are tests (ET)
              that don't have their entry in ETM table. And all such tests should be deleted as they can create errors later.
        '''
        q = '''
            SELECT L2.ID, COALESCE(LL2.exam_name, L2.exam_name) AS exam_name, COALESCE(LL2.image_url, L2.image_url) AS image_url, COUNT(ETM.ID) AS total_tests_count
            FROM eg_exams AS L2
            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
            LEFT JOIN eg_sections AS L4 ON L4.exam_id = L2.ID
            LEFT JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
            LEFT JOIN eg_tests AS ET ON ET.section_ID = LL4.ID
            LEFT JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID AND ETM.visibility = ANY($1::INT[]) AND ETM.origin_wl_id = ANY($2::INT[])
            WHERE L2.ID = ANY($3::INT[])
            GROUP BY L2.ID, LL2.ID
            ORDER BY LL2.popularity;
            ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
        res = await connection.fetch(q, allowed_visiblity, allowed_origin_wl_ids, L2_ids)

    # Preparing data in standard L2 format
    L2 = [[
        x['exam_name'],
        '/tests/%s/%s' % (x['id'],  seo_transform(x['exam_name'])),
        x['total_tests_count'],
        x['image_url']
    ] for x in res ]
    return L2


async def L4Details(self, L3_id, version=None):
    package_bought = False
    L4 = []
    async with self.settings['pool'].acquire() as connection:
        q = '''
            SELECT ES.ID, COALESCE(SS.section_name, ES.section_name) as section_name
            FROM eg_sections AS ES
            INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = ES.ID
            WHERE ES.parent_id=$1
            AND ES.level=4
            ORDER BY SS.popularity;
            ''' % self.eg_hosttable_prefix
        res = await connection.fetch(q, L3_id)
        if self.current_user:
            # Check if package is bought by the user
            q = '''
                SELECT COUNT(1)
                FROM eg_l3_id_package_map AS EPM
                INNER JOIN eg_exam_packages EP ON EPM.package_id = EP.ID
                WHERE package_id IN (
                    SELECT package_id
                    FROM eg_%s_user_id_package_map
                    WHERE user_id = $1
                )
                AND EPM.l3_id = $2;
                ''' % self.eg_hosttable_prefix
            package_bought = (await connection.fetchval(q, self.current_user, L3_id)) > 0

        if res:
            # reusing the same connection opened by this function
            L5 = await L5Details(self, connection, [x['id'] for x in res], package_bought, version)
    for x in res:
        L4.append({
            'L5': L5.get(x['id'], []),
            'name': x['section_name']
        })
    return L4


async def L5Details(self, connection, L4_ids, package_bought, version):
    allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
    allowed_visiblity = [9]
    # Show reviewed tests to some users in the priviledge client portal
    allowed_users_for_published_and_review = [303313, 1589712, 459306, 2602728, 1643538, 707928, 2490438, 2448355, 2211538, 554981, 2324339, 1824722, 2608424, 2535567, 2504042, 2212618, 351526, 1310656, 2694167, 2117495]

    # clients who enabled 'ft_show_in_review_tests' toggle feature can see published and In Review tests
    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2 "
    show_in_review_tests = await connection.fetchval(q, 'ft_show_in_review_tests', self.eg_hosttable_prefix)

    if show_in_review_tests or (self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id'] and self.current_user in allowed_users_for_published_and_review):
        allowed_visiblity.append(7)
    
    if self.current_user is None:
        q = '''
            SELECT ET.ID, ET.section_id, COALESCE(LL5.test_name, ET.test_name) AS test_name, ET.sect_data, ET.duration, ETM.test_free, ETM.lang_supported, ET.qdata
            FROM eg_tests AS ET
            LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = ET.ID
            INNER JOIN eg_test_meta AS ETM ON ET.ID = ETM.ID
            WHERE ET.section_id = ANY($1::int[]) AND ETM.visibility = ANY($2::INT[]) AND ETM.origin_wl_id = ANY($3::int[])
            ORDER BY ETM.popularity, ET.ID;
            ''' % self.eg_hosttable_prefix
        L5_res = await connection.fetch(q, L4_ids, allowed_visiblity, allowed_origin_wl_ids)

    else: 
        q = '''
            SELECT L5.ID, L5.section_id, COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.sect_data, L5.duration, ETM.test_free, ETM.lang_supported, UR.test_id IS NOT NULL AS attempted, L5.qdata
            FROM eg_tests AS L5
            LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            LEFT JOIN (
                SELECT DISTINCT test_id
                FROM eg_%s_user_report
                WHERE user_id=$2
            ) AS UR ON UR.test_id = L5.ID
            WHERE L5.section_id = ANY($1::int[]) AND ETM.visibility = ANY($3::INT[]) AND ETM.origin_wl_id = ANY($4::int[])
            ORDER BY  ETM.popularity, L5.ID;
            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
        L5_res = await connection.fetch(q, L4_ids, self.current_user, allowed_visiblity, allowed_origin_wl_ids)

        L5_ids = [_['id'] for _ in L5_res]
        q = 'SELECT ID, test_id FROM eg_%s_user_report WHERE test_id=ANY($1::INT[]) AND user_id=$2 ORDER BY date_submitted DESC;' % self.eg_hosttable_prefix
        report_res = await connection.fetch(q, L5_ids, self.current_user)
        report_ids = {}
        for r in report_res:
            if r['test_id'] not in report_ids:
                report_ids[r['test_id']] = r['id']
    # Preparing data in standard L5 format
    data = dict()
    for lr in L5_res:
        sect_data = escape.json_decode(lr['sect_data'])
        questions, marks = 0, 0
        if self.current_user is not None and lr['attempted']:
            attempted = True
            report_id = report_ids[lr['id']] if lr['id'] in report_ids else None
        else:
            attempted = False
            report_id = None
        
        # We are creating a list and keep optional section id
        q_data = escape.json_decode(lr['qdata'])
        optional_sec_ids = []
        for i in q_data["sec_details"]:
            if i.get("non_comp"):
                optional_sec_ids.append(i["sec_id"])

        # Caluctate total questions & marks
        for key in sect_data:
            val = sect_data[key]
            # We are calulating only on optional section quation from list
            if optional_sec_ids and key in optional_sec_ids:
                optional_question = val.get('mx_que_attempt') or val['q_count']
                optional_marks = val['max_marks']
            else:
                questions += val.get('mx_que_attempt') or val['q_count']
                marks += val['max_marks']

        # We are calculating total quations and mark by including only one optional section quastions
        if optional_sec_ids:
            questions += optional_question
            marks += optional_marks
        
        optional_section = 1 if 'optional_sec' in lr['qdata'] else 0
        # Generate test element and decide visibility
        if version and version == '2':
            is_free = 1 if lr['test_free'] else 0
            test_link = '/testapp/%s' % lr['id'] if is_free or package_bought or (self.current_user is not None and self.access_level <= 8) else ''
            # (test_name, questions_count, full_marks, test_duration, 1, '/testapp/123', lang_supported, attempted, report_id)
            tdata = (lr['test_name'], questions, marks, lr['duration'], is_free, test_link, lr['lang_supported'], attempted, report_id, lr['test_free'], optional_section)
        else:
            if package_bought or lr['test_free'] or (self.current_user is not None and self.access_level <= 8):
                # (test_name, questions_count, full_marks, test_duration, 1, '/testapp/123', lang_supported, attempted, report_id)
                tdata = (lr['test_name'], questions, marks, lr['duration'], 1, '/testapp/%s' % lr['id'], lr['lang_supported'], attempted, report_id, lr['test_free'], optional_section)
            else:
                # (test_name, questions_count, full_marks, test_duration, 0, '', lang_supported, attempted, report_id)
                tdata = (lr['test_name'], questions, marks, lr['duration'], 0, '', lr['lang_supported'], attempted, report_id, lr['test_free'], optional_section)

        # Update DS
        if lr['section_id'] not in data:
            data[lr['section_id']] = []
        data[lr['section_id']].append(tdata)
    return data


def getExamsCalendarEventTypeDefinition():
    '''
    This function returns a dictionary that defines the various events related to the exam calendar. Each event is represented by a numeric key and a corresponding value describing the event type.
    '''
    event_type_definition = {
        '1': 'Application',
        '2': 'Online Payment',
        '3': 'Admit Card',
        '4': 'Exam Date',
        '5': 'Final Result',
        '6': 'Notification Release',
        '7': 'Challan Payment'
    }
    return event_type_definition


async def getTestsReportDetailsWithCollegeAssoc(pool, eg_hosttable_prefix, current_user, test_ids, datetime_from, datetime_to, report_download_assoc_with_college=None):
    join_user_meta_table_q = ""
    optional_q = ""
    optional_q_args = []
    default_args_count = 3
    special_meta_data = ""
    special_meta_data_key = ""
    custom_meta_keys_args = []
    custom_meta_keys = []
    if eg_hosttable_prefix == 256:
        custom_meta_keys = ['state', 'pincode', 'branch', 'school_college_name']
    if eg_hosttable_prefix == 1894:
        custom_meta_keys = ['father_name', 'class_name']
    if eg_hosttable_prefix in [558, 3644, 5118]:
        custom_meta_keys = ['school_college_name']
    async with pool.acquire() as connection:
        if report_download_assoc_with_college:
            if isinstance(report_download_assoc_with_college, str):
                q = "SELECT meta_value FROM eg_%s_usermeta WHERE user_id = $1 AND meta_key = $2" % eg_hosttable_prefix
                db_res_coaching_branch = await connection.fetchval(q, current_user, 'school_college_name')

                join_user_meta_table_q = "INNER JOIN eg_%s_usermeta AS EUM on EUM.user_id = EU.id" % eg_hosttable_prefix
                optional_q = "AND EUM.meta_value = $%s" % (len(optional_q_args) + default_args_count + 1)
                optional_q_args.append(db_res_coaching_branch)

            elif isinstance(report_download_assoc_with_college, list):
                join_user_meta_table_q = "INNER JOIN eg_%s_usermeta AS EUM on EUM.user_id = EU.id" % eg_hosttable_prefix
                optional_q = "AND EUM.meta_value = ANY($%s::TEXT[])" % (len(optional_q_args) + default_args_count + 1)
                optional_q_args.append(report_download_assoc_with_college)

        if custom_meta_keys:
            special_meta_data = "LEFT JOIN eg_%s_usermeta AS CUM ON CUM.user_id = EU.ID AND CUM.meta_key = ANY($%s::TEXT[])" % (eg_hosttable_prefix, len(optional_q_args) + default_args_count + 1)
            special_meta_data_key = ", json_agg(DISTINCT CASE WHEN CUM.meta_key IS NOT NULL THEN json_build_object(CUM.meta_key::TEXT, CUM.meta_value::TEXT)::TEXT ELSE NULL END) AS custom_meta"
            custom_meta_keys_args.append(custom_meta_keys)

        q = '''
            SELECT ER.user_id, ER.report_id, ER.marks_scored, ER.time_taken, EU.user_name, EU.user_email, EU.user_phone, L5.test_name, EUR.report_insight as report_insight, ER.test_id %s
            FROM eg_%s_ranker AS ER
            INNER JOIN eg_%s_user_report AS EUR ON EUR.ID = ER.report_id
            INNER JOIN eg_%s_users AS EU on EU.ID = EUR.user_id
            INNER JOIN eg_tests AS L5 ON L5.ID = EUR.test_id
            %s
            %s
            WHERE EUR.test_id = ANY($1::INT[]) AND EUR.date_submitted BETWEEN $2 AND $3 %s
            GROUP BY EU.ID, EUR.ID, ER.user_id, ER.test_id, L5.ID
            ORDER BY ER.marks_scored DESC, ER.time_taken, ER.date_submitted DESC;
            ''' % (special_meta_data_key, eg_hosttable_prefix, eg_hosttable_prefix, eg_hosttable_prefix, special_meta_data, join_user_meta_table_q, optional_q)
        db_result =  await connection.fetch(q, test_ids, datetime_from, datetime_to, *optional_q_args, *custom_meta_keys_args)

    report_details_ds = [[_['user_name'], _['user_email'], _['user_phone'], float(_['marks_scored']), int(_['time_taken']),  _['user_id'], _['report_id'], _['test_name'], _['report_insight'], _['test_id'], dict(_).get('custom_meta')] for _ in db_result]

    return report_details_ds


async def getTestIdsBetweenDateWithCollegeAssoc(pool, eg_hosttable_prefix, current_user, datetime_from, datetime_to, report_download_assoc_with_college=None):
    join_user_meta_table_q = ""
    optional_q = ""
    optional_q_args = list()
    default_args_count = 2
    async with pool.acquire() as connection:
        if report_download_assoc_with_college:
            join_user_meta_table_q = "INNER JOIN eg_%s_usermeta AS EUM on EUM.user_id = UR.user_id" % eg_hosttable_prefix
            optional_q = "EUM.meta_value = (SELECT meta_value FROM eg_%s_usermeta WHERE user_id = $%s AND meta_key = 'school_college_name') AND EUM.meta_key = 'school_college_name' AND" % (eg_hosttable_prefix, len(optional_q_args) + default_args_count + 1)
            optional_q_args.append(current_user)

        q = '''
            SELECT DISTINCT ON (UR.test_id) COALESCE(LL5.test_name, L5.test_name) AS test_name, UR.test_id
            FROM eg_tests AS L5
            LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
            INNER JOIN eg_%s_user_report AS UR ON L5.ID = UR.test_id
            %s
            WHERE %s UR.date_submitted BETWEEN $1 AND $2;
        ''' % (eg_hosttable_prefix, eg_hosttable_prefix, join_user_meta_table_q, optional_q)
        db_result_test_ids =  await connection.fetch(q, datetime_from, datetime_to, *optional_q_args)

    if db_result_test_ids:
        test_ids = [[_['test_id'], _['test_name']] for _ in db_result_test_ids]
        return test_ids

async def getStudentPackagePurchaseDetails(self, page_no, mod_optional_q, *optional_q_args):
    max_items_per_page = 50
    offset = (page_no - 1) * max_items_per_page
    response_ds = dict()

    async with self.settings['pool'].acquire() as connection:
        # Check if optional column is applicable for the client
        erp_optional_school_args = ["", ""]
        q = '''
            SELECT COUNT(1) 
            FROM information_schema.columns 
            WHERE table_name='eg_%s_payment_temp_session' and column_name='erpsf_id';
            ''' % self.eg_hosttable_prefix
        if await connection.fetchval(q):
            erp_optional_school_args = [", SF.fees_name", "LEFT JOIN eg_school_fees AS SF ON SF.ID = PT.erpsf_id"]

        q_count = '''
            SELECT COUNT(1)
            FROM eg_%s_payment_transactions AS PT
            LEFT JOIN eg_%s_coupons AS EC ON PT.coupon_id = EC.ID
            INNER JOIN eg_%s_users AS EU ON EU.id = PT.user_id
            INNER JOIN eg_xda_devices AS XDA ON XDA.ID = PT.xda_device_id
            LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID = PT.android_app_package_version_id
            LEFT JOIN eg_android_app_packages AS APP ON APP.ID = APV.app_package_id
            LEFT JOIN eg_exam_packages AS EEP ON EEP.id = PT.package_id
            LEFT JOIN eg_video_courses AS VC ON VC.ID = PT.video_course_id
            LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = PT.ebook_course_id
            LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = PT.live_class_course_id
            LEFT JOIN eg_book_details AS EBD ON EBD.ID = PT.book_id
            LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = PT.pi_package_id
            LEFT JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
            %s
            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, mod_optional_q)
        q_data = '''
            SELECT PT.txnid, PT.amount::FLOAT, PT.date_created::TEXT, PT.settlement_date, EU.user_name, EU.user_email, EU.user_phone, COALESCE(EEPWC.pack_name, EEP.pack_name) as pack_name, EEP.validity::INTEGER, PT.gateway_type, XDA.device_name, APP.package_name AS android_package_name, EC.coupon_code , EBD.book_title as book_title, L2.exam_name as l2_name, PT.extra_order_data, PT.client_earning::FLOAT, VC.course_name AS video_course_name, EBC.course_name AS ebook_course_name, LCC.course_name AS live_class_course_name %s
            FROM eg_%s_payment_transactions AS PT
            LEFT JOIN eg_%s_coupons AS EC ON PT.coupon_id = EC.ID
            INNER JOIN eg_%s_users AS EU ON EU.id = PT.user_id
            INNER JOIN eg_xda_devices AS XDA ON XDA.ID = PT.xda_device_id
            LEFT JOIN eg_android_app_package_versions AS APV ON APV.ID = PT.android_app_package_version_id
            LEFT JOIN eg_android_app_packages AS APP ON APP.ID = APV.app_package_id
            LEFT JOIN eg_exam_packages AS EEP ON EEP.id = PT.package_id
            LEFT JOIN eg_%s_exam_package_wl_client as EEPWC ON EEPWC.id = EEP.id
            LEFT JOIN eg_video_courses AS VC ON VC.ID = PT.video_course_id
            LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = PT.ebook_course_id
            LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = PT.live_class_course_id
            LEFT JOIN eg_book_details AS EBD ON EBD.ID = PT.book_id
            LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = PT.pi_package_id
            LEFT JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
            %s
            %s
            ORDER BY PT.date_created DESC LIMIT %s OFFSET %s;
            ''' % (erp_optional_school_args[0], self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, erp_optional_school_args[1], mod_optional_q, max_items_per_page, offset)
        paged_results = await connection.fetch(q_data, *optional_q_args)
        count = await connection.fetchval(q_count, *optional_q_args)
        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
        ft_ios_app_created = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_ios_app_created')
    response_ds['paged_results'] = [
        [
            _['user_name'],
            _['user_phone'],
            _['user_email'],
            _['amount'],
            _['txnid'],
            _['gateway_type'],
            _['date_created'],
            _['pack_name'],
            _['validity'],
            _['device_name'],
            _['android_package_name'],
            _['coupon_code'],
            _['book_title'],
            _['l2_name'],
            _['extra_order_data'],
            _['video_course_name'],
            _['client_earning'],
            _['ebook_course_name'],
            _['live_class_course_name'],
            _['fees_name'] if erp_optional_school_args[0] else None,
            _['settlement_date']
        ] for _ in paged_results
    ]
    response_ds['page_count'] = math.ceil(count / max_items_per_page) if count else 0
    if ft_ios_app_created:
        response_ds['apple_gateway_charge'] = float(os.getenv('APPLE_GATEWAY_CHARGE_PERCENTAGE'))
    return response_ds

async def fetchQuestionsByQuestionsTopicId(pool, l2_id, l3_id, difficulty_level, question_from_selected_l2_ids, question_from_selected_l3_ids, question_from_selected_l4_ids, tag_id, lang_supported, que_template, allowed_total_max_option, eg_hosttable_prefix, whitelabel_priviledge_client_id, show_count = False, limit = 0, show_next_available_passage_group_que_count = False):
    '''
    This function fetch all the questions count and it's details at test by question topic 
    '''
    current_affairs_tag_ids = [63, 113, 126, 443, 834, 870, 2048, 2364, 2374, 2659, 2710, 3005, 3122, 3132, 3133, 3134, 3249, 3290, 3293, 3318, 3476, 3477, 3660, 3935, 4244, 4426, 4443, 4597, 7026, 184, 1030, 2366, 2367, 2380, 2652, 2658, 6214, 7153]
    # CASE: Need questions data list for "Current Affairs" type Topic-tags
    q_group_by_test_date_created, q_order_by_test_date_created = "", ""
    if not show_count:
        if tag_id in current_affairs_tag_ids:
            q_group_by_test_date_created = ", EGQTMPL.last_updated"
            q_order_by_test_date_created = "EGQTMPL.last_updated DESC, " 
    '''
        In case of current_affairs_tag_ids 
            - questions data list will be sorted in decreasing order according to the latest test first and then that sorted list will be sorted based on questions count in the same pid in decreasing order   
        In other cases questions data list will be sorted in decreasing order according to the questions count in the same pid  
    '''
    # CASE: Need questions count or data list
    q_select_column = "EGQTMPL.l5_id, EGQTMPL.sec_id, ARRAY_AGG(EGQTMPL.q_id ORDER BY EGQTMPL.order_sign_idx_0 ASC) as qid,  EGQTMPL.pid, COUNT(EGQTMPL.q_id)"
    if show_count:
        q_select_column = "SUM(COUNT(EGQTMPL.q_id)) OVER() AS total_questions"
        if show_next_available_passage_group_que_count:
            q_select_column += ", SUM(COUNT(EGQTMPL.q_id)) OVER(ORDER BY COUNT(EGQTMPL.q_id) ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS total_que_upto_curr_row"

    q_group_by = "GROUP BY (EGQTMPL.l5_id, EGQTMPL.sec_id, EGQTMPL.pid %s)" % q_group_by_test_date_created
    q_order_by = "" if show_count else "ORDER BY %s COUNT(EGQTMPL.q_id) DESC" % q_order_by_test_date_created

    optional_q, optional_q_args = list(), list()
    optional_argument_start_idx = 6
    optional_q_selected_exam_levels = list()

    '''
    CASE:
    1. Query to exclude previous year paper questions
    2. Join Query and Where clause to exclude the "Current Affairs" L3 for while fetching the question signature for checking the question duplicacy into the particular L2
    '''
    q_join_l3_tagging_to_exclude_ca_l3, optional_q_args_l3_tagging_to_exclude_ca_l3 = '', ''
    if tag_id in current_affairs_tag_ids:
        q_join_l3_tagging_to_exclude_ca_l3 = '''
            LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = L4.parent_id
            LEFT JOIN eg_l3_tags AS ELT ON ELT.ID = ELTNM.l3_tag_id
            '''
        optional_q_args_l3_tagging_to_exclude_ca_l3 = " AND ELT.tag_name_1 != 'Current Affairs'"

    # CASE: Selective Level 2 exams
    if question_from_selected_l2_ids:
        question_from_selected_l2_ids = list(map(int, question_from_selected_l2_ids))
        q = "L4.exam_id = ANY($%s::INT[])" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q_selected_exam_levels.append(q); optional_q_args.append(question_from_selected_l2_ids)

    # CASE: Selective Level 3 exams
    if question_from_selected_l3_ids:
        question_from_selected_l3_ids = list(map(int, question_from_selected_l3_ids))
        q = "L4.parent_id = ANY($%s::INT[])" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q_selected_exam_levels.append(q); optional_q_args.append(question_from_selected_l3_ids)

    # CASE: Selective Level 4 exams
    if question_from_selected_l4_ids:
        question_from_selected_l4_ids = list(map(int, question_from_selected_l4_ids))
        q = "L4.ID = ANY($%s::INT[])" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q_selected_exam_levels.append(q); optional_q_args.append(question_from_selected_l4_ids)

    # CASE: difficulty_level
    if isinstance(difficulty_level, int):
        q = "EGQTM.difficulty_level = $%s" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q.append(q); optional_q_args.append(difficulty_level)

    # CASE: Selected Question Type
    if que_template:
        que_template = list(map(int, que_template))
        q = "EGQTM.que_template = ANY($%s::INT[])" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q.append(q); optional_q_args.append(que_template)

    # CASE: Allowed Options in Question
    if allowed_total_max_option:
        allowed_total_max_option_key = list()                               # pass all allowed options through that is 
        allowed_total_max_option_key.append(allowed_total_max_option)
        if 3 in que_template:                                               # if True/False type it have option 2 
            allowed_total_max_option_key.append(2)                          # add 2 in allowed_total_max_option_key list 
        if 4 in que_template or 5 in que_template:                          # if Subjective Numeric or Subjective Non-Numeric type it have option 1
            allowed_total_max_option_key.append(1)                          # add 1 in allowed_total_max_option_key list 

        q = "EGQTM.total_option = ANY($%s::INT[])" % (len(optional_q_args) + optional_argument_start_idx)
        optional_q.append(q); optional_q_args.append(allowed_total_max_option_key)

    '''
    Here we get the que_signatures of those question which are tagged with particular topic and used with particular L2 Or L3.
    We check within the L3 if we select the L2 for Book otherwise check within the L2.
    l2_id 1937 is using for Book Project.
    
    Notes: Here we skipp the archieved tests
    '''
    column_name_for_que_signature, target_level_id_to_fetch_the_used_que_signature = 'exam_id', l2_id
    if l2_id == 1937:
        column_name_for_que_signature, target_level_id_to_fetch_the_used_que_signature = 'parent_id', l3_id
    q = '''
        EGQTM.que_signature NOT IN (
            SELECT DISTINCT EGQTM.que_signature FROM eg_tests AS L5
            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
            %s
            INNER JOIN eg_global_question_tag_mapping AS EGQTM ON EGQTM.l5_id = L5.ID
            WHERE L4.%s = $%s AND EGQTM.que_topic_id = $%s AND EGQTM.que_signature IS NOT NULL AND ETM.visibility != 5 %s
        )
        ''' % (q_join_l3_tagging_to_exclude_ca_l3, column_name_for_que_signature, (len(optional_q_args) + optional_argument_start_idx), (len(optional_q_args) + optional_argument_start_idx + 1), optional_q_args_l3_tagging_to_exclude_ca_l3)
    optional_q.append(q); optional_q_args.extend([target_level_id_to_fetch_the_used_que_signature, tag_id])

    # CASE: passage required for current selected tag
    passage_required_in_question = False
    async with pool.acquire() as connection:
        q = "SELECT passage_required_in_question FROM eg_global_question_tags WHERE ID = $1;"
        passage_required_in_question = await connection.fetchval(q, tag_id)
        if passage_required_in_question:
            passage_required_in_question = True
            optional_q.append('EGQTM.pid IS NOT NULL')
        
    # Merge the cases
    if optional_q_selected_exam_levels:
        q = " AND ELT.tag_name_1 != 'Previous Year Paper'" if tag_id in current_affairs_tag_ids else ''
        optional_q.append("(%s %s)" % ((' OR '.join(optional_q_selected_exam_levels)), q))
    optional_q = ' AND '.join(optional_q)
    mod_optional_q = " AND %s" % optional_q if optional_q else ""    
    
    allowed_origin_wl_ids = [eg_hosttable_prefix]
    if whitelabel_priviledge_client_id != eg_hosttable_prefix:
        # Allowing to fetch priviledge client's test data to whitelabel
        allowed_origin_wl_ids = [eg_hosttable_prefix, whitelabel_priviledge_client_id]

    async with pool.acquire() as connection:
        '''
        Here we first select those questions details which are present in all required languages.
        then from the filtered result select questions on distinct questions signeture to remove duplicacy, where it available in 1st required language 
        because if we remove duplicacy from a question in any one language it will automatically be uniqe for the other languages
        '''
        q = '''
            SELECT %s
            FROM (
                SELECT DISTINCT ON (EGQTMP.que_signature)
                EGQTMP.l5_id, EGQTMP.sec_id, EGQTMP.q_id, EGQTMP.order_sign_idx_0, EGQTMP.pid, EGQTMP.last_updated
                FROM eg_global_question_tag_mapping AS EGQTMP
                INNER JOIN (
                    SELECT EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id
                        FROM eg_global_question_tag_mapping AS EGQTM
                        INNER JOIN eg_tests AS L5 ON L5.ID = EGQTM.l5_id
                        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                        INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                        LEFT JOIN eg_l3_tag_name_mapping AS ELTNM ON ELTNM.l3_id = L4.parent_id
                        LEFT JOIN eg_l3_tags AS ELT ON ELT.ID = ELTNM.l3_tag_id
                        WHERE ETM.origin_wl_id = ANY($5::INT[]) AND ETM.qc_completed = 100 AND ETM.qc_review_completed >= 20 AND EGQTM.que_topic_id = $1 AND EGQTM.lang_id = ANY($2::INT[]) AND EGQTM.que_signature IS NOT NULL %s
                        GROUP BY EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id
                        HAVING COUNT(distinct EGQTM.lang_id) = $3
                ) AS EGQTMT ON EGQTMT.l5_id = EGQTMP.l5_id AND EGQTMT.sec_id = EGQTMP.sec_id AND EGQTMT.q_id = EGQTMP.q_id 
                WHERE EGQTMP.lang_id = $4
            ) AS EGQTMPL
            %s
            %s
            ''' % (q_select_column, mod_optional_q, q_group_by, q_order_by)

        if show_count:
            if show_next_available_passage_group_que_count:
                total_questions = limit
                if passage_required_in_question:
                    db_result_data = await connection.fetch(q, tag_id, lang_supported, len(lang_supported), lang_supported[0], allowed_origin_wl_ids, *optional_q_args)
                    for row in db_result_data:
                        total_questions = int(row['total_que_upto_curr_row'])
                        if row['total_que_upto_curr_row'] >= limit:
                            break
                return total_questions
            else:
                total_questions = await connection.fetchval(q, tag_id, lang_supported, len(lang_supported), lang_supported[0], allowed_origin_wl_ids, *optional_q_args)
                return int(total_questions) if total_questions else 0
        else:
            db_result_data_qid_data = await connection.fetch(q, tag_id, lang_supported, len(lang_supported), lang_supported[0], allowed_origin_wl_ids, *optional_q_args)
            q_count = 0                     # it count total number of questions added in q_ids_data_list 
            q_ids_data_list  = list()
            for row in db_result_data_qid_data:
                res = {
                    'l5_id' : row['l5_id'],
                    'sec_id' : row['sec_id'],
                    'qid' : row['qid'][: (limit - q_count)],
                    'pid' : row['pid']
                }
                '''
                As a pid can contain manyquestions in qid and if we have to select a particular amount of element from a particular pid which contain more then that number in qid
                then we add in 'res' as per our requirements    
                '''
                q_ids_data_list.append(res)
                q_count += len(res['qid'])
                if q_count == limit:     # if we reach our limit then break 
                    break
            return q_ids_data_list 


async def isIpAddressOfApple(self, connection, ip, ios_version_code):
    def getVersionNumericValue(ios_version_code):
        parts = ios_version_code.split('.')
        if len(parts) > 2:
            return float("%s.%s%s" % (parts[0], parts[1], parts[2]))
        else:
            return float(ios_version_code)

    # If given app is already marked as live
    query = '''
            SELECT version_code
            FROM eg_apple_ios_app_live
            WHERE origin_wl_id = $1
            ORDER BY date_created DESC
            LIMIT 1;
            '''
    latest_version_live = await connection.fetchval(query, self.eg_hosttable_prefix)
    if latest_version_live is not None:
        if getVersionNumericValue(ios_version_code) <= getVersionNumericValue(latest_version_live):
            return False, None

    # Fetch details of the given IP address using ip2location API keys stored in the database.
    query = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'ip2location_access_keys';"
    ip2location_access_keys = await connection.fetchval(query)

    if not ip2location_access_keys:
        return None, "ip2location access keys are not present within the DB"

    ip2location_access_keys = escape.json_decode(ip2location_access_keys)

    for access_key in ip2location_access_keys:
        try:
            async with aiohttp.ClientSession() as session:
                api_url = "https://api.ip2location.io/?key=%s&ip=%s" % (access_key, ip)
                async with session.get(api_url) as response:
                    ip_details = await response.json()
                    if response.status == 200 and "error" not in ip_details:
                        is_apple = False
                        expected_apple_as_list = ['apple', 'eircom', 'comcast', 'turknet iletisim']
                        if any(key in ip_details.get('as', '').lower() for key in expected_apple_as_list) or (ip_details.get('country_name', '').lower() != 'india'):
                            is_apple = True
                        return is_apple, None
        except:
            continue

    return None, "All API keys have been exhausted or are invalid"


###########################################################################################


class EC_L0(BaseHandler):
    async def get(self):
        action = self.get_argument('action', None)
        res = ''
        async with self.settings['pool'].acquire() as connection:
            if action != 'get_count_for_t2':
                q = '''
                    SELECT DISTINCT(LL0.ID), COALESCE(LL0.exam_name, L0.exam_name) AS exam_name, COALESCE(LL0.image_url, L0.image_url) AS image_url, LL0.popularity
                    FROM eg_exams AS L0
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    WHERE LL0.level = 0
                    ORDER BY LL0.popularity;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q)
            q = '''
                SELECT key_name, key_value
                FROM eg_cached_data_per_portal
                WHERE key_name = ANY($1::TEXT[]) AND origin_wl_id = $2;
                '''
            db_result_fetch_product_and_test_data = await connection.fetch(q, ['total_tests', 'products_count'], self.eg_hosttable_prefix)
            fetch_product_and_test_data = {_['key_name'] : _['key_value'] for _ in db_result_fetch_product_and_test_data}
            products = dict()
            if fetch_product_and_test_data.get('products_count'):
                products = escape.json_decode(fetch_product_and_test_data['products_count'])
            total_tests = escape.json_decode(fetch_product_and_test_data['total_tests']) if fetch_product_and_test_data.get('total_tests') else 0
            if total_tests:
                total_tests = sum(total_tests.values())
            else:
                total_tests = 0

            q = '''
                SELECT x1.total_exams, x2.total_users FROM
                    (SELECT COUNT(1) AS total_exams FROM eg_%s_exam_subscription WHERE level=2) AS x1,
                    (SELECT COALESCE((SELECT key_value::INT FROM eg_cached_data_per_portal WHERE origin_wl_id = $1 AND key_name = $2), 0) AS total_users) AS x2;
                ''' % self.eg_hosttable_prefix
            stats = await connection.fetchrow(q, self.eg_hosttable_prefix, "total_users_count")
            
        # Preparing data from standard L1 format
        data = {
            'users_month': '',
            'exams_covered': stats['total_exams'],
            'tests_available': total_tests,
            'questions_attempted': '',
            'L0': [],
            'products': products
        }

        ##############################################################
        # Calculate total users based on wl_admin choice
        if self.eg_hosttable_meta['homepage_masthead']['usm_so'] == '1':
            data['users_month'] = stats['total_users']
            data['questions_attempted'] = (2*stats['total_users'] + 21*stats['total_users'])
        elif self.eg_hosttable_meta['homepage_masthead']['usm_so'] == '0':
            count = self.eg_hosttable_meta['homepage_masthead']['usm_cceg']
            data['users_month'] = count + stats['total_users']
            data['questions_attempted'] = (2*count + 21*count)
        ##############################################################
        if res:
            for x in res:
                if x['image_url'] is None:
                    image_url = 'static/images/default_exam.png'        # Default image for exams
                else:
                    image_url = x['image_url']
                data['L0'].append({
                    'name': x['exam_name'],
                    'url': '/api/v1/ecatalog/L1/' + str(x['id']),
                    'L1': [],
                    'id': x['id'],
                    'image_url': image_url
                })

            if data['L0']:
                data['L0'][0]['L1'] = await L1Details(self.settings['pool'], self.eg_hosttable_prefix, res[0]['id'], self.isAndroidOrIos())
        self.write_api_response(data)


class EC_L1(BaseHandler):
    async def get(self, L0_id):
        if not L0_id.isdigit():
            return self.write_api_response("", False, "Invalid Value")
        # Lists are not converted into json for security purpose. Hence writing for exclusive cases.
        data = await L1Details(self.settings['pool'], self.eg_hosttable_prefix, int(L0_id), self.isAndroidOrIos())
        self.write_api_response(data)


class EC_L2(BaseHandler):
    async def get(self, L1_id):
        data = await L2Details(self.settings['pool'], self.eg_hosttable_prefix, self.current_user, int(L1_id), is_android_or_ios=self.isAndroidOrIos())
        self.write_api_response(data)


class EC_L3(BaseHandler):
    async def get(self, version, L2_id):
        if not L2_id.isdigit():
            return self.write_api_response("", False, "Invalid Value")
        L2_id = int(L2_id)

        '''
        We have changed some L2 ids as the part of the restructuring process.
        Some apps have been effected by this change because their updates were rejected.
        Now we are routing those old L2 ids to the new L2 ids for giving temporary support to those effected apps.

        TODO: Remove this temporary solutions when the substitute apps of those effected apps will be published and ranked good.
        '''
        app_package_name = self.request.headers.get('X-Device-App-package-name')
        if app_package_name is not None:
            if app_package_name == 'com.edugorilla.sbiclerk':
                L2_id = 1121
            elif app_package_name == 'com.edugorilla.rbiasstpre':
                L2_id = 1122

        allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
        allowed_visiblity = [9]
        # Show reviewed tests to some users in the priviledge client portal
        allowed_users_for_published_and_review = [303313, 1589712, 459306, 2602728, 1643538, 707928, 2490438, 2448355, 2211538, 554981, 2608424, 1824722, 2324339, 2535567, 2504042, 2212618, 351526, 1310656, 2694167, 2117495]

        # clients who enabled 'ft_show_in_review_tests' toggle feature can see published and In Review tests
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2 "
            show_in_review_tests = await connection.fetchval(q, 'ft_show_in_review_tests', self.eg_hosttable_prefix)

        if show_in_review_tests or (self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id'] and self.current_user in allowed_users_for_published_and_review):
            allowed_visiblity.append(7)

        data = {
            'name': '',
            'tests_taken': 0,
            'tests_available': 0,
            'students': 0,
            'L3': [],
            'quizes': [],
            'total_users_count': 0,
            'exam_calender' : []
        }
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT reltuples::bigint FROM pg_class where relname = 'eg_%s_users';" % self.eg_hosttable_prefix
            total_users_count = await connection.fetchval(q)
            # Calculate total users based on wl_admin choice
            if self.eg_hosttable_meta['homepage_masthead']['usm_so'] == '1':
                data['total_users_count'] = total_users_count
            elif self.eg_hosttable_meta['homepage_masthead']['usm_so'] == '0':
                data['total_users_count'] = self.eg_hosttable_meta['homepage_masthead']['usm_cceg'] + total_users_count

            q = '''
                SELECT L1.parent_id AS l0_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name, COALESCE(LL2.image_url, L2.image_url) AS l2_image, L2.faq_data, L2.show_article_individually
                FROM eg_exams AS L1
                INNER JOIN eg_exams AS L2 ON L2.parent_id=L1.ID
                INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID=L2.ID
                WHERE L2.level=2 AND L2.ID=$1;
                ''' % self.eg_hosttable_prefix
            l2_details = await connection.fetchrow(q, L2_id)

            # Get a general list
            '''
            The "ORDER BY" clause of this query should exactly match the "ORDER BY" clause of query in "android_handler.py > MyTestsList > get_l2_data".
            There is an assumption in Android code for the same ordering and hence we need to honor that until its made more robust.

            Apart from just "popularity" we are also using "ID" because for cases when all values of "popularity" are same then same ordeing cannot be guaranteed.
            '''
            q = '''
                SELECT L3.ID AS l3_id, COALESCE(LL3.section_name, L3.section_name) AS l3_name, L3.more_tests_coming, PB.l3_id IS NOT NULL AS pack_bought, LL3.popularity, SUM(ETM.test_submitted_count) AS test_submitted_count, COUNT(L5.ID) AS tests_available
                FROM eg_exams AS L2
                INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                INNER JOIN eg_tests AS L5 ON L4.ID = L5.section_id
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                LEFT JOIN (
                    SELECT DISTINCT(LIPM.l3_id)
                    FROM eg_%s_user_id_package_map AS UIPM
                    INNER JOIN eg_l3_id_package_map AS LIPM ON LIPM.package_id = UIPM.package_id
                    WHERE UIPM.user_id=$1
                ) AS PB ON PB.l3_id=L3.ID
                WHERE L2.ID = $2 AND L3.level = 3 AND ETM.visibility = ANY($3::INT[]) AND ETM.origin_wl_id = ANY($4::INT[])
                GROUP BY L3.ID, LL3.section_name, PB.l3_id, LL3.popularity
                HAVING COUNT(L5.ID) != 0
                ORDER BY LL3.popularity, L3.ID;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            db_result_l3s_array = await connection.fetch(q, self.current_user, L2_id, allowed_visiblity, allowed_origin_wl_ids)

            # To check quizes are allowed to current client
            q = '''
                SELECT ARRAY_AGG(meta_key)
                FROM eg_whitelabel_client_features
                WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                '''
            meta_keys_for_quiz = await connection.fetchval(q, self.eg_hosttable_prefix, ['ft_show_quizes', 'show_client_owned_content_quiz'])
            if db_result_l3s_array:
                if meta_keys_for_quiz and 'ft_show_quizes' in meta_keys_for_quiz:
                    # Get quiz data
                    if self.current_user is None:
                        q = '''
                            SELECT EQ.ID AS quiz_id, EQ.quiz_name AS quiz_name, EQ.sect_data AS sect_data, EQ.duration::INTEGER AS duration, EQM.lang_supported AS lang_supported
                            FROM eg_quizes AS EQ
                            INNER JOIN eg_quiz_meta AS EQM ON EQM.ID = EQ.ID
                            WHERE EQM.visibility = 9 AND EQ.l2_id = $1 AND EQM.origin_wl_id = $2
                            ORDER BY EQM.popularity, EQM.date_created DESC
                            LIMIT 25;
                            '''
                        if 'show_client_owned_content_quiz' in meta_keys_for_quiz:
                            quizes = await connection.fetch(q, L2_id, self.eg_hosttable_prefix)
                        else:
                            quizes = await connection.fetch(q, L2_id, self.settings['whitelabel_priviledge_client_id'])

                    else:
                        q = '''
                            SELECT EQ.ID AS quiz_id, EQ.quiz_name AS quiz_name, EQ.sect_data AS sect_data, EQ.duration::INTEGER AS duration, EQM.lang_supported AS lang_supported, UQR.report_id AS report_id
                            FROM eg_quizes AS EQ
                            INNER JOIN eg_quiz_meta AS EQM ON EQM.ID=EQ.ID
                            LEFT JOIN (
                                SELECT DISTINCT ID AS report_id, quiz_id
                                FROM eg_%s_quiz_report
                                WHERE user_id = $1
                            ) AS UQR ON UQR.quiz_id = EQ.ID
                            WHERE EQM.visibility = 9 AND EQ.l2_id = $2 AND EQM.origin_wl_id = $3
                            ORDER BY EQM.popularity, EQM.date_created DESC
                            LIMIT 25;
                            ''' % self.eg_hosttable_prefix
                        if 'show_client_owned_content_quiz' in meta_keys_for_quiz:
                            quizes = await connection.fetch(q, self.current_user, L2_id, self.eg_hosttable_prefix)
                        else:    
                            quizes = await connection.fetch(q, self.current_user, L2_id, self.settings['whitelabel_priviledge_client_id'])

                # Re-attempt setting of the wl_client
                q = 'SELECT ID IS NOT NULL FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2;'
                disallow_reattempt = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_disallow_test_reattempt')

            q = '''
                SELECT EEC.event_type AS event_id, EEC.date_start::TEXT, EEC.date_end::TEXT, EEC.tentative_date, EEC.reference_url
                FROM eg_exams_calendar AS EEC
                INNER JOIN eg_exams AS L2 ON L2.ID = EEC.l2_id
                WHERE L2.ID = $1 AND EEC.event_type = ANY($2::INT[]) AND EEC.date_end >= NOW() AT TIME ZONE 'UTC';
                '''
            db_result_exam_data = await connection.fetch(q, L2_id, [1, 3, 4])

        if db_result_exam_data:
            exam_calender_data = dict()
            for row in db_result_exam_data:
                exam_calender_data[row['event_id']] = [
                    row['tentative_date'],
                    row['date_start'],
                    row['date_end'],
                    row['reference_url']
                ]
            data['exam_calender'] = [exam_calender_data, getExamsCalendarEventTypeDefinition()]

        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            data['faqs'] = l2_details['faq_data']
            data['show_article_individually'] = l2_details['show_article_individually']

        if l2_details:
            data['name'] = l2_details['l2_name']
            data['image'] = l2_details['l2_image'] if l2_details['l2_image'] else '/static/images/default_exam.png'
            data['l0_image'] = '/static/images/L0_Images/%s.png' % l2_details['l0_id']

        if db_result_l3s_array:
            total_tests_available, total_test_submitted_count = 0, 0
            for l3_node in db_result_l3s_array:
                total_tests_available += l3_node['tests_available']
                total_test_submitted_count += l3_node['test_submitted_count']
                data['L3'].append({
                    'name': l3_node['l3_name'],
                    'id': l3_node['l3_id'],
                    'url': '/api/v%s/ecatalog/L4/%s/%s' % (version, L2_id, l3_node['l3_id']),
                    'mt_coming': l3_node['more_tests_coming'],
                    'package_bought': l3_node['pack_bought'],
                    'L4': []
                })
            data['L3'][0]['L4'] = await L4Details(self, db_result_l3s_array[0]['l3_id'], version)

            ##############################################################
            calculated_tests_taken, calculated_total_users = 0, 0
            if total_tests_available and total_test_submitted_count:
                # Increase the test count & students count
                # The count should be realistic
                calculated_total_users = int(((5000 + (7 * total_test_submitted_count)) // 2.92) + ((datetime.now().timestamp() * 2) / 1000000))
                # The count of calculated users should never exceed the total user count in the portal
                calculated_total_users = min(calculated_total_users, data['total_users_count'])
                calculated_tests_taken = int(calculated_total_users * (7 + (L2_id/2000)))

            # Preparing Data for standard L3 format
            data['tests_available'] = total_tests_available
            data['tests_taken'] = calculated_tests_taken
            data['students'] = calculated_total_users
            data['disallow_reattempt'] = disallow_reattempt
            
            ###############################################################
            if meta_keys_for_quiz and 'ft_show_quizes' in meta_keys_for_quiz:
                for quiz in quizes:
                    sect_data = escape.json_decode(quiz['sect_data'])
                    sect_data_values = list(sect_data.values())[0]
                    single_quiz_data_structured = {
                        'id': quiz['quiz_id'],
                        'name': quiz['quiz_name'],
                        'duration': quiz['duration'],
                        'marks': sect_data_values['max_marks'],
                        'q_count': sect_data_values.get('mx_que_attempt') or sect_data_values['q_count'],
                        'lang': quiz['lang_supported']
                    }
                    if self.current_user:
                        single_quiz_data_structured['report_id'] = quiz['report_id']
                    data['quizes'].append(single_quiz_data_structured)
        ###############################################################
        self.write_api_response(data)


class EC_L4(BaseHandler):
    async def get(self, version, L2_id, L3_id):
        if not L2_id.isdigit() or not L3_id.isdigit():
            return self.write_api_response("", False, "Invalid Value")
        L2_id, L3_id = int(L2_id), int(L3_id)
        data = await L4Details(self, L3_id, version)
        self.write_api_response(data)

#L2 to L5 API
async def L2_L5(self,L2_id):
    async with self.settings['pool'].acquire() as connection:
        q='''
            SELECT L5.ID, L5.section_id, COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.sect_data, L5.duration, ETM.test_free, ETM.lang_supported
            FROM eg_tests AS L5
            LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
            INNER JOIN eg_test_meta AS ETM ON L5.ID=ETM.ID
            INNER JOIN eg_sections AS L4 ON L5.section_id = L4.ID
            INNER JOIN eg_sections AS L3 ON L4.parent_id = L3.ID
            INNER JOIN eg_%s_section_subscription AS SS ON SS.ID = L4.ID
            WHERE L3.exam_id = $1 AND ETM.test_free
            ORDER BY ETM.popularity DESC LIMIT 5
            '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
        L5_res = await connection.fetch(q, L2_id)
    data = dict()
    for lr in L5_res:
        sect_data = escape.json_decode(lr['sect_data'])
        questions, marks = 0, 0

        # Caluctate total questions & marks
        for val in sect_data.values():
            questions += val['q_count']
            marks += val['max_marks']
        # Generate test element and decide visibility
        tdata = (lr['test_name'], questions, marks, lr['duration'], 1, '/testapp/%s' % lr['id'], lr['lang_supported'])
        # Update DS
        if lr['section_id'] not in data:
            data[lr['section_id']] = []
        data[lr['section_id']].append(tdata)
    return (data)

class EC_L2_L5(BaseHandler):
    async def get(self, L2_id):
        if not L2_id.isdigit():
            return self.write_api_response("", False, "Invalid Value")
        L2_id=int(L2_id)
        data = await L2_L5(self, L2_id)
        self.write_api_response(data)


###########################################################################################
###########################################################################################
# OFFERS API

class Offers(BaseHandler):
    async def get(self, version):
        '''
        'version' will be used for giving support to the previous offers for android old apps.
            > version 1: Used for old offers (currently saved as Type 3)
            > version 2: Used for new offers
        '''
        if version == '1':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EO.id, EO.offer_info, EEP.ID AS pack_id, EEPWC.pack_name, EEP.validity::INTEGER, EEPWC.pack_curr_price::FLOAT, EEPWC.pack_orig_price::FLOAT, EEPWC.l5_test_count, EEPWC.pack_descr
                    FROM eg_%s_offers AS EO
                    INNER JOIN eg_%s_offer_package_map AS EOPM ON EOPM.offer_id = EO.id
                    INNER JOIN eg_exam_packages AS EEP ON EEP.id = EOPM.package_id
                    INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.id = EEP.id
                    WHERE EO.offer_type=3;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                results = await connection.fetch(q)
            DS = OrderedDict()                      # OrderDict is used to later easily integrate offer order desired by user
            decoded_offer_info = dict()             # Useful to extract image using offer_id & package_id
            for res in results:
                offer_id = res['id']
                if offer_id not in DS:
                    decoded_offer_info[offer_id] = escape.json_decode(res['offer_info'])
                    DS[offer_id] = {
                        'pack_name': res['pack_name'],
                        'desc': res['pack_descr'],
                        'l5_test_count': res['l5_test_count'],
                        'packages': []
                    }
                # [pack_curr_price, pack_orig_price, validity, purchase_url, background_image_info]
                pack_info = [res['pack_curr_price'], res['pack_orig_price'], res['validity'], "/cart/exam_package/%s" % res['pack_id'], decoded_offer_info[offer_id][str(res['pack_id'])], res['pack_id']]
                DS[offer_id]['packages'].append(pack_info)
            self.write_api_response(DS)

        elif version == '2':
            # We have given an exclusive filter of "offer_type" not equal to 3, to keep the old offers for compatibility reasons.
            # Ones the old offers are moved to Type 2, Type 3 check can be removed.

            # check if get request from android fetch sent all the offers 
            # for others fetch only those who have android_only_offer as false 
            q_args = "" 
            if self.x_device_auth_mech != 'header_based':
                q_args = "AND NOT android_only" 

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT offer_info, offer_type::INTEGER, package_id FROM eg_%s_offers WHERE offer_type != 3 %s ORDER BY popularity;" % (self.eg_hosttable_prefix, q_args)
                res = await connection.fetch(q)
            return_ds = [[_['offer_info'], _['offer_type'], _['package_id']] for _ in res]
            self.write_api_response(return_ds)
        
        elif version == '3':
            # check if get request from android fetch sent all the offers 
            # for others fetch only those who have android_only_offer as false 
            q_args = "" 
            if self.x_device_auth_mech != 'header_based':
                q_args = "AND NOT android_only" 

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT offer_info, offer_type::INTEGER, package_id, book_package_id, mi_package_id FROM eg_%s_offers WHERE offer_type != 3 %s ORDER BY popularity;" % (self.eg_hosttable_prefix, q_args)
                res = await connection.fetch(q)
            return_ds = [[_['offer_info'], _['offer_type'], _['package_id'], _['book_package_id'], _['mi_package_id']] for _ in res]
            self.write_api_response(return_ds)

        else:
            return self.write_api_response("", False, "Invalid request!")


##########################################################################################
##########################################################################################
# CLASSROOM ASSISTANCE PROGRAM API
class ClassroomAssistance(BaseHandler):
    async def post(self):
        # Get period range
        month_period = escape.json_decode(self.request.body)
        if month_period.get('period'):
            month, year = month_period['period'].split(':')
            # Create start timestamp
            date_start = "%s-%s-1 00:0:00" % (year, month)
            date_start = datetime.strptime(date_start, "%Y-%m-%d %H:%M:%S")
            # Get the end day for the month
            end_day_of_month = calendar.monthrange(int(year), int(month))[1]
            # Create end timestamp
            date_end = "%s-%s-%s 23:59:59" % (year, month, end_day_of_month)
            date_end = datetime.strptime(date_end, "%Y-%m-%d %H:%M:%S")
        else:
            date_start = datetime.now(tz.gettz('Asia/Kolkata')).replace(hour=0, minute=0, second=0, microsecond=0)
            date_end = date_start + timedelta(30)
        async with self.settings['pool'].acquire() as connection:
            '''
            If two or more schedules have same start and end time then sch_id is used for ordering the result
            '''
            q = '''
                SELECT ETS.ID AS sch_id, ETS.name AS sch_name, ETS.description AS sch_desp, ETS.sch_start::TEXT, ETS.sch_end::TEXT, L5.id as test_id, COALESCE(LL5.test_name, L5.test_name) AS test_name, L5M.lang_supported
                FROM eg_%s_user_groups AS UG
                INNER JOIN eg_%s_test_schedules AS ETS ON ETS.user_group_id = UG.ID
                INNER JOIN eg_%s_test_schedule_l5_map AS ETSLM ON ETSLM.sch_id = ETS.id
                INNER JOIN eg_tests AS L5 ON L5.id = ETSLM.l5_id
                INNER JOIN eg_test_meta AS L5M ON L5M.ID = L5.ID
                LEFT JOIN eg_%s_group_user_map AS GUM ON GUM.user_group_id = UG.ID
                LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                WHERE (GUM.user_id = $1 OR UG.is_open IS FALSE) AND (sch_start BETWEEN $2 AND $3 OR (sch_start <= $2 AND sch_end >= $2))
                ORDER BY ETS.sch_start DESC, sch_end ASC, sch_id ASC;
                '''% (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            schedules = await connection.fetch(q, self.current_user, date_start, date_end)
        DS = []
        prev_sch_id = -1
        for row in schedules:
            '''
            If sch_id changes between tests it means a new schedule group needs to be created as sch_id is also used for ordering the results
            '''
            if prev_sch_id != row['sch_id']:
                DS.append({
                    'sch_id' : row['sch_id'],
                    'sch_name' : row['sch_name'],
                    'sch_start' : row['sch_start'],
                    'sch_end' : row['sch_end'],
                    'test_details' : [{
                            'test_id' : row['test_id'], 'test_name': row['test_name'], 'lang_supported' : row['lang_supported']
                        }]
                    })
            else:
                DS[-1]['test_details'].append({'test_id': row['test_id'], 'test_name': row['test_name'], 'lang_supported' : row['lang_supported']})
            prev_sch_id = row['sch_id']
        return self.write_api_response(DS)


###########################################################################################
###########################################################################################
# TEST APPLICATION API

class TestLoad(BaseHandler):
    @authenticated
    async def get(self, version, test_id):
        test_id = int(test_id)
        ############################################################################################
        # Check if user is eligible to open the test using any active package check, and occasional test allotment if classroom assistence is enabled.
        allowed_status, error_code, error_msg = await userTestAccessEligibility(self, test_id)
        if not allowed_status:
            if self.x_device_auth_mech == 'header_based':
                return self.write_api_response("", False, error_msg, error_code)
            else:
                return self.render("unauthorized_test_access.html", error_msg=error_msg, error_code=error_code, r_data=self.eg_hosttable_meta)
        ############################################################################################

        async with self.settings['pool'].acquire() as connection:
            # Check if a previous test exists in test session of same user
            q = "SELECT test_token FROM eg_%s_test_session WHERE user_id=$1 AND test_id=$2;" % self.eg_hosttable_prefix
            token = await connection.fetchval(q, self.current_user, test_id)
            async with connection.transaction():
                ############################################
                # If an already started test exists, decide what has to be done.
                # Currently just removing that token.
                if token:
                    q = "DELETE FROM eg_%s_test_session WHERE user_id=$1 AND test_id=$2;" % self.eg_hosttable_prefix
                    await connection.execute(q, self.current_user, test_id)
                    self.settings['log'].info(" ## DB_CALL: Deleted an existing test session with same user_id and test_id in table eg_test_session")
                ############################################

                # Set the test session token in eg-test_session
                token = uuid4().hex
                q = "INSERT INTO eg_%s_test_session (user_id, user_name, test_id, test_token) VALUES ($1, $2, $3, $4);" % self.eg_hosttable_prefix
                await connection.execute(q, self.current_user, self.current_user_name, test_id, token)
                self.settings['log'].info(" ## DB_CALL: Inserted new test tession for user_id = %s and test_id = %s" % (self.current_user, test_id))

                # Get data
                q = '''
                    SELECT COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.qdata, L5.sect_data, ETM.lang_supported, ETM.custom_features, ETM.test_free
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE L5.ID = $1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, test_id)
                self.settings['log'].info(" ## DB_CALL: Got test question data for test_id = %s" % test_id)

        '''
        Content team has splitted the passage part from q_string in some tests.
        So we have to give support to the old android apps which updates were rejected.
        '''
        qdata = res['qdata'] 
        # Preparing data for dispatch
        data = [escape.json_decode(qdata), escape.json_decode(res['sect_data']), escape.json_decode(res['lang_supported'])]
        # If custom features are present in database for current test then add that data in return payload
        if res['custom_features']:
            data.append(escape.json_decode(res['custom_features']))
        '''
        > In tcy_questions this test_id corresponds to the js_filename from where it was picked.
          Its only used for internal purpose and should never be exposed.
        > The test_name that exists inside qdata is useless, and shouldn't be referred. That key will be deleted
          The test_name that exists as column should be used, all the time.
        '''
        data[0]['test_id'] = test_id
        data[0]['test_free'] = res['test_free']
        data[0]['test_name'] = res['test_name']
        # Setting cookie
        self.auth_data_set(self.current_user, token, mode=3)
        self.settings['log'].info(" >> Test session cookie set for user_id = %s and test_id = %s" % (self.current_user, test_id))
        self.write_api_response(data)


class TestStart(BaseHandler):
    def post(self):
        self.write_api_response(1)


class TestEvaluation(BaseHandler):
    async def get(self, version):
        test_id = int(self.get_argument('test_id'))
        report_id = None
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT COUNT(1)
                FROM eg_test_evaluation_queue 
                WHERE test_id = $1 AND user_id = $2;
                '''
            test_evaluation_in_progress = await connection.fetchval(q, test_id, self.current_user)
            if not test_evaluation_in_progress:
                q = '''
                    SELECT ID
                    FROM eg_%s_user_report
                    WHERE test_id = $1 AND user_id = $2
                    ORDER BY date_submitted DESC LIMIT 1;
                    ''' % (self.eg_hosttable_prefix)
                report_id = await connection.fetchval(q, test_id, self.current_user)

        if report_id:
            return self.write_api_response({'rid': report_id})
        else:
            return self.write_api_response("", False, "Test evaluation in progress")

    '''
    This function doesn't checks for authentication because it might happen that the login cookie got
    expired due to the long test duration. Instread it verifies by the eg_test_session cookie and its
    token value present in the database.

    "rid" present in response_body, is currently used for sending directly to the reports page.
    This is exploited by the fact that if test application already had the test mode, switch, it gets carried over to the reports page.
    This makes sure that no shuffling happens in those cases making tallying questions easier for content team while the questions are getting inserted
    '''

    async def post(self, version):
        ##########################
        submitted_data = self.request.body
        ###########################
        # authentication
        auth_data = self.auth_data_get(mode=3)
        # Return if cookie data not set
        if not auth_data:
            msg = "Cannot submit ! Test session cookie expired"
            self.settings['log'].info(msg)
            return self.write_api_response("", False, msg)

        # Ensuring whether test_session cookie matches with authenticated values
        ################
        token, user_id, test_id, user_name = None, None, None, None
        ################
        c_user_id, c_token = auth_data
        ################
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT ETS.test_token, ETS.user_id, ETS.test_id, EU.user_name
                FROM eg_%s_test_session AS ETS
                INNER JOIN eg_%s_users AS EU ON EU.ID = ETS.user_id
                WHERE ETS.user_id=$1 AND ETS.test_token=$2;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            res = await connection.fetchrow(q, c_user_id, c_token)
            self.settings['log'].info(" ## DB_CALL: For test submit authentication, getting test session cookie from database.")
        if res:
            token, user_id, test_id, user_name = res['test_token'], res['user_id'], res['test_id'], res['user_name']
            if token != c_token or user_id != c_user_id:
                msg = 'Cannot submit. Test session / user_id not matching in cookie'
                self.settings['log'].info(msg)
                return self.write_api_response("", False, msg)
        else:
            msg = 'Cannot submit. No valid test session exists in database'
            self.settings['log'].info(msg)
            return self.write_api_response("", False, msg)
            ##########################
       
        ##########################
        if version == '1':
            async with self.settings['pool'].acquire() as connection:
                evaluation_result = await evaluateSubmittedTest(connection, test_id, user_id, self.eg_hosttable_prefix, escape.json_decode(submitted_data), datetime.now(timezone.utc))
            
            self.auth_data_delete(mode=3)
            self.settings['log'].info(" >> Test session cookie clear header set.")
            if evaluation_result['status'] == True:
                return self.write_api_response({'rid' : evaluation_result['report_id']})
            else:
                return self.write_api_response("", False, evaluation_result['message'])
        else:
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = ''' 
                        INSERT INTO eg_test_evaluation_queue (user_id , client_id, test_id, test_json)
                        VALUES ($1, $2, $3, $4);
                        '''
                    await connection.execute(q, user_id, self.eg_hosttable_prefix, test_id, submitted_data.decode('utf-8'))
            
            agent_url = 'http://localhost:%s/evaluate_test' % os.getenv('BROADCAST_AGENT_PORT')
            await externalServices(self.settings['log'], agent_url, {})
            self.auth_data_delete(mode=3)
            self.settings['log'].info(" >> Test session cookie clear header set.")
            return self.write_api_response(1)


class TestReport(BaseHandler):
    @authenticated
    async def get(self, rid):
        async def fetchLocalRank(connection, user_report):
            '''
            Calculate rank for current user for the given test.
            For users with same score, higher rank is given to the one that submitted lastest
            This nature is to keep the topper list fresh. Newly submitted user will rank higher than an age old one.

            Also it can happen that the current report is best of the user, and so its the same in "eg_ranker" & "eg_user_report".
            In that case his rank will not be an issue because all candidates above him should have "date_submitted" more than current report's "date_submitted".
            '''
            q = "SELECT count(1)+1 AS rank FROM eg_%s_ranker WHERE (marks_scored > $1 OR (marks_scored = $2 AND date_submitted > $3)) AND test_id = $4;" % self.eg_hosttable_prefix
            rank = await connection.fetchval(q, user_report['marks_scored'], user_report['marks_scored'], user_report['date_submitted'], user_report['test_id'])
            self.settings['log'].info(" ## DB_CALL: Calculate rank for current user for the given test.")
            q = "SELECT count(1) FROM eg_%s_ranker WHERE test_id = $1;" % self.eg_hosttable_prefix
            total_unique_aspirants = await connection.fetchval(q, user_report['test_id'])

            # Calculating leaderboard data
            q = '''
                SELECT EU.user_name, ER.marks_scored, ER.report_id, UM.meta_value as profile_pic
                FROM eg_%s_users AS EU
                INNER JOIN eg_%s_ranker AS ER ON ER.user_id = EU.ID
                LEFT JOIN eg_%s_usermeta AS UM ON UM.user_id = EU.ID 
                WHERE ER.test_id = $1 AND UM.meta_key = $2
                ORDER BY ER.marks_scored DESC, ER.date_submitted DESC 
                LIMIT $3;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            leaderboard = await connection.fetch(q, user_report['test_id'], 'profile_pic', int(os.getenv('LEADERBOARD_SIZE')))

            # Get topperdata from eg_user_report
            q = "SELECT report_insight, time_taken FROM eg_%s_user_report WHERE ID = $1;" % self.eg_hosttable_prefix
            topper_report = await connection.fetchrow(q, leaderboard[0]['report_id'])
            return rank, total_unique_aspirants, leaderboard, topper_report

        if not rid.isdigit():
            return self.write_api_response("", False, "Invalid data value")
        rid = int(rid)

        async with self.settings['pool'].acquire() as connection:
            # Checking if client allowed to show test report or not
            if await checkTestAlreadySubmittedForDelayedShowResultClients(self, connection, report_id=rid):
                return self.write_api_response("", False, "Result will be announced by administrator.")
            # Get current report insight from eg_user_report
            q = '''
                SELECT COALESCE(LL5.test_name, L5.test_name) AS test_name, UR.test_id, UR.report_insight, UR.marks_scored, UR.time_taken, UR.date_submitted, UR.test_rating::INTEGER, ETM.test_free, UR.default_language, L5.qdata, L3TNM.cutoff::FLOAT
                FROM eg_tests AS L5
                LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                INNER JOIN eg_%s_user_report AS UR ON UR.test_id = L5.ID
                INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                INNER JOIN eg_sections AS L3 ON L3.ID = L4.parent_id
                LEFT JOIN eg_l3_tag_name_mapping AS L3TNM ON L3TNM.l3_id = L3.ID
                WHERE UR.ID = $1;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            res_user_report = await connection.fetchrow(q, rid)
            self.settings['log'].info(" ## DB_CALL: Get current report insight from eg_user_report.")
            if res_user_report is None:
                return self.write_api_response("", False, "Requested report is no longer avialable")
            # Check if global user ranking is allowed for the client
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
            global_ranking_enabled = await connection.fetchval(q, 'ft_allow_global_ranking', self.eg_hosttable_prefix)
            if global_ranking_enabled:
                q = "SELECT origin_wl_id FROM eg_test_meta WHERE ID = $1;"
                test_owner = await connection.fetchval(q, res_user_report['test_id'])
                # Global ranking will be calculated only for the exams created by whitelabel_priviledge_client_id for rest of the exams local ranking will be calculated
                # Fetch global rank if test is created by whitelabel_priviledge_client_id
                if test_owner == self.settings['whitelabel_priviledge_client_id']:
                    q = "SELECT count(1) FROM eg_whitelabel_client_user_global_ranking WHERE test_id = $1;"
                    total_unique_aspirants = await connection.fetchval(q, res_user_report['test_id'])
                    q = "SELECT count(1)+1 AS rank FROM eg_whitelabel_client_user_global_ranking WHERE (marks_scored > $1 OR (marks_scored = $1 AND time_taken < $2)) AND test_id = $3;"
                    rank = await connection.fetchval(q, res_user_report['marks_scored'], res_user_report['time_taken'], res_user_report['test_id'])
                    q = '''
                        SELECT user_name, marks_scored, report_id, origin_wl_id
                        FROM eg_whitelabel_client_user_global_ranking
                        WHERE test_id = $1
                        ORDER BY marks_scored DESC, time_taken LIMIT $2;
                        '''
                    leaderboard = await connection.fetch(q, res_user_report['test_id'], int(os.getenv('LEADERBOARD_SIZE')))
                    # Get topperdata from eg_user_report
                    q = "SELECT report_insight, time_taken FROM eg_%s_user_report WHERE ID = $1;" % leaderboard[0]['origin_wl_id']
                    topper_report = await connection.fetchrow(q, leaderboard[0]['report_id'])
                # Fetch local ranking otherwise
                else:
                    rank, total_unique_aspirants, leaderboard, topper_report = await fetchLocalRank(connection, res_user_report)
            # If global ranking is disabled
            else:
                rank, total_unique_aspirants, leaderboard, topper_report = await fetchLocalRank(connection, res_user_report)
            self.settings['log'].info(" ## DB_CALL: Get topperdata from eg_user_report.")

        DS = {
            'test_details' : {
                'tid': res_user_report['test_id'],
                'rid': rid,
                'L4': '',
                'L5': res_user_report['test_name'],
                'avg_score': '',
                'rating': res_user_report['test_rating'],
                'test_free': res_user_report['test_free'],
                'cutoff': res_user_report['cutoff']
            },
            'overall_performance': {
                'air': None,            # [1, 100]
                'total_time': None
            },
            'comparison': {
                'topper_timing': '',
                'topper': []            # [['Physics', 80, 100, 10, 10, 5], ... ]
            },
            'leaderboard': [],          # [['Shashwat Vikram', 100], ... ]
            'scorecard': [],            # [['Physics', 50, 100, 11, 10, 5, 1]. ... ]
            'remarks': {
                'fastest_area': [],
                'slowest_area': [],
                'weakness': [],
                'strength': []
            },
        }

        # If parent section exists then add an optional 'sec_parent_details' key with structure into the response DS
        qdata = escape.json_decode(res_user_report['qdata'])
        if 'sec_parent_details' in qdata:
            sec_parent_details = qdata['sec_parent_details']
            for parent_sec in sec_parent_details:
                parent_sec['sec_name'] = parent_sec['sec_name'][str(res_user_report['default_language'])]
            DS['sec_parent_details'] = sec_parent_details

        # Updating scorecard
        insight = escape.json_decode(res_user_report['report_insight'])
        # We need to sort using the section order index so that in report its ordered properly
        for sec_id, sec_data in sorted(insight.items(), key=lambda x: x[1]['sec_idx']):
            if (
                sec_data['total_questions'] == 0
                and sec_data['total_marks'] == 0
                and sec_data['correct'] == 0
                and sec_data['wrong'] == 0
            ):
                continue

            attempted = sec_data['correct'] + sec_data['wrong']
            DS['scorecard'].append(
                [sec_data['sec_name'], sec_data['marks_scored'], sec_data['total_marks'], sec_data['total_questions'], attempted, sec_data['correct'], sec_data['not_visited'], sec_id, sec_data.get('time_taken')]
            )
        # Updating leaderboard
        for lead in leaderboard:
            lead = dict(lead)
            DS['leaderboard'].append([lead['user_name'], float(lead['marks_scored']), "/%s/%s" % (os.getenv('USER_MEDIA_IMAGE_PATH'), lead['profile_pic']) if lead.get('profile_pic') else "/static/images/user_profile.png"])
        # Updating comparison
        topper_insight = escape.json_decode(topper_report['report_insight'])
        DS['comparison']['topper_timing'] = int(topper_report['time_taken'])                # Because its datatype in schema in numeric
        for sec_id, sec_data in topper_insight.items():
            if (
                sec_data['total_questions'] == 0
                and sec_data['total_marks'] == 0
                and sec_data['correct'] == 0
                and sec_data['wrong'] == 0
            ):
                continue
            
            attempted = sec_data['correct'] + sec_data['wrong']
            DS['comparison']['topper'].append(
                [sec_data['sec_name'], sec_data['marks_scored'], sec_data['total_marks'], sec_data['total_questions'], attempted, sec_data['correct'], sec_data['not_visited'], sec_id, sec_data.get('time_taken')]
            )
        # Updating overall performance
        DS['overall_performance']['air'] = [rank, total_unique_aspirants]
        DS['overall_performance']['total_time'] = int(res_user_report['time_taken'])        # Because its datatype in schema in numeric
        if global_ranking_enabled:
            DS['global_ranking_enabled'] = True
        self.write_api_response(DS)


class TestReportSubmissionData(BaseHandler):
    @authenticated
    async def get(self, version):
        action = self.get_argument('action', None)

        if action == 'get_time_analysis_for_report':
            report_id = int(self.get_argument('rid'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ET.qdata, UR.report_insight
                    FROM eg_tests AS ET
                    INNER JOIN eg_%s_user_report AS UR ON ET.ID = UR.test_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE UR.ID = $1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, report_id)
            
            qdata = escape.json_decode(res['qdata'])
            report_insight = escape.json_decode(res['report_insight'])

            response_ds = dict()
            for sec in qdata['sec_details']:
                sec_id = sec['sec_id']
                if sec_id not in report_insight:
                    continue

                rep = report_insight[sec_id]['user_input']
                sec_time_analysis_for_report = []
                for que in sec['sec_questions']:
                    answer_status  = None
                    ques_timer = 0
                    if rep.get(que['qid']):
                        answer_status = rep[que['qid']][0]
                        ques_timer = rep[que['qid']][4]
                    sec_time_analysis_for_report.append([answer_status, ques_timer])
                response_ds[sec_id] = sec_time_analysis_for_report
            return self.write_api_response(response_ds)

        else:
            report_id = self.get_argument('rid', None)
            if not report_id:
                return self.write_api_response("", False, "Report Id is not provided")
            sec_id = self.get_argument('sid', None)
            if not sec_id:
                return self.write_api_response("", False, "Section Id is not provided")
            report_id = int(report_id)
            priviledge_user = self.access_level < 9
            view = self.get_argument('view', None)                                  # This view variable is used to directly render test report in solution view.
            selected_language = self.get_argument('selected_language', None)        # This variable is used to directly render test report in the selected language.

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ET.ID AS test_id, ET.qdata, ET.answer, ET.sol_passage, ETM.lang_supported, UR.report_insight, UR.default_language
                    FROM eg_tests AS ET
                    INNER JOIN eg_%s_user_report AS UR ON ET.ID = UR.test_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = ET.ID
                    WHERE UR.ID = $1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, report_id)
                # Keep the default language for questions that were not choosen by user
                default_language = res['default_language']
                if priviledge_user:
                    # Get the question ids of quality checked questions
                    q = '''
                        SELECT QQPT.ID, QQPT.q_id, QQPT.lang_code, QQPT.status, QQPT.qp_review_fail_comment, QQPT.qp_review_fail_screenshots, EU.user_name AS qp_user_name, EUR.user_name AS qp_review_user_name
                        FROM eg_%s_question_question_pass_tracking AS QQPT
                        INNER JOIN eg_%s_user_report AS UR ON UR.test_id=QQPT.test_id
                        INNER JOIN eg_%s_users AS EU ON EU.ID = QQPT.qp_user_id
                        LEFT JOIN eg_%s_users AS EUR ON EUR.ID = QQPT.qp_review_fail_user_id
                        WHERE QQPT.sec_id=$1 AND UR.ID=$2
                        ORDER BY QQPT.qp_date DESC;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    question_passed_res = await connection.fetch(q, sec_id, report_id)

                    q = '''
                        SELECT QQCT.ID, QQCT.q_id, QQCT.lang_code, QQCT.status, QQCT.qc_review_fail_comment, QQCT.qc_review_fail_screenshots, EU.user_name AS qc_user_name, EUR.user_name AS qc_review_user_name
                        FROM eg_%s_question_quality_check_tracking AS QQCT
                        INNER JOIN eg_%s_user_report AS UR ON UR.test_id=QQCT.test_id
                        INNER JOIN eg_%s_users AS EU ON EU.ID = QQCT.qc_user_id
                        LEFT JOIN eg_%s_users AS EUR ON EUR.ID = QQCT.qc_review_user_id
                        WHERE QQCT.sec_id=$1 AND UR.ID=$2
                        ORDER BY QQCT.qc_date DESC;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    quality_checked_res = await connection.fetch(q, sec_id, report_id)

                    # Get question tags details for current test and section from eg_global_question_tag_mapping
                    q = '''
                        SELECT EGQTM.q_id, EGQT.tag_name
                        FROM eg_global_question_tags AS EGQT
                        INNER JOIN eg_global_question_tag_mapping AS EGQTM ON EGQTM.que_topic_id = EGQT.ID
                        INNER JOIN eg_%s_user_report AS UR ON UR.test_id = EGQTM.l5_id
                        WHERE EGQTM.sec_id = $1 AND UR.ID = $2 AND EGQTM.lang_id = $3
                        GROUP BY EGQTM.q_id, EGQT.ID;
                        ''' % self.eg_hosttable_prefix
                    db_result_question_tags = await connection.fetch(q, sec_id, report_id, int(default_language))

                    # Arrange them for access later while creating DS for frontend
                    question_tag_mapping = {row['q_id']: row['tag_name'] for row in db_result_question_tags} if db_result_question_tags else None

                    db_result_dtc_question_origin_source_location = None
                    if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                        q = "SELECT dest_q_id, question_source_location FROM eg_dtc_question_origin_source WHERE dest_l5_id = $1 AND dest_sec_id = $2;"
                        db_result_dtc_question_origin_source_location = await connection.fetch(q, res['test_id'], sec_id)

            '''
            Content team has splitted the passage part from q_string in some tests.
            So we have to give support to the old android apps which updates were rejected.
            '''
            qdata = res['qdata']
            answer = res['answer']
            qdata = escape.json_decode(qdata)
            answer = escape.json_decode(answer)
            report_insight = escape.json_decode(res['report_insight'])
            '''
            [
                [qno, 0/1 (wrong/right), qstring, [option1, ...], correct_answer, user_input, explanation, fid, fname, order_sign, qtmpl, ques_timer, qid, lang_code, pid]
            ]
            '''
            response_ds = {
                'shuffling': None,
                'passages': None,
                'sol_passage': None,
                'sec_questions': []
            }
            for sec in qdata['sec_details']:
                # Skip non-sections-of-interest
                if sec['sec_id'] != sec_id:
                    continue
                rep = report_insight[sec_id]['user_input']
                response_ds['shuffling'] = sec['shuffling']
                # Add passages if available in section
                if 'passages' in sec:
                    response_ds['passages'] = sec['passages']
                if res['sol_passage'] is not None:
                    sol_passage = escape.json_decode(res['sol_passage'])
                    response_ds['sol_passage'] = sol_passage.get(sec_id)
                for idx, que in enumerate(sec['sec_questions']):
                    fid = que.get('fid', None)
                    '''
                    • While choosing to show original answer, its important to give preference to the answer used during test evaluation.
                    because when later in case original answer is rectified, then it would make the current report analysis wrong.
                    • Also we are not sending the answer the way its stored internally. The way answer is stored internally is less effecient in terms of space required.
                    the pending change is to convert all the answers into 'orig_ans_arr_mod'. Then below conversion will not be required.
                    • Finally in case of no user submission, answers are extracted in a way to not produce exceptions when answers are missing.
                    Hence get is extensively used with proper return types
                    '''
                    current_question_language = default_language
                    # Bypassing the user_input condition when rendering Test Report directly since it's not needed in that case.
                    if rep.get(que['qid']) and view != 'solution':
                        answer_status  = rep[que['qid']][0]
                        qtmpl = que['qtmpl']
                        orig_ans_arr = rep[que['qid']][1]
                        orig_user_input = rep[que['qid']][2]
                        correct_answer = orig_ans_arr
                        user_input     = orig_user_input
                        current_question_language = rep[que['qid']][3]
                        ques_timer     = rep[que['qid']][4]
                        bookmark       = True if len(rep[que['qid']]) == 6 and rep[que['qid']][5] == 1 else False
                        fname          = que['que'][current_question_language].get('fname', None)
                    else:
                        # Updating the current_question_language when the report is rendered in the selected_language.
                        if selected_language is not None:
                            current_question_language = selected_language
                        answer_status  = None
                        correct_answer = None
                        # As of now there are sections or questions which don't have answer. Below construct ensures no exception is thrown in those cases.
                        orig_ans_arr     = answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])[0]
                        # Original Answer Array Mod will be formed on the basis of question template this can also be reference from test_evaluation part
                        qtmpl = que['qtmpl']
                        orig_ans_arr_mod = []
                        if qtmpl in [1, 3]:
                            orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr) if val]
                        if qtmpl in [2]:
                            orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr) if val]
                        elif qtmpl in [4]:
                            orig_ans_arr_mod = orig_ans_arr
                        elif qtmpl in [5]:
                            orig_ans_arr_mod = orig_ans_arr

                        correct_answer = orig_ans_arr_mod
                        ques_timer = 0
                        user_input = None
                        bookmark = False
                        fname = que['que'][current_question_language].get('fname', None)

                    # As of now there are sections or questions which don't have answer. Below construct ensures no exception is thrown in those cases.
                    explanation = answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])[1]
                    single_question = [idx+1, answer_status, que['que'][current_question_language]['q_string'], que['que'][current_question_language]['q_option'], correct_answer, user_input, explanation, fid, fname, que['order_sign'], que['qtmpl'], ques_timer, que['qid'], current_question_language, que.get('pid'), que.get('spid'), bookmark]
                    # Show question difficulty & topics to the priviledge users
                    if priviledge_user:
                        # Get question tag from question_tag_mapping retireved earlier from database
                        question_topic = question_tag_mapping.get(que['qid']) if question_tag_mapping else None
                        question_difficulty = que['qd_id'] if que.get('qd_id') else None
                        short_explanation = None
                        if len(answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])) == 3:
                            short_explanation = answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])[2]["sh_exp"]
                        single_question.extend([question_difficulty, question_topic, short_explanation])
                    # Update response_ds
                    response_ds['sec_questions'].append(single_question)
            # QC feature is available for only priviledge_user
            if priviledge_user:

                question_passed_q_ids = {}
                if question_passed_res:
                    for qp in question_passed_res:
                        optonal_single_qp_data = {}
                        if not qp['status']:
                            optonal_single_qp_data = {
                                'qp_review_fail_comment': qp['qp_review_fail_comment'],
                                'qp_review_fail_screenshots': qp['qp_review_fail_screenshots'],
                                'qp_review_user_name': qp['qp_review_user_name']
                            }
                        single_qp_data = {
                            'id': qp['id'],
                            'status': qp['status'],
                            'qp_user_name': qp['qp_user_name'],
                            **optonal_single_qp_data
                        }

                        if qp['q_id'] in question_passed_q_ids:
                            if qp['lang_code'] in question_passed_q_ids[qp['q_id']]:
                                continue
                            question_passed_q_ids[qp['q_id']][qp['lang_code']] = single_qp_data
                        else:
                            question_passed_q_ids[qp['q_id']] = {
                                qp['lang_code']: single_qp_data
                            }
                response_ds['qp_ids'] = question_passed_q_ids

                quality_checked_q_ids = {}
                if quality_checked_res:
                    for qc in quality_checked_res:
                        optonal_single_qc_data = {}
                        if not qc['status']:
                            optonal_single_qc_data = {
                                'qc_review_fail_comment': qc['qc_review_fail_comment'],
                                'qc_review_fail_screenshots': qc['qc_review_fail_screenshots']
                            }
                        single_qc_data = {
                            'id': qc['id'],
                            'status': qc['status'],
                            'qc_user_name': qc['qc_user_name'],
                            'qc_review_user_name': qc['qc_review_user_name'],
                            **optonal_single_qc_data
                        }
                        
                        # Filter the data according to the question id & language
                        if qc['q_id'] in quality_checked_q_ids:
                            if qc['lang_code'] in quality_checked_q_ids[qc['q_id']]:
                                continue
                            quality_checked_q_ids[qc['q_id']][qc['lang_code']] = single_qc_data
                        else:
                            quality_checked_q_ids[qc['q_id']] = {
                                qc['lang_code']: single_qc_data
                            }
                    
                response_ds['qc_ids'] = quality_checked_q_ids

                if db_result_dtc_question_origin_source_location:
                    question_source_location_q_ids = {_['dest_q_id']: _['question_source_location'] for _ in db_result_dtc_question_origin_source_location}
                    response_ds['dtc_question_origin_source_location_q_ids'] = question_source_location_q_ids

            self.write_api_response(response_ds)


class SubmitQuestionQualityCheckData(BaseHandler):
    @authenticated
    async def get(self):
        action = self.get_argument('action', None)

        if action == 'get_qp_qc_history':
            # Get QC history data
            test_id = int(self.get_argument('test_id'))
            q_id = await self.sanitize_input(self.get_argument('q_id'))
            lang_code = await self.sanitize_input(self.get_argument('lang_code'))

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT QQPT.status AS status, QQPT.qp_date::TEXT AS qc_date, QQPT.qp_review_fail_date::TEXT AS qc_review_fail_date, EU.user_name AS qc_user_name,
                    EUR.user_name AS qc_review_user_name, 'qp' AS verification_type, NULL AS passed_qc_review_fail_date, NULL AS passed_qc_review_fail_user_name,
                    NULL AS qc_failed_screenshot, NULL AS qc_failed_comment, qp_review_fail_comment AS qp_failed_comment, qp_review_fail_screenshots AS qp_failed_screenshot
                    FROM eg_%s_question_question_pass_tracking AS QQPT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = QQPT.qp_user_id
                    LEFT JOIN eg_%s_users AS EUR ON EUR.ID = QQPT.qp_review_fail_user_id
                    WHERE test_id=$1 AND q_id=$2 AND lang_code = $3
                    UNION
                    SELECT QQCT.status AS status, QQCT.qc_date::TEXT AS qc_date, QQCT.qc_review_date::TEXT AS qc_review_fail_date, EU.user_name AS qc_user_name,
                    EUR.user_name AS qc_review_user_name, 'qc' AS verification_type, QQCT.passed_qc_review_fail_date::TEXT AS passed_qc_review_fail_date, EURF.user_name AS passed_qc_review_fail_user_name,
                    QQCT.qc_review_fail_screenshots AS qc_failed_screenshot, QQCT.qc_review_fail_comment AS qc_failed_comment, NULL AS qp_failed_comment, NULL AS qp_failed_screenshot
                    FROM eg_%s_question_quality_check_tracking AS QQCT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = QQCT.qc_user_id
                    LEFT JOIN eg_%s_users AS EUR ON EUR.ID = QQCT.qc_review_user_id
                    LEFT JOIN eg_%s_users AS EURF ON EURF.ID = QQCT.passed_qc_review_fail_user_id
                    WHERE test_id=$1 AND q_id=$2 AND lang_code = $3
                    ORDER BY qc_date DESC;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q, test_id, q_id, lang_code)
            # DS: [status, qc_date, qc_user_name, qc_review_fail_date, qc_review_user_name, verification_type, passed_qc_review_fail_date, passed_qc_review_fail_user_name]
            response_ds = [
                [_['status'], _['qc_date'], _['qc_user_name'], _['qc_review_fail_date'], _['qc_review_user_name'], _['verification_type'], _['passed_qc_review_fail_date'], _['passed_qc_review_fail_user_name'], _['qc_failed_screenshot'], _['qc_failed_comment'], _['qp_failed_screenshot'], _['qp_failed_comment']] for _ in res]
            return self.write_api_response(response_ds)
        
        else:
            return self.write_api_response("", False, "Invalid request!")

    @authenticated
    async def post(self):
        '''
        This handler handles two type of requests These are:
            1. set_question_status: This block of code for Question Pass or Question Fail
            2. set_qc_status: QC Pass or QC Fail.
            3. qc_review_pass: QC review pass
        '''
        action = self.get_argument('action')

        if self.access_level > 8:
            return self.write_api_response("", False, "Invalid access level")

        if action == 'set_question_status':
            status_type = self.get_argument('status_type')

            if status_type == 'pass':
                test_id = int(self.get_body_argument('test_id'))
                sec_id = await self.sanitize_input(self.get_body_argument('sec_id'))
                q_id = await self.sanitize_input(self.get_body_argument('q_id'))
                lang_code = await self.sanitize_input(self.get_body_argument('lang_code'))
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        # For data other than the q_id received by this API
                        q = '''
                            INSERT INTO eg_%s_question_question_pass_tracking (test_id, sec_id, q_id, lang_code, qp_user_id, auto)
                            SELECT DISTINCT ON (EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id) EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id::VARCHAR, %s, 't'
                            FROM eg_global_question_tag_mapping AS EGQTM
                            LEFT JOIN eg_%s_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
                            WHERE que_signature = (
                                SELECT que_signature
                                FROM eg_global_question_tag_mapping
                                WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4
                            ) AND NOT (EGQTM.l5_id = $1 AND EGQTM.sec_id = $2 AND EGQTM.q_id = $3 AND EGQTM.lang_id = $4) AND EQQPT.status IS NOT TRUE;
                            ''' % (self.eg_hosttable_prefix, self.current_user, self.eg_hosttable_prefix)
                        await connection.execute(q, test_id, sec_id, q_id, int(lang_code))

                        # For the q_id received by this API
                        q = '''
                            INSERT INTO eg_%s_question_question_pass_tracking (test_id, sec_id, q_id, lang_code, qp_user_id) 
                            VALUES ($1, $2, $3, $4, $5) RETURNING ID;
                            ''' % self.eg_hosttable_prefix
                        qp_id = await connection.fetchval(q, test_id, sec_id, q_id, lang_code, self.current_user)
                return_ds = {
                    'id': qp_id,
                    'status': True,
                    'qp_user_name': self.current_user_name
                }
                return self.write_api_response(return_ds)

            elif status_type == 'fail':
                qp_id = self.get_body_argument('qp_id')
                if qp_id.isnumeric():
                    qp_ids = [int(qp_id)]       # This will be comes from the test report page
                else:
                    qp_ids = list(map(int, escape.json_decode(qp_id)))       # This will be comes from the wl_admin Add Edit Question page

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT ARRAY_AGG(EQQPT.ID)
                        FROM eg_global_question_tag_mapping AS EGQTM
                        INNER JOIN eg_%s_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id  
                        WHERE que_signature = (
                            SELECT que_signature
                            FROM eg_global_question_tag_mapping AS EGQTM
                            INNER JOIN eg_%s_question_question_pass_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id
                            WHERE EQQPT.ID = $1
                        ) AND EQQPT.status;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    qp_ids_extension = await connection.fetchval(q, qp_ids[0])
                    if qp_ids_extension:
                        qp_ids.extend(qp_ids_extension)
                qp_ids = list(set(qp_ids))

                qp_review_fail_comment = self.get_body_argument('qp_review_fail_comment', None)
                qp_review_fail_screenshots_raw_file = self.request.files.get('qp_review_fail_screenshots')

                if qp_review_fail_comment:
                    qp_review_fail_comment = await self.sanitize_input(qp_review_fail_comment)
                qp_review_fail_screenshots = None
                if qp_review_fail_screenshots_raw_file:
                    qp_review_fail_screenshots = []
                    # Save the screenshots
                    for single_screenshot in qp_review_fail_screenshots_raw_file:
                        file_handle = single_screenshot
                        qp_review_screenshot_file_path = saveImageFileUsingFileHandle("qc_screenshots", self.eg_hosttable_prefix, file_handle)
                        qp_review_fail_screenshots.append(qp_review_screenshot_file_path)
                    qp_review_fail_screenshots = escape.json_encode(qp_review_fail_screenshots)
                # return self.write_api_response("", False, "Test")
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_%s_question_question_pass_tracking
                            SET status=$1, qp_review_fail_user_id=$2, qp_review_fail_comment=$3, qp_review_fail_screenshots=$4, qp_review_fail_date=NOW() at time zone 'utc'
                            WHERE ID = ANY($5::INT[]);
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, None, self.current_user, qp_review_fail_comment, qp_review_fail_screenshots, qp_ids)
                return_ds = {
                    'qp_review_user_name': self.current_user_name,
                    'qp_review_fail_comment': qp_review_fail_comment,
                    'qp_review_fail_screenshots': qp_review_fail_screenshots
                }
                return self.write_api_response(return_ds)

        elif action == 'set_qc_status':
            qc_type = self.get_argument('qc_type')

            if qc_type == 'pass':
                if self.access_level > 7:
                    return self.write_api_response("", False, "Invalid access level")

                test_id = int(self.get_body_argument('test_id'))
                sec_id = await self.sanitize_input(self.get_body_argument('sec_id'))
                q_id = await self.sanitize_input(self.get_body_argument('q_id'))
                lang_code = await self.sanitize_input(self.get_body_argument('lang_code'))
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT COUNT(1) FROM eg_%s_question_question_pass_tracking
                        WHERE test_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_code = $4 AND status;
                        ''' % self.eg_hosttable_prefix
                    que_pass = await connection.fetchval(q, test_id, sec_id, q_id, lang_code)
                    if not que_pass:
                        return self.write_api_response("", False, "This question is marked as Question Failed, you should first pass the question.")

                    async with connection.transaction():
                        # For data other than the q_id received by this API
                        q = '''
                            INSERT INTO eg_%s_question_quality_check_tracking (test_id, sec_id, q_id, lang_code, qc_user_id, auto)
                            SELECT DISTINCT ON (EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id) EGQTM.l5_id, EGQTM.sec_id, EGQTM.q_id, EGQTM.lang_id::VARCHAR, %s, 't'
                            FROM eg_global_question_tag_mapping AS EGQTM
                            LEFT JOIN eg_%s_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                            WHERE que_signature = (
                                SELECT que_signature
                                FROM eg_global_question_tag_mapping
                                WHERE l5_id = $1 AND sec_id = $2 AND q_id = $3 AND lang_id = $4
                            ) AND NOT (EGQTM.l5_id = $1 AND EGQTM.sec_id = $2 AND EGQTM.q_id = $3 AND EGQTM.lang_id = $4) AND EQQCT.status IS NOT TRUE;
                            ''' % (self.eg_hosttable_prefix, self.current_user, self.eg_hosttable_prefix)
                        await connection.execute(q, test_id, sec_id, q_id, int(lang_code))

                        # For the q_id received by this API
                        q = '''
                            INSERT INTO eg_%s_question_quality_check_tracking (test_id, sec_id, q_id, lang_code, qc_user_id) 
                            VALUES ($1, $2, $3, $4, $5) RETURNING ID;
                            ''' % self.eg_hosttable_prefix
                        qc_id = await connection.fetchval(q, test_id, sec_id, q_id, lang_code, self.current_user)
                return_ds = {
                    'id': qc_id,
                    'status': True,
                    'qc_user_name': self.current_user_name
                }
                return self.write_api_response(return_ds)

            elif qc_type == 'fail':
                qc_id = self.get_body_argument('qc_id')
                if qc_id.isnumeric():
                    qc_ids = [int(qc_id)]       # This will be comes from the test report page
                else:
                    qc_ids = list(map(int, escape.json_decode(qc_id)))       # This will be comes from the wl_admin Add Edit Question page

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT ARRAY_AGG(EQQPT.ID)
                        FROM eg_global_question_tag_mapping AS EGQTM
                        INNER JOIN eg_%s_question_quality_check_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id  
                        WHERE que_signature = (
                            SELECT que_signature
                            FROM eg_global_question_tag_mapping AS EGQTM
                            INNER JOIN eg_%s_question_quality_check_tracking AS EQQPT ON EQQPT.test_id = EGQTM.l5_id AND EQQPT.sec_id = EGQTM.sec_id AND EQQPT.q_id = EGQTM.q_id AND EQQPT.lang_code::INT = EGQTM.lang_id  
                            WHERE EQQPT.ID = $1
                        ) AND EQQPT.status;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    qc_ids_extension = await connection.fetchval(q, qc_ids[0])
                    if qc_ids_extension:
                        qc_ids.extend(qc_ids_extension)
                qc_ids = list(set(qc_ids))

                qc_review_fail_comment = self.get_body_argument('qc_review_fail_comment', None)
                qc_review_fail_screenshots_raw_file = self.request.files.get('qc_review_fail_screenshots')

                if qc_review_fail_comment:
                    qc_review_fail_comment = await self.sanitize_input(qc_review_fail_comment)
                qc_review_fail_screenshots = None
                if qc_review_fail_screenshots_raw_file:
                    qc_review_fail_screenshots = []
                    # Save the screenshots
                    for review_screenshot in qc_review_fail_screenshots_raw_file:
                        file_handle = review_screenshot
                        qc_review_screenshot_file_path = saveImageFileUsingFileHandle("qc_screenshots", self.eg_hosttable_prefix, file_handle)
                        qc_review_fail_screenshots.append(qc_review_screenshot_file_path)
                    qc_review_fail_screenshots = escape.json_encode(qc_review_fail_screenshots)

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_%s_question_quality_check_tracking
                            SET status=$1, qc_review_user_id=$2, qc_review_fail_comment=$3, qc_review_fail_screenshots=$4, qc_review_date=NOW() at time zone 'utc'
                            WHERE ID = ANY($5::INT[]);
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, None, self.current_user, qc_review_fail_comment, qc_review_fail_screenshots, qc_ids)
                return_ds = {
                    'qc_review_user_name': self.current_user_name,
                    'qc_review_fail_screenshots': qc_review_fail_screenshots
                }
                return self.write_api_response(return_ds)

        elif action == 'set_qc_review_status':
            review_status = self.get_argument('review_status')

            if review_status == 'pass':
                if self.access_level > 6:
                    return self.write_api_response("", False, "Invalid access level")

                qc_id = int(self.get_body_argument('qc_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT COUNT(1) FROM eg_%s_question_quality_check_tracking WHERE ID = $1 AND status;" % self.eg_hosttable_prefix
                    qc_pass = await connection.fetchval(q, qc_id)
                    if not qc_pass:
                        return self.write_api_response("", False, "This question is marked as QC Failed, you should first pass the QC.")

                    async with connection.transaction():
                        q = '''
                            UPDATE eg_%s_question_quality_check_tracking
                            SET qc_review_user_id=$1, qc_review_date=NOW() at time zone 'utc'
                            WHERE ID IN (
                                SELECT EQQCT.ID
                                FROM eg_global_question_tag_mapping AS EGQTM
                                LEFT JOIN eg_%s_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                                WHERE que_signature = (
                                    SELECT que_signature
                                    FROM eg_global_question_tag_mapping AS EGQTM
                                    INNER JOIN eg_%s_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                                    WHERE EQQCT.ID = $2
                                ) AND EQQCT.status
                            );
                            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                        await connection.execute(q, self.current_user, qc_id)
                return_ds = {
                    'qc_review_user_name': self.current_user_name
                }
                return self.write_api_response(return_ds)

            elif review_status == 'fail':
                qc_id = escape.json_decode(self.get_body_argument('qc_id'))
                if isinstance(qc_id, str):
                    qc_ids = [int(qc_id)]
                elif isinstance(qc_id, list):
                    qc_ids = list(map(int, qc_id))

                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT ARRAY_AGG(EQQCT.ID)
                        FROM eg_global_question_tag_mapping AS EGQTM
                        INNER JOIN eg_%s_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                        WHERE que_signature = (
                            SELECT que_signature
                            FROM eg_global_question_tag_mapping AS EGQTM
                            INNER JOIN eg_%s_question_quality_check_tracking AS EQQCT ON EQQCT.test_id = EGQTM.l5_id AND EQQCT.sec_id = EGQTM.sec_id AND EQQCT.q_id = EGQTM.q_id AND EQQCT.lang_code::INT = EGQTM.lang_id
                            WHERE EQQCT.ID = $1
                        ) AND EQQCT.status;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    qc_ids_extension = await connection.fetchval(q, qc_ids[0])
                    if qc_ids_extension:
                        qc_ids.extend(qc_ids_extension)
                qc_ids = list(set(qc_ids))

                passed_qc_review_fail_comment = self.get_body_argument('passed_qc_review_fail_comment', None)
                passed_qc_review_fail_screenshots_raw_file = self.request.files.get('passed_qc_review_fail_screenshots')

                if passed_qc_review_fail_comment:
                    passed_qc_review_fail_comment = await self.sanitize_input(passed_qc_review_fail_comment)
                passed_qc_review_fail_screenshots = None
                if passed_qc_review_fail_screenshots_raw_file:
                    # Save the screenshots
                    passed_qc_review_fail_screenshots = []
                    file_handle = passed_qc_review_fail_screenshots_raw_file[0]
                    qc_review_screenshot_file_path = saveImageFileUsingFileHandle("qc_screenshots", self.eg_hosttable_prefix, file_handle)
                    passed_qc_review_fail_screenshots.append(qc_review_screenshot_file_path)
                    passed_qc_review_fail_screenshots = escape.json_encode(passed_qc_review_fail_screenshots)

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_%s_question_quality_check_tracking
                            SET status=$1, passed_qc_review_fail_user_id=$2, passed_qc_review_fail_comment=$3, passed_qc_review_fail_screenshots=$4, passed_qc_review_fail_date=NOW() at time zone 'utc'
                            WHERE ID = ANY($5::INT[]);
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, None, self.current_user, passed_qc_review_fail_comment, passed_qc_review_fail_screenshots, qc_ids)
                return_ds = {
                    'passed_qc_review_fail_user_name': self.current_user_name,
                    'passed_qc_review_fail_screenshots': passed_qc_review_fail_screenshots
                }
                return self.write_api_response(return_ds)


class TestReportDataForPdf(BaseHandler):
    @authenticated
    async def get(self):
        response_ds = dict()
        report_id = int(self.get_argument('rid'))
        report_file_directory_location = getWhitelabelClientMediaLocation('reports', self.eg_hosttable_prefix)
        if not os.path.exists(report_file_directory_location):
            os.makedirs(report_file_directory_location)
        report_file_name = 'report_%s_%s.pdf' % (self.current_user, report_id)
        report_file_path = '%s/%s' % (report_file_directory_location, report_file_name)
        response_ds['report_file_path'] = report_file_path

        if not os.path.exists(report_file_path):
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.qdata, L5.answer, ETM.lang_supported, UR.report_insight, UR.default_language
                    FROM eg_tests AS L5
                    LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                    INNER JOIN eg_%s_user_report AS UR ON L5.ID = UR.test_id
                    INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                    WHERE UR.ID = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetchrow(q, report_id)
            qdata = escape.json_decode(res['qdata'])
            answer = escape.json_decode(res['answer'])
            report_insight = escape.json_decode(res['report_insight'])
            # Keep the default language for questions that were not choosen by user
            default_language = res['default_language']
            '''
            [
                [qno, 0/1 (wrong/right), qstring, [option1, ...], correct_answer, user_input, explanation, fid, fname, qtmpl, ques_timer]
            ]
            '''
            question_data = {
                'test_name': res['test_name'],
                'passages': None,
                'sec_questions': []
                }
            for sec in qdata['sec_details']:

                question_data['sec_questions'].append([sec['sec_name'][default_language], []])
                sec_id = sec['sec_id']
                rep = report_insight[sec_id]['user_input']
                # Skip non-sections-of-interest
                if sec['sec_id'] != sec_id:
                    continue
                if 'passages' in sec:
                    question_data['passages'] = sec['passages']
                for idx, que in enumerate(sec['sec_questions']):
                    fid = que.get('fid', None)
                    '''
                    > While choosing to show original answer, its important to give preference to the answer used during test evaluation.
                        because when later in case original answer is rectified, then it would make the current report analysis wrong.
                    > Also we are not sending the answer the way its stored internally. The way answer is stored internally is less effecient in terms of space required.
                        the pending change is to convert all the answers into 'orig_ans_arr_mod'. Then below conversion will not be required.
                    > Finally in case of no user submission, answers are extracted in a way to not produce exceptions when answers are missing.
                    Hence get is extensively used with proper return types
                    '''
                    current_question_language = default_language
                    if rep.get(que['qid']):
                        answer_status               = rep[que['qid']][0]
                        correct_answer              = rep[que['qid']][1]
                        user_input                  = rep[que['qid']][2]
                        current_question_language   = rep[que['qid']][3]
                        ques_timer                  = rep[que['qid']][4]
                        fname                       = que['que'][current_question_language].get('fname', None)
                    else:
                        answer_status  = None
                        correct_answer = None
                        # As of now there are sections or questions which don't have answer. Below construct ensures no exception is thrown in those cases.
                        orig_ans_arr     = answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])[0]
                        orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr) if val]
                        correct_answer   = orig_ans_arr_mod
                        ques_timer = 0
                        user_input       = None
                        fname            = que['que'][current_question_language].get('fname', None)
                    # As of now there are sections or questions which don't have answer. Below construct ensures no exception is thrown in those cases.
                    explanation = answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])[1]
                    # Update question_data
                    question_data['sec_questions'][-1][1].append([idx+1, answer_status, que['que'][current_question_language]['q_string'], que['que'][current_question_language]['q_option'], correct_answer, user_input, explanation, fid, fname, que['qtmpl'], ques_timer, current_question_language, que.get('pid')])
            # Generate report pdf
            create_report_pdf_url = 'http://20.186.96.102/get_test_report_pdf'
            req_headers = {'Origin': 'http://localhost:8001'}
            req_ds = {'data': escape.json_encode(question_data)}
            async with aiohttp.ClientSession() as session:
                res = await session.post(create_report_pdf_url, headers = req_headers, data = req_ds)
                if res.status == 200:
                    with open(report_file_path, 'wb') as f:
                        f.write(await res.read())
                else:
                    return self.write_api_response("", False, "Report file creation failed!")
        self.write_api_response(response_ds)


class SubmitReviewData(BaseHandler):
    @authenticated
    async def post(self):
        data = escape.json_decode(self.request.body)
        report_id = int(data['report_id'])
        difficulty = int(data['difficulty'])
        rating = int(data['rating'])
        comment = data.get('comment')
        if comment:
            comment = await self.sanitize_input(data['comment'])
            comment = comment.strip()

        if not comment:
            # When Boolean for "comment" evaluates to False after all the cleaning, we explicitly keep its value "None".
            # This is to make sure that we don't end with "None" and "" (empty string) cases, when in terms of insight they both represent the same thing.
            comment = None

        if rating == 0:
            # Rating can be zero in one case when all other fields are selected in android app except this.
            return self.write_api_response("", False, "Please select all values")

        # Check difficulty & rating value
        if difficulty > 3 or rating > 5:
            return self.write_api_response("", False, "Invalid data value")
        # Update database
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "UPDATE eg_%s_user_report SET test_difficulty=$1, test_rating=$2, test_comment=$3 WHERE ID=$4;" % self.eg_hosttable_prefix
                await connection.execute(q, difficulty, rating, comment, report_id)
        return self.write_api_response(1)


class QuestionErrorReport(BaseHandler):
    @authenticated
    async def post(self):
        error_type = ["Wrong Question", "Wrong Options", "Incomplete Question", "Incorrect Grammar", "Question out of syllabus", "Question on old pattern", "Repeated Question"]
        DS = {'status':True, 'msg':''}
        comment = "No Description"
        user_result = ""
        data = escape.json_decode(self.request.body)
        sec_id = data.get('sec_id', None)
        qid = data.get('qid', None)
        # Get device data
        xda_device = getFormattedXDAHeaders(self)
        freshdesk_dev_name_tags = [xda_device]
        if 'android' in xda_device:
            freshdesk_dev_name_tags = xda_device.split(" | ")
            freshdesk_dev_name_tags[2] = freshdesk_dev_name_tags[2].split(".")[-1]
        # Check if comment is null or not
        if 'comment' in data:
            comment = data['comment']

        if sec_id is not None and qid is not None:
            # Show url at the end of the comment which is used to redirect to admin panel for question details
            comment += '<br /><br /><a href="https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s">Open Question</a>' % (data['test_id'], sec_id, qid)
        # Check question id, test id and report key null or not
        if all(key in data for key in ('qid', 'test_id', 'report_key', 'sec_id', 'q_no', 'sec_name')):
            async with self.settings['pool'].acquire() as connection:
                '''
                Check if the same data is in database or not.
                If the data is already in database then send error message.
                '''
                q = "SELECT COUNT(1) FROM eg_%s_report_question WHERE q_id=$1 AND test_id=$2 AND user_id=$3;" % self.eg_hosttable_prefix
                ticket_submitted_count = await connection.fetchval(q, data['qid'], data['test_id'], self.current_user)

                # Fetch user data
                q = "SELECT user_name, user_email, user_phone FROM eg_%s_users WHERE id=$1;" % self.eg_hosttable_prefix
                user_result = await connection.fetchrow(q, self.current_user)

                # Fetch L0, L1 and L2 name related to the test id
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.exam_name AS l2_name
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    INNER JOIN eg_tests AS L5 ON L5.section_id = L3.ID
                    WHERE L5.ID = $1;
                    '''
                exam_data = await connection.fetchrow(q, data['test_id'])

            if ticket_submitted_count == 0:
                '''
                Create a ticket in Freshdesk
                To understand the parameters, please read the freshdesk api documentation
                '''
                ###################################################
                url = os.getenv('FRESHDESK_URL')+"/api/v2/tickets"
                headers = {'Content-Type':'application/json'}
                ###################################################
                # Prepare freshdesk tags. They should be max 32 characters, and shouldn't contain special characters (based on practical experience of failing API calls)
                tags = [exam_data['l0_name'], exam_data['l1_name'], exam_data['l2_name'], *freshdesk_dev_name_tags]         # Aggregate tags
                tags = list(map(lambda x: re.sub(r'\W+', '', x)[:32], tags))                                                # Sanitize tags
                ###################################################
                ticket = {
                    'subject': '%s (Test ID:- %s, Section Name:- %s, Question No:- %s, Site:- %s)' % (error_type[int(data['report_key'])-1], str(data['test_id']), str(data['sec_name']), str(data['q_no']), str(self.eg_hosttable_meta['fqdn'])),
                    'description': comment,
                    'name': user_result['user_name'],
                    'email': user_result['user_email'],
                    'phone': user_result['user_phone'],
                    'priority': 1,
                    'status': 2,
                    # Freshdesk tag length limit is 32 chars max
                    'tags': tags
                }

                # Call Freshdesk api in a "try-except" block so that even if request fails, at-least the issue recorded in database
                try:
                    freshdesk_ticket_id = None
                    async with aiohttp.ClientSession() as session:
                        res = await session.post(url, auth = aiohttp.helpers.BasicAuth(os.getenv('FRESHDESK_API_KEY'), 'x'), headers = headers, data = escape.json_encode(ticket))
                        response_data = await res.json()
                        if res.status == 201:
                            freshdesk_ticket_id = response_data['id']
                except Exception:
                    error_traceback = traceback.format_exc()                                                # Extract error traceback
                    signature = "Ticket: %s\nDate: %s" % (escape.json_encode(ticket), getCurrentTime())     # Add a signature containing ticket parameters & timestamp
                    lines = "%s%s\n%s\n\n" % (error_traceback, signature, '-'*100)                          # Little salt sprinkle for beautification
                    with open('freshdesk_error.log', 'a') as f:                                             # Write data to file
                        f.write(lines)
                finally:
                    # Sanitizing the comment before saving in database
                    sanitized_user_comment = await self.sanitize_input(comment)
                    # Saving report in database
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            # Get device data
                            xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                            # Insert the data into the database
                            q = '''
                                INSERT INTO eg_%s_report_question
                                    (user_id, test_id, q_id, sec_id, dropdown_code, user_comment, date_submitted, status, freshdesk_ticket_id, xda_device_id, android_app_package_version_id)
                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);
                                ''' % self.eg_hosttable_prefix
                            await connection.execute(q, self.current_user, data['test_id'], data['qid'], data['sec_id'], int(data['report_key']), sanitized_user_comment, getCurrentTime(), 2, freshdesk_ticket_id, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
            else:
                DS['status'] = False
                DS['msg'] = "You have already reported!"
        else:
            DS['status'] = False
            DS['msg'] = "Insufficient keys in the request"

        if DS['status']:
            self.write_api_response(1)
        else:
            self.write_api_response("", False, DS['msg'])


###########################################################################################
# QUIZ

class QuizLoad(BaseHandler):
    '''
    This handler fetches quiz data according to the quiz id.
    It also sets a quiz session when an user fetches a quiz.
    '''
    @authenticated
    async def get(self, quiz_id):
        quiz_id = int(quiz_id)
        allowed_origin_wl_ids = [self.eg_hosttable_prefix]
        if self.settings['whitelabel_priviledge_client_id'] != self.eg_hosttable_prefix:
            allowed_origin_wl_ids.append(self.settings['whitelabel_priviledge_client_id'])
        
        async with self.settings['pool'].acquire() as connection:
            # Check if the quiz already attempted or not
            q = "SELECT ID FROM eg_%s_quiz_report WHERE quiz_id=$1 AND user_id=$2;" % self.eg_hosttable_prefix
            report_id = await connection.fetchval(q, quiz_id, self.current_user)
            if report_id is not None:
                data = {
                    'report_id': report_id
                }
                return self.write_api_response(data)

            # Get Quiz data
            q = '''
                SELECT EQ.quiz_name, EQ.duration, EQ.qdata, EQ.sect_data, EQM.lang_supported
                FROM eg_quizes AS EQ
                INNER JOIN eg_quiz_meta AS EQM ON EQM.ID = EQ.ID
                WHERE EQ.ID=$1 AND EQM.origin_wl_id = ANY($2::INT[]);
                '''
            result = await connection.fetchrow(q, quiz_id, allowed_origin_wl_ids)
            
            async with connection.transaction():
                # Removing the quiz session of the current quiz if it exists in quiz session of same user
                q = "DELETE FROM eg_%s_quiz_session WHERE user_id=$1 AND quiz_id=$2;" % self.eg_hosttable_prefix
                await connection.execute(q, self.current_user, quiz_id)
                self.settings['log'].info(" ## DB_CALL: Deleted an existing quiz session with same user_id and quiz_id in table eg_quiz_session")

                # Set the quiz session token in eg_quiz_session
                token = uuid4().hex
                q = "INSERT INTO eg_%s_quiz_session (user_id, quiz_id, quiz_token) VALUES ($1, $2, $3);" % self.eg_hosttable_prefix
                await connection.execute(q, self.current_user, quiz_id, token)
                self.settings['log'].info(" ## DB_CALL: Inserted new quiz tession for user_id = %s and quiz_id = %s" % (self.current_user, quiz_id))

        response_ds = {
            'quiz_id': quiz_id,
            'quiz_name': result['quiz_name'],
            'duration': result['duration'],
            'qdata': result['qdata'],
            'sect_data': result['sect_data'],
            'languages': result['lang_supported']
        }

        self.auth_data_set(self.current_user, token, mode=4)    # Setting cookie
        self.settings['log'].info(" >> Quiz session cookie set for user_id = %s and quiz_id = %s" % (self.current_user, quiz_id))
        self.write_api_response(response_ds)


class executeIAP(BaseHandler):
    @userAccessByRole
    async def post(self):
        try:
            body = escape.json_decode(self.request.body)
            ios_app_id = int(body.get("ios_app_id") or 0) # App id
            territory_code = str(body.get("territory_code") or "").strip()  # Currency
            server_base_url = str(body.get("server_base_url") or "").strip()  # Domain URL
            display_name = str(body.get("display_name") or "").strip()  # App Name
            apple_price_tiers_point = list(body.get("apple_price_tiers_point") or []) # Price start point
            missing_fields = []
            if not ios_app_id:
                missing_fields.append("ios_app_id")
            if not territory_code:
                missing_fields.append("territory_code")
            if not server_base_url:
                missing_fields.append("server_base_url")
            if not display_name:
                missing_fields.append("display_name")
            if not apple_price_tiers_point:
                missing_fields.append("apple_price_tiers__point")

            if missing_fields:
                return self.write_api_response("", False, "Missing required parameters: " + ", ".join(missing_fields))

            asyncio.ensure_future(mainTask(self, ios_app_id, territory_code, server_base_url, display_name, apple_price_tiers_point[0], apple_price_tiers_point[1]))
            return self.write_api_response("IAP process complete")
        except Exception as e:
            return self.write_api_response("", False, str(e))


class QuizEvaluate(BaseHandler):
    '''
    This handler evaluates the submitted quiz by an user and generate raw report data.
    '''
    async def post(self):
        '''
        This function doesn't checks for authentication because it might happen that the login cookie got
        expired due to the long quiz duration. Instread it verifies by the eg_quiz_session cookie and its
        token value present in the database.
        '''
        '''
        For quiz evaluation we use 6 steps:
            1. Check authenticity of the submitted quiz by an user.
            2. Get qdata, sect_data & answers from database.
            3. Reshaping the fetched data for quick evaluation.
            4. Start to evaluate the submitted questions.
            5. Delete quiz token, update the quiz submitted count & save evaluated data into database
            6. Update eg_quiz_ranker
        '''
        submitted_data = escape.json_decode(self.request.body)

        #################################################################################################
        # STEP 1: Quiz submit authenticity check
        auth_data = self.auth_data_get(mode=4)
        # Return if cookie data not set
        if not auth_data:
            msg = "Cannot submit ! Quiz session cookie expired"
            self.settings['log'].info(msg)
            return self.write_api_response("", False, msg)
        # Ensuring whether quiz_session cookie matches with authenticated values
        token, user_id, quiz_id = None, None, None
        c_user_id, c_token = auth_data
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT quiz_token, user_id, quiz_id FROM eg_%s_quiz_session WHERE user_id=$1 AND quiz_token=$2;" % self.eg_hosttable_prefix
            res = await connection.fetchrow(q, c_user_id, c_token)
            self.settings['log'].info(" ## DB_CALL: For quiz submit authentication, getting quiz session cookie from database.")
        if res:
            token, user_id, quiz_id = res['quiz_token'], res['user_id'], res['quiz_id']
            if token != c_token or user_id != c_user_id:
                msg = 'Cannot submit. quiz session / user_id not matching in cookie'
                self.settings['log'].info(msg)
                return self.write_api_response("", False, msg)
        else:
            msg = 'Cannot submit. No valid quiz session exists in database'
            self.settings['log'].info(msg)
            return self.write_api_response("", False, msg)

        # STEP 2: DB call to get qdata, sect_data & answers
        async with self.settings['pool'].acquire() as connection:
            q = 'SELECT qdata, sect_data, answer FROM eg_quizes WHERE ID=$1;'
            res = await connection.fetchrow(q, quiz_id)
            self.settings['log'].info(" ## DB_CALL: For quiz evaluation `qdata` & `answer` queried from database.")

        # STEP 3: Data reshaping for quick evaluation
        default_language = submitted_data['default_language']
        quiz_table_column_data = {
            'qdata': escape.json_decode(res['qdata']),
            'answer': escape.json_decode(res['answer']),
            'sect_data': escape.json_decode(res['sect_data'])
        }
        # This will be later used to retrieve the order of the section
        sec_id_order_idx_map = {sec['sec_id']: idx_sec for idx_sec, sec in enumerate(quiz_table_column_data['qdata']['sec_details'])}
        # This will make the quiz evaluation easy
        qdata_reformed = {
            x['sec_id']: {
                'pos_marks': x['que_pos_marks'],
                'neg_marks': x['que_neg_marks']
            } for x in quiz_table_column_data['qdata']['sec_details']
        }
        submitted_data_reformed = { x['sec_id']: { y['qid']: y for y in x['sec_data'] } for x in submitted_data['user_input'] }

        # STEP 4: Submitted quiz evaluation started
        report_insight, user_input_insight, marks_scored_total = dict(), dict(), 0
        for sec_id in quiz_table_column_data['answer'].keys():
            if sec_id not in submitted_data_reformed:
                continue
            # Sectional Loop
            report_insight[sec_id] = {
                'not_visited': 0,
                'not_answered': 0,
                'solve_later': 0,
                'correct': 0,
                'wrong': 0,
                'marks_scored': 0
            }
            '''
            {
                'qid_1': [correct/wrong, [orig_ans], [wrong_answer], lang_code, ques_timer]
            }
            '''
            user_input_insight[sec_id] = dict()
            # Question Loop
            for qid, orig_ans_arr in quiz_table_column_data['answer'][sec_id].items():
                user_input = submitted_data_reformed.get(sec_id, dict()).get(qid)
                if user_input is None:
                    report_insight[sec_id]['not_visited'] += 1
                else:
                    if 'ans_arr' in user_input:
                        '''
                        Some design choices to be aware of regarding 'ans_arr':
                            1. For consistency, always array is expected from: user_input['ans_arr']
                               This is saved as in the same form in report insight.
                               So across all API calls (quiz evaluation, receiving submitted data later, ...) same idea has to be carried.
                        '''
                        lang_code = user_input['lang_code']

                        # 1, 3 : 4 options, true/false
                        all_correct = True
                        orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr[lang_code][0]) if val]
                        if len(orig_ans_arr_mod) != len(user_input['ans_arr']):
                            all_correct = False
                        else:
                            for idx in user_input['ans_arr']:
                                if int(idx) not in orig_ans_arr_mod:
                                    all_correct = False
                                    break
                        if all_correct:
                            report_insight[sec_id]['correct'] += 1
                            report_insight[sec_id]['marks_scored'] += qdata_reformed[sec_id]['pos_marks']
                            user_input_insight[sec_id][qid] = [1, orig_ans_arr_mod, user_input['ans_arr'], lang_code, user_input['ques_timer']]
                        else:
                            report_insight[sec_id]['wrong'] += 1
                            report_insight[sec_id]['marks_scored'] -= qdata_reformed[sec_id]['neg_marks']
                            user_input_insight[sec_id][qid] = [0, orig_ans_arr_mod, user_input['ans_arr'], lang_code, user_input['ques_timer']]
                    else:
                        if user_input['q_state'] == 1:
                            report_insight[sec_id]['solve_later'] += 1
                        elif user_input['q_state'] == 0:
                            report_insight[sec_id]['not_answered'] += 1
            marks_scored_total += report_insight[sec_id]['marks_scored']

        # STEP 5: Delete quiz token, update the quiz submitted count & save evaluated data into database
        report_insight = escape.json_encode(report_insight)
        user_input_insight = escape.json_encode(user_input_insight)
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Delete active quiz token from eg_quiz_token
                q = "DELETE FROM eg_%s_quiz_session WHERE user_id=$1 AND quiz_id=$2;" % self.eg_hosttable_prefix
                await connection.execute(q, user_id, quiz_id)
                self.settings['log'].info(" ## DB_CALL: Deleted quiz_session from database after successfull submission.")
                # Update the quiz submitted count in eg_quiz_meta
                q = "UPDATE eg_quiz_meta SET quiz_submitted_count = quiz_submitted_count + 1 WHERE ID=$1;"
                await connection.execute(q, quiz_id)
                self.settings['log'].info(" ## DB_CALL: Updates quiz submit count in eg_quiz_meta.")
                # Submit report in eg_quiz_report
                q = "INSERT INTO eg_%s_quiz_report (user_id, quiz_id, report_insight, user_input_insight, marks_scored, time_taken, default_language) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ID, date_submitted;" % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, user_id, quiz_id, report_insight, user_input_insight, marks_scored_total, submitted_data['quiz_time'], default_language)
                # The significance of variable "date_submitted" is to keep it value same in "eg_quiz_report" and "eg_quiz_ranker" when it finds entry in both
                report_id, date_submitted = res['id'], res['date_submitted']
                self.settings['log'].info(" ## DB_CALL: Added quiz report in database.")

        self.auth_data_delete(mode=4)   # delete cookie
        self.settings['log'].info(" >> Quiz session cookie clear header set.")

        # STEP 6: Update eg_quiz_ranker
        '''
        >> Updating eg_quiz_ranker to later help in rank calculation.
        Here we have 2 options to consider the score of a quiz for a user:
            1. Best score
            2. Latest score
        We are going by the 2nd because a user wants to evaluate himself on the current given version of a quiz.
        Also this will make the AIR more dynamic, because even a 1 time topper if scores badly for that quiz will reduce his rank.
        '''
        # Update the eg_quiz_ranker if the current quiz is best than the previous best of same quiz
        async with self.settings['pool'].acquire() as connection:
            # First check if it requires update
            q = '''
                SELECT EQRR.report_id
                FROM eg_%s_quiz_ranker AS EQRR
                INNER JOIN eg_%s_quiz_report AS EQR ON EQR.ID=EQRR.report_id
                WHERE EQR.user_id=$1 AND EQR.quiz_id=$2;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            previous_report_id = await connection.fetchval(q, user_id, quiz_id)
            self.settings['log'].info(" ## DB_CALL: Getting best score from eg_quiz_ranker for update check.")

            async with connection.transaction():
                if previous_report_id is None:
                    # This means it is the first time this user has given the quiz
                    q = "INSERT INTO eg_%s_quiz_ranker (report_id, marks_scored, time_taken, date_submitted) VALUES($1, $2, $3, $4);" % self.eg_hosttable_prefix
                    await connection.execute(q, report_id, marks_scored_total, submitted_data['quiz_time'], date_submitted)
                    self.settings['log'].info(" ## DB_CALL: First time the quiz was given. Updated in eg_ranker.")
                else:
                    q = "UPDATE eg_%s_quiz_ranker SET report_id=$1, marks_scored=$2, time_taken=$3, date_submitted=$4 WHERE report_id=$5;" % self.eg_hosttable_prefix
                    await connection.execute(q, report_id, marks_scored_total, submitted_data['quiz_time'], date_submitted, previous_report_id)
                    self.settings['log'].info(" ## DB_CALL: Updated in eg_quiz_ranker.")
        #################################################################################################

        data = {'rid': report_id}
        return self.write_api_response(data)


class QuizReport(BaseHandler):
    '''
    Fetch quiz report analytics and solutions
    '''
    @authenticated
    async def get(self, report_id):
        '''
        This handler does two jobs distinguished by 'action' query argument which are as follows:
            • get_page_1_data: Get quiz analytics data and performance related metrics.
            • get_page_2_data: Get the solutions of the quiz and the user submitted answer of the questions.
        '''
        action = self.get_argument('action', None)
        if not report_id.isdigit():
            return self.write_api_response("", False, "Invalid data value")
        report_id = int(report_id)

        if action == 'get_page_1_data':
            async with self.settings['pool'].acquire() as connection:
                # Get current report insight from eg_quiz_report
                q = '''
                    SELECT EQ.quiz_name, EQ.qdata, EQ.sect_data, UQR.quiz_id, UQR.report_insight, UQR.marks_scored, UQR.time_taken, UQR.default_language, UQR.date_submitted, UQR.quiz_rating::INTEGER
                    FROM eg_quizes AS EQ
                    INNER JOIN eg_%s_quiz_report AS UQR ON EQ.ID=UQR.quiz_id
                    WHERE UQR.ID=$1;
                    ''' % self.eg_hosttable_prefix
                res_user_report = await connection.fetchrow(q, report_id)
                self.settings['log'].info(" ## DB_CALL: Get current report insight from eg_quiz_report.")
                '''
                Calculate rank for current user for the given quiz.
                For users with same score, higher rank is given to the one that submitted lastest
                This nature is to keep the topper list fresh. Newly submitted user will rank higher than an age old one.

                Also it can happen that the current report is best of the user, and so its the same in "eg_quiz_ranker" & "eg_quiz_report".
                In that case his rank will not be an issue because all candidates above him should have "date_submitted" more than current report's "date_submitted".
                '''
                q = '''
                    SELECT COUNT(1)+1 AS rank
                    FROM eg_%s_quiz_ranker AS EQRR
                    INNER JOIN eg_%s_quiz_report AS EQR ON EQR.ID=EQRR.report_id
                    WHERE (EQRR.marks_scored > $1 OR (EQRR.marks_scored = $2 AND EQRR.date_submitted > $3)) AND EQR.quiz_id = $4;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                rank = await connection.fetchval(q, res_user_report['marks_scored'], res_user_report['marks_scored'], res_user_report['date_submitted'], res_user_report['quiz_id'])
                self.settings['log'].info(" ## DB_CALL: Calculate rank for current user for the given quiz.")
                q = '''
                    SELECT COUNT(1)
                    FROM eg_%s_quiz_ranker AS EQRR
                    INNER JOIN eg_%s_quiz_report AS EQR ON EQR.ID=EQRR.report_id
                    WHERE EQR.quiz_id = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                total_unique_aspirants = await connection.fetchval(q, res_user_report['quiz_id'])

                # Calculating leaderboard data
                q = '''
                    SELECT EU.ID, EU.user_name, EQRR.marks_scored, EQRR.report_id
                    FROM eg_%s_users AS EU
                    INNER JOIN eg_%s_quiz_report AS EQR ON EQR.user_id=EU.ID
                    INNER JOIN eg_%s_quiz_ranker AS EQRR ON EQRR.report_id=EQR.ID
                    WHERE EQR.quiz_id = $1
                    ORDER BY EQRR.marks_scored DESC LIMIT $2;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                leaderboard = await connection.fetch(q, res_user_report['quiz_id'], int(os.getenv('LEADERBOARD_SIZE')))

                # Get topperdata from eg_user_report
                q = "SELECT report_insight, time_taken FROM eg_%s_quiz_report WHERE id=$1;" % self.eg_hosttable_prefix
                topper_report = await connection.fetchrow(q, leaderboard[0]['report_id'])
                self.settings['log'].info(" ## DB_CALL: Get topperdata from eg_quiz_report.")

            DS = {
                'quiz_details' : {
                    'quiz_rid': report_id,
                    'quiz_name': res_user_report['quiz_name'],
                    'quiz_id': res_user_report['quiz_id']
                },
                'overall_performance': {
                    'air': [rank, total_unique_aspirants],
                    'total_time': res_user_report['time_taken'],
                    'topper_time': topper_report['time_taken']
                },
                'leaderboard': [],          # [['Shashwat Vikram', 100], ... ]
                'report_data': {
                    'sect_data': res_user_report['sect_data'],
                    'user_report_insight': res_user_report['report_insight'],
                    'topper_report_insight': topper_report['report_insight'],
                    'default_language': res_user_report['default_language']
                }
            }
            # Updating leaderboard
            for lead in leaderboard:
                DS['leaderboard'].append([lead['user_name'], float(lead['marks_scored'])])

            self.write_api_response(DS)

        elif action == 'get_page_2_data':
            sec_id = self.get_argument('sid')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT EQ.qdata, EQ.answer, EQM.lang_supported, UQR.user_input_insight, UQR.default_language
                    FROM eg_quizes AS EQ
                    INNER JOIN eg_%s_quiz_report AS UQR ON EQ.ID = UQR.quiz_id
                    INNER JOIN eg_quiz_meta AS EQM ON EQM.ID = EQ.ID
                    WHERE UQR.ID = $1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, report_id)
            qdata = escape.json_decode(res['qdata'])
            answer = escape.json_decode(res['answer'])
            user_input_insight = escape.json_decode(res['user_input_insight'])

            response_ds = {
                'shuffling': None,
                'sec_questions': []
            }
            for sec in qdata['sec_details']:
                # Skip non-sections-of-interest
                if sec['sec_id'] != sec_id:
                    continue
                rep = user_input_insight[sec_id]
                # Keep the default language for questions that were not choosen by user
                default_language = res['default_language']
                response_ds['shuffling'] = sec['shuffling']

                for idx, que in enumerate(sec['sec_questions']):
                    '''
                    • While choosing to show original answer, its important to give preference to the answer used during quiz evaluation.
                    because when later in case original answer is rectified, then it would make the current report analysis wrong.
                    • Also we are not sending the answer the way its stored internally. The way answer is stored internally is less effecient in terms of space required.
                    the pending change is to convert all the answers into 'orig_ans_arr_mod'. Then below conversion will not be required.
                    • Finally in case of no user submission, answers are extracted in a way to not produce exceptions when answers are missing.
                    Hence get is extensively used with proper return types
                    '''
                    current_question_language = default_language
                    if rep.get(que['qid']):
                        answer_status  = rep[que['qid']][0]
                        orig_ans_arr = rep[que['qid']][1]
                        orig_user_input = rep[que['qid']][2]
                        correct_answer = orig_ans_arr
                        user_input     = orig_user_input
                        current_question_language = rep[que['qid']][3]
                        ques_timer     = rep[que['qid']][4]
                    else:
                        answer_status  = None
                        correct_answer = None
                        # As of now there are sections or questions which don't have answer. Below construct ensures no exception is thrown in those cases.
                        orig_ans_arr = answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])[0]
                        # Original Answer Array Mod will be formed on the basis of question template this can also be reference from test_evaluation part
                        orig_ans_arr_mod = [idx for idx, val in enumerate(orig_ans_arr) if val]
                        correct_answer = orig_ans_arr_mod
                        ques_timer = 0
                        user_input = None

                    # As of now there are sections or questions which don't have answer. Below construct ensures no exception is thrown in those cases.
                    explanation = answer.get(sec_id, dict()).get(que['qid'], dict()).get(current_question_language, [[], ""])[1]

                    '''
                    [
                        [qno, 0/1 (wrong/right), qstring, [option1, ...], correct_answer, user_input, explanation, order_sign, ques_timer, qid, lang_code]
                    ]
                    '''
                    response_ds['sec_questions'].append([idx+1, answer_status, que['que'][current_question_language]['q_string'], que['que'][current_question_language]['q_option'], correct_answer, user_input, explanation, que['order_sign'], ques_timer, que['qid'], current_question_language])
            self.write_api_response(response_ds)

        else:
            self.write_api_response("", False, "Invalid request")


class GetTestIdSecIdOfQuestionInQuiz(BaseHandler):
    @authenticated
    async def get(self):
        quiz_id = int(self.get_argument('quiz_id'))
        q_id = await self.sanitize_input(self.get_argument('q_id'))

        async with self.settings['pool'].acquire() as connection:
            q = 'SELECT section_id, test_id FROM eg_generated_quiz_ids_data WHERE q_id=$1 AND quiz_id=$2;'
            res = await connection.fetchrow(q, q_id, quiz_id)

        if not res:
            return self.write_api_response("", False, "Data is not present")
        
        response_ds = {
            "sec_id": res['section_id'],
            "test_id": res['test_id']
        }
        return self.write_api_response(response_ds)


###########################################################################################
# My Tests Page

class PackageInfoByTransaction(BaseHandler):
    @authenticated
    async def get(self):
        tid = self.get_argument('tid')
        if not tid.isdigit():
            return self.write_api_response("", False, "Invalid tid")

        # Aggregates transaction details & L2_ids unlockable by package id bought by user, using the transaction id
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT EP.validity::INTEGER, PT.txnid, PT.date_created, L2.ID AS l2_id, EP.ID as pack_id
                FROM eg_l3_id_package_map AS EPM
                INNER JOIN eg_exam_packages AS EP ON EP.ID=EPM.package_id
                INNER JOIN eg_%s_payment_transactions AS PT ON EP.id=PT.package_id
                INNER JOIN eg_sections AS L3 ON L3.ID = EPM.l3_id
                INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                WHERE PT.user_id=$1 AND PT.id=$2;
                ''' % self.eg_hosttable_prefix
            res = await connection.fetch(q, self.current_user, int(tid))
            self.settings['log'].info(" ## DB_CALL: Getting transaction information for tid: %s" % tid)
        if not res:
            return self.write_api_response("", False, "Don`t be a smart-ass. You didn`t make this transaction.")

        # Transaction / Package details
        validity = res[0]['validity']
        date_bought_utc_aware = res[0]['date_created']
        txnid = res[0]['txnid']
        pack_id = res[0]['pack_id']
        date_bought_ist = date_bought_utc_aware.astimezone(tz.gettz('Asia/Kolkata')).strftime("%d %b %Y, %I:%M:%S %p")
        date_expires_utc_aware = date_bought_utc_aware + timedelta(days=validity)
        rem_timedelta = date_expires_utc_aware - datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
        if rem_timedelta.total_seconds() > 0:
            rem_time = "%s days %s hours" % (rem_timedelta.days, divmod(rem_timedelta.seconds, 3600)[0])
        else:
            rem_time = "Expired"
        TD = [
                ['Purchased Date', date_bought_ist],
                ['Validity', "%s days" % validity],
                ['Remaining Time', rem_time],
                ['Transaction ID', txnid],
                ['Pack ID', pack_id]
            ]

        if self.eg_hosttable_prefix == 72:
            # TODO: For studybuzz don't show the validity & Remaining Time (This is a bad practice and should be removed)
            del TD[1]
            TD[1] = ["Buyer", self.current_user_name]

        # Tests unlockable by package
        # Generate the count of tests per L2, and its respective link based on the activated package
        # L2_details = [['L2_name', 'L2_url', total_tests], [...], ...]
        if rem_timedelta.total_seconds() > 0:
            L2_ids = [r['l2_id'] for r in res]
            L2_details = await L2Details(self.settings['pool'], self.eg_hosttable_prefix, self.current_user, L1_id=None, L2_ids=L2_ids, is_android_or_ios=self.isAndroidOrIos())
        else:
            L2_details = []

        # Prepare and return final DS
        DS = [TD, L2_details]
        self.write_api_response(DS)


class MyTestsAttempted(BaseHandler):
    '''
    This gathers tests given by user & also the packages bought by them.
    While gathering the amount is picked up from eg_payment_transactions, and not from eg_exam_packages,
    because in an offer period the actual amount paid would be less.
    '''
    @authenticated
    async def get(self):
        attempted_count = 0
        # For reverse compatibility, when no page number is passed, take page as 1
        page_no = int(self.get_argument('page', 1))
        offset = (page_no - 1) * 10

        async with self.settings['pool'].acquire() as connection:
            # Aggregate tests given by user based on page numnber and offset
            q = '''
                SELECT ET.ID AS test_id, ET.test_name, ET.sect_data, ET.duration, UR.ID AS report_id, UR.date_submitted, ET.qdata
                FROM eg_tests AS ET
                INNER JOIN eg_%s_user_report AS UR ON UR.test_id=ET.ID
                WHERE UR.user_id=$1
                ORDER BY UR.date_submitted DESC LIMIT 10 OFFSET $2;
                ''' % self.eg_hosttable_prefix
            user_attempted_tests = await connection.fetch(q, self.current_user, offset)
            self.settings['log'].info(" ## DB_CALL: Aggregating test given by user %s." % self.current_user)

            # Because we are using the same API call for serving packages bought, test-given, and offline purchase,
            # except for page 1, "packages bought" & "offline purchase" don't have pagination. Hence no need to compute again on them.
            if page_no == 1:
                # Get total no of tests given by user
                q = '''
                    SELECT COUNT(1)
                    FROM eg_tests AS ET
                    INNER JOIN eg_%s_user_report AS UR ON UR.test_id=ET.ID
                    WHERE UR.user_id=$1;
                    ''' % self.eg_hosttable_prefix
                attempted_count = await connection.fetchval(q, self.current_user)
                self.settings['log'].info(" ## DB_CALL: Getting total no of tests given by user %s." % self.current_user)

                # Get data of packages bought
                q = '''
                    SELECT COALESCE(EEPWC.pack_name, EEP.pack_name) AS pack_name, PT.id AS transaction_id, EUIPM.package_id IS NOT NULL AS pack_id
                    FROM eg_%s_payment_transactions AS PT
                    INNER JOIN eg_exam_packages AS EEP ON EEP.ID = PT.package_id
                    LEFT JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = PT.package_id
                    LEFT JOIN eg_%s_user_id_package_map AS EUIPM ON EUIPM.transaction_id = PT.id
                    WHERE PT.user_id = $1
                    ORDER BY PT.date_created DESC;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                packages_bought = await connection.fetch(q, self.current_user)
                self.settings['log'].info(" ## DB_CALL: Aggregating packages bought by user")

                # Get any pending purchases made by user
                q = '''
                    SELECT OPS.id AS order_id, OPS.pay_type, EEPWC.pack_name, OPS.txnid, OPS.amount::FLOAT, OPS.status::INTEGER, OPS.date_created
                    FROM eg_%s_offline_payment_session AS OPS
                    INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = OPS.package_id
                    WHERE user_id=$1 AND status = ANY(array[0, 1]);
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                offline_purchases = await connection.fetch(q, self.current_user)

        # Form tests attempted DS: [test_name, total_questions, test_duartion, report_page_link, test_submitted_date]
        attemped_ds = []
        for test in user_attempted_tests:
            sect_data = escape.json_decode(test['sect_data'])
            optional_section = 1 if 'optional_sec' in test['qdata'] else 0
            questions, marks = 0, 0
            for val in sect_data.values():
                questions += val.get('mx_que_attempt') or val['q_count']
                marks += val['max_marks']
            attemped_ds.append([test['test_name'], questions, marks, test['duration'], '/my_report/%s/%s' % (self.current_user, test['report_id']), test['test_id'], str(test['date_submitted']), optional_section])

        # Currently "packages bought" & "offline purchase" don't have pagination because of lack of abundance nature, hence served only on page 1
        if page_no == 1:
            # General DS resonse for page 1
            DS = {
                'attempted': ['Attempted', attemped_ds, attempted_count],
                'bought': ['Packages Bought', []],
                'offline_purchases': ['Offline Purchases', []]
            }
            # For packages bought DS: ['pack_name', 'transaction_id', [transaction_details], [applicable_packages_details], 'pack_expired']
            for pack in packages_bought:
                DS['bought'][1].append([pack['pack_name'], pack['transaction_id'], [], [], pack['pack_id']])

            # For pending purchases done through offline mode DS
            for pack in offline_purchases:
                DS['offline_purchases'][1].append([pack['order_id'], pack['pay_type'], pack['pack_name'], pack['txnid'], pack['amount'], pack['status'], str(pack['date_created'])])

            # Return final DS
            self.write_api_response(DS)
        else:
            # Pagination specific DS response
            self.write_api_response(attemped_ds)

class MyTestsProfileCard(BaseHandler):
    '''
    If no profile pic exists for the user, a default pic is passed on.
    '''
    @authenticated
    async def get(self, version):
        async with self.settings['pool'].acquire() as connection:
            # Getting user data and meta data
            q = '''
                SELECT *
                FROM eg_%s_users AS U
                INNER JOIN eg_%s_usermeta AS UM ON U.ID = UM.user_id
                WHERE U.ID=$1;
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            res = await connection.fetch(q, self.current_user)
            meta = {x['meta_key']: x['meta_value'] for x in res}
            coi = escape.json_decode(meta.get('coi', '[]'))
            # Getting exam name as we had only ids stored
            if coi:
                q = "SELECT exam_name FROM eg_exams WHERE level=1 AND ID = ANY($1::int[]);"
                coi = await connection.fetch(q, coi)
                self.settings['log'].info(" ## DB_CALL: Aggregating profile info for user %s." % self.current_user)
        '''
        'version' to give support to the old apps.
            > version 1: if the phone no is not present in database and signed in through old app then a random phone no will be generated with a special format leading with '000'.
            > version 2: gives the actual data whih is in database.
        '''
        if version == '1':
            phone_no = res[0]['user_phone']
            if not phone_no:
                phone_no = '000%s' % random.randint(1000000,9999999)
        elif version == '2':
            phone_no = res[0]['user_phone']
        city_or_district_name = meta['district'] if meta.get('district') else meta['city']
        profile_image_url = "/static/images/user_profile.png"
        if meta.get('profile_pic'):
            if ('http' in meta['profile_pic'] or 'www' in meta['profile_pic']) and urlparse(meta['profile_pic']).scheme:
                profile_image_url = meta['profile_pic']
            else:
                profile_image_url = "/%s/%s" % (os.getenv('USER_MEDIA_IMAGE_PATH'), meta['profile_pic'])
        DS = {
            'user_id'       : self.current_user,
            'name'          : res[0]['user_name'],
            'qualification' : meta.get('qualification'),
            'address'       : "%s, %s" % (city_or_district_name if city_or_district_name else '', meta['state'] if meta['state'] else ''),
            'coi'           : [x['exam_name'] for x in coi],
            "profile_image" : profile_image_url,
            'email'         : '' if '@random.com' in res[0]['user_email'] else res[0]['user_email'],
            'phone_no'      : phone_no,
            'phone_verified': res[0]['phone_verified']
        }
        self.write_api_response(DS)


class GetParentData(BaseHandler):
    async def get(self):
        '''
        This handler is used for fetching parent data of L5 exam id.
        '''
        level_id = self.get_argument('level_id', None)
        if level_id:
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.exam_name AS l0_name, L1.exam_name AS l1_name, L2.ID AS l2_id, L2.exam_name AS l2_name FROM eg_tests AS L5
                    INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                    INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                    WHERE L5.ID=$1;
                    '''
                res = await connection.fetchrow(q, int(level_id))
            response_ds = {
                "l0_name" : res['l0_name'],
                "l1_name" : res['l1_name'],
                "l2_id" : res['l2_id'],
                "l2_name" : res['l2_name'],
            }
            return self.write_api_response(response_ds)
        else:
            return self.write_api_response('', False, 'Invalid data supplied')


class ProfileUpdate(BaseHandler):
    '''
    Regarding the user profile if an old file exists, and the user uploads the new file,
    older one is deleted from the disk.
    '''
    @authenticated
    async def post(self):
        name = await self.sanitize_input(self.get_body_argument("name"))
        city = await self.sanitize_input(self.get_body_argument("city"))
        state = await self.sanitize_input(self.get_body_argument("state"))
        coi = await self.sanitize_input(self.get_body_argument("coi"))
        # course of interest (COI) empty or not
        if coi:
            coi = [int(x) for x in coi.split(',')]
        else:
            coi = []
        if self.request.files.get('profile_pic'):
            filehandle = self.request.files['profile_pic'][0]
            filename = filehandle['filename']
            extension = os.path.splitext(filename)[1]
            token = uuid4().hex
            img_filename = token + extension
            file_abspath = "%s/%s" % (os.getenv("USER_MEDIA_IMAGE_PATH"), img_filename)
            #check the file type
            img_mime = lambda data: imghdr.what('', data)
            img_type = await IOLoop.current().run_in_executor(None, img_mime, filehandle['body'])
            if img_type not in ['jpeg', 'png']:
                return self.write_api_response("", False, "Invalid image file.")
            #check the file size. If file size > 500 kB then return
            if sys.getsizeof(filehandle['body']) > 500000:
                return self.write_api_response("", False, "Image size is more than 500 kB.")
            with open(file_abspath, 'wb') as f:
                f.write(filehandle['body'])
                self.settings['log'].info(" >> File successfully written to disk.")
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                # Updating contents for eg_user
                q = "UPDATE eg_%s_users SET user_name=$1 WHERE ID=$2;" % self.eg_hosttable_prefix
                await connection.execute(q, name, self.current_user)
                self.settings['log'].info(" ## DB_CALL: Updated username for user %s." % self.current_user)
                # If new profile pic is in POST body & old profile_pic also exists, delete old image from disk.
                if self.request.files.get('profile_pic'):
                    q = "SELECT meta_value FROM eg_%s_usermeta WHERE user_id=$1 AND meta_key='profile_pic';" % self.eg_hosttable_prefix
                    old_filename = await connection.fetchval(q, self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Checking old profile_pic usermata.")
                    # checks old file exists or not
                    if old_filename and os.path.exists("%s/%s" % (os.getenv("USER_MEDIA_IMAGE_PATH"), old_filename)):
                        os.remove("%s/%s" % (os.getenv("USER_MEDIA_IMAGE_PATH"), old_filename))
                        self.settings['log'].info(" >> Old profile picture deleted from disk.")
                    q = "UPDATE eg_%s_usermeta SET meta_value=$1 WHERE user_id=$2 AND meta_key='profile_pic';" % self.eg_hosttable_prefix
                    await connection.execute(q, img_filename, self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Updated profile pic meta for user %s." % self.current_user)
                else:
                    self.settings['log'].info(" >> No profile pic uploaded.")
                # Updating for eg_usermeta
                q = '''
                    UPDATE eg_%s_usermeta AS UM
                    SET meta_value = T.meta_value
                    FROM (VALUES
                        ('city', $1),
                        ('state', $2),
                        ('coi', $3)
                    ) AS T (meta_key, meta_value)
                    WHERE UM.user_id = $4 AND UM.meta_key = T.meta_key
                    ''' % self.eg_hosttable_prefix
                await connection.execute(q, city, state, escape.json_encode(coi), self.current_user)
                self.settings['log'].info(" ## DB_CALL: Updated remaing usermeta for user %s" % self.current_user)
        self.write_api_response(1)


class PasswordUpdate(BaseHandler):
    @authenticated
    async def post(self):
        data = escape.json_decode(self.request.body)
        old_pass = await self.sanitize_input(data["old_pass"])
        new_pass = await self.sanitize_input(data["new_pass"])
        async with self.settings['pool'].acquire() as connection:
            h_old_pass = self.hash_password(old_pass)
            q = "SELECT user_pass FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
            res = await connection.fetchval(q, self.current_user)
                # Check if old password is matching
            if res == h_old_pass:
                # Update eg_users
                h_new_pass = self.hash_password(new_pass)
                async with connection.transaction():
                    q = "UPDATE eg_%s_users SET user_pass=$1 WHERE ID=$2;" % self.eg_hosttable_prefix
                    await connection.execute(q, h_new_pass, self.current_user)
                self.settings['log'].info(" ## DB_CALL: Password successfully updated fro user %s" % self.current_user)
                return self.write_api_response(1)
            else:
                self.settings['log'].info(" >> Old password didn't match for user %s" % self.current_user)
                return self.write_api_response(0)



###########################################################################################

###########################################################################################
# Firebase Topic API

class FirebaseAppTopic(BaseHandler):
    async def get(self):
        response_ds = []
        action = self.get_argument('action', None)
        if self.x_device_auth_mech == 'header_based' and action == None:
            # Get required arguements if devices is android
            L2_id = self.get_argument('L2_id', None)
            L3_id = self.get_argument('L3_id', None)
            if L3_id:
                response_ds.append('eg_1_L3_%s' % L3_id)
            else:
                response_ds.append('eg_1_L2_%s' % L2_id)
            return self.write_api_response(response_ds)

        if self.x_device_auth_mech == 'header_based' and action == 'get_user_purchase_status':
            if not self.current_user:
                return self.write_api_response(False)
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(1) FROM eg_%s_payment_transactions AS EPT
                    LEFT JOIN eg_exam_packages AS EEP ON EEP.ID = EPT.package_id
                    LEFT JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = EEP.ID
                    LEFT JOIN eg_book_details AS EBD ON EBD.ID = EPT.book_id
                    LEFT JOIN eg_video_courses AS VC ON VC.ID = EPT.video_course_id
                    LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = EPT.ebook_course_id
                    LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = EPT.live_class_course_id
                    LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = EPT.pi_package_id
                    WHERE EPT.user_id = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                user_purchase_count = await connection.fetchval(q, self.current_user)
            return self.write_api_response(True if user_purchase_count else False)
        
        return self.write_api_response('', False, 'wrong device')


###########################################################################################

###########################################################################################
# User Profile

class UserProfileHandler(BaseHandler):
    @authenticated
    async def get(self, version):
        '''
        This handled does a lot of jobs distinguised by 'action' query string. Those actions are below
            • mytest: Get attempted_tests, package_bought_tests and free_tests in this handler
            • packageinfo: Get all package details bought by user
            • myaccount: Get user_profile details
            • live_data: Get total_tests, total_exams, total_questions_attempted and trending_l2s
        '''
        # The output will be the as follows
        #   page = 1: The collection of attempted test, package bought and free tests
        #   page > 1: Only the remaining attempted tests limit to 10

        # function for attempted test query
        async def attempted_test(offset: int):
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    (
                        SELECT L5.ID AS test_id, COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.sect_data, L5.duration, UR.ID AS report_id, UR.date_submitted
                        FROM eg_tests AS L5
                        LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                        INNER JOIN eg_%s_user_report AS UR ON UR.test_id = L5.ID
                        WHERE UR.user_id = $1
                    )
                    UNION
                    (
                        SELECT L5.ID AS test_id, COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.sect_data, L5.duration, NULL AS report_id, EQ.date_created AS date_submitted
                        FROM eg_tests AS L5
                        LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                        INNER JOIN eg_test_evaluation_queue AS EQ ON EQ.test_id = L5.ID
                        WHERE EQ.user_id = $1
                    )
                    ORDER BY date_submitted DESC
                    LIMIT 10 OFFSET $2;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                result = await connection.fetch(q,self.current_user,offset)
                return result
        
        # function for attempted quiz query 
        async def attempted_quiz(offset: int):
            async with self.settings['pool'].acquire() as connection:
                q = '''
                        SELECT EQ.ID AS quiz_id, EQ.quiz_name, EQ.sect_data, EQ.duration, QR.ID AS quiz_report_id, QR.date_submitted 
                        FROM eg_quizes AS EQ
                        INNER JOIN eg_%s_quiz_report AS QR ON QR.quiz_id=EQ.ID
                        WHERE QR.user_id=$1
                        ORDER BY QR.date_submitted DESC LIMIT 10 OFFSET $2; 
                        ''' % self.eg_hosttable_prefix
                result = await connection.fetch(q,self.current_user,offset)
                return result

        action = self.get_argument('action', None)
        if action == 'mytest':
            attempted_count = 0
            # For reverse compatibility, when no page number is passed, take page as 1
            page_no = int(self.get_argument('page', 1))
            offset = (page_no - 1) * 10
            free_tests = []     # Pre Assign variable to prevent the error : UnboundLocalError: local variable 'free_tests' referenced before assignment
            
            # argument to fetch data for:
            # 'attempted test' if section == 'test'
            # 'attempted quiz' if section == 'quiz'
            section = self.get_argument('section',None)

            async with self.settings['pool'].acquire() as connection:
                # Because we are using the same API call for serving packages bought, test-given, and free tests,
                # except for page 1, "packages bought" & "free tests" don't have pagination. Hence no need to compute again on them.
                if page_no == 1:
                    # Get total no of tests given by user
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_tests AS ET
                        INNER JOIN eg_%s_user_report AS UR ON UR.test_id=ET.ID
                        WHERE UR.user_id=$1;
                        ''' % self.eg_hosttable_prefix
                    attempted_count = await connection.fetchval(q, self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Getting total no of tests given by user %s." % self.current_user)

                    # Get total no of quizes given by user
                    q = '''
                        SELECT COUNT(1)
                        FROM eg_quizes AS EQ
                        INNER JOIN eg_%s_quiz_report AS QR on QR.quiz_id=EQ.ID
                        WHERE QR.user_id=$1;
                        ''' % self.eg_hosttable_prefix
                    quiz_attempted_count = await connection.fetchval(q,self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Getting total no of quizes given by user %s." % self.current_user)

                    '''
                    Get active package details of the user and images of the exam related to that package.
                    Some packages cover multiple exams. For those packages we use default image to show as package image.
                    '''
                    q = '''
                        SELECT COALESCE(EEPWC.pack_name, EEP.pack_name) AS package_name, PT.id AS transaction_id, EUIPM.package_id IS NOT NULL AS pack_active, EEPWC.l5_test_count AS total_tests, ARRAY_AGG(EE.image_url) AS image_url
                        FROM eg_%s_payment_transactions AS PT
                        INNER JOIN eg_exam_packages AS EEP ON EEP.ID = PT.package_id
                        LEFT JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = EEP.ID
                        INNER JOIN eg_%s_user_id_package_map AS EUIPM ON EUIPM.transaction_id = PT.id
                        INNER JOIN eg_examid_package_map_theoretical AS EEPMT ON EEPMT.package_id=PT.package_id
                        INNER JOIN eg_exams AS EE ON EE.ID=EEPMT.exam_id
                        WHERE PT.user_id=$1
                        GROUP BY (package_name, PT.id, EUIPM.package_id, EEPWC.l5_test_count)
                        ORDER BY PT.date_created DESC;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    packages_bought = await connection.fetch(q, self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Aggregating packages bought by user")

                    # Get user's COI
                    q = "SELECT meta_value FROM eg_%s_usermeta WHERE meta_key=$1 AND user_id=$2" % self.eg_hosttable_prefix
                    res = await connection.fetchval(q, 'coi', self.current_user)
                    if res:
                        allowed_origin_wl_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
                        exam_ids = escape.json_decode(res)
                        q = '''
                            SELECT COALESCE(LL0.exam_name, L0.exam_name) AS l0_name, L2.id AS l2_id, l5.id AS test_id, COALESCE(LL5.test_name, L5.test_name) AS test_name, L5.sect_data AS sect_data, L5.duration AS test_duration, ETM.lang_supported AS lang_supported
                            FROM eg_tests AS L5
                            LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                            INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                            INNER JOIN eg_sections AS L4 ON L4.ID = L5.section_id
                            INNER JOIN eg_%s_section_subscription AS ESS ON L4.ID = ESS.ID
                            INNER JOIN eg_exams AS L2 ON L2.ID = L4.exam_id
                            INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                            INNER JOIN eg_exams AS L0 ON L0.ID = L1.parent_id
                            INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                            WHERE L2.ID = ANY($1::int[]) AND L4.origin_wl_id = ANY($2::int[]) AND ETM.origin_wl_id = ANY($2::int[]) AND ETM.visibility = 9 AND ETM.test_free;
                            ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                        free_tests = await connection.fetch(q, exam_ids, allowed_origin_wl_ids)

                    # Re-attempt setting of the wl_client
                    q = 'SELECT ID IS NOT NULL FROM eg_whitelabel_client_features WHERE client_id=$1 AND meta_key=$2;'
                    disallow_reattempt = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_disallow_test_reattempt')

            # Currently "packages bought" & "free tests" don't have pagination because of lack of abundance nature, hence served only on page 1
            if page_no == 1:
                # Free tests
                free_tests_ds = []
                for free_test in free_tests:
                    sect_data = escape.json_decode(free_test['sect_data'])
                    questions, marks = 0, 0
                    for val in sect_data.values():
                        questions += val.get('mx_que_attempt') or val['q_count']
                        marks += val['max_marks']
                    free_tests_ds.append([free_test['l0_name'], free_test['l2_id'], free_test['test_name'], questions, marks, free_test['test_duration'], '/testapp/%s' % free_test['test_id'], free_test['lang_supported']])

                # Aggregate given tests/quizes by user based on page numnber and offset
                # Form tests attempted DS: [test_name, total_questions, test_duartion, report_page_link, test_submitted_date]
                user_attempted_tests = await attempted_test(offset)
                self.settings['log'].info(" ## DB_CALL: Aggregating test given by user %s." % self.current_user)

                response_ds_attemped = []
                for test in user_attempted_tests:
                    sect_data = escape.json_decode(test['sect_data'])
                    questions, marks = 0, 0
                    for val in sect_data.values():
                        questions += val.get('mx_que_attempt') or val['q_count']
                        marks += val['max_marks']
                    response_ds_attemped.append([test['test_name'], questions, marks, test['duration'], '/my_report/%s/%s' % (self.current_user, test['report_id']) if test['report_id'] else None, test['test_id'], str(test['date_submitted'])])

                # Form Quizes attempted DS: [quiz_name, total_questions, quiz_duration, quiz_report_page_link, quiz_submitted_date]
                user_attempted_quizes = await attempted_quiz(offset)
                self.settings['log'].info(" ## DB_CALL: Aggregating quiz given by user %s." % self.current_user)
                
                response_ds_attemped_quiz = []
                for quiz in user_attempted_quizes:
                    sect_data = escape.json_decode(quiz['sect_data']) 
                    marks, questions = 0, 0
                    for val in sect_data.values():
                        questions += val['q_count']
                        marks += val['max_marks']
                    response_ds_attemped_quiz.append([quiz['quiz_name'], questions, marks, quiz['duration'], 'quiz_report/%s' % quiz['quiz_report_id'], quiz["quiz_id"], str(quiz['date_submitted'])])


                # General DS resonse for page 1
                response_ds_page_1 = {
                    'attempted_test': ['Attempted_test', response_ds_attemped,attempted_count],
                    'attempted_quiz': ['Attempted_quiz', response_ds_attemped_quiz, quiz_attempted_count],
                    'bought': ['Packages Bought', []],
                    'free_tests': free_tests_ds,
                    'disallow_reattempt': disallow_reattempt
                }

                # For packages bought DS: ['package_name', 'transaction_id', [transaction_details], [applicable_packages_details], 'pack_expired']
                for pack in packages_bought:
                    # If the package covers single exam then show the exam image as package image
                    if len(pack['image_url']) == 1:
                        pack_image_url = pack['image_url'][0]
                        if pack_image_url is None:
                            pack_image_url = '/static/images/default_exam.png'
                    else:
                        # Show default image as package image
                        pack_image_url = '/static/images/default_exam.png'
                    response_ds_page_1['bought'][1].append([pack['package_name'], pack['transaction_id'], [], [], pack['pack_active'], pack['total_tests'], pack_image_url])
                # Return final DS
                self.write_api_response(response_ds_page_1)

            elif page_no > 1 and section is None:
                user_attempted_tests = await attempted_test(offset)
                self.settings['log'].info(" ## DB_CALL: Aggregating test given by user %s for page > 1 and old android apps." % self.current_user)

                response_ds_attemped = []
                for test in user_attempted_tests:
                    sect_data = escape.json_decode(test['sect_data'])
                    questions, marks = 0, 0
                    for val in sect_data.values():
                        questions += val.get('mx_que_attempt') or val['q_count']
                        marks += val['max_marks']
                    response_ds_attemped.append([test['test_name'], questions, marks, test['duration'], '/my_report/%s/%s' % (self.current_user, test['report_id']) if test['report_id'] else None, test['test_id'], str(test['date_submitted'])])

                self.write_api_response(response_ds_attemped)    
            
            else:
                # Pagination specific DS response for attempted test
                if section == 'test':
                    user_attempted_tests = await attempted_test(offset)
                    self.settings['log'].info(" ## DB_CALL: Aggregating test given by user %s for section %s." % (self.current_user,section))

                    response_ds_attemped = []
                    for test in user_attempted_tests:
                        sect_data = escape.json_decode(test['sect_data'])
                        questions, marks = 0, 0
                        for val in sect_data.values():
                            questions += val.get('mx_que_attempt') or val['q_count']
                            marks += val['max_marks']
                        response_ds_attemped.append([test['test_name'], questions, marks, test['duration'], '/my_report/%s/%s' % (self.current_user, test['report_id']) if test['report_id'] else None, test['test_id'], str(test['date_submitted'])])
                    self.write_api_response([response_ds_attemped, section])
                
                # Pagination specific DS response for attempted quiz
                elif section == 'quiz':
                    user_attempted_quizes = await attempted_quiz(offset)
                    self.settings['log'].info(" ## DB_CALL: Aggregating quiz given by user %s for section %s." % (self.current_user,section))
                
                    response_ds_attemped_quiz = []
                    for quiz in user_attempted_quizes:
                        sect_data = escape.json_decode(quiz['sect_data']) 
                        marks, questions = 0, 0
                        for val in sect_data.values():
                            questions += val['q_count']
                            marks += val['max_marks']
                        response_ds_attemped_quiz.append([quiz['quiz_name'], questions, marks, quiz['duration'], 'quiz_report/%s' % quiz['quiz_report_id'], quiz["quiz_id"], str(quiz['date_submitted'])])
                    self.write_api_response([response_ds_attemped_quiz, section])

        elif action == 'packageinfo':
            
            if version == '2':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT EPT.txnid AS txnid, EPT.amount AS price, EPT.date_created as purchased_date, COALESCE(EEPWC.pack_name, EEP.pack_name) AS pack_name, EEP.validity AS validity, EEPWC.l5_test_count AS total_tests
                        FROM eg_%s_payment_transactions AS EPT
                        INNER JOIN eg_exam_packages AS EEP ON EEP.ID = EPT.package_id
                        INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = EEP.ID
                        WHERE EPT.user_id = $1
                        ORDER BY purchased_date DESC;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    res = await connection.fetch(q, self.current_user)
                response_ds = []
                if res:
                    #[package_name, package_price, l5_count, parchased_date, validity, txnid]
                    response_ds = [[_['pack_name'], float(_['price']), _['total_tests'], str(_['purchased_date']), int(_['validity']), _['txnid']] for _ in res]
                return self.write_api_response(response_ds)
            
            elif version == '3':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT EEP.level_applicable::INTEGER, EPT.txnid AS txnid, EPT.amount::FLOAT AS total_price, EPT.date_created::TEXT as purchased_date, EPT.extra_order_data,
                            EPT.package_id, COALESCE(EEPWC.pack_name, EEP.pack_name) AS pack_name, EEP.validity::INTEGER AS validity, EEPWC.l5_test_count AS total_tests,
                            EPT.book_id, EBD.book_title, EPT.order_status_book_history, EBD.all_img_links,
                            EPT.pi_package_id, PIP.pi_sessions_count,
                            EPT.video_course_id, VC.course_name AS video_course_name, VC.course_logo_mobile AS video_course_mobile_image, VC.validity AS video_course_validity,
                            EPT.ebook_course_id, EBC.course_name AS ebook_course_name, EBC.course_logo_mobile AS ebook_course_mobile_image,
                            EPT.live_class_course_id, LCC.course_name AS live_class_course_name, LCC.course_logo_mobile AS live_class_course_mobile_image, EBD.l2_id as book_l2_id, VC.l2_id as video_course_l2_id, EBC.l2_id as ebook_course_l2_id, LCC.l2_id as live_class_course_l2_id
                        FROM eg_%s_payment_transactions AS EPT
                        LEFT JOIN eg_exam_packages AS EEP ON EEP.ID = EPT.package_id
                        LEFT JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.ID = EEP.ID
                        LEFT JOIN eg_book_details AS EBD ON EBD.ID = EPT.book_id
                        LEFT JOIN eg_video_courses AS VC ON VC.ID = EPT.video_course_id
                        LEFT JOIN eg_ebook_courses AS EBC ON EBC.ID = EPT.ebook_course_id
                        LEFT JOIN eg_live_class_courses AS LCC ON LCC.ID = EPT.live_class_course_id
                        LEFT JOIN eg_personal_interview_packages AS PIP ON PIP.ID = EPT.pi_package_id
                        WHERE EPT.user_id = $1
                        ORDER BY purchased_date DESC;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    result = await connection.fetch(q, self.current_user)

                response_ds = list()
                if result:
                    for res in result:
                        single_order_data = {
                            'price': res['total_price'],
                            'pack_name': res['pack_name'],
                            'txnid': res['txnid'],
                            'purchased_date': res['purchased_date'],
                            'validity': res['validity'],
                            'total_tests': res['total_tests'],
                            'extra_order_data': res['extra_order_data'],
                            'order_status_book_history': res['order_status_book_history'],
                            'book_title': res['book_title'],
                            'book_image': res['all_img_links'],
                            'ts_pack_id': res['package_id'],
                            'mi_id': res['pi_package_id'],
                            'pi_sessions_count': res['pi_sessions_count'],
                            'book_id': res['book_id'],
                            'video_course_id': res['video_course_id'],
                            'video_course_name': res['video_course_name'],
                            'video_course_mobile_image': res['video_course_mobile_image'],
                            'ebook_course_id': res['ebook_course_id'],
                            'ebook_course_name': res['ebook_course_name'],
                            'ebook_course_mobile_image': res['ebook_course_mobile_image'],
                            'live_class_course_id': res['live_class_course_id'],
                            'live_class_course_name': res['live_class_course_name'],
                            'live_class_course_mobile_image': res['live_class_course_mobile_image'],
                            'video_course_validity': res['video_course_validity'],
                            'level_applicable': res['level_applicable']
                        }
                        if single_order_data['book_id']:
                            single_order_data['l2_id'] = res['book_l2_id']
                        if single_order_data['video_course_id']:
                            single_order_data['l2_id'] = res['video_course_l2_id']
                        if single_order_data['ebook_course_id']:
                            single_order_data['l2_id'] = res['ebook_course_l2_id']
                        if single_order_data['live_class_course_id']:
                            single_order_data['l2_id'] = res['live_class_course_l2_id']
                     
                        mega_packages = [981, 982, 1018, 3807]  
                        premium_packages = [2256, 2305, 7910, 1164]  
                        if res['package_id']:
                            if res['package_id'] in mega_packages:
                                single_order_data['special_package'] = 'mega'
                            elif res['package_id'] in premium_packages:
                                single_order_data['special_package'] = 'premium'
                            if res['level_applicable'] == 0 or res['level_applicable'] == 2: 
                                async with self.settings['pool'].acquire() as connection:
                                    q = 'SELECT exam_id FROM eg_examid_package_map_theoretical WHERE package_id = $1;'
                                    res_exam = await connection.fetchval(q, res['package_id'])
                                if res['level_applicable'] == 2:
                                    single_order_data['l2_id'] = res_exam 
                                elif res['level_applicable'] == 0: 
                                    single_order_data['l0_id'] = res_exam
                                    
                        response_ds.append(single_order_data)
                return self.write_api_response(response_ds)

        elif action == 'myaccount':
            async with self.settings['pool'].acquire() as connection:
                # Getting user data and meta data
                q = '''
                    SELECT U.user_name, U.user_email, U.user_phone, U.phone_verified, UM.meta_key, UM.meta_value
                    FROM eg_%s_users AS U
                    INNER JOIN eg_%s_usermeta AS UM ON U.ID = UM.user_id
                    WHERE U.ID=$1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                user_meta = await connection.fetch(q, self.current_user)
                meta_dictionary = {um['meta_key']: um['meta_value'] for um in user_meta}
                coi_raw, coi_exam_name_enriched = escape.json_decode(meta_dictionary.get('coi', '[]')), []

                # Getting exam name as we had only ids stored
                if coi_raw:
                    q = '''
                        SELECT L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name, COALESCE(LL2.image_url, L2.image_url) AS image_url, L0.ID AS l0_id
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE L2.level=2 AND L2.ID = ANY($1::int[]);
                        ''' % self.eg_hosttable_prefix
                    coi_exam_name_enriched = await connection.fetch(q, coi_raw)
                    self.settings['log'].info(" ## DB_CALL: Aggregating profile info for user %s." % self.current_user)

                # user test report download option  
                user_test_report_download_option = False
                if self.eg_hosttable_prefix in [558, 3644, 5118]:
                    q = "SELECT COUNT(1) FROM eg_%s_usermeta WHERE user_id = $1 AND meta_key = $2" % self.eg_hosttable_prefix
                    db_res_college_admin = await connection.fetchval(q, self.current_user, 'college_admin')
                    if db_res_college_admin:
                        user_test_report_download_option = True

                alloted_coupon_data = list()
                if meta_dictionary.get('referrer_code') or meta_dictionary.get('referral_code'):
                    q = '''
                        SELECT coupon_code, percent_discount::INTEGER
                        FROM eg_%s_coupons
                        WHERE coupon_type = $1 AND alloted_user_id = $2;
                        ''' % self.eg_hosttable_prefix
                    db_result_alloted_coupon = await connection.fetchrow(q, 6, self.current_user)
                    if db_result_alloted_coupon:
                        alloted_coupon_data = [db_result_alloted_coupon['coupon_code'], db_result_alloted_coupon['percent_discount']]

                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = 'sms_cred_and_templates' AND client_id = $1;"
                db_result_sms_service_data = await connection.fetchval(q, self.eg_hosttable_prefix)
                allow_user_to_update_phone_no = False
                if db_result_sms_service_data:
                    ds_sms_cred_and_templates = escape.json_decode(db_result_sms_service_data)
                    if ds_sms_cred_and_templates['sms_template_ids'].get('1'):
                        allow_user_to_update_phone_no = True

                q = '''
                    SELECT COUNT(1)
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                live_class_courses_enabled = bool(await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_allow_live_classes'))

            city_or_district_name = meta_dictionary['district'] if meta_dictionary.get('district') else meta_dictionary['city']
            # Make sure that the order of 'coi_exam_name_enriched' is same as that of 'coi_raw' because the sequence of 'coi_raw' is same as that of user's latest made selecttions and hence needs to be preserved.
            if coi_exam_name_enriched:
                coi_exam_name_enriched = sorted(coi_exam_name_enriched, key=lambda x: coi_raw.index(x['l2_id']))
            response_ds = {
                'name'          : user_meta[0]['user_name'],
                'qualification' : meta_dictionary.get('qualification'),
                'address'       : "%s, %s" % (city_or_district_name if city_or_district_name else '', meta_dictionary['state'] if meta_dictionary['state'] else ''),
                'coi'           : [[_['l2_id'], _['l2_name'], _['l0_id'], _['image_url']] for _ in coi_exam_name_enriched],
                "profile_image" : "%s/%s" % (os.getenv('USER_MEDIA_IMAGE_PATH'), meta_dictionary['profile_pic']) if meta_dictionary.get('profile_pic') else "/static/images/user_profile.png",
                'email'         : '' if '@random.com' in user_meta[0]['user_email'] else user_meta[0]['user_email'],
                'phone'         : user_meta[0]['user_phone'],
                'phone_verified': user_meta[0]['phone_verified'],
                'referral_code': meta_dictionary.get('referral_code'),
                'user_test_report_download_option': user_test_report_download_option,
                'allow_user_to_update_phone_no' : allow_user_to_update_phone_no,
                'alloted_coupon_data': alloted_coupon_data,
                'live_class_courses_enabled': live_class_courses_enabled
            }
            self.write_api_response(response_ds)

        elif action == 'generate_referral_code':
            referral_code = uuid4().hex[:10].upper()
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    INSERT INTO eg_%s_usermeta(user_id, meta_key, meta_value) 
                    VALUES ($1, $2, $3);
                    ''' % self.eg_hosttable_prefix
                await connection.execute(q, self.current_user, 'referral_code', referral_code)
            return self.write_api_response(referral_code)

        else:
            self.write_api_response("", False, "Invalid request!")

class GetUpdateCOI(BaseHandler):
    '''
    This handler does 2 jobs
        • It serves L0, L1 and L2 data in get request distinguished by 'action' query string
            1. When 'action' is 'get_l0_l1' then it serves l0_id, l0_name and l1_name
            2. When 'action' is 'get_l1_l2' then it takes 'id' as l0_id and serves l1_name, l2_id and l2_name which are realted to that l0_id
        • In post request it updates the COI of an user distinguished by 'action' query string.
            1. When 'action' is 'update_coi' then it updates the whole cois
            2. When 'action' is 'append_coi' then it appends the new coi into the old cois
    '''
    @authenticated
    async def get(self):
        action = self.get_argument('action')

        if action == 'get_all_l0_l1':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.id AS l0_id, COALESCE(LL0.exam_name, L0.exam_name) AS l0_name, LL0.image_url AS image_url, ARRAY_AGG(COALESCE(LL1.exam_name, L1.exam_name)) as l1_name
                    FROM eg_exams AS L0
                    INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    WHERE L0.level=0
                    GROUP BY L0.id, LL0.exam_name, LL0.image_url
                    ORDER BY L0.exam_name;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q)
            self.settings['log'].info(" ## DB_CALL: Getting L0, L1 data for Mytest.")
            response_ds = [[_['l0_id'], _['l0_name'], _['l1_name'], _['image_url']] for _ in res]
            self.write_api_response(response_ds)

        elif action == 'get_l1_l2_for_l0_id':
            l0_id = int(self.get_argument('l0_id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COALESCE(LL1.exam_name, L1.exam_name) as l1_name, ARRAY_AGG(L2.id) AS l2_id, ARRAY_AGG(COALESCE(LL2.exam_name, L2.exam_name)) AS l2_name
                    FROM eg_exams AS L0
                    INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                    INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                    INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                    INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                    WHERE L1.level=1 AND L0.ID = $1
                    GROUP BY L1.id, LL1.exam_name
                    ORDER BY L1.exam_name;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                res = await connection.fetch(q, l0_id)
            self.settings['log'].info(" ## DB_CALL: Getting L1, L2 data for Mytest.")
            response_ds = [[_['l1_name'], _['l2_id'], _['l2_name']] for _ in res]
            self.write_api_response(response_ds)

    @authenticated
    async def post(self):
        action = self.get_argument('action')
        data = escape.json_decode(self.request.body)

        if action == 'update_coi':
            coi = escape.json_encode(list(map(lambda x: int(x), data.get('coi', []))))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_%s_usermeta SET meta_value=$1 WHERE meta_key='coi' AND user_id=$2;" % self.eg_hosttable_prefix
                    await connection.execute(q, coi, self.current_user)
                    self.settings['log'].info(" ## DB_CALL: Updating COI in Mytest")
            self.write_api_response(1)

        elif action == 'append_coi':
            coi = data.get('coi', [])
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_%s_usermeta WHERE meta_key='coi' AND user_id=$1;" % self.eg_hosttable_prefix
                old_cois = await connection.fetchval(q, self.current_user)
                old_cois = escape.json_decode(old_cois)

                
                # Check if the new coi is already present or not
                if coi not in old_cois:
                    old_cois.append(coi)
                    updated_cois = escape.json_encode(old_cois)
                    async with connection.transaction():
                        q = "UPDATE eg_%s_usermeta SET meta_value=$1 WHERE meta_key='coi' AND user_id=$2;" % self.eg_hosttable_prefix
                        await connection.execute(q, updated_cois, self.current_user)
            self.write_api_response(1)

        else:
            return self.write_api_response("", False, "Invalid request")

###########################################################################################

###########################################################################################
# LOGIN

class LoginHandler(BaseHandler):
    async def post(self):
        data = escape.json_decode(self.request.body)
        username = await self.sanitize_input(data['username'])
        hpassword = self.hash_password(data['password'])
        country_code = await self.sanitize_input(data.get('country_code'))
        datetime_current_utc = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
        MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST = int(os.getenv('MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST'))
        datetime_minimum_without_host = datetime_current_utc - timedelta(seconds=MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST)
        additional_q, args = "", [username.lower()]
        if country_code:
            additional_q = ' AND phone_country_code = $2'
            if int(country_code) != 91:
                args.append(country_code)
            else:
                additional_q = ' AND phone_country_code IS NULL'
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT ID, user_name, access_level, user_pass
                FROM eg_%s_users
                WHERE user_phone = $1%s OR user_email = $1;
                ''' % (self.eg_hosttable_prefix, additional_q)
            res = await connection.fetchrow(q, *args)
            if not res:
                return self.write_api_response(2, True, "User doesn't exist")
            q = '''
                SELECT SLC.ID
                FROM eg_zoom_scheduled_live_classes AS SLC
                WHERE (SLC.last_ping_from_host >= $1 OR (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || ' MIN')::INTERVAL > NOW()))))
                AND SLC.ID IN (
                    SELECT meta_value::INT
                    FROM eg_%s_usermeta
                    WHERE user_id = $2 AND meta_key = $3
                    );
                ''' % (self.eg_hosttable_prefix)
            is_hosting_live_class = await connection.fetchval(q,datetime_minimum_without_host, res['id'], 'hosting_live_class')
            
        if hpassword == res['user_pass']:
            # Preventing user to login on another place until it's hosting live class
            if is_hosting_live_class:
                return self.write_api_response(3, True, "User hosting live class")
            await self.set_current_user(res['id'], res['user_name'], res['access_level'])
            # We are passing the user id in header as it is being used by other devices (currently Android only). Also its passed in header instead of body
            # for compatibility reasons as other devices are using the assumption of "1" currently being passed for success.
            self.set_header("eg_ux_id", res['id'])
            return self.write_api_response(1)
        else:
            return self.write_api_response(0, True, "Wrong Credentials")

###########################################################################################
# SIGNUP HANDLERS
class Signup_ResendOTP(BaseHandler):
    async def post(self):
        data = escape.json_decode(self.request.body)
        verification_type = "user_email" if data.get('email') else "user_phone"

        auth_data = self.auth_data_get(mode=2)
        if auth_data:
            token = auth_data[1]
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID, user_phone, user_email, otp FROM eg_%s_signup_temp_session WHERE token = $1;" % self.eg_hosttable_prefix
                db_result_signup_temp_data = await connection.fetchrow(q, token)
                self.settings['log'].info(" ## DB_CALL: Getting temporary session data from eg_signup_temp_session.")
                if db_result_signup_temp_data:
                    if verification_type == "user_email":
                        await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "SIGNUP_EMAIL_SEND_OTP", "USER", db_result_signup_temp_data['id'])
                    else:
                        msg_args_ds = {'otp': db_result_signup_temp_data['otp'], 'name_brand': self.eg_hosttable_meta['name_brand']}
                        # m_type should be set to 4 (edugorilla SMS provider) when client is not using custom otp_delivery_method which is 1
                        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='otp_delivery_method' AND client_id=$1;"
                        otp_delivery_method = await connection.fetchval(q, self.eg_hosttable_prefix)
                        m_type = 1 if (otp_delivery_method and otp_delivery_method == '1') else 4
                        await sendSMS(self.settings['pool'], db_result_signup_temp_data['user_phone'], m_type=m_type, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
                    return self.write_api_response(1)
                else:
                    msg = "The cookie data didn't match. Please signup again."
                    self.settings['log'].info(msg)
                    return self.write_api_response("", False, msg)
        else:
            msg = "No cookie exists in browser. Please signup again."
            self.settings['log'].info(msg)
            self.write_api_response("", False, msg)

class LoginSignUpWithWithoutOTPHandler(BaseHandler):
    async def post(self):
        action = self.get_argument('action')
        if action == 'send_otp':
            # Sanitize input
            mobile_no = self.get_body_argument('phone', None)
            if mobile_no:
                mobile_no = await sanitizePhoneNo(mobile_no)
            # Check if mobile number is valid
            if mobile_no is not None and len(mobile_no) == 10:
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())    # Get the device type used for this session
                        token = uuid4().hex
                        otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)
                        q = '''
                            INSERT INTO eg_%s_signup_temp_session
                                (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, token, otp, "", "", "", mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
                        self.settings['log'].info(" ## DB_CALL: Inserting temporary session data in eg_signup_temp_session.")
            else:
                return self.write_api_response("", False, "Invalid phone number.")

            # Sending OTP to phone
            msg_args_ds = {'otp': otp, 'name_brand': self.eg_hosttable_meta['name_brand']}
            # m_type should be set to 4 (edugorilla SMS provider) when client is not using custom otp_delivery_method which is 1
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='otp_delivery_method' AND client_id=$1;"
                otp_delivery_method = await connection.fetchval(q, self.eg_hosttable_prefix)
            m_type = 1 if (otp_delivery_method and otp_delivery_method == '1') else 4
            await sendSMS(self.settings['pool'], mobile_no, m_type=m_type, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
            # We use a defalt 0 for user_id due to the constraint of auth_data format. This can never happen for any user, as all IDS begin with 1
            self.auth_data_set(0, token, mode=2)
            return self.write_api_response(1)

        elif action == 'verify_otp':
            user_otp = await self.sanitize_input(self.get_body_argument('otp'))
            auth_data = self.auth_data_get(mode=2)
            if auth_data:
                token = auth_data[1]
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT otp, user_phone FROM eg_%s_signup_temp_session WHERE token = $1;" % self.eg_hosttable_prefix
                    db_result_user_otp_and_mobile = await connection.fetchrow(q, token)
                    self.settings['log'].info(" ## DB_CALL: Getting temporary session data from eg_signup_temp_session.")

                if db_result_user_otp_and_mobile and str(db_result_user_otp_and_mobile['otp']) == user_otp:
                    self.settings['log'].info(" >> OTP successfully verified")
                    user_details = {
                        'user_name': db_result_user_otp_and_mobile['user_phone'],
                        'user_email': "",
                        'user_phone': db_result_user_otp_and_mobile['user_phone'],
                        # As of now we aren't taking picture from the client. But that is a required parameter for "autoLoginSignupSSO"
                        'picture': ''
                    }
                    await autoLoginSignupSSO(self, user_details)
                    self.auth_data_delete(mode=2)
                    return self.write_api_response(1)
                else:
                    self.settings['log'].info(" >> OTP didn't match.")
                    return self.write_api_response("", False, " OTP didn't match.")
        
        elif action == 'without_otp':
            user_name = await self.sanitize_input(self.get_body_argument('name'))
            mobile_no = self.get_body_argument('phone', None)
            if mobile_no:
                mobile_no = await sanitizePhoneNo(mobile_no)
            email = await self.sanitize_input(self.get_body_argument('email', ''))
            if not user_name:
                return self.write_api_response('', False, 'User name should not be blank!')
            if mobile_no and len(mobile_no) != 10:
                return self.write_api_response('', False, 'Invalid mobile no!')

            async with self.settings['pool'].acquire() as connection:
                # Check the mobile no already exists or not & if exists then check access level
                if mobile_no:
                    q = "SELECT access_level FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    user_access_level = await connection.fetchval(q, mobile_no)
                    if user_access_level is not None and user_access_level < 9:
                        return self.write_api_response('', False, 'This phone no already exists!')

                if email:
                    email = email.lower()
                    # Check the email already exists or not & if exists then check access level
                    q = "SELECT access_level FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
                    user_access_level = await connection.fetchval(q, email)
                    if user_access_level is not None and user_access_level < 9:
                        return self.write_api_response('', False, 'This email already exists!')

            user_details = {
                'user_name': user_name,
                'user_email': email,
                'user_phone': mobile_no,
                # As of now we aren't taking picture from the client. But that is a required parameter for "autoLoginSignupSSO"
                'picture': ''
            }
            await autoLoginSignupSSO(self, user_details)
            return self.write_api_response(1)

            

class Signup_GetL1(BaseHandler):
    async def get(self):
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT ID, exam_name FROM eg_exams WHERE level=1 ORDER BY exam_name;"
            res = await connection.fetch(q)
            self.settings['log'].info(" ## DB_CALL: Getting L1 data for signup.")
        data = [(x['id'], x['exam_name']) for x in res]
        self.write_api_response(data)


class ForgotPassword_ST1(BaseHandler):
    async def post(self):
        # Gather input
        data = escape.json_decode(self.request.body)
        # Set default values so that both the "verification_type" work properly
        email = ""
        mobile_no = data.get("phone")
        if mobile_no is not None:
            mobile_no = verification_type_value = await self.sanitize_input(mobile_no)
        country_code = await self.sanitize_input(data.get('country_code'))
        additional_q, args = "", [mobile_no]
        if country_code:
            additional_q = ' AND phone_country_code = $2'
            if int(country_code) != 91:
                args.append(country_code)
            else:
                additional_q = ' AND phone_country_code IS NULL'
        verification_type = "user_phone"
        international_no = data.get('international_no')
        if international_no is not None:
            if international_no:
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT user_email FROM eg_%s_users WHERE user_phone = $1%s" % (self.eg_hosttable_prefix, additional_q)
                    db_result_user_email = await connection.fetchval(q, *args) 
                if db_result_user_email:
                    data['email'] = db_result_user_email
                else:
                    return self.write_api_response("", False, "Invalid phone number")
        
        # The logic used to differentiate between "verification_type" is the same as used in "ForgotPassword_ST2"
        if 'email' in data.keys():
            email = verification_type_value = data["email"].lower().strip()
            verification_type = "user_email"
            if not verification_type_value:
                return self.write_api_response("", False, "Invalid email ID")

        # Check if mobile number is valid
        if verification_type_value:
            # Check if any user exists with this phone
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID FROM eg_%s_users WHERE %s = $1" % (self.eg_hosttable_prefix, verification_type)
                db_result_user_id = await connection.fetchval(q, verification_type_value)
                self.settings['log'].info(" ## DB_CALL: Checking of the phone exists with any user.")
                if db_result_user_id is None:
                    msg = 'Mobile number not registered with any user.' if verification_type == "user_phone" else "Email not registered with any user."
                    return self.write_api_response("", False, msg)
                else:
                    async with connection.transaction():
                        xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())    # Get the device type used for this session
                        token = uuid4().hex
                        otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)
                        q = '''
                            INSERT INTO eg_%s_signup_temp_session
                                (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, token, otp, "", "", email, mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
                        self.settings['log'].info(" ## DB_CALL: Inserting temporary session data in eg_signup_temp_session.")
        else:
            msg = 'Invalid phone number.'
            return self.write_api_response("", False, msg)
        if verification_type == "user_email":
            await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "FORGOT_PASSWORD_SEND_OTP", "USER", db_result_user_id)
        elif verification_type == "user_phone":
            # Get client have custom otp delivery credential or not
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='otp_delivery_method' AND client_id=$1;"
                otp_delivery_method = await connection.fetchval(q, self.eg_hosttable_prefix)
            # m_type should be set to 4 (edugorilla SMS provider) when client is not using custom otp_delivery_method which is 1
            m_type = 1 if (otp_delivery_method and otp_delivery_method == '1') else 4
            # Sending OTP to phone
            msg_args_ds = {'otp': otp, 'name_brand': self.eg_hosttable_meta['name_brand']}
            await sendSMS(self.settings['pool'], mobile_no, m_type=m_type, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
        # We use a defalt 0 for user_id due to the constraint of auth_data format. This can never happen for any user, as all IDS begin with 1
        self.auth_data_set(0, token, mode=2)
        return self.write_api_response(1)


class ForgotPassword_ST2(BaseHandler):
    async def post(self, version):
        '''
        This handler is currentluy used for 2 versions (v1 & v2). We have kept both the versions active for compatibility of Android apps.
        Ones they all apps are upgraded we will deprecetae the version 1. Both versions are discussed below:
        • version 1
            This version of the handler just updates the password based on the OTP submitted by the user
        • version 2
            This version was designed such that after OTP verification, user is provided with an option to reset password as well.
            Two types of query arguments are used in version 2 to distinguish between two behaviour of this handler
            • verify_OTP:- For OTP verification
            • update_password:- Update the password in database
        '''
        # Get query argument data to distinguish between verify OTP and update password
        reset_type = await self.sanitize_input(self.get_argument('type', None))
        # Get otp submitted in the form
        data = escape.json_decode(self.request.body)
        user_otp = await self.sanitize_input(data["otp"])
        # giving compatibility to old flow
        if version == '1':
            password = self.hash_password(user_otp + user_otp[::-1])[:10]
        if reset_type == 'update_password':
            password = await self.sanitize_input(data["password"])

        # The logic used to differentiate between "verification_type" is the same as used in "ForgotPassword_ST1"
        verification_type = "user_phone"
        if 'email' in data.keys():
            verification_type = "user_email"

        # Get token data from cookie, and obtain corresponding OTP
        auth_data = self.auth_data_get(mode=2)
        if auth_data:
            token = auth_data[1]
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT id, otp, %s FROM eg_%s_signup_temp_session WHERE token=$1;" % (verification_type, self.eg_hosttable_prefix)
                res = await connection.fetchrow(q, token)
                self.settings['log'].info(" ## DB_CALL: Getting temporary session data from eg_signup_temp_session.")
                
                async with connection.transaction():
                    # res will be postgres decimal.Decimal as its datatype was NUMERIC in schema
                    # user_otp will be string
                    # Its very import to check the existence of phone number, otherwise everyone's password will be reset.
                    if res and str(int(res['otp'])) == user_otp and res[verification_type]:
                        self.settings['log'].info(" >> OTP successfully verified")
                        if version == '2' and reset_type == 'verify_OTP':
                            return self.write_api_response(1)
                        # Create a password from the OTP. Jumbling the otp so that it becomes more random and avoid people to know our cipher.
                        hpassword = self.hash_password(password)
                        # Update the hashed password in Database
                        q = "UPDATE eg_%s_users SET user_pass=$1 WHERE %s=$2" % (self.eg_hosttable_prefix, verification_type)
                        await connection.execute(q, hpassword, res[verification_type])
                        # Giving compatibility to old flow
                        if version == '1':
                            if verification_type == "user_email":
                                return self.write_api_response("", False, "Email notiifcation is not configured for v1 when verification_type is user_email")
                            elif verification_type == "user_phone":
                                # Sending OTP to phone
                                msg_args_ds = {'password': password, 'name_brand': self.eg_hosttable_meta['name_brand'], "site_url": self.eg_hosttable_meta['fqdn']}
                                await sendSMS(self.settings['pool'], res['user_phone'], m_type=2, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
                                self.settings['log'].info(" >> New password sent to registered mobile.")

                        # Clear the temp auth
                        self.auth_data_delete(mode=2)
                        return self.write_api_response(1)
                    else:
                        self.settings['log'].info(" >> OTP didn't match.")
                        return self.write_api_response("", False, " OTP didn't match.")
        else:
            self.settings['log'].info(" >> No cookie data available in the browser.")
            return self.write_api_response("", False, "No cookie data available in the browser")


class Signup_ST1(BaseHandler):
    async def post(self, version):
        action = self.get_argument('action', None)
        if action is None:
            password_empty = False
            # Gather input
            data = escape.json_decode(self.request.body)

            # Sanitizing Input
            full_name = await self.sanitize_input(data["full_name"])
            mobile_no = data.get("phone")
            if mobile_no:
                mobile_no = await self.sanitize_input(mobile_no)

            if 'country_code' in data:
                country_code = await self.sanitize_input(data['country_code'])
                if int(country_code) == 91:
                    country_code = None
            else:
                country_code = None

            if 'email' not in data or data["email"] == None or data["email"] == '':
                '''
                 Email has been made non-compulsory. And we have to keep asking user for it after signup has been made.
                 And it will be done based on the pattern below.
                '''
                email = "%s@random.com" % mobile_no
            else:
                email = await self.sanitize_input(data["email"])
                # saving email in lower format
                email = email.lower()
            
            if 'password' in data:
                password = await self.sanitize_input(data["password"])
            else:
                password_empty = True
                password = self.hash_password(email + str(random.randint(0,100000)))[:10]

            # Phone number sanitization
            if mobile_no:
                mobile_no = await sanitizePhoneNo(mobile_no)

            # Hash the password
            hpassword = self.hash_password(password)

            # Handling custom fields data
            if 'custom_fields' in data:
                custom_fields_data = data['custom_fields']
            else:
                custom_fields_data = None

            # Checking if email / phone already exist with any user
            async with self.settings['pool'].acquire() as connection:
                if mobile_no:
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    flag = await connection.fetchval(q, mobile_no)

                    if flag:
                        msg = 'Phone number already registered with user.'
                        self.settings['log'].info(msg)
                        return self.write_api_response("", False, msg)

                q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
                flag = await connection.fetchval(q, email)
                if flag:
                    msg = 'Email already registered with user.'
                    self.settings['log'].info(msg)
                    return self.write_api_response("", False, msg)

                    
                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())   # Get the device type used for this session
                '''
                Using 'version' to distinguish the behaviour of this handler.
                    > version 1: To give support to the old apps where you have to verify your phone no using OTP.
                    > version 2: removed 'OTP' verification
                '''
                if version == '1':
                    # Generating token that will be associated with OTP & email
                    token = uuid4().hex
                    otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)
                    # Normal signups
                    async with connection.transaction():
                        if country_code:
                            q = '''
                                INSERT INTO eg_%s_signup_temp_session
                                    (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id, phone_country_code)
                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);
                                ''' % self.eg_hosttable_prefix
                            await connection.execute(q, token, otp, full_name, hpassword, email, mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], country_code)
                        else:
                            q = '''
                                INSERT INTO eg_%s_signup_temp_session
                                    (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id)
                                VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
                                ''' % self.eg_hosttable_prefix
                            await connection.execute(q, token, otp, full_name, hpassword, email, mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
                    self.settings['log'].info(" ## DB_CALL: Inserting temporary session data in eg_signup_temp_session.")
                    # Sending OTP / verification link to phone & email
                    msg_args_ds = {'otp': otp, 'name_brand': self.eg_hosttable_meta['name_brand']}
                    # m_type should be set to 4 (edugorilla SMS provider) when client is not using custom otp_delivery_method which is 1
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='otp_delivery_method' AND client_id=$1;"
                    otp_delivery_method = await connection.fetchval(q, self.eg_hosttable_prefix)
                    m_type = 1 if (otp_delivery_method and otp_delivery_method == '1') else 4
                    await sendSMS(self.settings['pool'], mobile_no, m_type=m_type, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
                    # Send email confirmation
                    pass

                    # Send password to phone
                    if password_empty:
                        msg_args_ds = {'password': password, 'name_brand': self.eg_hosttable_meta['name_brand'], "site_url": self.eg_hosttable_meta['fqdn']}
                        await sendSMS(self.settings['pool'], mobile_no, m_type=2, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
                    # We use a defalt 0 for user_id due to the constraint of auth_data format. This can never happen for any user, as all IDS begin with 1
                    self.auth_data_set(0, token, mode=2)

                elif version == '2':
                    ip_address = getIPAddress(self.request.headers)
                    new_user_data = await insertNewUserInDB(self, full_name, email, hpassword, mobile_no, xda_device_ids_ds, ip_address, dont_hash_password=True, custom_fields_data=custom_fields_data, country_code = country_code)
                    self.settings['log'].info(" ## DB_CALL: New user entry created in eg_users.")
                    # We are passing the user id in header as it is being used by other devices (currently Android only). Also its passed in header instead of body
                    # for compatibility reasons as other devices are using the assumption of "1" currently being passed for success.
                    self.set_header("eg_ux_id", new_user_data['id'])
            return self.write_api_response(1)

        elif action == "signup_verify_email":
            # Sanitizing Input
            user_name = await self.sanitize_input(self.get_body_argument("full_name"))
            user_email = self.get_body_argument("email", None)
            if not user_email:
                return self.write_api_response("", False, "Email field is required.")
            email = await self.sanitize_input(user_email)
            mobile_no = self.get_body_argument("phone", None)
            if mobile_no:
                mobile_no = await sanitizePhoneNo(mobile_no)
            country_code = self.get_body_argument("country_code", None)
            if country_code:
                country_code = await self.sanitize_input(country_code)
                if int(country_code) == 91:
                    country_code = None
            password = self.get_body_argument("password")
            custom_fields_data = self.get_body_argument("custom_fields", None)
            if custom_fields_data:
                custom_fields_data = escape.json_decode(custom_fields_data)
            # Save the email in lower format
            email = email.lower()
            # Hash the password
            hpassword = self.hash_password(password)

            # Generate token & otp
            token = uuid4().hex
            otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)
            print("OTP: ", otp, " email: ", email)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Check email already exists or not
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
                    check_email = await connection.fetchval(q, email)
                    if check_email:
                        return self.write_api_response("", False, "Email already registered with user.")

                    # Check mobile no already exists or not
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    check_phone = await connection.fetchval(q, mobile_no)
                    if check_phone:
                        return self.write_api_response("", False, "Mobile Number already registered with user.")

                    xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())    # Get the device type used for this session
                    if country_code:
                        q = '''
                            INSERT INTO eg_%s_signup_temp_session
                                (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id, custom_usermeta, phone_country_code)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                            RETURNING ID;
                            ''' % self.eg_hosttable_prefix
                        db_result_user_id = await connection.fetchval(q, token, otp, user_name, hpassword, email, mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], escape.json_encode(custom_fields_data), country_code)
                    else:
                        q = '''
                            INSERT INTO eg_%s_signup_temp_session
                                (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id, custom_usermeta)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                            RETURNING ID;
                            ''' % self.eg_hosttable_prefix
                        db_result_user_id = await connection.fetchval(q, token, otp, user_name, hpassword, email, mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], escape.json_encode(custom_fields_data))
                    self.settings['log'].info(" ## DB_CALL: Inserting temporary session data in eg_signup_temp_session.")

            # Send the OTP mail
            await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "SIGNUP_EMAIL_SEND_OTP", "USER", db_result_user_id)
            # Set the auth token
            self.auth_data_set(0, token, mode=2)
            return self.write_api_response(1)

        elif action == "signup_verify_email_otp":
            user_otp = int(self.get_body_argument("otp"))

            # Check auth data
            auth_data = self.auth_data_get(mode=2)
            if not auth_data:
                return self.write_api_response("", False, "No auth data available.")
            token = auth_data[1]

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT * FROM eg_%s_signup_temp_session WHERE token = $1;" % self.eg_hosttable_prefix
                res = dict(await connection.fetchrow(q, token))
                if not res:
                    return self.write_api_response("", False, "Invalid auth data.")

                if int(res['otp']) != user_otp:
                    return self.write_api_response("", False, "OTP didn't match")

                ip_address = getIPAddress(self.request.headers)
                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())    # Get the device type used for this session
                new_user_data = await insertNewUserInDB(self, res['user_name'], res['user_email'], res['user_pass'], res['user_phone'], xda_device_ids_ds, ip_address, dont_hash_password=True, phone_verified=False, custom_fields_data=escape.json_decode(res['custom_usermeta']), country_code = res.get('phone_country_code'))
            self.auth_data_delete(mode=2)
            return self.write_api_response(1)

        elif action == "signup_verify_mobile":
            # Sanitizing Input
            user_name = await self.sanitize_input(self.get_body_argument("full_name"))
            mobile_no = await sanitizePhoneNo(self.get_body_argument("phone"))
            country_code = self.get_body_argument("country_code", None)
            if country_code:
                country_code = await self.sanitize_input(country_code)
                if int(country_code) == 91:
                    country_code = None
            password = self.get_body_argument("password")
            custom_fields_data = self.get_body_argument("custom_fields", None)
            if custom_fields_data:
                custom_fields_data = escape.json_decode(custom_fields_data)
            
            if 'email' not in self.request.body_arguments or self.get_body_argument("email") == None or self.get_body_argument("email") == '':
                '''
                 Email has been made non-compulsory. And we have to keep asking user for it after signup has been made.
                 And it will be done based on the pattern below.
                '''
                email = "%s@random.com" % mobile_no
            else:
                email = await self.sanitize_input(self.get_body_argument("email"))
                # saving email in lower format
                email = email.lower()
        
            # Hash the password
            hpassword = self.hash_password(password)

            # Generate token & otp
            token = uuid4().hex
            otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Check email already exists or not
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
                    check_email = await connection.fetchval(q, email)
                    if check_email:
                        return self.write_api_response("", False, "Email already registered with user.")

                    # Check mobile no already exists or not
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    check_phone = await connection.fetchval(q, mobile_no)
                    if check_phone:
                        return self.write_api_response("", False, "Mobile Number already registered with user.")

                    xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())    # Get the device type used for this session
                    if country_code:
                        q = '''
                            INSERT INTO eg_%s_signup_temp_session
                                (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id, custom_usermeta, phone_country_code)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                            RETURNING ID;
                            ''' % self.eg_hosttable_prefix
                        db_result_user_id = await connection.fetchval(q, token, otp, user_name, hpassword, email, mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], escape.json_encode(custom_fields_data), country_code)
                    else:
                        q = '''
                            INSERT INTO eg_%s_signup_temp_session
                                (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id, custom_usermeta)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                            RETURNING ID;
                            ''' % self.eg_hosttable_prefix
                        db_result_user_id = await connection.fetchval(q, token, otp, user_name, hpassword, email, mobile_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], escape.json_encode(custom_fields_data))
                    self.settings['log'].info(" ## DB_CALL: Inserting temporary session data in eg_signup_temp_session.")

                msg_args_ds = {'otp': otp, 'name_brand': self.eg_hosttable_meta['name_brand']}
                print("Mobile OTP: ", otp, "Name brand: ", self.eg_hosttable_meta['name_brand'])
                # m_type should be set to 4 (edugorilla SMS provider) when client is not using custom otp_delivery_method which is 1
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='otp_delivery_method' AND client_id=$1;"
                otp_delivery_method = await connection.fetchval(q, self.eg_hosttable_prefix)
                m_type = 1 if (otp_delivery_method and otp_delivery_method == '1') else 4
            # Send the OTP SMS
            await sendSMS(self.settings['pool'], mobile_no, m_type=m_type, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)

            # Set the auth token
            self.auth_data_set(0, token, mode=2)
            return self.write_api_response(1)

        elif action == "signup_verify_mobile_otp":
            user_otp = int(self.get_body_argument("otp"))

            # Check auth data
            auth_data = self.auth_data_get(mode=2)
            if not auth_data:
                return self.write_api_response("", False, "No auth data available.")
            token = auth_data[1]

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT * FROM eg_%s_signup_temp_session WHERE token = $1;" % self.eg_hosttable_prefix
                res =  dict(await connection.fetchrow(q, token))
                if not res:
                    return self.write_api_response("", False, "Invalid auth data.")

                if int(res['otp']) != user_otp:
                    return self.write_api_response("", False, "OTP didn't match")

                ip_address = getIPAddress(self.request.headers)
                xda_device_ids_ds = {
                    'xda_device_id' : res['xda_device_id'],
                    'android_app_package_version_id' : res['android_app_package_version_id']
                }
                new_user_data = await insertNewUserInDB(self, res['user_name'], res['user_email'], res['user_pass'], res['user_phone'], xda_device_ids_ds, ip_address, dont_hash_password=True, custom_fields_data=escape.json_decode(res['custom_usermeta']), country_code=res.get('phone_country_code'))
                self.settings['log'].info(" ## DB_CALL: New user entry created in eg_users.")

            self.auth_data_delete(mode=2)
            return self.write_api_response(1)

        elif action == 'verify_referrer_code':
            referrer_code = self.get_body_argument('referrer_code')
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_%s_usermeta WHERE meta_key = $1 AND meta_value = $2;" % self.eg_hosttable_prefix
                referrer_code_usage_count = await connection.fetchval(q, 'referral_code', referrer_code)
                if referrer_code_usage_count:
                    if referrer_code_usage_count == 5:
                        return self.write_api_response("", False, "Maximum usage of referral code is reached.")
                    return self.write_api_response("", True, "You are eligibile for upto 60% discount.")
                return self.write_api_response("", False, "Invalid referral code")


class Signup_ST2(BaseHandler):
    async def post(self):
        # Get otp submitted in the form
        data = escape.json_decode(self.request.body)
        user_otp = await self.sanitize_input(data["otp"])
        # Get token data from cookie, and obtain corresponding OTP
        auth_data = self.auth_data_get(mode=2)
        if auth_data:
            token = auth_data[1]
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT * FROM eg_%s_signup_temp_session WHERE token=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchrow(q, token)
                    self.settings['log'].info(" ## DB_CALL: Getting temporary session data from eg_signup_temp_session.")
                    # res will be postgres decimal.Decimal as its datatype was NUMERIC in schema
                    # user_otp will be string
                    if res and str(res['otp']) == user_otp:
                        self.settings['log'].info(" >> OTP successfully verified")
                        xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())              # Get the device type used for this session
                        ip_address = getIPAddress(self.request.headers)
                        new_user_data = await insertNewUserInDB(self, res['user_name'], res['user_email'], res['user_pass'], res['user_phone'], xda_device_ids_ds, ip_address, dont_hash_password=True, phone_verified=True)
                        self.settings['log'].info(" ## DB_CALL: New user entry created in eg_users.")
                        if self.eg_hosttable_prefix == self.settings['recruitment_client_id']:
                            q = '''
                                INSERT INTO eg_%s_usermeta (user_id, meta_key, meta_value)
                                VALUES
                                    ({0}, 'job_profile', '{1}'),
                                    ({0}, 'emp_type', '{2}'),
                                    ({0}, 'clg_name', '{3}');
                                '''.format(new_user_data['id'], res['job_profile'], res['emp_type'], res['clg_name']) % self.eg_hosttable_prefix
                            await connection.execute(q)
                        self.settings['log'].info(" ## DB_CALL: Remaining user data dumped in eg_usermeta.")
                    else:
                        msg = "OTP didn't match"
                        self.settings['log'].info(msg)
                        return self.write_api_response("", False, msg)
            self.clear_cookie("eg_temp_user")
            return self.write_api_response(1)
        else:
            msg = "No cookie data available in the browser"
            self.settings['log'].info(msg)
            return self.write_api_response("", False, msg)


# Login and Sign up through google and facebook
class LoginSignupGoogleFacebookTruecaller_ST1(BaseHandler):
    '''
        This handler is currentluy used for 2 versions (v1 & v2). Both versions are discussed below:
        • version 1
            This version of the handler supports the old social login and signup flow, where you have to enter your phone no and verify it using OTP during the social signup process if your data is not in the database.
        • version 2
            This version was designed to bypass the OTP verification step during social signup process.
    '''
    async def post(self, version):
        if version == '1':
            DS = {
                'status': False,
                'token': '',
                'msg': '',
                'type':''
            }
            from_r = await self.sanitize_input(self.get_body_argument('from'))
            name_r = await self.sanitize_input(self.get_body_argument('name'))
            email_r = await self.sanitize_input(self.get_body_argument('email'))
            idToken_r = await self.sanitize_input(self.get_body_argument('idToken'))

            # saving email in lower format
            email_r = email_r.lower()

            '''
            Extract FB client credentials based on request origin device. If the request originates from:
                1. Andorid  : Get the app package specific version of FB app id and secret from table "eg_android_app_packages"
                2. Web      : Get the website version of stored FB credentials
            '''
            async with self.settings['pool'].acquire() as connection:
                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                ip_address = getIPAddress(self.request.headers)
                android_package_version_id = xda_device_ids_ds['android_app_package_version_id']

                if android_package_version_id is not None:
                    # FB credentials for android app while registering app
                    q = '''
                        SELECT social_signin_credentials
                        FROM eg_android_app_packages AS EAAP
                        INNER JOIN eg_android_app_package_versions AS EAAPV ON EAAPV.app_package_id = EAAP.ID
                        WHERE EAAPV.ID=$1
                        '''
                    social_signin_credentials_raw = await connection.fetchval(q, android_package_version_id)
                    if social_signin_credentials_raw:
                        social_signin_credentials = escape.json_decode(social_signin_credentials_raw)
                        if social_signin_credentials.get('fb_app_id') and social_signin_credentials.get('fb_app_secret'):
                            FB_ID = social_signin_credentials['fb_app_id']
                            FB_SECRET = social_signin_credentials['fb_app_secret']
                else:
                    # FB credentials for web set from wl_admim
                    FB_ID = self.eg_hosttable_meta['social_login_fb_app_id']
                    q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE meta_key = $1 AND client_id = $2;"
                    FB_SECRET = await connection.fetchval(q, 'social_login_fb_secret', self.eg_hosttable_prefix)

            # Ensure token authenticity with back-end server
            params = dict()
            if from_r == 'google':
                url = os.getenv('GOOGLE_SIGNIN_TOKEN_VERIFY_URL')
                params['id_token'] = idToken_r
            if from_r == 'fb':
                url = os.getenv('FB_SIGNIN_TOKEN_VERIFY_URL')
                params['input_token'] = idToken_r
                params['access_token'] = '%s|%s' % (FB_ID, FB_SECRET)
            async with aiohttp.ClientSession() as session:
                result = await session.get(url, params=params)
                if from_r == 'fb':
                    facebook_me_info_url, params = 'https://graph.facebook.com/me', {
                        'fields': 'email',
                        'access_token': idToken_r
                    }
                    mail_request_from_fb = await session.get(facebook_me_info_url, params=params)

            # Signup / Auto-Login user as per the case
            if result and result.status == 200:
                result_cnf_data = await result.json()
                if mail_request_from_fb and mail_request_from_fb.status == 200:
                    email_data_from_fb = await mail_request_from_fb.json()
                if result_cnf_data and (from_r == 'google' and result_cnf_data['email'] == email_r) or (result_cnf_data['data']['app_id'] == FB_ID and email_data_from_fb['email'] == email_r):
                    # Check if user already exists
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            q = "SELECT id, user_name, access_level FROM eg_%s_users WHERE user_email = $1;" % self.eg_hosttable_prefix
                            user_data = await connection.fetchrow(q, email_r)
                            if not user_data:
                                # If user doesn't exist, then we need their phone number. This would require a partial signup flow
                                hpassword = self.hash_password(email_r + str(random.randint(0,100000)))[:10]
                                token = hpassword[:10]
                                otp, phone_no = 0, ''                           # Default values. These will get updated in "ST2"
                                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())        # Get the device type used for this session
                                q = "INSERT INTO eg_%s_signup_temp_session (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);" % self.eg_hosttable_prefix
                                res = await connection.execute(q, token, otp, name_r, hpassword, email_r, phone_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
                                if res:
                                    DS['status'] = True
                                    DS['token'] = token
                                    DS['type'] = 'signup'
                                else:
                                    DS['msg'] = "Something went wrong at DB insert! Please try again!"
                            else:
                                # If the user already exists, then we can login directly
                                await self.set_current_user(user_data['id'], user_data['user_name'], user_data['access_level'])
                                DS['status'] = True
                                DS['type'] = 'login'
                else:
                    DS['msg'] = "Corrupted data!"
            else:
                DS['msg'] = "Something went wrong! Please try again!"

            # Send response
            if DS['status']:
                resp = {'token': DS['token'], 'type': DS['type']}
                self.write_api_response(resp)
            else:
                self.write_api_response("", False, DS['msg'])

        elif version == '2':
            # 'data_verified' variable is used to check the authencity of the request coming from google and facebook.
            # if the request is not authentic then we use that variable to decide to proceed next or not.
            data_verified = None
            social_login_type = self.get_body_argument('from')
            social_login_idToken = self.get_body_argument('idToken')
            user_name = await self.sanitize_input(self.get_body_argument('name'))
            user_email = await self.sanitize_input(self.get_body_argument('email', '')) # user_email can be blank for truecaller
            # saving email in lower format
            user_email = user_email.lower()
            user_phone = self.get_body_argument('user_phone', '')
            country_code = self.get_body_argument('country_code', '')
            android_package_data = self.get_cookie('android_package_ds', None)
            android_package_ds = dict()
            if android_package_data:
                android_package_data = escape.json_decode(android_package_data)
                android_package_ds['device_name'] = 'android'
                android_package_ds['android_app_package_name'] = android_package_data[0]
                android_package_ds['android_app_version'] = android_package_data[1]

            
            '''
            Extract FB & GOOGLE client credentials based on request origin device. If the request originates from:
                1. Andorid  : Get the app package specific version of GOOGLE client id & FB app id and secret from table "eg_android_app_packages"
                2. Web      : Get the website version of stored FB & GOOGLE credentials
            '''
            async with self.settings['pool'].acquire() as connection:
                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile(), android_package_ds)
                android_package_version_id = xda_device_ids_ds['android_app_package_version_id']
                ip_address =  getIPAddress(self.request.headers)
                if android_package_version_id is not None:
                    # FB credentials for android app while registering app
                    q = '''
                        SELECT social_signin_credentials
                        FROM eg_android_app_packages AS EAAP
                        INNER JOIN eg_android_app_package_versions AS EAAPV ON EAAPV.app_package_id = EAAP.ID
                        WHERE EAAPV.ID=$1;
                        '''
                    social_signin_credentials_raw = await connection.fetchval(q, android_package_version_id)
                    if social_signin_credentials_raw:
                        social_signin_credentials = escape.json_decode(social_signin_credentials_raw)

                        # Get FB credientials
                        if social_signin_credentials.get('fb_app_id') and social_signin_credentials.get('fb_app_secret'):
                            FB_ID = social_signin_credentials['fb_app_id']
                            FB_SECRET = social_signin_credentials['fb_app_secret']

                        # Get GOOGLE credientials
                        if social_signin_credentials.get('google_client_id'):
                            GOOGLE_CLIENT_ID = social_signin_credentials['google_client_id']
                else:
                    if self.isMobile() == 'ios':
                        q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;'
                        GOOGLE_CLIENT_ID = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_ios_google_login')
                    else:
                        # FB credentials for web set from wl_admim
                        FB_ID = self.eg_hosttable_meta['social_login_fb_app_id']
                        GOOGLE_CLIENT_ID = self.eg_hosttable_meta['social_login_google_cl_id']
                        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE meta_key = $1 AND client_id = $2;"
                        FB_SECRET = await connection.fetchval(q, 'social_login_fb_secret', self.eg_hosttable_prefix)

            # Ensure token authenticity with back-end server
            if social_login_type == 'google':
                # GOOGLE token verification process
                url = os.getenv('GOOGLE_SIGNIN_TOKEN_VERIFY_URL')
                request_payload = {'id_token': social_login_idToken}
                async with aiohttp.ClientSession() as session:
                    token_result = await session.post(url, data=request_payload)
                    if token_result.status == 200:
                        token_verified_data = await token_result.json()
                        google_client_id_full = '%s.apps.googleusercontent.com' % GOOGLE_CLIENT_ID
                        if token_verified_data['aud'] == google_client_id_full and token_verified_data['email'] == user_email:
                            data_verified = True
            elif social_login_type == 'fb':
                # FB token verification process
                url = os.getenv('FB_SIGNIN_TOKEN_VERIFY_URL')
                request_payload = {
                    'input_token': social_login_idToken,
                    'access_token': '%s|%s' % (FB_ID, FB_SECRET)
                }
                facebook_me_info_url, params = 'https://graph.facebook.com/me', {
                    'fields': 'email',
                    'access_token': social_login_idToken
                }
                async with aiohttp.ClientSession() as session:
                    token_result, mail_request_from_fb = await session.get(url, params=request_payload), await session.get(facebook_me_info_url, params=params)
                    if token_result.status == 200 and mail_request_from_fb.status == 200:
                        token_verified_data, email_data_from_fb = await token_result.json(), await mail_request_from_fb.json()
                        if 'email' not in email_data_from_fb:
                            return self.write_api_response("", False, "email not found")

                        if token_verified_data['data']['is_valid'] and token_verified_data['data']['app_id'] == FB_ID and 'email' in email_data_from_fb and email_data_from_fb['email'] == user_email:
                            data_verified = True
            
            elif social_login_type == 'apple':
                client_id = await self.sanitize_input(self.get_body_argument('bundle_id'))
                auth_code = await self.sanitize_input(self.get_body_argument('auth_code'))
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE meta_key = $1 AND client_id = $2;
                        '''
                    apple_appstore_admin_account_config = await connection.fetchval(q, 'apple_social_signup_conf', self.eg_hosttable_prefix)
                    if not apple_appstore_admin_account_config:
                        q = '''
                            SELECT meta_value
                            FROM eg_general_configurations_data
                            WHERE meta_key = $1;
                            '''
                        apple_appstore_admin_account_config = await connection.fetchval(q, 'apple_social_signup_configuration')

                # Generating JWT Token
                if apple_appstore_admin_account_config:
                    apple_appstore_admin_account_config = escape.json_decode(apple_appstore_admin_account_config)
                    # Have token with 5 minutes expiry
                    datetime_utc_current = datetime.utcnow().replace(tzinfo=timezone.utc)
                    datetime_utc_expiry = datetime_utc_current + timedelta(minutes=5)
                    # Create token and return
                    header = {
                        "kid": apple_appstore_admin_account_config['apple_login_key_id']
                    }
                    payload = {
                        'iss': apple_appstore_admin_account_config['team_id'],
                        'iat': int(datetime_utc_current.timestamp()),
                        'exp': int(datetime_utc_expiry.timestamp()),
                        'aud': 'https://appleid.apple.com',
                        'sub': client_id
                    }
                    jwt_token = jwt.encode(payload, b64decode(apple_appstore_admin_account_config['apple_login_api_key_data']), algorithm='ES256', headers=header)
                    # Due to "JWT" library version change, we ensure byte check for safety
                    if isinstance(jwt_token, bytes):
                        jwt_token = jwt_token.decode('utf-8')
                    
                    url = apple_appstore_admin_account_config['apple_signin_token_verify_url']
                    request_payload = {
                        'client_id' : client_id,
                        'client_secret' : jwt_token,
                        'grant_type': 'authorization_code',
                        'code': auth_code
                    }
                    async with aiohttp.ClientSession() as session:
                        token_result = await session.post(url, data=request_payload)
                        if token_result.status == 200:
                            token_verified_data = await token_result.json()
                            if token_verified_data:
                                user_data = token_verified_data['id_token'].split('.')[1]
                                user_data += "=" * ((4 - len(user_data) % 4) % 4) # to add padding '=' so that decoding takes place
                                user_data = b64decode(user_data)
                                user_data = escape.json_decode(user_data.decode('utf-8'))
                                if user_data['email'] == user_email:
                                    data_verified = True

            elif social_login_type == 'truec_user': # true caller user
                # Doc link : https://docs.truecaller.com/truecaller-sdk/android/server-side-response-validation/for-truecaller-users-verification-flow
                payload = await self.sanitize_input(self.get_body_argument('payload'))
                url = os.getenv('TRUECALLER_RSA_KEY_URL')
                rsa_key = ""
                async with aiohttp.ClientSession() as session:
                    rsa_key_result = await session.get(url)

                    if rsa_key_result.status == 200:
                        rsa_key_data = await rsa_key_result.json()
                        for key_data in rsa_key_data:
                            if key_data["keyType"] == "RSA":
                                rsa_key = key_data["key"]

                if rsa_key: # Check if RSA key is available
                    msg_hash = SHA512.new()
                    msg_hash.update(bytes(payload, "utf-8"))
                    key_DER = b64decode(rsa_key)
                    imported_rsa_key = RSA.importKey(key_DER)
                    signer = PKCS1_v1_5.new(imported_rsa_key)
                    if signer.verify(msg_hash, b64decode(social_login_idToken)):
                        decoded_payload = escape.json_decode(b64decode(payload))
                        if "email" in decoded_payload: # email is not neccessarily present in truecaller
                            user_email = decoded_payload["email"]
                        user_phone = decoded_payload["phoneNumber"].replace("+91", "") # truecaller returns country code along with phone number and country code is not there in user_phone field
                        data_verified = True
                    else:
                        return self.write_api_response("", False, "Truecaller user verification error.")
                else:
                    return self.write_api_response("", False, "Invalid response from truecaller server. Cannot verify login.")

            elif social_login_type == 'truec_nonuser': # non true caller user but verification done by truecaller
                # Doc link : https://docs.truecaller.com/truecaller-sdk/android/server-side-response-validation/for-non-truecaller-users-verification-flow
                # social_login_idToken will contain Truecaller's accessToken
                url = "%s/%s" %(os.getenv('TRUECALLER_TOKEN_VERIFY_URL'), social_login_idToken)
                headers = {"appKey" : self.get_body_argument('appKey')}
                async with aiohttp.ClientSession() as session:
                    token_result = await session.get(url, headers=headers)
                    if token_result.status == 200:
                        token_result_data = await token_result.json()
                        if 'phoneNumber' in token_result_data:
                            user_phone = token_result_data['phoneNumber']
                            if token_result_data['countryCode'] == 'IN':
                                '''
                                Removing 91 from the begining of number for india to keep data aligned with majority of the data already present in the DB.
                                truecaller returns country code along with phone number for india it is in format "91{phonenumber}" and the response is in integer
                                '''
                                user_phone = re.sub('^91', '', str(user_phone))
                            data_verified = True
                    else:
                        return self.write_api_response("", False, "Truecaller user verification error.")

            elif social_login_type == 'truecaller':
                dropcall_verification = self.get_body_argument('dropcall_verification', None)
                if dropcall_verification:
                    client_id = self.get_body_argument('client_id')
                    # Validate the access token and client ID using the dropcall verification flow
                    url = "https://sdk-otp-verification-noneu.truecaller.com/v1/otp/client/installation/phoneNumberDetail/%s" % social_login_idToken
                    headers = {
                        'clientId': client_id
                    }
                    async with aiohttp.ClientSession() as session:
                        truecaller_response = await session.get(url, headers=headers)
                        if truecaller_response.status == 200:
                            data = await truecaller_response.json()
                            if 'phoneNumber' in data and str(data['phoneNumber']) == country_code + user_phone:
                                data_verified = True
                            else:
                                return self.write_api_response("", False, "Truecaller user verification failed.")
                        else:
                            return self.write_api_response("", False, "Truecaller user verification error.")
                else:
                    # Validate the access token against the passed phone number
                    url = "https://oauth-account-noneu.truecaller.com/v1/userinfo"
                    headers = {
                        'Authorization': 'Bearer %s' % social_login_idToken
                    }
                    async with aiohttp.ClientSession() as session:
                        truecaller_response = await session.get(url, headers=headers)
                        if truecaller_response.status == 200:
                            data = await truecaller_response.json()
                            if 'phone_number' in data and data['phone_number'] == country_code + user_phone:
                                data_verified = True
                            else:
                                return self.write_api_response("", False, "Truecaller user verification failed.")
                        else:
                            return self.write_api_response("", False, "Truecaller user verification error.")

            if data_verified:
                # Data Structure which app expects to know the social login type
                response_ds = {
                    'type':''
                }
                datetime_utc_current = datetime.utcnow().replace(tzinfo=tz.gettz('UTC'))
                MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST = int(os.getenv('MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST'))
                datetime_minimum_without_host = datetime_utc_current - timedelta(seconds=MAX_IDLE_SECONDS_FOR_ZOOM_ACC_WITHOUT_HOST)
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        if user_email:
                            q = "SELECT id, user_name, access_level FROM eg_%s_users WHERE user_email=$1;" % self.eg_hosttable_prefix
                            user_data = await connection.fetchrow(q, user_email)
                        elif user_phone:
                            q = "SELECT id, user_name, access_level FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                            user_data = await connection.fetchrow(q, user_phone)

                        if not user_data:
                            otp, password = 0, ''                           # Default values.
                            send_password_via_mail_after_social_signup = True
                            if not user_email: # if user_email is blank generating a random email as email is required and truecaller only provides email address if saved by user
                                send_password_via_mail_after_social_signup = False
                                user_email = "000_%s@gmail.com" % self.hash_password(user_email + str(random.randint(0,100000)))[:10]
                            if user_phone: # user_phone is present in case of truecaller login but in other forms of social login it is absent.
                                new_user_data = await insertNewUserInDB(self, user_name, user_email, password, user_phone, xda_device_ids_ds, ip_address, skip_phone_password=False, phone_verified=True, send_password_via_mail_after_social_signup=send_password_via_mail_after_social_signup)
                            else:
                                new_user_data = await insertNewUserInDB(self, user_name, user_email, password, user_phone, xda_device_ids_ds, ip_address, skip_phone_password=True, phone_verified=False, send_password_via_mail_after_social_signup=send_password_via_mail_after_social_signup)
                            response_ds['type'] = 'signup'
                        else:
                            q = '''
                                SELECT SLC.ID
                                FROM eg_zoom_scheduled_live_classes AS SLC
                                WHERE (SLC.last_ping_from_host >= $1 OR (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || ' MIN')::INTERVAL > NOW()))))
                                AND SLC.ID IN (
                                    SELECT meta_value::INT
                                    FROM eg_%s_usermeta
                                    WHERE user_id = $2 AND meta_key = $3
                                    );
                                ''' % self.eg_hosttable_prefix
                            is_hosting_live_class = await connection.fetchval(q, datetime_minimum_without_host, user_data['id'], 'hosting_live_class')
                            # prevent user to login in another device while hosting a Live Class
                            if is_hosting_live_class:
                                return self.write_api_response(2, True, "User Hosting Live Class!")
                            # If the user already exists, then we can login directly
                            await self.set_current_user(user_data['id'], user_data['user_name'], user_data['access_level'])
                            self.set_header("eg_ux_id", user_data['id'])
                            response_ds['type'] = 'login'
                if not user_data:
                    # We are passing the user id in header as it is being used by other devices (currently Android only). Also its passed in header instead of body to
                    # maintain consitency with other routes as they were also not sending in body for compatibility reasons.
                    self.set_header("eg_ux_id", new_user_data['id'])
                    # Login the new user
                    await self.set_current_user(new_user_data['id'], user_name, new_user_data['access_level'])
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Corrupted data!")
        else:
            return self.write_api_response("", False, "Invalid request!")


class LoginSignupGoogleFacebook_ST2(BaseHandler):
    async def post(self):
        DS = {
            'status': False,
            'error': ''
        }
        data = escape.json_decode(self.request.body)
        phone_no = await self.sanitize_input(data['phone_no'])
        token = await self.sanitize_input(data['token'])
        if phone_no and token:
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT count(1) FROM eg_%s_users WHERE user_phone = $1;" % self.eg_hosttable_prefix
                    res_count = await connection.fetchval(q, phone_no)
                    if res_count == 0:
                        otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)
                        q = "UPDATE eg_%s_signup_temp_session SET otp = $1, user_phone = $2 WHERE token=$3;" % self.eg_hosttable_prefix
                        await connection.execute(q, otp, phone_no, token)
                        DS['status'] = True
                    else:
                        DS['error'] = "Phone number already registered with user. Kindly login using your phone."
                if DS['status']:
                    msg_args_ds = {'otp': otp, 'name_brand': self.eg_hosttable_meta['name_brand']}
                    # m_type should be set to 4 (edugorilla SMS provider) when client is not using custom otp_delivery_method which is 1
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='otp_delivery_method' AND client_id=$1;"
                    otp_delivery_method = await connection.fetchval(q, self.eg_hosttable_prefix)
                    m_type = 1 if (otp_delivery_method and otp_delivery_method == '1') else 4
                    await sendSMS(self.settings['pool'], phone_no, m_type=m_type, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
                    return self.write_api_response(1)
                else:
                    return self.write_api_response("", False, DS['error'])

class LoginSignupGoogleFacebook_ST3(BaseHandler):
    async def post(self):
        data = escape.json_decode(self.request.body)
        otp = await self.sanitize_input(data['otp'])
        token = await self.sanitize_input(data['token'])
        if otp and token:
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT * FROM eg_%s_signup_temp_session WHERE token = $1;" % self.eg_hosttable_prefix
                    res = await connection.fetchrow(q, token)
                    if res:
                        if str(res['otp']) == otp:
                            xda_device_ids_ds = {'xda_device_id': res['xda_device_id'], 'android_app_package_version_id': res['android_app_package_version_id']}
                            ip_address =  getIPAddress(self.request.headers)
                            new_user_data = await insertNewUserInDB(self, res['user_name'], res['user_email'], res['user_pass'], res['user_phone'], xda_device_ids_ds, ip_address, dont_hash_password=True, phone_verified=True)
            if str(res['otp']) == otp:
                await self.set_current_user(new_user_data['id'], res['user_name'], 9)
                self.write_api_response(1)
            else:
                self.write_api_response("", False)


###########################################################################################
# Test Packages

async def getPackageDetails(self, version, L3_id, l2_id = None):
    async with self.settings['pool'].acquire() as connection:
        '''
        Below order by ensures that the if package exists for both L1 & L2,
        then all L1 will exist together with sorting based on days, instead of getting mixed with
        L2 also having the same validity.
        '''
        current_l0_id, current_l2_id = 0, 0
        # If l2_id is provided, we will not attempt to retrieve l1_id.
        if l2_id:
            q = '''
                SELECT L1.parent_id
                FROM eg_exams AS L2
                INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                WHERE L2.ID = $1;
                '''
            current_l0_id = await connection.fetchval(q, l2_id)
            current_l2_id = l2_id
        else:
            q = '''
                SELECT L1.parent_id AS l0_id, L2.ID AS l2_id
                FROM eg_sections AS L3
                INNER JOIN eg_exams AS L2 ON L2.ID = L3.exam_id
                INNER JOIN eg_exams AS L1 ON L1.ID = L2.parent_id
                WHERE L3.ID = $1;
                '''
            db_result_exam_level = await connection.fetchrow(q, L3_id)
            if not db_result_exam_level:
                return None
            current_l0_id, current_l2_id = db_result_exam_level['l0_id'], db_result_exam_level['l2_id']

        db_result_ts_packages = []
        if not l2_id:
            q = '''
                SELECT EP.ID, EPWL.pack_name, EP.bundle_id, EP.pack_type, EPWL.pack_orig_price::FLOAT, EPWL.pack_curr_price::FLOAT, EP.validity::INTEGER, EPWL.l5_test_count, EPWL.pack_descr AS description, EPWL.l5_nonfree_tests_allowed
                FROM eg_exam_packages AS EP
                INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                WHERE EP.ID in (SELECT package_id FROM eg_l3_id_package_map WHERE l3_id = $1)
                AND EP.visibility = 9
                ORDER BY EPWL.l5_test_count, EPWL.pack_name, EP.validity;
                ''' % self.eg_hosttable_prefix
            db_result_ts_packages = await connection.fetch(q, L3_id)
            if self.current_user:
                q = '''
                    SELECT UIPM.package_id FROM eg_%s_user_id_package_map AS UIPM 
                    INNER JOIN eg_l3_id_package_map AS ELPM ON UIPM.package_id = ELPM.package_id
                    WHERE UIPM.user_id = $1 AND ELPM.l3_id = $2;
                    ''' % self.eg_hosttable_prefix
                db_result_purchased_package_ids = await connection.fetch(q, self.current_user, L3_id)
                purchased_package_ids = [_['package_id'] for _ in db_result_purchased_package_ids]
                db_result_ts_packages = [package for package in db_result_ts_packages if package['id'] not in purchased_package_ids]

            self.settings['log'].info(" ## DB_CALL: Getting Pakage information for tagged for L2_id %s." % L3_id)
        db_result_pi_packages, db_result_books, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses = [], [], [], [], []
        if version == '2':
            addition_q, args = '', []
            if self.current_user:
                args = [self.current_user]
                addition_q = '''LEFT JOIN eg_%s_payment_transactions AS ET ON ET.video_course_id = VC.id AND ET.user_id = $3
                                WHERE VC.origin_wl_id = $1 AND VC.l2_id = $2 AND VC.active AND CDV.active AND ET.video_course_id IS NULL AND NOT CVM.is_free''' % self.eg_hosttable_prefix
                addition_q_2 = '''LEFT JOIN eg_%s_payment_transactions AS ET ON ET.ebook_course_id = EBC.id AND ET.user_id = $3
                                WHERE EBC.origin_wl_id = $1 AND EBC.l2_id = $2 AND EBC.active AND CDEB.active AND ET.ebook_course_id IS NULL AND NOT CEBM.is_free''' % self.eg_hosttable_prefix
                addition_q_3 = '''LEFT JOIN eg_%s_payment_transactions AS ET ON ET.live_class_course_id = LCC.id AND ET.user_id = $3
                                WHERE LCC.origin_wl_id = $1 AND LCC.l2_id = $2 AND LCC.active AND ET.live_class_course_id IS NULL''' % self.eg_hosttable_prefix
            else:
                addition_q = "WHERE VC.origin_wl_id = $1 AND VC.l2_id = $2 AND VC.active AND CDV.active AND NOT CVM.is_free"
                addition_q_2 = "WHERE EBC.origin_wl_id = $1 AND EBC.l2_id = $2 AND EBC.active AND CDEB.active AND NOT CEBM.is_free"
                addition_q_3 = "WHERE LCC.origin_wl_id = $1 AND LCC.l2_id = $2 AND LCC.active"
                
            if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                # Get data for PI packages. PI packages are unique to an exam.
                # Hence its guaranteed that if multiple come, it will be covering only the current L2.
                q = '''
                    SELECT PIP.ID, PIP.pi_sessions_count, PIP.curr_price::FLOAT, PIP.orig_price::FLOAT
                    FROM eg_personal_interview_packages AS PIP
                    INNER JOIN eg_exams AS L2 ON L2.ID = PIP.l2_id
                    WHERE L2.ID = $1 AND active
                    ORDER BY PIP.curr_price;
                    '''
                db_result_pi_packages = await connection.fetch(q, current_l2_id)

                q = '''
                    SELECT BD.ID, BD.book_title AS book_title, BD.book_subtitle AS book_subtitle, BD.curr_price::FLOAT, BD.orig_price::FLOAT, BD.all_img_links
                    FROM eg_book_details AS BD
                    LEFT JOIN eg_book_id_and_exam_id_mapping AS BDEM ON BDEM.book_id = BD.ID
                    INNER JOIN eg_exams AS L2 ON L2.ID = BD.l2_id
                    WHERE L2.ID = $1 AND BD.flipkart_pod_status
                    GROUP BY BD.ID
                    ORDER BY curr_price;
                    '''
                db_result_books = await connection.fetch(q, current_l2_id)

            q = '''
                SELECT VC.ID, VC.course_name, VC.course_logo_desktop, VC.course_logo_mobile, VC.orig_price::FLOAT, VC.curr_price::FLOAT, ARRAY_AGG(CDV.ID ORDER BY CVM.ID) AS video_ids, ARRAY_AGG(CDV.video_name ORDER BY CVM.ID) AS video_names, ARRAY_AGG(CDV.duration::FLOAT ORDER BY CVM.ID) AS video_durations, ARRAY_AGG(CDV.dropbox_video_thumbnail_preview_url ORDER BY CVM.ID) AS video_thumbnails, ARRAY_AGG(CVM.is_free IS TRUE ORDER BY CVM.ID) AS video_free_status, VC.validity
                FROM eg_video_courses AS VC
                INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                %s
                GROUP BY VC.ID;
                ''' % addition_q
            db_result_video_courses = await connection.fetch(q, self.eg_hosttable_prefix, current_l2_id, *args)
            self.settings['log'].info(" ## DB_CALL: Getting Video Course Pakage information for tagged for L2_id %s." % current_l2_id)
            # The LEFT JOIN eg_%s_payment_transactions and ET.ebook_course_id IS NULL clause has been added to exclude all the courses that have been purchased.
            q = '''
                SELECT EBC.ID, EBC.course_name, EBC.course_logo_desktop, EBC.course_logo_mobile, EBC.orig_price::FLOAT, EBC.curr_price::FLOAT, ARRAY_AGG(CDEB.dropbox_ebook_file_id ORDER BY CEBM.ID) AS dropbox_ebook_file_ids, ARRAY_AGG(CDEB.ebook_name ORDER BY CEBM.ID) AS ebook_names, ARRAY_AGG(CEBM.is_free IS TRUE ORDER BY CEBM.ID) AS ebook_free_status
                FROM eg_ebook_courses AS EBC
                INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.ID = CEBM.ebook_id
                %s
                GROUP BY EBC.ID;
                ''' % addition_q_2
            db_result_ebook_courses = await connection.fetch(q, self.eg_hosttable_prefix, current_l2_id, *args)
            self.settings['log'].info(" ## DB_CALL: Getting Ebook Course Pakage information for tagged for L2_id %s." % current_l2_id)

            q = '''
                SELECT LCC.ID, LCC.course_name, LCC.description, LCC.course_logo_desktop, LCC.course_logo_mobile, LCC.orig_price::FLOAT, LCC.curr_price::FLOAT, LCC.course_start_date::TEXT, LCC.course_end_date::TEXT, ARRAY_AGG(SLC.lecture_name ORDER BY SLC.meeting_scheduled_date) AS live_class_names, ARRAY_AGG(SLC.meeting_scheduled_date::TEXT ORDER BY SLC.meeting_scheduled_date) AS meeting_scheduled_dates, ARRAY_AGG(SLC.subject_id ORDER BY SLC.meeting_scheduled_date) AS subject_ids, ARRAY_AGG(SLC.duration_minutes ORDER BY SLC.meeting_scheduled_date) AS duration_minutes
                FROM eg_live_class_courses AS LCC
                INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                %s
                GROUP BY LCC.ID;
                ''' % addition_q_3
            db_result_live_class_courses = await connection.fetch(q, self.eg_hosttable_prefix, current_l2_id, *args)
            self.settings['log'].info(" ## DB_CALL: Getting Live Class Course Pakage information for tagged for L2_id %s." % current_l2_id)

    '''
    For priviledge client and edwaar client we are experimenting with sending selective packages. This filtering occurs in below ways:
        1. In some L2s we want to only promote L2 packages as we want them to operate outside Type A/Type B
        2. Some L0s we want them to not come in Type B (hence MegaPackage shouldn't cover it), but due to business problems
            we couldn't directly move them in Type A.
    '''
    if self.eg_hosttable_prefix in [self.settings['whitelabel_priviledge_client_id'], 515]:
        # If considered L2 id is being expeimented with, then we send only the L2 package
        if current_l2_id in self.settings['l2_ids_that_must_show_only_l2_package']:
            # 'PT_4' meaning as defined in createTables.py, is a package type that "Unlocks 1 L2"
            filtered_l2_packages = list(filter(lambda db_row: db_row['pack_type'] == 'PT_4', db_result_ts_packages))
            if len(filtered_l2_packages) > 0:
                # There can be a situation that the L2 was marked for consideration to only show L2 packages, but the L2 packages didn't exist.
                # Therefore to prevent such cases, we only update "db_result_ts_packages" when the package count is non-zero.
                # Else students wouldn't be able to buy package to attempt exams.
                db_result_ts_packages = filtered_l2_packages

        # If the considered exams falls in an L0 which is marked as to not show "Mega Package", then we remove it.
        if current_l0_id in self.settings['l0_ids_that_must_not_show_mega_pack']:
            # 'PT_3' meaning as defined in createTables.py, is a package type that "Unlocks all Type B L0". We also call it "Mega Package"
            # Also in this case we don't do a length check because L0 packages exist for all and created whenever a new L0 is created
            db_result_ts_packages = list(filter(lambda db_row: db_row['pack_type'] != 'PT_3', db_result_ts_packages))

    # If the device is iOS, we need to change the package price to one of the available iOS price tiers
    # The reason we went with the design to apply slab matching at an individual product level and not just on the final amount is to optimize for cases when the user purchase happens with only 1 product in the cart, in which case user will pay without realizing final price is getting changed.
    # This case was choosen for optimization, because it accounts for more than 80% of all transactions on portal.
    if self.isMobile() == 'ios':
        # Get the active currency of portal as its needed to properly pick the price tier from function "getAppleTierClosestValue"
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
            portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)
        # Converting data into 'dict' type, as 'asyncpg.Record' is immutable
        db_result_ts_packages = list(map(lambda row: dict(row), db_result_ts_packages))
        db_result_pi_packages = list(map(lambda row: dict(row), db_result_pi_packages))
        db_result_books = list(map(lambda row: dict(row), db_result_books))
        db_result_video_courses = list(map(lambda row: dict(row), db_result_video_courses))
        db_result_ebook_courses = list(map(lambda row: dict(row), db_result_ebook_courses))
        db_result_live_class_courses = list(map(lambda row: dict(row), db_result_live_class_courses))
        # Update as per the Apple's pricing slabs
        for row in db_result_ts_packages:
            row['pack_orig_price'] = getAppleTierClosestValue(row['pack_orig_price'], portal_active_currency_code)
            row['pack_curr_price'] = getAppleTierClosestValue(row['pack_curr_price'], portal_active_currency_code)
        for db_results_curr_product in [db_result_pi_packages, db_result_books, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses]:
            for row in db_results_curr_product:
                row['orig_price'] = getAppleTierClosestValue(row['orig_price'], portal_active_currency_code)
                row['curr_price'] = getAppleTierClosestValue(row['curr_price'], portal_active_currency_code)

    # Below is a quick fix to make sure that for a given client no packages are shown.
    # TODO: Fix below convention by introducing a meta in "eg_whitelabel_client_meta". Bceauae this is a special case when
    # packages have to remain in local table so that coupons can be used but packages shouldn't be visible in Android & Website

    ts_package_bundle_id = []
    DS = {
        'meta': dict(),     # Following keys are present: name, desc, test_total
        'data': [],         # [pack_curr_price, pack_orig_price, validity, purchase_url, popular, bundle_id, l5_nonfree_tests_allowed],
        'ft_allow_package_l5_test_limit': self.eg_hosttable_meta['ft_allow_package_l5_test_limit']
    }
    if db_result_ts_packages:
        # When the feature "ft_allow_package_l5_test_limit" is enabled, allowed test count will be shown by the count l5_nonfree_tests_allowed
        # Otherwise it should be picked from the "meta" key
        pack_type_bundle_ids_map = dict()
        max_element = [0, db_result_ts_packages[0]['pack_curr_price']]
        for idx_pack, pack in enumerate(db_result_ts_packages):
            info = [pack['pack_curr_price'], pack['pack_orig_price'], pack['validity'], "/cart/exam_package/%s" % pack['id'], False, pack['bundle_id'], pack['l5_nonfree_tests_allowed']]
            # Description is unique to package type. Clubbing it into "bundle_id" key to reduce request size
            if pack['bundle_id'] not in DS['meta']:
                DS['meta'][pack['bundle_id']] = {
                    'name': pack['pack_name'],
                    'desc': pack['description'],
                    'test_total': pack['l5_test_count'],
                }
                if pack['pack_type'] not in pack_type_bundle_ids_map:
                    pack_type_bundle_ids_map[pack['pack_type']] = [pack['bundle_id']]
                else:
                    pack_type_bundle_ids_map[pack['pack_type']].append(pack['bundle_id'])

            DS['data'].append(info)
            if info[0] > max_element[1]:
                max_element = [idx_pack, pack['pack_curr_price']]
        # Set the max price package as the most popular
        DS['data'][max_element[0]][4] = True

        if version == '2':
            '''
            Create a new bundle having "Personal Interview Package + Book + TS Package"
            As we can have multiple bundles of TS Package in 1 L2, use the below algorithm to choose which bundle needs to go with combined package:
                1. Give priority to a 'PT_4' (pack_type) package first.
                    A 'PT_4' package covers just 1 L2, and hence will correspond to the L2 under considertaion.
                    We give 'PT_4' the top priority as it gives maximum flexibility to sell customized package for an exam.

                2. If there is no 'PT_4' package, give priority in decreasing order to following types: 'PT_1' > 'PT_2' > 'PT_3' > 'PT_6'
                    This is because 'PT_6' and 'PT_3' will cover many exam and will be more expensive than 'PT_1' and 'PT_2', hence might not be suitable for many people.

                Note: The definition of the pack types can be found in createTables.py
            '''

            if 'PT_4' in pack_type_bundle_ids_map:
                ts_package_bundle_id = pack_type_bundle_ids_map['PT_4'][0]
            else:
                # As per the algorithm mentioned if 'PT_4' is not there, then other pack type can simply work by sorting the pack type string in ascending order.
                pack_type_of_interest = sorted(pack_type_bundle_ids_map.keys())[0]
                ts_package_bundle_id = pack_type_bundle_ids_map[pack_type_of_interest][0]

    return DS, ts_package_bundle_id, db_result_ts_packages, db_result_pi_packages, db_result_books, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses


class EC_UnlockAjax(BaseHandler):
    async def get(self, version, L3_id):
        '''
        Version 1: This version of the API only sends testseries package
        Version 2: In addition to testseries package, this version of the API also sends packages for Personal Interview and Books
        '''
        if not L3_id.isdigit():
            return self.write_api_response("", False, "Invalid Value")
        L3_id = int(L3_id)
        l2_id = int(self.get_argument('l2_id', None)) if self.get_argument('l2_id', None) else None


        async with self.settings['pool'].acquire() as connection:
            q = "SELECT count(1) FROM eg_whitelabel_client_features WHERE meta_key = 'ft_hide_packages' AND client_id = $1;"
            db_result = await connection.fetchval(q, self.eg_hosttable_prefix)
            if db_result:
                return self.write_api_response("", False, "No packages available")

        result = await getPackageDetails(self, version, L3_id, l2_id)
        if not result: 
            return self.write_api_response("", False, "Provided L3 id does not exist.")
        DS, ts_package_bundle_id, db_result_ts_packages, db_result_pi_packages, db_result_books, db_result_video_courses, db_result_ebook_courses, db_result_live_class_courses = result
        if self.eg_hosttable_prefix != 123:
            if version == '2':
                DS['new_multi_type_bundle'] = {
                    'ts_package_bundle_id': ts_package_bundle_id,
                    'pi_packages': [[_['id'], _['pi_sessions_count'], float(_['curr_price']), float(_['orig_price'])] for _ in db_result_pi_packages],
                    'books': [[_['id'], '%s %s' % (_['book_title'], _['book_subtitle']), float(_['curr_price']), _['all_img_links'], float(_['orig_price'])] for _ in db_result_books],
                    'video_course': [[_['id'], _['course_name'], _['course_logo_desktop'], _['course_logo_mobile'], _['orig_price'], _['curr_price'], _['video_ids'], _['video_names'], _['video_durations'], _['video_thumbnails'], _['video_free_status'], _['validity']] for _ in db_result_video_courses],
                    'ebook_course': [[_['id'], _['course_name'], _['course_logo_desktop'], _['course_logo_mobile'], _['orig_price'], _['curr_price'], _['dropbox_ebook_file_ids'], _['ebook_names'], _['ebook_free_status']] for _ in db_result_ebook_courses],
                    'live_class_course': [[_['id'], _['course_name'], _['description'], _['course_logo_desktop'], _['course_logo_mobile'], _['orig_price'], _['curr_price'], _['course_start_date'], _['course_end_date'], _['live_class_names'], _['meeting_scheduled_dates'], _['subject_ids'], _['duration_minutes']] for _ in db_result_live_class_courses]
                }
            return self.write_api_response(DS)
        else:
            # This should never happen, that a package is non-existent.
            # As of now, it is done for the recritment cases, whose idea is to make a test available on a respective date.
            return self.write_api_response("", False, "No packages available. Test will become active on exam date.")


class PackageDetailsAjax(BaseHandler):
    async def get(self, version, ts_pack_id):
        '''
        Version 1: This version of the API only sends testserie package details
        Version 2: In addition to testserie package, this version of the API also sends package details for Personal Interview and Books.
                   In version 2 ts_pack_id value in URL will be zero and ts_pack_id will be recieved by query string.
        '''
        if version == '1':
            ts_pack_id = int(ts_pack_id)

        elif version == '2' or version == '3':
            ts_pack_id = self.get_argument('ts_pack_id', None) 
            book_id = self.get_argument('book_id', None)
            pi_pack_id = self.get_argument('pi_pack_id', None)
            vdco_id = self.get_argument('vdco_id', None)
            ebco_id = self.get_argument('ebco_id', None)
            lcco_id = self.get_argument('lcco_id', None)
            erpsf_id = self.get_argument('erpsf_id', None)
            if ts_pack_id:
                ts_pack_id = int(ts_pack_id)
            if book_id:
                book_id = int(book_id)
            if pi_pack_id:
                pi_pack_id = int(pi_pack_id)
            if vdco_id:
                vdco_id = int(vdco_id)
            if ebco_id:
                ebco_id = int(ebco_id)
            if lcco_id:
                lcco_id = int(lcco_id)
            if erpsf_id:
                erpsf_id = int(erpsf_id)

        else:
            return self.write_api_response("", False, "Invalid version")

        # Payment gateways meta keys maped with view keys
        payment_gateway_metas = {
            'pg_no_razorpay': 'razorpay',
            'pg_no_paytm': 'paytm',
            'ft_custom_paypal_json': 'paypal',
            'ft_stripe_enabled': 'stripe',
            'ft_custom_phonepe_json': 'phonepe'
        }
        payment_gateway_data = dict()
        async with self.settings['pool'].acquire() as connection:
            # Get active payment gateway info and internation currency support status
            q = "SELECT ARRAY_AGG(meta_key) FROM eg_whitelabel_client_features WHERE meta_key=ANY($1::TEXT[]) AND client_id=$2;"
            payment_gateway_data = await connection.fetchval(q, ['ft_allow_international_currency', *payment_gateway_metas.keys()], self.eg_hosttable_prefix)

            # Get payu payment gateway active info
            q = "SELECT payu_exclusive FROM eg_whitelabel_clients WHERE ID = $1;"
            payu_active_status = await connection.fetchval(q, self.eg_hosttable_prefix)

            # In version 2 ts_pack_id value in URL will be 0 and recieved by query string where this query string is optional.
            if ts_pack_id not in [None, 0]:
                # Get package details with confirmation of the package is already active for the user or not
                q = '''
                    SELECT EPWL.pack_name, EPWL.pack_descr AS description, EPWL.pack_curr_price::FLOAT, EPWL.pack_orig_price::FLOAT, EP.validity::INTEGER, EUPM.package_id IS NOT NULL AS package_active
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    LEFT JOIN (
                        SELECT package_id FROM eg_%s_user_id_package_map WHERE package_id=$1 AND user_id=$2
                    ) AS EUPM ON EUPM.package_id = EP.ID
                    WHERE EP.ID=$1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                db_result_package_ts = await connection.fetchrow(q, ts_pack_id, self.current_user)
                self.settings['log'].info(" ## DB_CALL: Getting Package information for %s." % ts_pack_id)

            if version == '2' or version == '3':
                if pi_pack_id:
                    # Get PI package details.
                    q = '''
                        SELECT ID, pi_sessions_count, curr_price
                        FROM eg_personal_interview_packages
                        WHERE ID = $1;
                        '''
                    db_result_package_pi = await connection.fetchrow(q, pi_pack_id)
                if book_id:
                    # Get Book details.
                    q = '''
                        SELECT ID, book_title AS book_title, book_subtitle AS book_subtitle, orig_price, curr_price, all_img_links
                        FROM eg_book_details
                        WHERE ID = $1;
                        '''
                    db_result_book_details = await connection.fetchrow(q, book_id)

                    q = '''
                        SELECT meta_value
                        FROM eg_%s_usermeta
                        WHERE user_id = $1 AND meta_key = $2;
                        ''' % self.eg_hosttable_prefix
                    book_shipping_details = await connection.fetchval(q, self.current_user, 'shipping_details')
                    
                if vdco_id:
                    # Get video course details
                    q = '''
                        SELECT VC.ID, VC.course_name, VC.course_logo_desktop, VC.course_logo_mobile, VC.orig_price::FLOAT, VC.curr_price::FLOAT, ARRAY_AGG(CDV.ID ORDER BY CVC.popularity = 0, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_ids, ARRAY_AGG(CDV.video_name ORDER BY CVC.popularity = 0, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_names, ARRAY_AGG(CDV.duration::FLOAT ORDER BY CVC.popularity = 0, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_durations, ARRAY_AGG(CDV.dropbox_video_thumbnail_preview_url ORDER BY CVC.popularity, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_thumbnails, ARRAY_AGG(CVM.is_free IS TRUE ORDER BY CVC.popularity = 0, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS video_free_status, ARRAY_AGG(CDV.study_material ORDER BY CVC.popularity = 0, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS study_material, ARRAY_AGG(CVC.ID ORDER BY CVC.popularity = 0, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS folder_ids, ARRAY_AGG(CVC.parent_name ORDER BY CVC.popularity = 0, CVC.popularity, CVM.popularity = 0, CVM.popularity, CDV.date_created) AS folder_names, VC.validity, VC.description
                        FROM eg_video_courses AS VC
                        INNER JOIN eg_video_course_and_video_mapping AS CVM ON CVM.course_id = VC.ID
                        INNER JOIN eg_video_courses_dropbox_videos AS CDV ON CDV.ID = CVM.video_id
                        LEFT JOIN eg_course_videos_classification AS CVC ON CVC.ID = CVM.parent_id
                        WHERE VC.ID = $1 AND VC.origin_wl_id = $2 AND CDV.active
                        GROUP BY VC.ID;
                        '''
                    db_result_video_course_details = await connection.fetchrow(q, vdco_id, self.eg_hosttable_prefix)
                    if db_result_video_course_details is None:
                        return self.write_api_response("", False, "Invalid video course id")
                    video_course_purchased = False
                    video_course_validity = db_result_video_course_details["validity"]
                    if self.current_user:
                        # Check if video course purchased by user
                        additional_q = ""
                        vdco_ids_list = [vdco_id]
                        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                        all_video_courses_id = await connection.fetchval(q, 'all_video_courses_id')
                        if all_video_courses_id:
                            vdco_ids_list.append(int(all_video_courses_id))
                        arguments_list = [vdco_ids_list, self.current_user]
                        if db_result_video_course_details['validity'] is not None:
                            additional_q = "AND CURRENT_DATE <= date_created + (INTERVAL '1 DAY' * $3)"
                            arguments_list.append(db_result_video_course_details['validity'])
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions
                            WHERE video_course_id = ANY($1::INT[]) AND user_id = $2 %s;
                            ''' % (self.eg_hosttable_prefix, additional_q)
                        video_course_purchased = bool(await connection.fetchval(q, *arguments_list))
                        if version == '3' and video_course_purchased and video_course_validity is not None:
                            q = '''
                                SELECT date_created + (INTERVAL '1 DAY' * $1) AS video_course_expiry_date
                                FROM eg_%s_payment_transactions AS PT
                                WHERE video_course_id = ANY($2::INT[]) AND user_id = $3;
                                ''' % self.eg_hosttable_prefix
                            video_course_expiry = await connection.fetchval(q, video_course_validity, vdco_ids_list, self.current_user)
                            video_course_validity = video_course_expiry.strftime('%Y-%m-%d %H:%M:%S')     # We send the Video Course Expiry date in place of validity when the course is purchased and version == '3'.
                        # Allow access to users with an access level of 7 or below.
                        if not video_course_purchased and self.access_level <= 7:
                            video_course_purchased = True
                            video_course_validity = None        # Validity is not required for admin users if the course has not been purchased.

                if ebco_id:
                    # Get ebook course details
                    q = '''
                        SELECT EBC.ID, EBC.course_name, EBC.course_logo_desktop, EBC.course_logo_mobile, EBC.orig_price::FLOAT, EBC.curr_price::FLOAT, ARRAY_AGG(CDEB.dropbox_ebook_file_id ORDER BY CEBM.popularity, CDEB.date_created) AS dropbox_ebook_file_ids, ARRAY_AGG(CDEB.ebook_name ORDER BY CEBM.popularity, CDEB.date_created) AS ebook_names, ARRAY_AGG(CEBM.is_free IS TRUE ORDER BY CEBM.popularity, CDEB.date_created) AS ebook_free_status, ARRAY_AGG(CEBC.ID ORDER BY CEBM.popularity, CDEB.date_created) AS folder_ids, ARRAY_AGG(CEBC.parent_name ORDER BY CEBM.popularity, CDEB.date_created) AS folder_names, ARRAY_AGG(CDEB.share_with_other_domains ORDER BY CEBM.popularity, CDEB.date_created) AS share_with_other_domains_status, EBC.description
                        FROM eg_ebook_courses AS EBC
                        INNER JOIN eg_ebook_course_and_ebook_mapping AS CEBM ON CEBM.course_id = EBC.ID
                        INNER JOIN eg_ebook_courses_dropbox_ebooks AS CDEB ON CDEB.ID = CEBM.ebook_id
                        LEFT JOIN eg_ebook_course_classification AS CEBC ON CEBC.ID = CEBM.parent_id
                        WHERE EBC.ID = $1 AND EBC.origin_wl_id = $2 AND CDEB.active
                        GROUP BY EBC.ID;
                        '''
                    db_result_ebook_course_details = await connection.fetchrow(q, ebco_id, self.eg_hosttable_prefix)
                    if db_result_ebook_course_details is None:
                        return self.write_api_response("", False, "Invalid ebook course id")
                    ebook_course_purchased = False
                    ebco_ids_list = [ebco_id]
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                    all_e_book_courses_id = await connection.fetchval(q, 'all_ebook_courses_id')
                    if all_e_book_courses_id:
                        ebco_ids_list.append(int(all_e_book_courses_id))
                    if self.current_user:
                        # Check if ebook course purchased by user
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions
                            WHERE ebook_course_id = ANY($1::INT[]) AND user_id = $2;
                            ''' % self.eg_hosttable_prefix
                        ebook_course_purchased = bool(await connection.fetchval(q, ebco_ids_list, self.current_user))
                        # Allow access to users with an access level of 7 or below.
                        ebook_course_purchased = True if self.access_level <= 7 else ebook_course_purchased

                if lcco_id:
                    # Get live class course details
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
                                    SLC.is_free IS NOT NULL,
                                    (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.live_stream_id IS NOT NULL OR SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))),
                                    SLC.live_stream_id,
                                    SLC.study_material,
                                    SLC.last_ping_from_host IS NOT NULL AND SLC.recording_enabled IS TRUE
                                ) ORDER BY SLC.meeting_scheduled_date DESC
                            ) AS scheduled_class_data
                        FROM eg_live_class_courses AS LCC
                        INNER JOIN eg_zoom_scheduled_live_classes AS SLC ON SLC.course_id = LCC.ID
                        WHERE LCC.ID = $1 AND LCC.origin_wl_id = $2 AND LCC.active
                        GROUP BY LCC.ID;
                        '''
                    db_result_live_class_course_details = await connection.fetchrow(q, lcco_id, self.eg_hosttable_prefix)
                    if db_result_live_class_course_details is None:
                        return self.write_api_response("", False, "Invalid live class course id")
                    # The loop is to replace live_stream_id with live_stream_url
                    for scheduled_class_data_index in range(len(db_result_live_class_course_details['scheduled_class_data'])):
                        updated_scheduled_class_data  = list(db_result_live_class_course_details['scheduled_class_data'][scheduled_class_data_index ])
                        updated_scheduled_class_data[11] = [[data[0], data[1]] for data in escape.json_decode(updated_scheduled_class_data[11])] if updated_scheduled_class_data[11] else None
                        if updated_scheduled_class_data[10]:
                            updated_scheduled_class_data[10], updated_scheduled_class_data[9] = getLiveStreamURLFromId(updated_scheduled_class_data[10],updated_scheduled_class_data[1], self.eg_hosttable_meta['fqdn'], updated_scheduled_class_data[3])
                        db_result_live_class_course_details['scheduled_class_data'][scheduled_class_data_index ] = updated_scheduled_class_data
                    live_class_course_purchased = False
                    if self.current_user:
                        # Check if ebook course purchased by user
                        lcco_ids_list = [lcco_id]
                        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                        all_live_class_courses_id = await connection.fetchval(q, 'all_live_class_courses_id')
                        if all_live_class_courses_id:
                            lcco_ids_list.append(int(all_live_class_courses_id))
                        q = '''
                            SELECT COUNT(1)
                            FROM eg_%s_payment_transactions
                            WHERE live_class_course_id = ANY($1::INT[]) AND user_id = $2;
                            ''' % self.eg_hosttable_prefix
                        live_class_course_purchased = bool(await connection.fetchval(q, lcco_ids_list, self.current_user))
                        # Allow access to users with an access level of 7 or below.
                        live_class_course_purchased = True if self.access_level <= 7 else live_class_course_purchased

                if erpsf_id:
                    q = '''
                        SELECT ID, fees_name, orig_price::FLOAT, curr_price::FLOAT
                        FROM eg_school_fees
                        WHERE origin_wl_id = $1 AND ID = $2;
                        '''
                    db_result_erpsf_details = await connection.fetchrow(q, self.eg_hosttable_prefix, erpsf_id)

        # If the device is iOS, we need to change the package price to one of the available iOS price tiers
        # The reason we went with the design to apply slab matching at an individual level and not just on the final amount is to optimize for cases when the user purchase happens with only 1 product in the cart, in which case user will pay without realizing final price is getting changed.
        # This case was choosen for optimization, because it accounts for more than 80% of all transactions on portal.
        ios_final_amount_delta = None
        if self.isMobile() == 'ios':
            # Get the active currency of portal as its needed to properly pick the price tier from function "getAppleTierClosestValue"
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
                portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)
            final_amount = 0
            # Converting data into 'dict' type, as 'asyncpg.Record' is immutable and update as per the Apple's pricing slabs.
            # The logic to compare "ts_pack_id" with "[None, 0]" is kept to match with the convention done in this function some lines above.
            if ts_pack_id not in [None, 0]:
                db_result_package_ts = dict(db_result_package_ts)
                db_result_package_ts['pack_orig_price'] = getAppleTierClosestValue(db_result_package_ts['pack_orig_price'], portal_active_currency_code)
                db_result_package_ts['pack_curr_price'] = getAppleTierClosestValue(db_result_package_ts['pack_curr_price'], portal_active_currency_code)
                final_amount += db_result_package_ts['pack_curr_price']
            if version == '2':
                if pi_pack_id:
                    db_result_package_pi = dict(db_result_package_pi)
                    db_result_package_pi['curr_price'] = getAppleTierClosestValue(db_result_package_pi['curr_price'], portal_active_currency_code)
                    final_amount += db_result_package_pi['curr_price']
                # Aggregating different product types into "db_result_curr_available_product_arrays" so that update operation can be done at ones
                db_result_curr_available_product_arrays = []
                if book_id:
                    db_result_book_details = dict(db_result_book_details)
                    db_result_curr_available_product_arrays.append(db_result_book_details)
                if vdco_id:
                    db_result_video_course_details = dict(db_result_video_course_details)
                    db_result_curr_available_product_arrays.append(db_result_video_course_details)
                if ebco_id:
                    db_result_ebook_course_details = dict(db_result_ebook_course_details)
                    db_result_curr_available_product_arrays.append(db_result_ebook_course_details)
                if lcco_id:
                    db_result_live_class_course_details = dict(db_result_live_class_course_details)
                    db_result_curr_available_product_arrays.append(db_result_live_class_course_details)
                if erpsf_id:
                    db_result_erpsf_details = dict(db_result_erpsf_details)
                    db_result_curr_available_product_arrays.append(db_result_erpsf_details)
                for db_result_curr_product in db_result_curr_available_product_arrays:
                    db_result_curr_product['orig_price'] = getAppleTierClosestValue(db_result_curr_product['orig_price'], portal_active_currency_code)
                    db_result_curr_product['curr_price'] = getAppleTierClosestValue(db_result_curr_product['curr_price'], portal_active_currency_code)
                    final_amount += db_result_curr_product['curr_price']
            # Send extra value of apple roundoff
            ios_final_amount_delta = getAppleTierClosestValue(final_amount, portal_active_currency_code) - final_amount

            # Disable all payment gateways for iOS as currently we are only allowing in-app purchase
            payment_gateway_status = {
                'razorpay': False,
                'paytm': False,
                'paypal': False,
                'payu': False,
                'stripe': False,
                'apple': True,
                'phonepe': False
            }
        else:
            payment_gateway_status = {'stripe' : False}
            payment_gateway_data = payment_gateway_data if payment_gateway_data else []
            for (key,value) in payment_gateway_metas.items():
                if value in ['paypal', 'stripe', 'phonepe']:
                    payment_gateway_status[value] = key in payment_gateway_data
                else:
                    payment_gateway_status[value] = key not in payment_gateway_data
            payment_gateway_status['payu'] = payu_active_status

        if version == '1':
            response_ds = [db_result_package_ts['pack_name'], db_result_package_ts['description'], db_result_package_ts['pack_curr_price'], db_result_package_ts['pack_orig_price'], db_result_package_ts['validity'], ts_pack_id, payment_gateway_status, db_result_package_ts['package_active']]

        elif version == '2' or version == '3':
            response_ds = dict()
            final_package_name_parts = list()   # "final_package_name_parts" array is used to dynamically create the package name that will be sent to the cart to help people understand what was being purchased.
            if ts_pack_id:
                package_ts = [db_result_package_ts['pack_name'], db_result_package_ts['description'], db_result_package_ts['pack_curr_price'], db_result_package_ts['pack_orig_price'], db_result_package_ts['validity'], ts_pack_id, db_result_package_ts['package_active']]
                response_ds['package_ts'] = package_ts
                final_package_name_parts.append(db_result_package_ts['pack_name'])
            if pi_pack_id:
                package_pi = [db_result_package_pi['id'], db_result_package_pi['pi_sessions_count'], float(db_result_package_pi['curr_price'])]
                response_ds['package_pi'] = package_pi
                final_package_name_parts.append("Mock Interview Pack")
            if book_id:
                book_details = [db_result_book_details['id'], '%s %s' % (db_result_book_details['book_title'], db_result_book_details['book_subtitle']), float(db_result_book_details['curr_price']), db_result_book_details['all_img_links'], float(db_result_book_details['orig_price']), book_shipping_details]
                response_ds['book_details'] = book_details
                final_package_name_parts.append(db_result_book_details['book_title'] + " Book")
            if vdco_id:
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

                if db_result_video_course_details["folder_ids"][0] is not None:
                    # Add key 'folder_details' if folders is present
                    response_ds['folder_details'], response_ds['folders_order'], folder_ids = dict(), [], set()
                    for idx_row in range(len(db_result_video_course_details["video_ids"])):
                        response_ds['folder_details'][db_result_video_course_details["folder_ids"][idx_row]] = db_result_video_course_details["folder_names"][idx_row]
                        if db_result_video_course_details["folder_ids"][idx_row] not in folder_ids:
                            folder_ids.add(db_result_video_course_details["folder_ids"][idx_row])
                            response_ds['folders_order'].append(db_result_video_course_details["folder_ids"][idx_row])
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
                            db_result_ebook_course_details["folder_ids"][idx_row],
                            True if db_result_ebook_course_details["share_with_other_domains_status"][idx_row] and self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id'] else False
                        ]
                        for idx_row in range(len(db_result_ebook_course_details["dropbox_ebook_file_ids"]))
                    ],
                    ebook_course_purchased,
                    db_result_ebook_course_details['description'],
                    getCoursesDefaultHighlights('ebook_course')
                ]
                if db_result_ebook_course_details["folder_ids"][0] is not None:
                    # Add key 'folder_details' if folders is present
                    response_ds['folder_details'] = dict()
                    for idx_row in range(len(db_result_ebook_course_details["folder_ids"])):
                        response_ds['folder_details'][db_result_ebook_course_details["folder_ids"][idx_row]] = db_result_ebook_course_details["folder_names"][idx_row]
                # Check E-Books allowed to download, if feature key 'ft_allow_download_ebooks' exists.
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_download_ebooks';"
                    feature_key_meta_value = await connection.fetchval(q, self.eg_hosttable_prefix)
                    if feature_key_meta_value:
                        response_ds['allow_e_books_download'] = True

            if lcco_id:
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

            if erpsf_id and db_result_erpsf_details:
                response_ds['erpsf_package'] = [
                    db_result_erpsf_details["id"],
                    db_result_erpsf_details["fees_name"],
                    db_result_erpsf_details["curr_price"],
                    db_result_erpsf_details["orig_price"]
                ]

            response_ds['final_package_name'] = ' + '.join(final_package_name_parts)
            response_ds['payment_gateway_data'] = payment_gateway_status
            # If its the iOS device then we would need to round-off further as per Apple's tier.
            # Hence sending the delta to frontend so that user can be informed for the same in UI.
            if ios_final_amount_delta:
                response_ds['ios_final_amount_delta'] = ios_final_amount_delta

        self.write_api_response(response_ds)


###########################################################################################
# Activaties related to payment / coupon transactions

# Coupon Discount Logic
async def checkCouponDiscount(pool, log, eg_hosttable_prefix, is_mobile, coupon_code, current_user, ts_package_id = None, book_id = None, pi_package_id = None, lcco_id = None, vdco_id = None, ebco_id = None):
    DS = {
        'id': None,
        'error': None,
        'status': False,
        'discount': 0
    }

    # if current_user is None:
    #     DS['error'] = "User login required"
    #     return DS

    async with pool.acquire() as connection:
        async with connection.transaction():
            #############################
            '''
            Direct Coupon checks:
                1. Check if coupon code is valid
                2. Check current user for coupon_type 4
                3. Check if coupon has expired
                4. Check user independant 'activation_count' & 'total_issueable'
                5. Check if 'per_user_count' is within total activations made by the current user
                6. Check if given package id is applicable on given coupon
            '''

            # Check 1
            q = "SELECT * FROM eg_%s_coupons WHERE coupon_code=$1;" % eg_hosttable_prefix
            coupon = await connection.fetchrow(q, coupon_code.lower())
            log.info(" ## DB_CALL: Get the coupon details for c_code: %s" % coupon_code)
            if not coupon:
                DS['error'] = "Invalid coupon code"
                return DS

            # Check 2
            if coupon['coupon_type'] == 4 and current_user is None:
                DS['error'] = "User login required"
                return DS

            # Check 3
            if getCurrentTime() >= coupon['expiry_date']:
                DS['error'] = "The coupon has expired"
                return DS

            # Check 4
            if coupon['activation_count'] >= coupon['total_issueable']:
                DS['error'] = "Coupon already used"
                return DS

            # Check 5
            q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE user_id=$1 AND coupon_id=$2;" % eg_hosttable_prefix
            per_user_count = await connection.fetchval(q, current_user, coupon['id'])
            log.info(" ## DB_CALL: Get the per user activation count for this coupon")
            if per_user_count >= coupon['per_user_count']:
                DS['error'] = "User limit for the coupon exceeded"
                return DS

            # Get the active currency of portal as its needed to properly pick the price tier from function "getAppleTierClosestValue"
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
            portal_active_currency_code = await connection.fetchval(q, eg_hosttable_prefix)

            # Here we are including a check for coupon_type = 5 after above basic checks, So that if this is the case
            # The checks after this block will be skipped as code would break if coupon_type is 5 and we follow below checks.
            # In below code block we are calculating total cart value of the transaction for which this fuction has been called.
            # We get that by getting price of availabe purchasables i.e ts_package, book, pi_package.
            if coupon['coupon_type'] in [5, 10, 11]:
                cart_value = 0
                if ts_package_id:
                    ts_price_q = "SELECT pack_curr_price::FLOAT FROM eg_%s_exam_package_wl_client WHERE ID = $1;" % eg_hosttable_prefix
                    ts_price = await connection.fetchval(ts_price_q, ts_package_id)
                    if is_mobile == 'ios':
                        ts_price = getAppleTierClosestValue(ts_price, portal_active_currency_code)
                    cart_value += ts_price
                if book_id:
                    book_price_q = "SELECT curr_price::FLOAT FROM eg_book_details WHERE ID = $1;"
                    book_price = await connection.fetchval(book_price_q, book_id)
                    if is_mobile == 'ios':
                        book_price = getAppleTierClosestValue(book_price, portal_active_currency_code)
                    cart_value += book_price
                if pi_package_id:
                    pi_price_q = "SELECT curr_price::FLOAT FROM eg_personal_interview_packages WHERE ID = $1;"
                    pi_price = await connection.fetchval(pi_price_q, pi_package_id)
                    if is_mobile == 'ios':
                        pi_price = getAppleTierClosestValue(pi_price, portal_active_currency_code)
                    cart_value += pi_price
                if lcco_id:
                    lcco_price_q = 'SELECT curr_price::FLOAT FROM eg_live_class_courses WHERE ID = $1;'
                    lcco_price = await connection.fetchval(lcco_price_q, lcco_id)
                    if is_mobile == 'ios':
                        lcco_price = getAppleTierClosestValue(lcco_price, portal_active_currency_code)
                    cart_value += lcco_price
                if ebco_id:
                    ebco_price_q = 'SELECT curr_price::FLOAT FROM eg_ebook_courses WHERE ID = $1;'
                    ebco_price = await connection.fetchval(ebco_price_q, ebco_id)
                    if is_mobile == 'ios':
                        ebco_price = getAppleTierClosestValue(ebco_price, portal_active_currency_code)
                    cart_value += ebco_price
                if vdco_id:
                    vdco_price_q = 'SELECT curr_price::FLOAT FROM eg_video_courses WHERE ID = $1;'
                    vdco_price = await connection.fetchval(vdco_price_q, vdco_id)
                    if is_mobile == 'ios':
                        vdco_price = getAppleTierClosestValue(vdco_price, portal_active_currency_code)
                    cart_value += vdco_price
            # Here we are checking for coupon type 7 which is applicable only on purchase of live class courses
            # It is used to allot free live class to user
            elif coupon['coupon_type'] == 7:
                cart_value = 0
                if lcco_id:
                    live_class_course_price_q = "SELECT curr_price::FLOAT FROM eg_live_class_courses WHERE ID = $1;"
                    live_class_course_price = await connection.fetchval(live_class_course_price_q, lcco_id)
                    if is_mobile == 'ios':
                        live_class_course_price = getAppleTierClosestValue(live_class_course_price, portal_active_currency_code)
                    cart_value += live_class_course_price
                else:
                    DS['error'] = "Coupon is not valid for this package"
                    return DS
            
            elif coupon['coupon_type'] == 8:
                cart_value = 0
                if vdco_id:
                    video_course_price_q = "SELECT curr_price::FLOAT FROM eg_video_courses WHERE ID = $1;"
                    video_course_price = await connection.fetchval(video_course_price_q, vdco_id)
                    if is_mobile == 'ios':
                        video_course_price = getAppleTierClosestValue(video_course_price, portal_active_currency_code)
                    cart_value += video_course_price
                else:
                    DS['error'] = "Coupon is not valid for this package"
                    return DS
                
            elif coupon['coupon_type'] == 9:
                cart_value = 0
                if ebco_id:
                    ebook_course_price_q = "SELECT curr_price::FLOAT FROM eg_ebook_courses WHERE ID = $1;"
                    ebook_course_price = await connection.fetchval(ebook_course_price_q, ebco_id)
                    if is_mobile == 'ios':
                        ebook_course_price = getAppleTierClosestValue(ebook_course_price, portal_active_currency_code)
                    cart_value += ebook_course_price
                else:
                    DS['error'] = "Coupon is not valid for this package"
                    return DS

            else:
                # We continue normal flow if coupon_type was not equal to 5.
                # Check 6
                # This should give back only 1 row as 'coupongroup_id', 'package_id' has as UNIQUE constraint.
                q = '''
                    SELECT EPWL.pack_curr_price::FLOAT
                    FROM eg_coupongroup_package_map AS CPM
                    INNER JOIN eg_exam_packages AS EP ON EP.ID = CPM.package_id
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    WHERE CPM.coupongroup_id = $1 AND CPM.package_id = $2;
                    ''' % eg_hosttable_prefix
                package = await connection.fetchrow(q, coupon['coupongroup_id'], ts_package_id)
                log.info(" ## DB_CALL: Check if the coupon is applicable on the choosen package")
                if not package:
                    DS['error'] = "Coupon is not valid for this package"
                    return DS
                cart_value = package['pack_curr_price']
                #############################

    if coupon['coupon_type'] in [1, 5, 6, 7, 8, 9, 10, 11]:
        # Below used cart_value variable's value will depend on coupon type.
        # If coupon type is 1, it will be curr_price of the ts_package in the payment.
        # If coupon type is 5, it will be total cart value calculated above for all purchasables.
        # If coupon type is 6, we will calculate the discount with discount_percentage.
        if coupon['min_cart_value'] <= cart_value:
            DS['status'] = True
            if coupon['percent_discount'] == 100:
                # In case of 100 % discount, the discount will be the same as the cart value
                DS['discount'] = cart_value
            else:
                # Round is used to prevent any bad looking number with decimal
                # And it is needed to exptrapolate to a fixed selling price without decimal, when we are interested on a fixed final price
                DS['discount'] = round((cart_value * float(coupon['percent_discount'])) / 100)
            # If % discount exceeds the max, then overwrite with the coupon max applicable value
            # Also there are cases, when max_discount constraint is not applicable. In those cases its kept as 0
            if coupon['max_discount'] and DS['discount'] > coupon['max_discount']:
                DS['discount'] = coupon['max_discount']
        else:
            DS['error'] = "Minimum cart value must be %s" % coupon['min_cart_value']
    elif coupon['coupon_type'] == 2:
        if coupon['min_cart_value'] <= package['pack_curr_price']:
            DS['status'] = True
            DS['discount'] = coupon['max_discount']
        else:
            DS['error'] = "Minimum cart value must be %s" % coupon['min_cart_value']
    elif coupon['coupon_type'] in [3, 4, 6]:
        DS['status'] = True
        DS['discount'] = package['pack_curr_price']
    else:
        DS['error'] = "Invalid coupon type"

    if DS['status']:
        DS['id'] = coupon['id']
        DS['discount'] = float(DS['discount'])

    if is_mobile == 'ios':
        # If its the iOS device then we would need to round-off further as per Apple's tier.
        # Hence this delta amount would need to be sent so that the user can be informed for the same in UI.
        final_amount = cart_value - DS['discount']
        DS['ios_final_amount_delta'] =  getAppleTierClosestValue(final_amount, portal_active_currency_code) - final_amount

    return DS


class PackageActivationCodeAjax(BaseHandler):
    '''
    This class is to be exclusively used for activation code, and not for coupons.
    Hence it rejects any valid coupon that would be enetered.
    '''
    async def post(self):
        data = escape.json_decode(self.request.body)
        coupon_code = await self.sanitize_input(data.get("coupon", ""))

        if not coupon_code:
            return self.write_api_response("", False, "No coupon code entered")

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "SELECT * FROM eg_%s_coupons WHERE coupon_code=$1;" % self.eg_hosttable_prefix
                coupon = await connection.fetchrow(q, coupon_code)
                self.settings['log'].info(" ## DB_CALL: Get the coupon details for c_code: %s" % coupon_code)
                if coupon and self.current_user is not None and coupon['coupon_type'] == 4:
                    # Check if 'per_user_count' is within total activations made by the current user
                    q = "SELECT COUNT(1) FROM eg_%s_payment_transactions WHERE user_id=$1 AND coupon_id=$2;" % self.eg_hosttable_prefix
                    per_user_count = await connection.fetchval(q, self.current_user, coupon['id'])
                    self.settings['log'].info(" ## DB_CALL: Get the per user activation count for this coupon")

        '''
        Checks
            1. Check if coupon code is valid
            2. Only allow coupons which are direct activation codes for packages.
               Reject the ones that are of other type like fixed % discount. Thus as of now only Type 3 & 4 qualify.
            3. For a type 4 coupon check per user activation count
            4. Check if coupon has expired
            5. Check user independant 'activation_count' & 'total_issueable'
        '''
        # Check 1
        if not coupon:
            return self.write_api_response("", False, "Invalid activation code")

        # Check 2
        if coupon['coupon_type'] not in [3, 4]:
            return self.write_api_response("", False, "This is not an activation code. Its a coupon ! Use it while purchasing package.")

        # Check 3
        if coupon['coupon_type'] == 4:
            if self.current_user is None:
                return self.write_api_response("", False, "Please login to use this activation code")
            else:
                if per_user_count >= coupon['per_user_count']:
                    return self.write_api_response("", False, "You have already used this activation code")

        # Check 4
        if getCurrentTime() >= coupon['expiry_date']:
            return self.write_api_response("", False, "Activation code has expired")

        # Check 5
        if coupon['activation_count'] >= coupon['total_issueable']:
            return self.write_api_response("", False, "Activation code already used")

        json_url = '/static/json/coupon_menu/coupgrp_%s_%s.json' % (self.eg_hosttable_prefix, coupon['coupongroup_id'])
        return self.write_api_response(json_url)


# Ajax for updating amount after applying coupon on package
class CouponApplyAjax(BaseHandler):
    async def post(self, version):
        '''
        Version 1: This version of the API only sends testseries package details
        Version 2: In addition to testseries package, this version of the API also sends package details for Personal Interview and Books.
        So we handle checkCouponDiscount() according to version.
        '''
        if version == "1":
            data = escape.json_decode(self.request.body)
            pack_id = await self.sanitize_input(data["pack_id"])
            coupon_code = await self.sanitize_input(data["coupon"])
            user_id = int(data['user_id']) if data.get('user_id') else self.current_user
            
            response_ds = await checkCouponDiscount(self.settings['pool'], self.settings['log'], self.eg_hosttable_prefix, self.isMobile(), coupon_code, user_id, ts_package_id = int(pack_id))
            if response_ds['status']:
                resp = {'id': response_ds['id'], 'discount': response_ds['discount']}
                return self.write_api_response(resp)
            else:
                return self.write_api_response("", False, response_ds['error'])

        elif version == "2":
            data = escape.json_decode(self.request.body)
            ts_package_id = await self.sanitize_input(data["ts_package_id"])
            book_id = await self.sanitize_input(data["book_id"])
            pi_package_id = await self.sanitize_input(data["pi_package_id"])
            lcco_id = await self.sanitize_input(data["lcco_id"]) if data.get("lcco_id") else None
            vdco_id = await self.sanitize_input(data["vdco_id"]) if data.get("vdco_id") else None
            ebco_id = await self.sanitize_input(data["ebco_id"]) if data.get("ebco_id") else None
            coupon_code = await self.sanitize_input(data["coupon"])
            if ts_package_id:
                ts_package_id = int(ts_package_id)
            if book_id:
                book_id = int(book_id)
            if pi_package_id:
                pi_package_id = int(pi_package_id)
            if lcco_id:
                lcco_id = int(lcco_id)
            if vdco_id:
                vdco_id = int(vdco_id)
            if ebco_id:
                ebco_id = int(ebco_id)
            response_ds = await checkCouponDiscount(self.settings['pool'], self.settings['log'], self.eg_hosttable_prefix, self.isMobile(), coupon_code, self.current_user, ts_package_id = ts_package_id, book_id = book_id, pi_package_id = pi_package_id, lcco_id = lcco_id, vdco_id = vdco_id, ebco_id = ebco_id)
            if response_ds['status']:
                resp = {'id': response_ds['id'], 'discount': response_ds['discount']}
                if self.isMobile() == 'ios':
                    resp['ios_final_amount_delta'] = response_ds['ios_final_amount_delta']
                return self.write_api_response(resp)
            else:
                return self.write_api_response("", False, response_ds['error'])


class PaymentTransitionNologin(BaseHandler):
    '''
    This page is called after redirection from login page, which was itself redircted at,
    when user entered the coupon code, and selected package when not logged-in.
    In such cases 'coupon_code' and 'pack_id' are encoded in the url.
    '''
    @authenticated
    async def get(self):
        argument_data = await self.sanitize_input(self.get_argument("adat"))
        # Decode url encoding
        argument_data = urllib.parse.unquote(argument_data)
        # Decode b64 encoding
        argument_data = urlsafe_b64decode(argument_data.encode()).decode()
        # Render with data
        coupon_code, pack_id = argument_data.split('|||')
        data = {
            'coupon_code': coupon_code,
            'pack_id': pack_id,
            'gateway_type': 'razor' if self.settings['whitelabel_priviledge_client_id'] == self.eg_hosttable_prefix else 'payu'
        }
        self.render("payment_transition_nologin.html", url='/payment', data=data)


class OfflineModePrePayment(BaseHandler):
    @authenticated
    async def post(self):
        # Aggregate data
        payment_req = escape.json_decode(self.request.body)
        pack_id = payment_req['pack_id']
        coupon_code = payment_req['coupon_code']
        cod_data = payment_req['cod_data']
        pay_type = payment_req['pay_type']

        # Verify pay_type (Current plan is to allow for COD & PayTM Wallet)
        if pay_type not in ['COD']:
            return self.write_api_response("", False, "Invalid payment type")

        # Verify PIN & Number
        if str(cod_data['pincode']).isdigit() and str(cod_data['phone']).isdigit():
            pincode = cod_data['pincode']
            phone = cod_data['phone']
        else:
            return self.write_api_response("", False, "Invalid input details")

        # Validate coupon & discout if applicable
        pack_id = int(pack_id)
        coupon_id, coupon_discount = None, 0
        if coupon_code:
            DS = await checkCouponDiscount(self.settings['pool'], self.settings['log'], self.eg_hosttable_prefix, self.isMobile(), coupon_code, self.current_user, ts_package_id = pack_id)
            if DS['status']:
                coupon_id = DS['id']
                coupon_discount = DS['discount']

        # Get package details
        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = '''
                    SELECT EP.ID, EPWL.pack_name, EPWL.pack_curr_price
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    WHERE EP.ID=$1;
                    ''' % self.eg_hosttable_prefix
                package = await connection.fetchrow(q, pack_id)
                self.settings['log'].info(" ## DB_CALL: Getting Pakage information for %s." % pack_id)

        # Initiate transaction
        if package:
            final_amount = max(0, float(package['pack_curr_price']) - coupon_discount)          # Calculate final amount if discount was applied
            if final_amount < 499:
                return self.write_api_response("", False, "Invalid payment type")
            txnid = 'COD_%s_%s' % ((uuid4().hex)[:7].upper(), str(random.randint(0,10000)))     # Local reference order id generated from random token
            if final_amount >= 99:
                full_address = {
                    'name' : await self.sanitize_input(cod_data['name']),
                    'email' : await self.sanitize_input(cod_data['email']),
                    'address': await self.sanitize_input(cod_data['address']),
                    'city' : await self.sanitize_input(cod_data['city']),
                    'pincode' : pincode,
                    'state' : await self.sanitize_input(cod_data['state']),
                    'phone' : phone
                }
                '''
                Status Type
                    0 - Pending
                    1 - Dispatched
                    2 - Confirmed
                    3 - Canceled
                '''
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_%s_offline_payment_session
                                (user_id, coupon_id, package_id, txnid, amount, status, pay_type, full_address)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
                            ''' % self.eg_hosttable_prefix
                        await connection.execute(q, self.current_user, coupon_id, package['id'], txnid, final_amount, 0, pay_type, escape.json_encode(full_address))
                self.write_api_response({'txnid': txnid})
            else:
                self.write_api_response("", False, "Minimum amount should be 99")
        else:
            self.write_api_response("", False, "Invalid package choosen")


class PaymentHandler(BaseHandler):
    async def get(self):
        '''
        When user is not-logged in, and successfully verifies the coupon for package purchase.
        The submitted data gets encoded in url, and set for redirection on login page, which will later get redircetd to PaymentTransitionNologin
        '''
        if self.current_user is None:
            coupon_code = self.get_argument("coupon_code", None)
            package_id = self.get_argument("pack_id", None)
            if not coupon_code or not package_id:
                return self.write_api_response("", False, "No coupon code or package id provided")
            coupon_code = await self.sanitize_input(coupon_code)
            pack_id = await self.sanitize_input(package_id)
            argument_data = "%s|||%s" % (coupon_code, pack_id)
            # b64 encode
            argument_data = urlsafe_b64encode(argument_data.encode()).decode()
            # url encode
            next_argument = urllib.parse.quote_plus("/payment_transition_nologin?adat=%s" % argument_data)
            # create redirect
            return self.redirect("/signup?next=%s" % next_argument)
        else:
            return self.write_api_response("", False, "Invalid Flow")

    @authenticated
    async def post(self):
        '''
        For a successfull pre-payment requests  below keys in JSON are mandatory
            > pack_id               : This is analogous to the product code
            > gateway_type          : The payment gateway to prefer
            > coupon_code           : This is either empty "", or contains the code used along with the purchase

        Compliances for payment gateway handler:
            1. They should either "render" or "write_api_response" in their lifetime.
               It will not be done by class "PaymentHandler"
            2. They should return "gateway_txnid" which is their refernce for the current order.
               Its exact counterpart on our server is "txnid" which is our reference for the current order.
            3. In case of any error when no "gateway_txnid" is obtained, None should be returned.
        Note: In the post payment stage, "gateway_txnid" will be used for completing the current order.
        '''
        # PayTM requires some data and their Checksum to start payment and those data should be forwored through a form in the front end or it will give Checksum error.
        # So we are using this type of versing to prevent PayTM Checksum error in old android apps.
        paytm_version = self.get_argument('version', None)
        # Aggregate data
        payment_req = escape.json_decode(self.request.body)
        gateway_type = payment_req['gateway_type']
        coupon_code = payment_req.get('coupon_code')
        allot_package_user_id = payment_req.get('allot_package_user_id')
        ref_user_id = None
        is_payment_initiated_by_apple_team = payment_req.get('is_payment_initiated_by_apple_team', None)
        ##############################################################
        # Additional fields sent to fulfill new_multi_type_bundle orders
        ts_package_id = payment_req.get('pack_id')                          # Testseries package id
        pi_package_id = payment_req.get('pi_package_id')                    # Personal Interview package id
        book_id = payment_req.get('book_id')                                # Book id
        vdco_id = payment_req.get('vdco_id')                                # Video course id
        ebco_id = payment_req.get('ebco_id')                                # Ebook course id
        lcco_id = payment_req.get('lcco_id')                                # Live Class course id
        erpsf_id = payment_req.get('erpsf_id')                              # ERP School fees id
        shipping_details = payment_req.get('shipping_details')
        billing_detatils = payment_req.get('billing_details')
        ##############################################################

        # 'extra_order_data' will be None, if only Testseries package is purchased. In other cases it will become 'dict'
        # Its DS is extensively documented in createTables.py in table "eg_payment_transactions"
        extra_order_data = None
        if pi_package_id is not None or book_id is not None or vdco_id is not None or ebco_id is not None or lcco_id is not None or erpsf_id is not None:
            extra_order_data = dict()

        if shipping_details is not None:
            if extra_order_data is None:
                return self.write_api_response("", False, "Shipping details passed but required package id not passed")
            extra_order_data["shipping_info"] = shipping_details

            if shipping_details.get('save_address'):
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_value
                        FROM eg_%s_usermeta
                        WHERE meta_key = $1 AND user_id = $2;
                        ''' % self.eg_hosttable_prefix
                    shipping_details = await connection.fetchval(q, 'shipping_details', self.current_user)
                
                same_address = False
                shipping_address = ''
                del extra_order_data["shipping_info"]['save_address']
                if shipping_details:
                    shipping_details_json = escape.json_decode(shipping_details)
                    for detail in shipping_details_json:
                        if detail['pincode'] == extra_order_data["shipping_info"]['pincode'] and detail['address'] == extra_order_data["shipping_info"]['address']:
                            same_address = True
                            break
                    if not same_address:
                        shipping_details_json.insert(0, extra_order_data["shipping_info"])
                        shipping_address = shipping_details_json
                else:
                    shipping_address = [extra_order_data["shipping_info"]]
                
                if not same_address and shipping_address:
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            if shipping_details:
                                q = '''
                                    UPDATE eg_%s_usermeta
                                    SET meta_value = $1
                                    WHERE user_id = $2 AND meta_key = $3;
                                    ''' % self.eg_hosttable_prefix
                                await connection.execute(q, escape.json_encode(shipping_address), self.current_user, 'shipping_details')
                            else:
                                q = '''
                                    INSERT INTO eg_%s_usermeta(user_id, meta_key, meta_value)
                                    VALUES ($1, $2, $3)
                                    ''' % self.eg_hosttable_prefix
                                await connection.execute(q, self.current_user, 'shipping_details', escape.json_encode(shipping_address))

        # Verify gateway_type: ['payu', 'razor', 'paytm', 'mobik', 'paypl', 'googl', 'apple', 'edwar']
        # There is one more possible value of this 'COD'
        # That has a separate pre payment class "OfflineModePrePayment" (as its flow didn't fit directly) instead of functions like "payUmoneyPrePayment" as called here.
        if gateway_type not in ['payu', 'razor', 'paytm', 'mobik', 'paypl', 'googl', 'apple', 'edwar', 'stripe', 'phonepe']:
            return self.write_api_response("", False, "Invalid payment gateway")

        if allot_package_user_id:
            ref_user_id = self.current_user
        else:
            allot_package_user_id = self.current_user

        # Type conversion for sanity
        if ts_package_id is not None:
            # TODO: Remove the below integer conversion, after maiing sure that all devices send it as integer only. Its remnant from an old code.
            ts_package_id = int(ts_package_id)
        if pi_package_id is not None:
            # TODO: Remove the below integer conversion, after maiing sure that all devices send it as integer only. Its remnant from an old code.
            pi_package_id = int(pi_package_id)
        if book_id is not None:
            # TODO: Remove the below integer conversion, after maiing sure that all devices send it as integer only. Its remnant from an old code.
            book_id = int(book_id)
        if vdco_id is not None:
            # TODO: Remove the below integer conversion, after maiing sure that all devices send it as integer only. Its remnant from an old code.
            vdco_id = int(vdco_id)
        if ebco_id is not None:
            # TODO: Remove the below integer conversion, after maiing sure that all devices send it as integer only. Its remnant from an old code.
            ebco_id = int(ebco_id)
        if lcco_id is not None:
            # TODO: Remove the below integer conversion, after maiking sure that all devices send it as integer only. Its remnant from an old code.
            lcco_id = int(lcco_id)
        if erpsf_id is not None:
            # TODO: Remove the below integer conversion, after maiking sure that all devices send it as integer only. Its remnant from an old code.
            erpsf_id = int(erpsf_id)

        # Below variables are defined here so that they have a default value, and optionally they can get updated based on intermediate logic
        coupon_id, coupon_discount = None, 0
        allow_runtime_revenue_sharing, affiliate_client_revenue_relationship = False, None
        amount_ts_package, amount_pi_package, amount_book, amount_vdco, amount_ebco, amount_lcco, amount_erpsf = 0, 0, 0, 0, 0, 0, 0
        # "final_package_name_parts" array is used to dynamically create the package name that will be sent to the payment gateways to help people understand what was being purchased.
        final_package_name_parts = []

        # Validate coupon & discount if applicable (Currently coupons are only applicable on Testseries package)
        if coupon_code:
            DS = await checkCouponDiscount(self.settings['pool'], self.settings['log'], self.eg_hosttable_prefix, self.isMobile(), coupon_code, allot_package_user_id, ts_package_id = ts_package_id, book_id = book_id, pi_package_id = pi_package_id, lcco_id = lcco_id, vdco_id = vdco_id, ebco_id = ebco_id)
            if DS['status']:
                coupon_id = DS['id']
                coupon_discount = DS['discount']

        # Get user, Testseries, PI, and Book package details and check if runtime payment settlement is needed.
        # Currently runtime payment settlement is only calculated from Testseries and Video courses as the revenue relationship discussed with WL Clients is limited to that.
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT * FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
            user = await connection.fetchrow(q, allot_package_user_id)
            self.settings['log'].info(" ## DB_CALL: Getting user information for id %s." % allot_package_user_id)

            # Testseries package details
            if ts_package_id is not None:
                q = '''
                    SELECT EP.ID, EPWL.pack_name, EPWL.pack_curr_price, EP.pack_type, EP.validity::INTEGER
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    WHERE EP.ID=$1;
                    ''' % self.eg_hosttable_prefix
                db_result_ts_package = await connection.fetchrow(q, ts_package_id)
                self.settings['log'].info(" ## DB_CALL: Getting Pakage information for %s." % ts_package_id)
                if db_result_ts_package:
                    amount_ts_package = float(db_result_ts_package['pack_curr_price'])
                    final_package_name_parts.append(db_result_ts_package['pack_name'])

            # PI package details
            if pi_package_id is not None:
                q = '''
                    SELECT curr_price
                    FROM eg_personal_interview_packages
                    WHERE ID=$1;
                    '''
                db_result_pi_package = await connection.fetchrow(q, pi_package_id)
                if db_result_pi_package:
                    amount_pi_package = float(db_result_pi_package['curr_price'])
                    final_package_name_parts.append("Mock Interview Pack")

            # Book package details
            if book_id is not None:
                q = '''
                    SELECT book_title, curr_price
                    FROM eg_book_details
                    WHERE ID=$1;
                    '''
                db_result_book = await connection.fetchrow(q, book_id)
                if db_result_book:
                    amount_book = float(db_result_book['curr_price'])
                    final_package_name_parts.append(db_result_book['book_title'] + " Book")

            # Video course package details
            if vdco_id is not None:
                q = '''
                    SELECT course_name, curr_price::FLOAT
                    FROM eg_video_courses
                    WHERE ID = $1;
                    '''
                db_result_vdco = await connection.fetchrow(q, vdco_id)
                if db_result_vdco:
                    amount_vdco = db_result_vdco['curr_price']
                    final_package_name_parts.append(db_result_vdco['course_name'] + " Video Course")

            # Video course package details
            if ebco_id is not None:
                q = '''
                    SELECT course_name, curr_price::FLOAT
                    FROM eg_ebook_courses
                    WHERE ID = $1;
                    '''
                db_result_ebco = await connection.fetchrow(q, ebco_id)
                if db_result_ebco:
                    amount_ebco = db_result_ebco['curr_price']
                    final_package_name_parts.append(db_result_ebco['course_name'] + " Ebook Course")

            # Live Class course package details
            if lcco_id is not None:
                q = '''
                    SELECT course_name, curr_price::FLOAT
                    FROM eg_live_class_courses
                    WHERE ID = $1 AND origin_wl_id = $2;
                    '''
                db_result_lcco = await connection.fetchrow(q, lcco_id, self.eg_hosttable_prefix)
                if db_result_lcco:
                    amount_lcco = db_result_lcco['curr_price']
                    final_package_name_parts.append(db_result_lcco['course_name'] + " Live Class Course")

            # School fees package details
            if erpsf_id is not None:
                # As this feature is based on the optional column architecture, we need to validate whether the column was created before carrying out the transaction.
                q = '''
                    SELECT COUNT(1) 
                    FROM information_schema.columns 
                    WHERE table_name='eg_%s_payment_temp_session' and column_name='erpsf_id';
                    ''' % self.eg_hosttable_prefix
                column_exists = await connection.fetchval(q)
                if column_exists:
                    q = '''
                        SELECT fees_name, curr_price::FLOAT
                        FROM eg_school_fees
                        WHERE ID = $1 AND origin_wl_id = $2;
                        '''
                    db_result_school_fees = await connection.fetchrow(q, erpsf_id, self.eg_hosttable_prefix)
                    if db_result_school_fees:
                        amount_erpsf = db_result_school_fees['curr_price']
                        final_package_name_parts.append(db_result_school_fees['fees_name'] + " School Fee")
                    else:
                        return self.write_api_response("", False, "Invalid school fee id.")
                else:
                    return self.write_api_response("", False, "One of the provided product's column doesn't exist in table. Contact admin to enable it.")

            # Revenue relationship details (As mentioned its only calculated when we have Testseries and Video course)
            if vdco_id is not None or ts_package_id is not None or ebco_id is not None or lcco_id is not None or erpsf_id is not None:
                q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]) ;"
                db_result_allow_runtime_revenue_sharing = await connection.fetch(q, self.eg_hosttable_prefix, ['ft_allow_runtime_revenue_sharing', 'ft_allow_international_currency'])
                revenue_sharing_data = {row['meta_key'] : row['meta_value'] for row in db_result_allow_runtime_revenue_sharing}
                if 'ft_allow_runtime_revenue_sharing' in revenue_sharing_data:
                    q = '''
                        SELECT ID, revenue_relationship_model_code, revenue_relationship_breakdown, account_id
                        FROM eg_affiliate_client_revenue_relationship
                        WHERE origin_wl_id=$1 AND currently_active=true;
                        '''
                    affiliate_client_revenue_relationship = await connection.fetchrow(q, self.eg_hosttable_prefix)

            # Get the active currency of portal as its needed to properly pick the price tier from function "getAppleTierClosestValue"
            if self.isMobile() == 'ios':
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
                portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)

        # If the device is iOS, we need to change the package price to one of the available iOS price tiers
        if self.isMobile() == 'ios':
            # The reason we went with the design to apply slab matching at an individual product level and not just on the final amount is to optimize for cases when the user purchase happens with only 1 product in the cart, in which case user will pay without realizing final price is getting changed.
            # This case was choosen for optimization, because it accounts for more than 80% of all transactions on portal.
            amount_ts_package = getAppleTierClosestValue(amount_ts_package, portal_active_currency_code)
            amount_pi_package = getAppleTierClosestValue(amount_pi_package, portal_active_currency_code)
            amount_book       = getAppleTierClosestValue(amount_book, portal_active_currency_code)
            amount_vdco       = getAppleTierClosestValue(amount_vdco, portal_active_currency_code)
            amount_ebco       = getAppleTierClosestValue(amount_ebco, portal_active_currency_code)
            amount_lcco       = getAppleTierClosestValue(amount_lcco, portal_active_currency_code)
            amount_erpsf      = getAppleTierClosestValue(amount_erpsf, portal_active_currency_code)

        # Calculate final amount
        final_amount = max(0, amount_ts_package + amount_pi_package + amount_book + amount_vdco + amount_ebco + amount_lcco + amount_erpsf)
        final_amount -= coupon_discount
        final_package_name = ' + '.join(final_package_name_parts)

        # Final amount also need Apple's price slab matching for iOS devices.
        # This case will be relevant when user choose multiple products in cart or when discount gets applied.
        if self.isMobile() == 'ios':
            final_amount = getAppleTierClosestValue(final_amount, portal_active_currency_code)

        # Update 'extra_order_data' with current pricing information of the packages when necessary
        if extra_order_data is not None:
            # When only Testseries package is purchased 'extra_order_data' remains None, and hence control wouldn't come here.
            # This design decision is documented in createTables.py in table "eg_payment_transactions"
            extra_order_data['packages_price'] = dict()
            if ts_package_id is not None:
                extra_order_data['packages_price']['ts'] = amount_ts_package
            if pi_package_id is not None:
                extra_order_data['packages_price']['pi'] = amount_pi_package
            if book_id is not None:
                extra_order_data['packages_price']['book'] = amount_book
            if vdco_id is not None:
                extra_order_data['packages_price']['vdco'] = amount_vdco
            if ebco_id is not None:
                extra_order_data['packages_price']['ebco'] = amount_ebco
            if lcco_id is not None:
                extra_order_data['packages_price']['lcco'] = amount_lcco
            if erpsf_id is not None:
                extra_order_data['packages_price']['erpsf'] = amount_erpsf
                extra_order_data['packages_price']['erp_pack_name'] = db_result_school_fees['fees_name']

        ###########################################################################################################
        # Max 16 chars allowed. This is in accordance to code senf in mail in short_code_getter.py
        # Apply these conditions before calculating the client revenue. If is_payment_initiated_by_apple_team is true, the client revenue will automatically be set to zero.
        brand_prefix = 'EG'
        if self.eg_hosttable_meta['name_brand'] and self.eg_hosttable_prefix != int(getenv('WHITELABEL_PRIVILEDGE_CLIENT_ID')):
           brand_prefix = self.eg_hosttable_meta['name_brand'][0:2].upper()
        txnid = '%s_%s%s' % (brand_prefix.replace(" ", ""), uuid4().hex[:9], str(random.randint(0,1000)))                  # Local reference order id generated from random token
        gateway_txnid = None
        # Set amount as Zero in case of payment initiated by apple review team to authorize demo transactions
        if is_payment_initiated_by_apple_team is not None:
            ip = getIPAddress(self.request.headers)
            ios_version_code = payment_req['ios_version_code']
            async with self.settings['pool'].acquire() as connection:
                is_apple, error_message = await isIpAddressOfApple(self, connection, ip, ios_version_code)
            if is_apple:
                gateway_txnid, msg = await appleInAppPrePayment(self, txnid, final_amount, True)
                final_amount = 0

        '''
        Calculate Revenue Share for the Client
        --------------------------------------
        If gateway type is razorpay and payment split feature is enabled then we calculate the revenue share for client
        The variable "affiliate_client_revenue_relationship" is only updated when the "allow_runtime_revenue_sharing" feature is enabled.
        This kind of design makes sure that even when features is enabled by mistake, but the settlement relationship is not set, this process won't get started.

        "account_route_ds" consists of 2 keys:
            • account_id
                Razorpay/Stripe reference ID of the client's registered bank account
            • client_revenue
                The revenue share of the client
        '''
        account_route_ds = None
        if (gateway_type == 'razor' or gateway_type == 'stripe' or gateway_type == 'apple') and affiliate_client_revenue_relationship is not None:
            # Currently runtime payment settlement should only be calculated when Testseries package or video courses are getting purchased, as the revenue relationship discussed with WL Clients is limited to that.
            # Therefore we are doing an extra check that the "final_amount" does not include any other package amount than Testseries
            if pi_package_id is not None or book_id is not None:
                return self.write_api_response("", False, "Runtime settlement not allowed when packages include PI, Books and Video Courses")

            client_revenue, revenue_relationship_breakdown = 0, escape.json_decode(affiliate_client_revenue_relationship['revenue_relationship_breakdown'])
            if gateway_type == 'razor':
                payment_gateway_charge = 0.02 * final_amount            # 2% payment gateway charge
            if gateway_type == 'stripe':
                # if INR : gateway_charge = amount * 0.03 + amount * 0.03 * 0.18 = amount * 0.03 (1 + 0.18) = amount * 0.03 * 1.18 = amount * 0.0354
                # if Non-INR : gateway_charge = amount * 0.043 + amount * 0.043 * 0.18 = amount * 0.043 (1 + 0.18) = amount * 0.043 * 1.18 = amount * 0.05074
                payment_gateway_charge = 0.05074 * final_amount if 'ft_allow_international_currency' in revenue_sharing_data else 0.0354 * final_amount
            if gateway_type == 'apple':
                payment_gateway_charge = float(os.getenv('APPLE_GATEWAY_CHARGE_PERCENTAGE')) * final_amount            # 30% payment gateway charge

            if affiliate_client_revenue_relationship['revenue_relationship_model_code'] == 1:
                overall_transaction_base_price = 0
                # Base Price Model
                if ts_package_id:
                    ts_package_type, ts_package_validity = db_result_ts_package['pack_type'], str(db_result_ts_package['validity'])
                    if ts_package_validity not in revenue_relationship_breakdown.get(ts_package_type, dict()):
                        return self.write_api_response("", False, "Package settlement not mentioned in revenue relationship. Cannot proceed.")
                    overall_transaction_base_price += revenue_relationship_breakdown[ts_package_type][ts_package_validity]
                if vdco_id:
                    if os.getenv('VIDEO_COURE_DEFAULT_VALIDITY') not in revenue_relationship_breakdown.get(os.getenv('VIDEO_COURSE_PACK_TYPE'), dict()):
                        return self.write_api_response("", False, "Video course settlement not mentioned in revenue relationship. Cannot proceed.")
                    overall_transaction_base_price += revenue_relationship_breakdown[os.getenv('VIDEO_COURSE_PACK_TYPE')][os.getenv('VIDEO_COURE_DEFAULT_VALIDITY')]
                if ebco_id:
                    if os.getenv('EBOOK_COURSE_DEFAULT_VALIDITY') not in revenue_relationship_breakdown.get(os.getenv('EBOOK_COURSE_PACK_TYPE'), dict()):
                        return self.write_api_response("", False, "Ebook course settlement not mentioned in revenue relationship. Cannot proceed.")
                    overall_transaction_base_price += revenue_relationship_breakdown[os.getenv('EBOOK_COURSE_PACK_TYPE')][os.getenv('EBOOK_COURSE_DEFAULT_VALIDITY')]
                if lcco_id:
                    if os.getenv('LIVE_CLASS_COURSE_DEFAULT_VALIDITY') not in revenue_relationship_breakdown.get(os.getenv('LIVE_CLASS_COURSE_PACK_TYPE'), dict()):
                        return self.write_api_response("", False, "Live class course settlement not mentioned in revenue relationship. Cannot proceed.")
                    overall_transaction_base_price += revenue_relationship_breakdown[os.getenv('LIVE_CLASS_COURSE_PACK_TYPE')][os.getenv('LIVE_CLASS_COURSE_DEFAULT_VALIDITY')]
                if erpsf_id:
                    if os.getenv('ERP_SCHOOL_FEES_DEFAULT_VALIDITY') not in revenue_relationship_breakdown.get(os.getenv('ERP_SCHOOL_FEES_PACK_TYPE'), dict()):
                        return self.write_api_response("", False, "School fees settlement not mentioned in revenue relationship. Cannot proceed.")
                    overall_transaction_base_price += revenue_relationship_breakdown[os.getenv('ERP_SCHOOL_FEES_PACK_TYPE')][os.getenv('ERP_SCHOOL_FEES_DEFAULT_VALIDITY')]
                client_revenue = max(0, final_amount - payment_gateway_charge - overall_transaction_base_price)
            elif affiliate_client_revenue_relationship['revenue_relationship_model_code'] == 2:
                # % Sharing Model
                client_revenue = (final_amount - payment_gateway_charge) * revenue_relationship_breakdown * 0.01

            if client_revenue:
                account_route_ds = {
                    'account_id': affiliate_client_revenue_relationship['account_id'],
                    'client_revenue': client_revenue
                }
        ###########################################################################################################

        if final_amount > 0:
            # Use payment gateway for non-zero amounts
            if gateway_type == 'payu':
                gateway_txnid, msg = await payUmoneyPrePayment(self, txnid, final_package_name, final_amount, user)
            elif gateway_type == 'stripe':
                gateway_txnid, msg = await stripePrePayment(self, txnid, final_package_name, final_amount, user, billing_detatils, account_route_ds)
            elif gateway_type == 'razor':
                gateway_txnid, msg = await razorPayPrePayment(self, txnid, final_package_name, final_amount, user, account_route_ds)
            elif gateway_type == 'paytm':
                gateway_txnid, msg = await payTmPrePayment(self, txnid, final_package_name, final_amount, user, paytm_version, payment_req)
            elif gateway_type == 'mobik':
                gateway_txnid, msg = await mobikwikPrePayment(self, txnid, final_package_name, final_amount, user)
            elif gateway_type == 'paypl':
                gateway_txnid, msg = await payPalPrePayment(self, txnid, final_package_name, final_amount, user)
            elif gateway_type == 'phonepe':
                gateway_txnid, msg = await phonePePrePayment(self, txnid, final_package_name, final_amount, user)
            elif gateway_type == 'edwar':
                gateway_txnid, msg = await edwaarPrePayment(self, txnid, final_package_name, final_amount, user)
                if not gateway_txnid:
                    return
            elif gateway_type == 'googl':
                if ts_package_id is not None:
                    # Currently in google playstore, only testseries products are listed.
                    # No gateway txn_id is received on payment initiation in googleInApp Purchases hence using txn_id same as of gateway_txnid
                    gateway_txnid, msg = await payGoogleInAppPrePayment(self, txnid, ts_package_id)
            elif gateway_type == 'apple':
                gateway_txnid, msg = await appleInAppPrePayment(self, txnid, final_amount)
            if not gateway_txnid:
                return self.write_api_response("", False, msg)
        else:
            if not is_payment_initiated_by_apple_team:
                # Payment gateways can be bypassed for zero amounts
                gateway_txnid, msg = await zeroAmountPrePayment(self, txnid, final_amount)
                gateway_type = '-'               # Over-writing gateway info for correctness (!! important !!)

        '''
        Update following tables for transaction verification in post-payment-gateway phase:
            1. "eg_payment_temp_session"
                For transaction verification and activation of required packages by requests from our "web or android clients" / "webhook"

            2. "eg_payment_webhook_temp_session"
                Will be used by webhook to obtain the "origin_wl_id" of the client using the "gateway_txnid"
                Update this only for non-zero payment gateways as no webhook will be called for zero amount payments.
        '''
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT meta_value
                FROM eg_whitelabel_client_features
                WHERE client_id = $1 AND meta_key = $2;
                '''
            custom_razorpay = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_custom_razorpay')
            async with connection.transaction():
                # Get device headers
                xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                if extra_order_data is not None:
                    # When not "None" we JSON stringify data so that it can be saved in DB column as TEXT
                    extra_order_data = escape.json_encode(extra_order_data)

                # Get earning values if applicable
                client_earning_relationship_id = None
                # Consider client_earning as a final_amount if custom_razorpay enabled for the client
                client_earning = final_amount if custom_razorpay else None
                if account_route_ds is not None:
                    client_earning = account_route_ds['client_revenue']
                    client_earning_relationship_id = affiliate_client_revenue_relationship['id']

                # Update details in "eg_payment_temp_session"
                q = '''
                    INSERT INTO eg_%s_payment_temp_session
                        (txnid, gateway_txnid, amount, client_earning, client_earning_relationship_id, gateway_type, user_id, coupon_id, package_id, pi_package_id, book_id, video_course_id, ebook_course_id, live_class_course_id, extra_order_data, xda_device_id, android_app_package_version_id, ref_user_id)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
                    RETURNING ID;
                    ''' % self.eg_hosttable_prefix
                payment_temp_session_id = await connection.fetchval(q, txnid, gateway_txnid, final_amount, client_earning, client_earning_relationship_id, gateway_type, allot_package_user_id, coupon_id, ts_package_id, pi_package_id, book_id, vdco_id, ebco_id, lcco_id, extra_order_data, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'], ref_user_id)
                if erpsf_id:
                    q = "UPDATE eg_%s_payment_temp_session SET erpsf_id = $1 WHERE ID = $2;" % self.eg_hosttable_prefix
                    await connection.execute(q, erpsf_id, payment_temp_session_id)

                if gateway_type != '-':
                    # Update "eg_payment_webhook_temp_session" only for non-zero payment gateways, i.e. : gateways that are not '-'
                    q = "INSERT INTO eg_payment_webhook_temp_session(origin_wl_id, gateway_txnid) VALUES($1, $2);"
                    await connection.execute(q, self.eg_hosttable_prefix, gateway_txnid)


async def zeroAmountPrePayment(self, txnid, final_amount):
    data = dict()
    data['txnid'] = txnid
    data['amount'] = final_amount
    # Below URL structire makes local testing easy, otherwise it will render with "eg_hosttable_meta['fqdn']"
    data['surl'] = '/payment/gateways/zero_amount_bypass'
    self.write_api_response(data)
    return txnid, '' # Blank message is returned to follow the convention which is followed in other payment functions for returnig error message with "None" if there is any error.


async def payUmoneyPrePayment(self, txnid, final_package_name, final_amount, user):
    '''
    Compliances for payment gateway handler:
        1. They should either "render" or "write_api_response" in their lifetime.
            It will not be done by class "PaymentHandler"
        2. They should return "gateway_txnid" which is their refernce for the current order.
            Its exact counterpart on our server is "txnid" which is our reference for the current order.
        3. In case of any error when no "gateway_txnid" is obtained, None should be returned.

    Note: In the post payment stage, "gateway_txnid" will be used for completing the current order.
    '''
    data = dict()
    data['txnid'] = txnid
    if self.eg_hosttable_meta['payu_exclusive']:
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
            db_result_meta_values = await connection.fetch(q, ['payu_merchant_key', 'payu_salt'], self.eg_hosttable_prefix)
            for row in db_result_meta_values:
                if row['meta_key'] == 'payu_merchant_key':
                    data['key'] = row['meta_value']
                elif row['meta_key'] == 'payu_salt':
                    payu_salt = row['meta_value']
    else:
        # If not exclusive then use the one defined in .env
        data['key'] = os.getenv('PAYU_MERCHANT_KEY')
        payu_salt = os.getenv('PAYU_SALT')
    # When the payment getting failed then this url will help to redirect to the payment page again.
    header_referrer = self.request.headers.get("Referer")
    if header_referrer == 'android_webview':
        data['surl'] = self.eg_hosttable_meta['fqdn'] + "/api/v1/android/generic_handler?eg_status=1&payu=1"
        data['furl'] = self.eg_hosttable_meta['fqdn'] + "/api/v1/android/generic_handler?eg_status=0&payu=1"
    else:
        furl_digest = urlsafe_b64encode(header_referrer.encode()).decode()
        data['surl'] = self.eg_hosttable_meta['fqdn'] + '/payment/gateways/payu'
        data['furl'] = self.eg_hosttable_meta['fqdn'] + '/payment/failure?digest=%s' % furl_digest
    data['service_provider'] = os.getenv('PAYU_SERVICE_PROVIDER')
    data['productinfo'] = final_package_name
    data['firstname'] = user['user_name']
    data['email'] = user['user_email']
    data['phone'] = user['user_phone']
    # Amount should be sent in string, to prevent checksum failed exception by PayU, as Javascript or other libraries tend to remove the fractional part if amount was integer
    data['amount'] = str(final_amount)
    hash_string = "%s|%s|%s|%s|%s|%s|||||||||||%s" % (data['key'], data['txnid'], data['amount'], data['productinfo'], data['firstname'], data['email'], payu_salt)
    sha = await IOLoop.current().run_in_executor(None, sha512, hash_string.encode('utf-8'))
    data['hash'] = sha.hexdigest().lower()
    data['PAYU_GATEWAY_URL'] = os.getenv('PAYU_GATEWAY_URL')
    self.write_api_response(data)

    # TODO: This has to be updated with a secure gateway transaction ID obtained from Gateway
    return txnid, '' # Blank message is returned to follow the convention which is followed in other payment functions for returnig error message with "None" if there is any error.



async def stripePrePayment(self, txnid, final_package_name, final_amount, user, billing_detatils, stripe_route_ds):
    transfer_data = dict()
    # Get payment gateway info
    async with self.settings['pool'].acquire() as connection:
        q = '''
            SELECT meta_value
            FROM eg_whitelabel_client_features
            WHERE meta_key = $1 AND client_id = $2;
            '''
        currency_id = await connection.fetchval(q, 'ft_allow_international_currency', self.eg_hosttable_prefix)
        if currency_id:
            currency_supported = await getCurrencyDetailsByCurrencyId(connection, currency_id)
            currency_code = currency_supported['code']
        else:
            currency_code = 'INR'
        q = '''
            SELECT meta_value
            FROM eg_general_configurations_data
            WHERE meta_key = $1;
            '''
        default_credentials = await connection.fetchval(q, 'edugorilla_stripe_credentials')
        if default_credentials is not None:
            default_credentials_json = escape.json_decode(default_credentials)
            api_key, publishable_key = default_credentials_json['stripe_secret_key'], default_credentials_json['stripe_publishable_key']
        else:
            return None, "Credentials not found!!!"

    if stripe_route_ds:
        transfer_data = {
            'transfer_data[destination]' : stripe_route_ds['account_id'],
            'transfer_data[amount]' : int(round(stripe_route_ds['client_revenue'], 2) * 100),
        }

    headers = {
        'Authorization': 'Basic %s' % b64encode(bytes(api_key, 'utf-8')).decode(),
        'Content-Type': 'application/x-www-form-urlencoded'
    }
    payload = {
        'amount' : int(final_amount) * 100,
        'currency' : currency_code,
        'automatic_payment_methods[enabled]' : True,
        "shipping[name]":billing_detatils.get('name'),
        "shipping[address][line1]":billing_detatils.get('address'),
        "shipping[address][city]":billing_detatils.get('city'),
        "shipping[address][state]":billing_detatils.get('state'),
        "shipping[address][postal_code]":billing_detatils.get('pincode'),
        "shipping[address][country]":billing_detatils.get('country'),
        'description': final_package_name,
        **transfer_data
    }
    async with aiohttp.ClientSession() as session:
        res = await session.post(os.getenv('STRIPE_PAYMENT_INTENT_URL'), data=payload, headers=headers)
        if res:
            payintent = await res.json()
            if 'error' in payintent:
                return None, payintent['error']['message']
            else:
                response_ds = {
                    'payment_intent_id': payintent['id'],
                    'client_secret': payintent['client_secret'],
                    'publishable_key': publishable_key
                }
                self.write_api_response(response_ds)
                return payintent['id'], ''


def replaceSpecialCharacters(text):
    """
    Identify and replace all special characters with blank spaces.
    
    Args:
        text (str): Input string containing special characters
        
    Returns:
        str: String with special characters replaced by spaces
    """
    # handle None case if any
    if not text:
        return ""
    # Replace non-alphanumeric characters (excluding spaces) with spaces
    cleaned_text = re.sub(r'[^a-zA-Z0-9\s]', ' ', text)
    return cleaned_text


async def razorPayPrePayment(self, txnid, final_package_name, final_amount, user, razor_pay_route_ds):
    '''
    Compliances for payment gateway handler:
        1. They should either "render" or "write_api_response" in their lifetime.
            It will not be done by class "PaymentHandler"
        2. They should return "gateway_txnid" which is their refernce for the current order.
            Its exact counterpart on our server is "txnid" which is our reference for the current order.
        3. In case of any error when no "gateway_txnid" is obtained, None should be returned.

    "razor_pay_route_ds" holds the revenue sharing data for the client. When its applicable for a client it's value is "None".
    Otherwise its DS consists of 2 keys:
        • account_id
            Razorpay reference ID of the client's registered bank account
        • client_revenue
            The revenue share of the client

    Note: In the post payment stage, "gateway_txnid" will be used for completing the current order.
    '''
    params = dict()
    params["amount"] = int(final_amount * 100)
    params["currency"] = "INR"
    params["receipt"] = txnid
    params["payment_capture"] = 1
    # Special characters need to be removed from notes, as Razorpay does not accept them.
    params["notes"] =  {
        "brand_name": replaceSpecialCharacters(self.eg_hosttable_meta['name_brand'])
        }

    async with self.settings['pool'].acquire() as connection:
        q = '''
            SELECT meta_value FROM eg_whitelabel_client_features 
            WHERE meta_key = $1 AND client_id = $2;
            '''
        currency_code = await connection.fetchval(q, 'ft_allow_international_currency', self.eg_hosttable_prefix )
        if currency_code is not None:
            currency_supported = await getCurrencyDetailsByCurrencyId(connection, currency_code)
            params["currency"] = currency_supported['code']
    
    if razor_pay_route_ds is not None:
        params["transfers"] = [{
            "account": razor_pay_route_ds["account_id"],
            "currency": params["currency"],
            "amount": int(razor_pay_route_ds["client_revenue"]*100)
        }]

    async with self.settings['pool'].acquire() as connection:
        '''
            Getting razorpay secret keys and api keys. That is store in json string if available.
            ft_custom_razorpay_json = {
                'razorpay_api_key': 'XXXXXXXXXXX',
                'razorpay_api_secret': 'XXXXXXXXXXX'
            }
        '''
        q = '''
            SELECT meta_value FROM eg_whitelabel_client_features 
            WHERE meta_key = 'ft_custom_razorpay' AND client_id = $1;
            '''
        db_result_ft_custom_razorpay = await connection.fetchval(q, self.eg_hosttable_prefix )

    razorpay_api_key, razorpay_api_secret = os.getenv('RAZORPAY_API_KEY'), os.getenv('RAZORPAY_API_SECRET')
    if db_result_ft_custom_razorpay is not None:
        ft_custom_razorpay_json = escape.json_decode(db_result_ft_custom_razorpay)
        razorpay_api_key, razorpay_api_secret = ft_custom_razorpay_json['razorpay_api_key'], ft_custom_razorpay_json['razorpay_api_secret']

    headers = {'Content-type': 'application/json'}
    create_order_url = 'https://%s:%s@%s/v1/orders' % (razorpay_api_key, razorpay_api_secret, os.getenv('RAZORPAY_API_DOMAIN'))
    async with aiohttp.ClientSession() as session:
        res = await session.post(create_order_url, data=escape.json_encode(params), headers=headers)
        if res:
            response_data = await res.json()
            if 'error' in response_data:
                return None, response_data['error']
            else:
                # Special characters need to be removed from name, notes and description, as Razorpay does not accept them.
                data = {
                    'key': razorpay_api_key,
                    'amount': params["amount"],
                    'txnid': txnid,
                    'name': replaceSpecialCharacters(self.eg_hosttable_meta['name_registered']),
                    'description': replaceSpecialCharacters(final_package_name),
                    'prefil': {
                        'name': user['user_name'],
                        'email': user['user_email'],
                        'phone': user['user_phone']
                    },
                    'order_id': response_data['id'],
                    'notes': {
                        'brand_name': replaceSpecialCharacters(self.eg_hosttable_meta['name_brand'])
                    }
                }
                self.write_api_response(data)
                return response_data['id'], ''


async def payTmPrePayment(self, txnid, final_package_name, final_amount, user, version, payment_req):
    def generateChecksumHash(data, mkey):
        IV = "@@@@&&&&####$$$$"
        BLOCK_SIZE = 16
        params_strings = []
        for key in sorted(data.keys()):
            value = data[key]
            params_strings.append('' if value == 'null' else str(value))
        params_string = '|'.join(params_strings)
        salt = uuid4().hex[:4]
        final_string = '%s|%s' % (params_string, salt)
        hash_string = sha256(final_string.encode('utf-8')).hexdigest()
        hash_string += salt
        to_encode = hash_string + (BLOCK_SIZE - len(hash_string) % BLOCK_SIZE) * chr(BLOCK_SIZE - len(hash_string) % BLOCK_SIZE)
        d = [mkey, IV]
        paytm_encode = lambda d: AES.new(bytes(d[0].encode('utf-8')), AES.MODE_CBC, bytes(d[1].encode('utf-8')))
        c = paytm_encode(d)
        to_encode = c.encrypt(bytes(to_encode.encode('utf-8')))
        to_encode = b64encode(to_encode)
        return to_encode.decode("UTF-8")

    data = dict()
    data['MID'] = os.getenv('PAYTM_MERCHANT_ID')
    data['ORDER_ID'] = txnid
    data['CUST_ID'] = user['user_email']
    data['TXN_AMOUNT'] = '{0:g}'.format(final_amount)
    if self.x_device_auth_mech == 'header_based' or self.isMobile():
        data['CHANNEL_ID'] = 'WAP'
    else:
        data['CHANNEL_ID'] = 'WEB'
    data['WEBSITE'] = os.getenv('PAYTM_WEBSITE')
    data['INDUSTRY_TYPE_ID'] = os.getenv('PAYTM_INDUSTRY_TYPE_ID')
    data['MOBILE_NO'] = user['user_phone']
    data['EMAIL'] = user['user_email']
    if version == '2':
        data['MERC_UNQ_REF'] = self.eg_hosttable_meta['name_brand'][:50]
    if self.x_device_auth_mech == 'header_based':
        '''
        For Header based Android devices
        The PayTM SDK used in Android operates by opening a WebView.
        Its flow requires that, a different callback be called which would make the PayTM SDK close the WebView after success and transfer control back to app.
        Docs: https://developer.paytm.com/docs/v1/android-sdk/
        '''
        data['CALLBACK_URL'] = "%s/?ORDER_ID=%s" % (os.getenv('PAYTM_ANDROID_CALLBACK_URL'), data['ORDER_ID'])
    else:
        del payment_req['gateway_type']
        extra_url_params = '?' + '&'.join([key + "=" + str(value) for key, value in payment_req.items()])
        # For Normal Browser based flow
        data['CALLBACK_URL'] = self.eg_hosttable_meta['fqdn'] + '/payment/gateways/paytm%s' % extra_url_params
    checksum_hash =  await IOLoop.current().run_in_executor(None, generateChecksumHash, data, os.getenv('PAYTM_MERCHANT_KEY'))
    data['CHECKSUMHASH'] = checksum_hash
    data['paytm_gateway_url'] = os.getenv('PAYTM_GATEWAY_URL')
    self.write_api_response(data)
    return txnid, '' # Blank message is returned to follow the convention which is followed in other payment functions for returnig error message with "None" if there is any error.


async def payPalPrePayment(self, txnid, final_package_name, final_amount, user):
    # Allow paypal for client 
    # 2         - testseries.careerbreeder.com
    # 1732      - vrcommercesolution.com
    # 1952      - demo-site-052f8a.edugorilla.com
    # 2470      - tatbeki.ccc-edu.org
    # 2669      - test.acetutorplus.com
    # 2939      - portal.educlik.com
    if self.eg_hosttable_prefix not in [2, 1732, 1952, 2470, 2669, 2939]:
        return None, 'You are not registered with PayPal'
    PAYPAL_CLIENT = os.getenv('PAYPAL_CLIENT')
    PAYPAL_SECRET = os.getenv('PAYPAL_SECRET')
    currency_code = None
    
    async with self.settings['pool'].acquire() as connection:
        paypal_keys = ['ft_custom_paypal_json', 'ft_allow_international_currency']
        # Get payment gateway info
        q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
        db_result_payment_credentials = await connection.fetch(q, paypal_keys, self.eg_hosttable_prefix)
        paypal_credentials = {row['meta_key'] : row['meta_value'] for row in db_result_payment_credentials}

        if 'ft_custom_paypal_json' in paypal_credentials:
            custom_paypal_json = escape.json_decode(paypal_credentials['ft_custom_paypal_json'])
            PAYPAL_CLIENT, PAYPAL_SECRET = custom_paypal_json['client_id'], custom_paypal_json['client_secret']
            if 'ft_allow_international_currency' in paypal_credentials:
                currency_supported = await getCurrencyDetailsByCurrencyId(connection, paypal_credentials['ft_allow_international_currency'])
                currency_code = currency_supported['code']
            else:
                currency_code = 'INR'
        else:
            return None, 'Credentials not found'

        q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key = $2;"
        name_brand = await connection.fetchval(q, self.eg_hosttable_prefix, 'name_brand')

    basicAuth = b64encode(('%s:%s' % (PAYPAL_CLIENT, PAYPAL_SECRET)).encode('utf-8'))
    headers = {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic %s' % basicAuth.decode('utf-8')
    }
    auth_data = 'grant_type=client_credentials'
    async with aiohttp.ClientSession() as session:
        auth = await session.post(os.getenv('PAYPAL_OAUTH_API'), data=auth_data, headers=headers)
    if auth.status == 200:
        auth_response = await auth.json()
        if 'error' in auth_response:
            return None, auth_response['error']
        headers = {
            'Authorization': 'Bearer %s' % auth_response['access_token'],
            'Content-Type': 'application/json',
            'PayPal-Request-Id': txnid
        }
        order_data = {
            "intent": "CAPTURE",
            'payer':{
                'name':{
                    'given_name':user['user_name'],
                    'surname':''
                },
                'email_address':user['user_email'],
                'phone':{
                    'phone_number':{
                        'national_number':user['user_phone']
                    }
                }
            },
            'purchase_units': [{
                'amount': {
                    'currency_code': currency_code,
                    'value': str(final_amount)
                }
            }],
            "payment_source": {
                "paypal": {
                    "experience_context": {
                        "payment_method_preference": "IMMEDIATE_PAYMENT_REQUIRED",
                        "payment_method_selected": "PAYPAL",
                        "brand_name": name_brand,
                        "locale": "en-US",
                        "landing_page": "LOGIN",
                        "shipping_preference": "NO_SHIPPING",
                        "user_action": "PAY_NOW"
                    }
                }
            }
        }
        # Create order Api call
        # Reference:- https://developer.paypal.com/docs/api/orders/v2/#orders_create
        async with aiohttp.ClientSession() as session:
            order = await session.post(os.getenv('PAYPAL_ORDER_API'), data=escape.json_encode(order_data), headers=headers)
        if order.status == 200:
            order_response = await order.json()
            respons_ds = {
                'client_id': PAYPAL_CLIENT,
                'currency_code': currency_code,
                'orderId': order_response['id']
            }
            self.write_api_response(respons_ds)
            return order_response['id'], ''
        else:
                return None, 'Unable to Order'
    else:
        return None, 'Wrong Credentials'


async def phonePePrePayment(self, txnid, final_package_name, final_amount, user):
    async with self.settings['pool'].acquire() as connection:
        # Get payment gateway info
        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
        phonepe_cred = await connection.fetchval(q, 'ft_custom_phonepe_json', self.eg_hosttable_prefix)
        if phonepe_cred:
            custom_phonepe_json = escape.json_decode(phonepe_cred)
            merchant_id, salt_key, key_index = custom_phonepe_json['merchant_id'], custom_phonepe_json['salt_key'], custom_phonepe_json['key_index']
        else:
            return None, 'Credentials not found'
        # Get phonepe url from configurations data
        q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
        phonepe_url = await connection.fetchval(q, 'phonepe_api_url')

    payload = {
        "merchantId": merchant_id,
        "merchantTransactionId": txnid,
        "merchantUserId" : '%s_%s' % (user['id'], user['user_name'].replace(' ', '')),
        "amount": int(final_amount * 100),
        "callbackUrl": "%s/payment/webhook/5c5294562b90a/phonepe" % self.eg_hosttable_meta['fqdn'],
        "deviceContext": {"deviceOS": "ANDROID"},
        "redirectUrl": "%s/payment/gateways/phonepe?txnid=%s" % (self.eg_hosttable_meta['fqdn'], txnid),
        "redirectMode": "POST",
        "paymentInstrument": {
            "type": "PAY_PAGE",
            "targetApp": "com.phonepe.app"
        }
    }
    encoded_payload = b64encode(escape.json_encode(payload).encode("utf-8")).decode("utf-8")
    x_verify_header = sha256(("%s/pg/v1/pay%s" % (encoded_payload, salt_key)).encode("utf-8")).hexdigest() + "###%s" % key_index
    if self.x_device_auth_mech == 'header_based':
        respons_ds = {
            'base64Body': encoded_payload,
            'checksum': x_verify_header,
            'txnid': txnid,
            'api_end_point': '/pg/v1/pay'
        }
        self.write_api_response(respons_ds)
        return txnid, ''
    
    headers = {
        'Content-Type': 'application/json',
        'X-VERIFY': x_verify_header,
        'accept': 'application/json'
    }
    url = "%s/pg/v1/pay" % phonepe_url
    async with aiohttp.ClientSession() as session:
        response = await session.post(url, headers=headers, data=escape.json_encode({"request": encoded_payload}))
    if response.status == 200:
        auth_response = await response.json()
        respons_ds = {
            'redirect_url': auth_response['data']['instrumentResponse']['redirectInfo']['url'],
        }
        self.write_api_response(respons_ds)
        return auth_response['data']['merchantTransactionId'], ''
    else:
        return None, 'Wrong Credentials'


async def edwaarPrePayment(self, txnid, final_package_name, final_amount, user):
    EDWAAR_TRANSACTION_URL = os.getenv('EDWAAR_TRANSACTION_URL')
    EDWAAR_TRANSACTION_CONFIRMATION_URL = os.getenv('EDWAAR_TRANSACTION_CONFIRMATION_URL')
    EDWAAR_PARTNER_KEY = os.getenv('EDWAAR_PARTNER_KEY')
    EDWAAR_PARTNER_CODE = os.getenv('EDWAAR_PARTNER_CODE')
    EDWAAR_SALT = os.getenv('EDWAAR_SALT')

    # Fetch VLE id from user meta
    async with self.settings['pool'].acquire() as connection:
        q = 'SELECT meta_value FROM eg_%s_usermeta WHERE meta_key=$1 AND user_id=$2;' % self.eg_hosttable_prefix
        vle_id = await connection.fetchval(q, 'vle_id', self.current_user)
    vle_session = self.get_cookie('vle_session')
    if not vle_id or not vle_session:
        return None, "Invalid vle details"

    # header
    headers = {
        'content-type': 'application/json',
        'partner_key': EDWAAR_PARTNER_KEY,
        'partner_code': EDWAAR_PARTNER_CODE,
        'hash': ''
    }

    # STEP 1. Transaction 
    # generate hash string
    transaction_raw_string = '/wallet/apis/transaction#%s#%s' % (vle_id, EDWAAR_SALT)
    transaction_hash_string = await IOLoop.current().run_in_executor(None, sha512, transaction_raw_string.encode('utf-8'))
    headers['hash'] = transaction_hash_string.hexdigest()
    
    transaction_params = {
        'vle_id': vle_id,
        'vle_session': vle_session,
        'service_name': 'EDUGORILLA Package Purchase Payment',
        'customer_name': user['user_name'],
        'customer_mobile': user['user_phone'],
        'txn_ref_no': txnid,
        'txn_amount': final_amount
    }
    async with aiohttp.ClientSession() as session:
        transaction_res = await session.post(EDWAAR_TRANSACTION_URL, data=escape.json_encode(transaction_params), headers=headers)
        if transaction_res:
            transaction_response = escape.json_decode(await transaction_res.text())
            if transaction_response.get('status') != 'Success':
                message = transaction_response.get('message')
                self.write_api_response("", False, message)
                return False, message

        # STEP 2. Transaction Confirmation
        # generate hash string
        transaction_confirmation_raw_string = '/wallet/apis/transaction_confirmation#%s#%s' % (vle_id, EDWAAR_SALT)
        transaction_confirmation_hash_string = await IOLoop.current().run_in_executor(None, sha512, transaction_confirmation_raw_string.encode('utf-8'))
        headers['hash'] = transaction_confirmation_hash_string.hexdigest()
        
        transaction_confirmation_params = {
            'vle_id': vle_id,
            'service_name': 'EDUGORILLA Package Purchase Payment',
            'txn_ref_no': txnid
        }
        transaction_confirmation_res = await session.post(EDWAAR_TRANSACTION_CONFIRMATION_URL, data=escape.json_encode(transaction_confirmation_params), headers=headers)
        if transaction_confirmation_res:
            transaction_confirmation_response_data = escape.json_decode(await transaction_confirmation_res.text())
            if transaction_confirmation_response_data.get('status') == 'Success':
                response_ds = {
                    'gateway_txnid': transaction_confirmation_response_data['data']['txn_id'],
                    'package_name': final_package_name,
                    'txnid' : txnid 
                }
                self.write_api_response(response_ds)
                return transaction_confirmation_response_data['data']['txn_id'], ''
            else:
                message = transaction_confirmation_response_data.get('message')
                self.write_api_response("", False, message)
                return False, message


async def payGoogleInAppPrePayment(self, txnid, ts_package_id):
    async with self.settings['pool'].acquire() as connection:
        # eg_android_app_exam_packages table stores the mapping of google in app_products's id with ts_package_id, and is being generated by the
        q = "SELECT package_id FROM eg_android_app_exam_packages WHERE exam_package_id = $1"
        package = await connection.fetchrow(q, ts_package_id)
    if package:
        response_ds = {'order_id': txnid, 'product_id': package['package_id']} # product_id is the id of in app purchase product
        self.write_api_response(response_ds)
    else:
        self.write_api_response("", False, "No relevant package found") # product_id is the id of in app purchase product
    return txnid, '' # Blank message is returned to follow the convention which is followed in other payment functions for returnig error message with "None" if there is any error.


async def appleInAppPrePayment(self, txnid, final_price, set_final_amount_to_zero=False):
    def getWebApiJWTToken(apple_appstore_admin_account_config):
        # Have token with 5 minutes expiry
        datetime_utc_current = datetime.utcnow().replace(tzinfo=timezone.utc)
        datetime_utc_expiry = datetime_utc_current + timedelta(minutes=5)
        # Create token and return
        header = {
            "kid": apple_appstore_admin_account_config['app_store_connect_api_key_id']
        }
        payload = {
            "iss": apple_appstore_admin_account_config['issuer_id'],
            "exp": int(datetime_utc_expiry.timestamp()),
            "aud": "appstoreconnect-v1"
        }
        jwt_token = jwt.encode(payload, b64decode(apple_appstore_admin_account_config['app_store_connect_api_key_data']), algorithm='ES256', headers=header)
        # Due to "JWT" library version change, we ensure byte check for safety
        if isinstance(jwt_token, bytes):
            jwt_token = jwt_token.decode('utf-8')
        return jwt_token

    async def getPricePointIdUsingPrice(jwt_token, country_code, inapp_product_id, inapp_product_price):
        price_point_id = None
        req_headers = {
            'Authorization': 'Bearer %s' % jwt_token
        }
        url = "https://api.appstoreconnect.apple.com/v2/inAppPurchases/%s/pricePoints?filter[territory]=%s&limit=200" % (inapp_product_id, country_code)
        async with aiohttp.ClientSession() as session:
            # There are many price points available for the created product and there wasn't any filter available in apple API based on price.
            # Hence we need to keep iterating on all pages until we find the correct price point.
            # Also to prevent from any corner case of infinite loop, we are defining an upper limit for the max iterations as well.
            max_iteration_count = 50
            for _ in range(max_iteration_count):
                async with session.get(url, headers=req_headers) as resp:
                    price_points_resp_json = await resp.json()
                    for price_point_ds in price_points_resp_json['data']:
                        if float(price_point_ds['attributes']['customerPrice']) == inapp_product_price:
                            price_point_id = price_point_ds['id']
                            break
                    if price_point_id is not None:
                        break
                    else:
                        # If price point couldn't be retrieved in this page, then we check if next page is available in response.
                        # If its available then we get the request data of next page, otherwise we conclude that the current page is the last page and break out of the loop.
                        next_url = price_points_resp_json['links'].get('next')
                        if next_url is not None:
                            url = next_url
                        else:
                            break
        return price_point_id

    '''
    As per this mapping we decide whether current currency is supported in iOS app.
    This mapping's key holds the id that is saved in key "ft_allow_international_currency", and its value holds the territory code that we send to Apple.
    Whenever a new currency support needs to be added in iOS we update the mapping here and mentioned the currency price points inside the function "getAppleTierClosestValue".
    '''
    currency_code_country_mapping = {
        '1': 'IND',
        '2': 'USA',
        '4': 'ARE',
        '5': 'GBR'
    }

    # Check if an apple product exist for the given price point
    async with self.settings['pool'].acquire() as connection:
        # Check whether the portal's currency is supported by us in Apple.
        q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_international_currency';"
        portal_active_currency_code = await connection.fetchval(q, self.eg_hosttable_prefix)
        if portal_active_currency_code is None:
            # When no active currency is enabled, we assume its INR. Code 1 corresponds to INR.
            portal_active_currency_code = '1'
        if portal_active_currency_code not in currency_code_country_mapping:
            return None, 'International currency support is coming soon. Meanwhile please purchase through coupons.'

        # In the below query we are using the "price" directly in string because some issue is happening during comparisin of values having decimal.
        # E.g. If in DB there is a "price" saved as "6.09" it will not fetch a row when passed through "fetchval".
        # Also not to worry about SQL Injecion attack, becase when "final_price" is passed to this function, its always internally calculated and not coming from HTTP request.
        q = "SELECT product_iap_reporting_id FROM eg_apple_inapp_purchase_products WHERE origin_wl_id = $1 AND price = %s;" % final_price
        product_iap_reporting_id = await connection.fetchval(q, self.eg_hosttable_prefix)

    # In case there is no product with the given price point, we need to create a new product
    if product_iap_reporting_id is None:
        # Generate JWT token that will be used in API calls.
        # We are using the global configuration saved in table "eg_general_configurations_data", as it will remain same until the account from which app gets published is not changed.
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
            db_result_features_data = await connection.fetch(q, self.eg_hosttable_prefix, ['ft_ios_app_created', 'apple_appstore_admin_acc'])
            features_data_dict = {_['meta_key'] : _['meta_value'] for _ in db_result_features_data}
            if 'apple_appstore_admin_acc' in features_data_dict:
                apple_appstore_admin_account_config = features_data_dict['apple_appstore_admin_acc']
            else:
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key='apple_appstore_admin_account_config';"
                apple_appstore_admin_account_config = await connection.fetchval(q)
            ios_app_id = None
            if features_data_dict.get('ft_ios_app_created'):
                ios_app_json_data = escape.json_decode(features_data_dict['ft_ios_app_created'])
                ios_app_id = ios_app_json_data.get('app_id')
        if apple_appstore_admin_account_config is None or ios_app_id is None:
            # Returning "None" would stop the payment from proceeding.
            return None, 'Invalid account config.'
        apple_appstore_admin_account_config = escape.json_decode(apple_appstore_admin_account_config)
        jwt_token = await IOLoop.current().run_in_executor(None, getWebApiJWTToken, apple_appstore_admin_account_config)
        # Generate the product on apple store
        async with aiohttp.ClientSession() as session:
            # We are using a try-except block in this because multiple network requests are getting chained leading to a higher probability of unknown error cases.
            try:
                req_headers = {
                    'Authorization': 'Bearer %s' % jwt_token
                }
                # Create product
                url = "https://api.appstoreconnect.apple.com/v2/inAppPurchases"
                payload = {
                    "data": {
                        "type": "inAppPurchases",
                        "attributes": {
                                "name": "%s Package - %s" % (self.eg_hosttable_meta['name_brand'], final_price),
                                "productId": uuid4().hex,
                                "inAppPurchaseType": "CONSUMABLE"
                            },
                            "relationships": {
                                "app": {
                                    "data": {
                                        "type": "apps",
                                        "id": ios_app_id
                                    }
                                }
                        }
                    }
                }
                async with session.post(url, headers=req_headers, json=payload) as _:
                    resp_inapp_data = (await _.json())['data']
                # Get the price point id using the price
                price_point_id = await getPricePointIdUsingPrice(jwt_token, currency_code_country_mapping[portal_active_currency_code], resp_inapp_data['id'], final_price)
                if price_point_id is None:
                    return None, 'No price point id could be retrieved.'
                # Update the price of the created product using the "price_point_id"
                url = "https://api.appstoreconnect.apple.com/v1/inAppPurchasePriceSchedules"
                payload = {
                    "data": {
                        "type": "inAppPurchasePriceSchedules",
                        "relationships": {
                            "baseTerritory": {
                                "data": {
                                    "id": currency_code_country_mapping[portal_active_currency_code],
                                    "type": "territories"
                                }
                            },
                            "inAppPurchase": {
                                "data": {
                                    "type": "inAppPurchases",
                                    "id": resp_inapp_data['id']
                                }
                            },
                            "manualPrices": {
                                "data": [
                                    {
                                        "type": "inAppPurchasePrices",
                                        "id": "${price1}"
                                    }
                                ]
                            }
                        }
                    },
                    "included": [
                        {
                            "type": "inAppPurchasePrices",
                            "id": "${price1}",
                            "relationships": {
                                "inAppPurchasePricePoint": {
                                    "data": {
                                        "type": "inAppPurchasePricePoints",
                                        "id": price_point_id
                                    }
                                },
                                "inAppPurchaseV2": {
                                    "data": {
                                        "type": "inAppPurchases",
                                        "id": resp_inapp_data['id']
                                    }
                                }
                            }
                        }
                    ]
                }
                async with session.post(url, headers=req_headers, json=payload) as _:
                    pass
                # Add localization to better communicate the idea of the package. Otherwise apple tends to reject the app.
                url = "https://api.appstoreconnect.apple.com/v1/inAppPurchaseLocalizations"
                payload = {
                    "data": {
                        "type": "inAppPurchaseLocalizations",
                        "relationships": {
                            "inAppPurchaseV2": {
                                "data": {
                                    "type": "inAppPurchases",
                                    "id": resp_inapp_data['id']
                                }
                            }
                        },
                        "attributes": {
                            "locale": "en-US",
                            "name": "Package - %s" % final_price,
                            "description": "Consumable package with limited validity."
                        }
                    }
                }
                async with session.post(url, headers=req_headers, json=payload) as _:
                    pass
            except:
                # Log the error so that it can be debugged later and return "None" to prevent the payment from proceeding.
                requestHandlerErrorLogging(self, sys.exc_info())
                return None, 'Invalid product on store'
        # Register the apple store created product in database so that it can be used in future.
        async with self.settings['pool'].acquire() as connection:
            q = '''
                INSERT INTO eg_apple_inapp_purchase_products(origin_wl_id, product_iap_id, product_iap_reporting_id, product_iap_name, price)
                VALUES($1, $2, $3, $4, $5);
                '''
            await connection.execute(q, self.eg_hosttable_prefix, resp_inapp_data['id'], resp_inapp_data['attributes']['productId'], resp_inapp_data['attributes']['name'], final_price)
        # Update the variable to fit into normal flow
        product_iap_reporting_id = resp_inapp_data['attributes']['productId']
    if set_final_amount_to_zero:
        final_price = 0
    response_ds = {
        'product_iap_reporting_id': product_iap_reporting_id,
        'txnid': txnid,
        'amount': final_price
    }
    self.write_api_response(response_ds)
    # As the 1st step of transaction is initiated from within the iOS device, we don't have the gateway transaction id at this point, and resort to using the original "txnid" same as gateway transaction id.
    # However, in the post payment phase we do get the transaction id and we update its reference in database.
    return txnid, ''


async def mobikwikPrePayment(self, txnid, final_package_name, final_amount, user):
    def generateChecksumHash(data, secret_key):
        final_string = ''
        for key in sorted(data.keys()):
            value = data[key]
            final_string += '%s=%s&' % (key, value)
        hash_string = hmac.new(bytes(secret_key.encode('utf-8')), bytes(final_string.encode('utf-8')), digestmod=sha256).hexdigest()
        return hash_string

    data = dict()
    data['amount'] = int(final_amount * 100)            # Convert to paisa
    data['buyerEmail'] = user['user_email']
    data['currency'] = 'INR'
    data['merchantIdentifier'] = os.getenv('MOBIKWIK_MERCHANT_IDENTIFIER')
    data['orderId'] = txnid
    data['returnUrl'] = self.eg_hosttable_meta['fqdn'] + '/payment/gateways/mobikwik'
    checksum_hash =  await IOLoop.current().run_in_executor(None, generateChecksumHash, data, os.getenv('MOBIKWIK_SECRET_KEY'))
    data['checksum'] = checksum_hash
    data['mobikwik_gateway_url'] = os.getenv('MOBIKWIK_GATEWAY_URL')
    self.write_api_response(data)
    return txnid, '' # Blank message is returned to follow the convention which is followed in other payment functions for returnig error message with "None" if there is any error.


class ZeroAmountPostPayment(BaseHandler):
    async def post(self):
        gateway_txnid = await self.sanitize_input(self.get_body_argument('txnid'))
        status = await self.sanitize_input(self.get_body_argument('status'))
        amount = await self.sanitize_input(self.get_body_argument('amount'))
        combined_pack = await self.sanitize_input(self.get_body_argument('combined_pack', False))
        if status == 'success':
            return await awaitPaymentSuccess(**genPaySuccessAttrs(self, gateway_txnid, float(amount)),combined_pack=combined_pack)
        else:
            self.write_api_response("", False, status)


class AppleInAppPostPayment(BaseHandler):
    async def post(self):
        def getWebApiJWTToken(apple_appstore_admin_account_config, bundle_id):
            # Have token with 5 minutes expiry
            datetime_utc_current = datetime.utcnow().replace(tzinfo=timezone.utc)
            datetime_utc_expiry = datetime_utc_current + timedelta(minutes=5)
            # Create token and return
            header = {
                "kid": apple_appstore_admin_account_config['app_store_connect_api_key_id']
            }
            payload = {
                "iss": apple_appstore_admin_account_config['issuer_id'],
                "exp": int(datetime_utc_expiry.timestamp()),
                "bid": bundle_id,
                "aud": "appstoreconnect-v1"
            }
            jwt_token = jwt.encode(payload, b64decode(apple_appstore_admin_account_config['app_store_connect_api_key_data']), algorithm='ES256', headers=header)
            # Due to "JWT" library version change, we ensure byte check for safety
            if isinstance(jwt_token, bytes):
                jwt_token = jwt_token.decode('utf-8')
            return jwt_token

        '''
        TODO: We are picking "transaction_details" considering it as optional to keep it backward compatible.
              This is because old iOS apps don't send it that were not designed for server side verification flows.
              Therefore we need to remove the optional nature of picking from API for security reasons, after update has been sent to all apps.
        '''
        transaction_details = self.get_body_argument('transaction_details', None)
        if transaction_details is not None:
            transaction_details = escape.json_decode(transaction_details)
            gateway_txnid = await self.sanitize_input(self.get_body_argument('gateway_txnid'))
            amount = float(await self.sanitize_input(self.get_body_argument('amount')))
            if transaction_details['environment'] == 'Sandbox':
                # If environment is sandbox then send message that it is validated on server else Apple rejects the app.
                if amount > 0:
                    return self.write_api_response("", False, "Payment is successfully validated on server against the test environment. But the package will remain locked as unlocking require actual transaction in our live database.")
                # Authorize the transactions having zero amount since these transactions are done by apple app review team.
                return await awaitPaymentSuccess(**genPaySuccessAttrs(self, gateway_txnid, amount))
            if transaction_details['inAppOwnershipType'] != 'PURCHASED':
                return self.write_api_response("", False, "Invalid product ownership in API.")

            # Get appstore config and generate JWT token
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);"
                db_result_features_data = await connection.fetch(q, self.eg_hosttable_prefix, ['ft_ios_app_created', 'apple_appstore_admin_acc'])
                features_data_dict = {_['meta_key'] : _['meta_value'] for _ in db_result_features_data}
                if 'apple_appstore_admin_acc' in features_data_dict:
                    apple_appstore_admin_account_config = features_data_dict['apple_appstore_admin_acc']
                else:
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key='apple_appstore_admin_account_config';"
                    apple_appstore_admin_account_config = await connection.fetchval(q)
                ios_app_id = None
                if features_data_dict.get('ft_ios_app_created'):
                    ios_app_json_data = escape.json_decode(features_data_dict['ft_ios_app_created'])
                    ios_app_id = ios_app_json_data.get('app_id')
            if apple_appstore_admin_account_config is None or ios_app_id is None:
                return self.write_api_response("", False, "Invalid account config in database.")
            apple_appstore_admin_account_config = escape.json_decode(apple_appstore_admin_account_config)
            jwt_token = await IOLoop.current().run_in_executor(None, getWebApiJWTToken, apple_appstore_admin_account_config, transaction_details['bundleId'])
            # Validate product from server
            try:
                async with aiohttp.ClientSession() as session:
                    req_headers = {
                        'Authorization': 'Bearer %s' % jwt_token
                    }
                    # For sandbox testing, change domain from "api.storekit.itunes.apple.com" to "api.storekit-sandbox.itunes.apple.com"
                    url = "https://api.storekit.itunes.apple.com/inApps/v1/history/%s?productId=%s" % (transaction_details['originalTransactionId'], transaction_details['productId'])
                    async with session.get(url, headers=req_headers) as resp:
                        if resp.status == 200:
                            resp_data = (await resp.json())
                            if len(resp_data['signedTransactions']) == 0:
                                # When there are no signed transaction in the response, it implies that this is a redundant API call as transaction is already marked finished from within the app.
                                # As per currenct architecture we only mark a transaction as finished from within the app, if this API is successfull.
                                return self.write_api_response("", False, "Transaction is already completed. You can start using the services.")
                        else:
                            return self.write_api_response("", False, "Your transaction couldn't be verified from Apple servers. Code 1.")
            except:
                return self.write_api_response("", False, "Your transaction couldn't be verified from Apple servers. Code 2.")
        else:
            # If transaction details not found then returning the control from here, otherwise testing payments will get recorded as genuine payments.
            # This message implies that the amount has already been deducted when the control reaches here.
            return self.write_api_response("", False, "Package not activated as we haven't received the transaction details from your app. It occurs when the app is not updated. Please contact our support team to activate the package.")
        # TODO: Implement server side verification of the transaction
        # Ensure that the passed amount matches the one in temp transaction table
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT ID FROM eg_%s_payment_temp_session WHERE gateway_txnid=$1 AND amount=$2;" % self.eg_hosttable_prefix
            record_id = await connection.fetchval(q, gateway_txnid, amount)
            # In current apple payment flow, the transaction initiation happens from within the iOS device and therefore,
            # "gateway_txnid" was not available in the pre-payment phase. Hence we had to be kept "gateway_txnid" same as "txnid".
            # But in the post payment phase we do get a transaction id, and we are updating it.
            async with connection.transaction():
                q = "UPDATE eg_%s_payment_temp_session SET gateway_txnid = $1 WHERE ID = $2;" % self.eg_hosttable_prefix
                await connection.execute(q, transaction_details['originalTransactionId'], record_id)
                gateway_txnid = transaction_details['originalTransactionId']

        if record_id:
            return await awaitPaymentSuccess(**genPaySuccessAttrs(self, gateway_txnid, amount))
        else:
            return self.write_api_response("", False, "Invalid transaction")


class PayUMoneyPostPayment(BaseHandler):
    async def post(self):
        if self.eg_hosttable_meta['payu_exclusive']:
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;"
                db_result_meta_values = await connection.fetch(q, ['payu_merchant_key', 'payu_salt'], self.eg_hosttable_prefix)
                for row in db_result_meta_values:
                    if row['meta_key'] == 'payu_merchant_key':
                        key = row['meta_value']
                    elif row['meta_key'] == 'payu_salt':
                        salt = row['meta_value']
        else:
            # If not exclusive then use the one defined in .env
            key = os.getenv('PAYU_MERCHANT_KEY')
            salt = os.getenv('PAYU_SALT')
        gateway_txnid = await self.sanitize_input(self.get_body_argument('txnid'))
        status = await self.sanitize_input(self.get_body_argument('status'))
        amount = await self.sanitize_input(self.get_body_argument('amount'))
        email = await self.sanitize_input(self.get_body_argument('email'))
        firstname = await self.sanitize_input(self.get_body_argument('firstname'))
        productinfo = await self.sanitize_input(self.get_body_argument('productinfo'))
        get_hash = await self.sanitize_input(self.get_body_argument('hash'))
        # generate hash to remove man in middle attack
        hash_string = '%s|%s|||||||||||%s|%s|%s|%s|%s|%s' % (salt, status, email, firstname, productinfo, amount, gateway_txnid, key)
        sha = await IOLoop.current().run_in_executor(None, sha512, hash_string.encode('utf-8'))
        gen_hash = sha.hexdigest().lower()

        if status == 'success' and get_hash == gen_hash:
            return await awaitPaymentSuccess(**genPaySuccessAttrs(self, gateway_txnid, amount))
        else:
            return self.write_api_response("", False, "payu error")


async def verifyrazorPayPostPayment(payment_id, order_id, signature, razorpay_api_key, razorpay_api_secret):
    '''
    This function is separated for re-use in other places like coupon payment in wl-admin.
    So be careful about modifying changes here.
    '''
    resp = {'status': False, 'msg': None, 'result': None}

    if not payment_id:
        resp['msg'] = 'payment id required'
        return resp
    elif not order_id:
        resp['msg'] = 'payment id required'
        return resp
    elif not signature:
        resp['msg'] = 'signature is required'
        return resp

    raw_string = order_id + "|" + payment_id
    razorpay_hash = lambda msg: hmac.new(bytes(razorpay_api_secret, 'utf-8'), msg, sha256)
    sha = await IOLoop.current().run_in_executor(None, razorpay_hash, raw_string.encode('utf-8'))
    generated_signature = sha.hexdigest()
    # Signature Checks
    if generated_signature == signature:
        payment_fetch_url = 'https://%s:%s@%s/v1/payments/%s' % (razorpay_api_key, razorpay_api_secret, os.getenv('RAZORPAY_API_DOMAIN'), payment_id)
        decode_res = None
        async with aiohttp.ClientSession() as session:
            async with session.get(payment_fetch_url) as res:
                if res:
                    decode_res = await res.json()
        if decode_res:
            amount_received_in_inr = None

            if 'error' in decode_res:
                resp['msg'] = 'Invalid Transaction'
            elif decode_res['status'] == 'captured':
                gateway_txnid = decode_res['order_id']
                amount = int(decode_res['amount'])/100
                if 'base_amount' in decode_res:
                    amount_received_in_inr = int(decode_res['base_amount'])/100

                resp['status'] = True
                resp['result'] = {'gateway_txnid': gateway_txnid, 'amount': amount, 'amount_received_in_inr' : amount_received_in_inr}
            else:
                resp['msg'] = 'Invalid response'
        else:
            resp['msg'] = 'Invalid Input'
    else:
        resp['msg'] = 'Signature Mismatch'

    return resp


class RazorPayPostPayment(BaseHandler):
    async def post(self):
        data = escape.json_decode(self.request.body)
        payment_id = data['data']['payment_id']
        order_id = data['data']['order_id']
        signature = data['data']['signature']
        
        async with self.settings['pool'].acquire() as connection:
            '''
                Getting razorpay secret keys and api keys. That is store in json string if available.
                ft_custom_razorpay_json = {
                    'razorpay_api_key': 'XXXXXXXXXXX',
                    'razorpay_api_secret': 'XXXXXXXXXXX'
                }
            '''
            q = '''
                SELECT meta_value FROM eg_whitelabel_client_features 
                WHERE meta_key = 'ft_custom_razorpay' AND client_id = $1;
                '''
            db_result_ft_custom_razorpay = await connection.fetchval(q, self.eg_hosttable_prefix )

        razorpay_api_key, razorpay_api_secret = os.getenv('RAZORPAY_API_KEY'), os.getenv('RAZORPAY_API_SECRET')
        if db_result_ft_custom_razorpay is not None:
            ft_custom_razorpay_json = escape.json_decode(db_result_ft_custom_razorpay)
            razorpay_api_key, razorpay_api_secret = ft_custom_razorpay_json['razorpay_api_key'], ft_custom_razorpay_json['razorpay_api_secret']

        # Verify signature
        payment_response = await verifyrazorPayPostPayment(payment_id, order_id, signature, razorpay_api_key, razorpay_api_secret)
        if payment_response['status']:
            # Authorize payment in local table on success
            result = payment_response['result']
            return await awaitPaymentSuccess(**genPaySuccessAttrs(self, result['gateway_txnid'], result['amount'], amount_received_in_inr=result['amount_received_in_inr']))
        else:
            # Response according to device mechanism on failure
            if self.x_device_auth_mech == 'header_based':
                return self.write_api_response("", False, payment_response['msg'])
            else:
                return self.redirect('/payment/failure')


class PayTMPostPayment(BaseHandler):
    async def post(self):
        extra_params = self.request.uri.split('?')[1].replace("pack_id", "ts_pack_id")
        data = dict()
        data['MID'] = os.getenv('PAYTM_MERCHANT_ID')
        data['ORDERID'] = await self.sanitize_input(self.get_body_argument('ORDERID'))
        data['CHECKSUMHASH'] = await self.sanitize_input(self.get_body_argument('CHECKSUMHASH'))
        headers = {
            'content-type': 'application/json'
        }
        async with aiohttp.ClientSession() as session:
            res = await session.post(os.getenv('PAYTM_PAYMENT_VERIFY_URL'), data=escape.json_encode(data), headers=headers)
            if res:
                res_data = await res.json()
                furl = "/cart/exam_package/0?source=exam&%s" % extra_params
                if res_data['STATUS'] == 'TXN_SUCCESS':
                    return await awaitPaymentSuccess(**genPaySuccessAttrs(self, data['ORDERID'], res_data['TXNAMOUNT']))
                else:
                    # In case of transaction failed it will redirect to cart page
                    if res_data['RESPCODE'] == '810' and self.x_device_auth_mech != 'header_based':
                        if self.isMobile():
                            self.render("payment_failure.html", furl=furl)
                        else:
                            self.redirect(furl)
                    else:
                        if self.x_device_auth_mech == 'header_based':
                            # sending error response to the android device
                            return self.write_api_response("", False, "paytm error")
                        else:
                            # Redirect to back to cart in case of payment failure
                            self.write("<h1>The payment failed! ""<a href='%s'>Click here to try again</a></h1>." % furl)

class MobiKwikPostPayment(BaseHandler):
    async def post(self):
        def generateChecksumHash(data, secret_key):
            ordered_data_keys = ['amount', 'bank', 'bankid', 'cardId', 'cardScheme', 'cardToken', 'cardhashid', 'doRedirect', 'orderId', 'paymentMethod', 'paymentMode', 'responseCode', 'responseDescription', 'productDescription', 'product1Description', 'product2Description', 'product3Description', 'product4Description', 'pgTransId', 'pgTransTime']
            final_string = ''
            for key in ordered_data_keys:
                final_string += '%s=%s&' % (key, data[key])
            hash_string = hmac.new(bytes(secret_key.encode('utf-8')), bytes(final_string.encode('utf-8')), digestmod=sha256).hexdigest()
            return hash_string

        return_data = dict()
        return_data['amount'] = self.get_body_argument('amount')
        return_data['bank'] = self.get_body_argument('bank', strip=False)
        return_data['bankid'] = self.get_body_argument('bankid', strip=False)
        return_data['cardId'] = self.get_body_argument('cardId', strip=False)
        return_data['cardScheme'] = self.get_body_argument('cardScheme', strip=False)
        return_data['cardToken'] = self.get_body_argument('cardToken', strip=False)
        return_data['cardhashid'] = self.get_body_argument('cardhashid', strip=False)
        return_data['doRedirect'] = self.get_body_argument('doRedirect', strip=False)
        return_data['orderId'] = await self.sanitize_input(self.get_body_argument('orderId'))
        return_data['paymentMethod'] = self.get_body_argument('paymentMethod', strip=False)
        return_data['paymentMode'] = self.get_body_argument('paymentMode', strip=False)
        return_data['responseCode'] = self.get_body_argument('responseCode')
        return_data['responseDescription'] = self.get_body_argument('responseDescription', strip=False)
        return_data['productDescription'] = self.get_body_argument('productDescription', strip=False)
        return_data['product1Description'] = self.get_body_argument('product1Description', strip=False)
        return_data['product2Description'] = self.get_body_argument('product2Description', strip=False)
        return_data['product3Description'] = self.get_body_argument('product3Description', strip=False)
        return_data['product4Description'] = self.get_body_argument('product4Description', strip=False)
        return_data['pgTransId'] = self.get_body_argument('pgTransId', strip=False)
        return_data['pgTransTime'] = self.get_body_argument('pgTransTime', strip=False)
        return_checksum_hash = self.get_body_argument('checksum')

        generated_checksum_hash = await IOLoop.current().run_in_executor(None, generateChecksumHash, return_data, os.getenv('MOBIKWIK_SECRET_KEY'))
        if return_checksum_hash != generated_checksum_hash:
            return self.write_api_response("", False, "Invalid payment data!")

        if int(return_data['responseCode']) == 100:
            amount = int(return_data['amount'])/100
            return await awaitPaymentSuccess(**genPaySuccessAttrs(self, return_data['orderId'], amount))
        else:
            return self.write_api_response("", False, "Payment failed")


class StripePostPayment(BaseHandler):
    async def post(self):
        data = escape.json_decode(self.request.body)
        payment_intent_id = data['payment_intent_id']
        # Get payment gateway info
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT meta_value
                FROM eg_general_configurations_data
                WHERE meta_key = $1;
                '''
            default_credentials = await connection.fetchval(q, 'edugorilla_stripe_credentials')
            if default_credentials:
                default_credentials_json = escape.json_decode(default_credentials)
                api_key = default_credentials_json['stripe_secret_key']
            else:
                return self.write_api_response("", False, "Credentials not found!!!")

        headers = {
            'Authorization': 'Basic %s' % b64encode(bytes(api_key, 'utf-8')).decode(),
            'Content-Type': 'application/x-www-form-urlencoded'
        }
        url = '%s/%s' % (os.getenv('STRIPE_PAYMENT_INTENT_URL'), payment_intent_id)
        async with aiohttp.ClientSession() as session:
            res = await session.post(url, headers=headers)
            if res:
                res_data = await res.json()
                charge_url = "%s/%s" % (os.getenv('STRIPE_CHARGE_URL'),res_data['latest_charge'])
                charge_data = await session.get(charge_url, headers=headers)
                amount_received_in_inr = None
                if charge_data:
                    charge_data_json = await charge_data.json()
                    traxn_url = "%s/%s" % (os.getenv('STRIPE_TRANSACTION_URL'),charge_data_json['balance_transaction'])
                    traxn_data = await session.get(traxn_url, headers=headers)
                    if traxn_data:
                        traxn_data_json = await traxn_data.json()
                        amount_received_in_inr = int(traxn_data_json['amount'])/100 if traxn_data_json.get('amount') else None
                if res_data['status'] == "succeeded":
                    return await awaitPaymentSuccess(**genPaySuccessAttrs(self, payment_intent_id, int(res_data['amount'])/100, amount_received_in_inr=amount_received_in_inr))
                else:
                    self.write_api_response(0)
            else:
                return self.write_api_response("", False, "Payment failed")


class PhonePePostPayment(BaseHandler):
    async def post(self):
        txnid = self.get_argument('txnid', None)
        if txnid is None:
            data = escape.json_decode(self.request.body)
            txnid = data.get('txnid')
        if not txnid:
            return self.write_api_response({}, False, "Transaction Id not found!!!")
        async with self.settings['pool'].acquire() as connection:
            # Get payment gateway info
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
            phonepe_cred = await connection.fetchval(q, 'ft_custom_phonepe_json', self.eg_hosttable_prefix)
            if phonepe_cred:
                custom_phonepe_json = escape.json_decode(phonepe_cred)
                merchant_id, salt_key, key_index = custom_phonepe_json['merchant_id'], custom_phonepe_json['salt_key'], custom_phonepe_json['key_index']
            else:
                return self.write_api_response({}, False, "Credentials Not Found!!!")
            # Get phonepe url from configurations data
            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
            phonepe_url = await connection.fetchval(q, 'phonepe_api_url')

        url = "%s/pg/v1/status/%s/%s" % (phonepe_url, merchant_id, txnid)
        x_verify_header = sha256(("/pg/v1/status/%s/%s%s" % (merchant_id, txnid, salt_key)).encode("utf-8")).hexdigest() + "###%s" % key_index
        headers = {
            'Content-Type': 'application/json',
            'accept': 'application/json',
            'X-VERIFY': x_verify_header,
            'X-MERCHANT-ID': merchant_id,
            'accept': 'application/json'
        }
        async with aiohttp.ClientSession() as session:
            response = await session.get(url, headers=headers)
        if response.status == 200:
            auth_response = await response.json()
            if auth_response['data']['responseCode'] == 'SUCCESS':
                amount = auth_response['data']['amount'] / 100
                return await awaitPaymentSuccess(**genPaySuccessAttrs(self, txnid, amount, amount_received_in_inr=amount))      
            else:
                return self.write_api_response({}, False, "Payment Failed!!!")
        else:
            return self.write_api_response({}, False, "Wrong Credentials!!!")


class PaypalPostPayment(BaseHandler):
    async def post(self):
        data = escape.json_decode(self.request.body)
        order_id = data['order_id']
        PAYPAL_CLIENT = os.getenv('PAYPAL_CLIENT')
        PAYPAL_SECRET = os.getenv('PAYPAL_SECRET')
        
        # Get txnid from payment_temp_session table
        async with self.settings['pool'].acquire() as connection:
            q = "SELECT txnid FROM eg_%s_payment_temp_session WHERE gateway_txnid = $1" % self.eg_hosttable_prefix
            txn = await connection.fetchrow(q, order_id)
            # Get payment gateway info
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
            ft_custom_paypal_json = await connection.fetchval(q, 'ft_custom_paypal_json', self.eg_hosttable_prefix)
            if ft_custom_paypal_json:
                custom_paypal_json = escape.json_decode(ft_custom_paypal_json)
                PAYPAL_CLIENT, PAYPAL_SECRET = custom_paypal_json['client_id'], custom_paypal_json['client_secret']
        
        basicAuth = b64encode(('%s:%s' % (PAYPAL_CLIENT, PAYPAL_SECRET)).encode('utf-8'))
        headers = {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': 'Basic %s' % basicAuth.decode('utf-8')
        }
        auth_data = 'grant_type=client_credentials'
        async with aiohttp.ClientSession() as session:
            auth = await session.post(os.getenv('PAYPAL_OAUTH_API'), data=auth_data, headers=headers)
        if auth.status == 200:
            auth_response = await auth.json()
            if 'error' in auth_response:
                return self.write_api_response(0)
            headers = {
                'Authorization': 'Bearer %s' % auth_response['access_token'],
                'PayPal-Request-Id': 'USER%s' % txn['txnid'],
                'PayPal-Client-Metadata-Id': txn['txnid'],
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            }
            async with aiohttp.ClientSession() as session:
                payment = await session.post(os.getenv('PAYPAL_ORDER_API') + order_id +'/capture', headers=headers)
            # For successful payment capture, PayPal sends 201 response code.
            # Error reference: https://developer.paypal.com/docs/api/reference/api-responses/#http-status-codes
            if payment.status == 201:
                payment_response = await payment.json()
                if payment_response['status'] == 'COMPLETED':
                    gateway_txnid = payment_response['id']
                    amount = payment_response['purchase_units'][0]['payments']['captures'][0]['amount']['value']
                    amount_received_in_inr = None
                    # Allow paypal for client 
                    # 2         - testseries.careerbreeder.com
                    # 1732      - vrcommercesolution.com
                    # 1952      - demo-site-052f8a.edugorilla.com
                    # 2470      - tatbeki.ccc-edu.org
                    # 2669      - test.acetutorplus.com
                    # 2939      - portal.educlik.com
                    if self.eg_hosttable_prefix not in [2, 1732, 1952, 2470, 2669, 2939]:
                        amount_received_in_inr = 0
                    return await awaitPaymentSuccess(**genPaySuccessAttrs(self, gateway_txnid, amount, amount_received_in_inr=amount_received_in_inr))
                else:
                    return self.write_api_response(0)
            else:
                return self.write_api_response("", False, "Payment failed", payment.status)

class GoogleInAppPostPayment(BaseHandler):
    async def post(self):
        def getAccessTokenForDevAccount(self, app_acc_email):
            """
            Purpose of this function is to generate ACCESS_TOKEN from service account JSON
            """
            scope = "https://www.googleapis.com/auth/androidpublisher"
            acc_config_file_path = "%s/%s.json" % (os.getenv('GOOGLE_PLAY_SERVICE_ACCOUNT_PATH'), app_acc_email)
            if not os.path.exists(acc_config_file_path):
                self.settings['log'].info(" >> Email not registered for this app: %s" % acc_config_file_path)
                return None
            credentials = ServiceAccountCredentials.from_json_keyfile_name(acc_config_file_path, scope)
            access_token_info = credentials.get_access_token()
            return access_token_info.access_token

        data = escape.json_decode(self.request.body)
        order_id = data['data']['order_id']
        product_id = data['data']['product_id']
        purchase_token = data['data']['token']
        gateway_order_id = data['data']['gateway_order_id']

        xda_device = getFormattedXDAHeaders(self)

        if 'android' in xda_device:
            xda_package_name = xda_device.split(" | ")[2]

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT GDA.acc_email FROM eg_googleplay_dev_accounts AS GDA
                    INNER JOIN eg_android_app_packages AS AAP ON AAP.google_dev_account_id = GDA.id
                    WHERE AAP.package_name = $1
                    '''
                google_dev_account_email = await connection.fetchrow(q, xda_package_name) # Fetching primary email id of registered app

                q = '''
                    SELECT EAAEP.price FROM eg_%s_payment_temp_session AS EPTS
                    INNER JOIN eg_android_app_exam_packages AS EAAEP ON EPTS.package_id = EAAEP.exam_package_id
                    INNER JOIN eg_android_app_packages AS EAAP ON EAAP.id = EAAEP.android_app_package_id
                    WHERE EPTS.gateway_txnid = $1 AND EAAP.package_name = $2
                    ''' % self.eg_hosttable_prefix
                order_detail = await connection.fetchrow(q, order_id, xda_package_name) # Fetching price from order_id

            ACCESS_TOKEN = await IOLoop.current().run_in_executor(None, getAccessTokenForDevAccount, self, google_dev_account_email['acc_email']) # Generating Access token from the service account json file

            if ACCESS_TOKEN:
                product_purchase_status = {}
                # Related documentation for checking the status of purchase can be found on https://developers.google.com/android-publisher/api-ref/purchases/products/get
                url = "https://www.googleapis.com/androidpublisher/v3/applications/%s/purchases/products/%s/tokens/%s" % (xda_package_name, product_id, purchase_token)
                # Request for checking authenticity of transaction
                AUTH_HEADER = {'Authorization': 'Bearer %s' % ACCESS_TOKEN}
                async with aiohttp.ClientSession() as session:
                    resp = await session.get(url, headers=AUTH_HEADER)
                    if resp:
                        product_purchase_status = await resp.json()
                if "orderId" in product_purchase_status and product_purchase_status["orderId"] == gateway_order_id:
                    '''
                    Above check is neccessary as purchase_token is susceptible to replay attack.
                    '''

                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            # gateway_txnid is recieved after payment from google hence updating the table to update gateway_txnid.
                            q = "UPDATE eg_%s_payment_temp_session SET gateway_txnid = $1 WHERE txnid = $2" % self.eg_hosttable_prefix
                            await connection.execute(q, product_purchase_status["orderId"], order_id)

                    if "purchaseState" in product_purchase_status and product_purchase_status["purchaseState"] == 0: # purchaseState 0 means purchase successful
                        # Documentation for below request can be read here https://developers.google.com/android-publisher/api-ref/purchases/products/acknowledge
                        acknowledge_url = "https://www.googleapis.com/androidpublisher/v3/applications/%s/purchases/products/%s/tokens/%s:acknowledge" % (xda_package_name, product_id, purchase_token)

                        async with aiohttp.ClientSession() as session:
                            # Acknowledging in server is required as client can bypass acknowledgment on their end which will result in auto initiation of refund after 3 days.
                            await session.post(acknowledge_url, headers=AUTH_HEADER)
                            # Documentation for below request can be read here https://developers.google.com/android-publisher/api-ref/purchases/products/get
                            confirm_acknowledgement_url = "https://www.googleapis.com/androidpublisher/v3/applications/%s/purchases/products/%s/tokens/%s" % (xda_package_name, product_id, purchase_token)
                            res = await session.get(confirm_acknowledgement_url, headers=AUTH_HEADER)
                            purchase_data = await res.json()
                        if purchase_data['acknowledgementState']: # If acknowledgement is successful return success
                            return await awaitPaymentSuccess(**genPaySuccessAttrs(self, product_purchase_status["orderId"], order_detail['price']))
                        else:
                            return self.write_api_response("", False, "purchase unsuccessful, payment if deducted will be refunded in 3 days")
                    else: # purchaseState is not success
                        return self.write_api_response("", False, "purchase unsuccessful, payment if deducted will be refunded in 3 days")

                else: # Mismatch of orderId received from user and google
                    return self.write_api_response("", False, "order_id and purchase token mismatch")

            else: # ACCESS_TOKEN cannot be generated
                return self.write_api_response("", False, "Genration of Access token for checking purchase failed.")

        else: # xda_device is not android
            return self.write_api_response("", False, "Invalid Device")


class EdwaarPostPayment(BaseHandler):
    @authenticated
    async def post(self):
        EDWAAR_SAVE_ORDER_URL = os.getenv('EDWAAR_SAVE_ORDER_URL')
        EDWAAR_PARTNER_KEY = os.getenv('EDWAAR_PARTNER_KEY')
        EDWAAR_PARTNER_CODE = os.getenv('EDWAAR_PARTNER_CODE')
        EDWAAR_SALT = os.getenv('EDWAAR_SALT')

        data = escape.json_decode(self.request.body)
        gateway_txnid = data['gateway_txnid']

        # Get required data from payment_temp_session table
        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT EPTS.txnid, EPTS.package_id, EPTS.user_id, EPTS.amount::FLOAT, EEPWC.pack_curr_price::FLOAT, EC.coupon_code, EEP.validity::INT
                FROM eg_%s_payment_temp_session AS EPTS
                INNER JOIN eg_exam_packages AS EEP ON EEP.ID=EPTS.package_id
                INNER JOIN eg_%s_exam_package_wl_client AS EEPWC ON EEPWC.id=EEP.ID
                LEFT JOIN eg_%s_coupons AS EC ON EC.ID=EPTS.coupon_id
                WHERE EPTS.gateway_txnid=$1
                ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
            txn_data = await connection.fetchrow(q, gateway_txnid)
            if not txn_data:
                return self.write_api_response("", False, "Invalid transaction!")
            
            coupon_code, coupon_discount, package_actual_price = None, None, None
            if txn_data['coupon_code']:
                coupon_response = await checkCouponDiscount(self.settings['pool'], self.settings['log'], self.eg_hosttable_prefix, self.isMobile(), txn_data['coupon_code'], self.current_user, ts_package_id=txn_data['package_id'])
                if coupon_response['status']:
                    coupon_code = txn_data['coupon_code']
                    package_actual_price = txn_data['pack_curr_price']
                    coupon_discount = coupon_response['discount']

            q = 'SELECT meta_value FROM eg_%s_usermeta WHERE meta_key=$1 AND user_id=$2;' % self.eg_hosttable_prefix
            vle_id = await connection.fetchval(q, 'vle_id', self.current_user)
            if not vle_id:
                return self.write_api_response("", False, "VLE id missing!")

            q = 'SELECT user_email FROM eg_%s_users WHERE ID=$1;' % self.eg_hosttable_prefix
            user_email = await connection.fetchval(q, txn_data['user_id'])
            if not user_email:
                return self.write_api_response("", False, "User email missing!")

        # Save Order
        vle_session = self.get_cookie('vle_session')
        if not vle_session:
            return self.write_api_response("", False, "VLE session missing!")
        # generate hash string
        save_order_raw_string = '/vendor/apis/save_order#%s#%s' % (vle_id, EDWAAR_SALT)
        save_order_hash_string = await IOLoop.current().run_in_executor(None, sha512, save_order_raw_string.encode('utf-8'))
        # headers
        headers = {
            'content-type': 'application/json',
            'partner_key': EDWAAR_PARTNER_KEY,
            'partner_code': EDWAAR_PARTNER_CODE,
            'hash': save_order_hash_string.hexdigest()
        }
        save_order_params = {
            'vle_id': vle_id,
            'vle_session': vle_session,
            'service_name': 'EDUGORILLA Package Purchase Payment',
            'txn_ref_no': txn_data['txnid'],
            'edwaar_txn_id': gateway_txnid,
            'order_id': 'EDU%s' % txn_data['txnid'],
            'order_package_name': data['package_name'],
            'order_date': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'order_data': [{
                "name": data['package_name'],
                "description": data['package_name'],
                "price": txn_data['amount'],                                            
                "subscription": round(txn_data['validity']/30),
                "image_url": ""

            }],
            'order_status':'Delivered',
            'invoice_number': await IOLoop.current().run_in_executor(None, random.randint, 10000000, 99999999),
            'customer_unique_id': txn_data['user_id'],
            'customer_email': user_email,
            'redeemed_coupon': coupon_code,
            'discount_amount': coupon_discount,
            'package_actual_amount': package_actual_price
        }
        async with aiohttp.ClientSession() as session:
            save_order_res = await session.post(EDWAAR_SAVE_ORDER_URL, data=escape.json_encode(save_order_params), headers=headers)
            if save_order_res:
                response_ds = escape.json_decode(await save_order_res.text())
                if response_ds.get('result') == 'Success':
                    return await awaitPaymentSuccess(**genPaySuccessAttrs(self, gateway_txnid, txn_data['amount']))
                else:
                    self.write_api_response("", False, 'Transaction failed!')
            else:
                self.write_api_response("", False, 'Transaction error!')


# Webhook for payment confirmation
class PaymentWebhook(BaseHandler):
    async def post(self, gateway_type):
        def generateChecksumHashForMobikwik(data, secret_key):
            hash_string = hmac.new(bytes(secret_key.encode('utf-8')), bytes(data.encode('utf-8')), digestmod=sha256).hexdigest()
            return hash_string
        if gateway_type not in ['razor', 'paytm', 'mobik', 'paypl', 'phonepe', 'ybl_psa']:
            return
        '''
        gateway_txnid:- Payment gateway transaction id that is required to verify the payment
        amount:- Transaction amount
        '''
        gateway_txnid = None
        txnid = None
        amount = None
        amount_received_in_inr = None
        paid_via_payment_link_or_smart_collect = False
        payment_mode = None
        dump_data = "\n\n\nURL - %s\nDate - %s\nClient ID - %s\nGateway Type - %s" % (self.request.uri, datetime.now(), self.eg_hosttable_prefix, gateway_type)
        with open('webhook_data.log', 'a', encoding="utf-8") as f:
            f.write("%s" % dump_data)
        if gateway_type == 'razor':
            # Webhook Docs:- https://razorpay.com/docs/webhooks/
            raw_data = self.request.body
            razorpay_webhook_secret = os.getenv('RAZORPAY_WEBHOOK_SECRET')
            # Update razorpay_webhook_secret to clients secret if available
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = $2;
                    '''
                razor_pay_credentails = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_custom_razorpay')
            if razor_pay_credentails:
                webhook_secret = (escape.json_decode(razor_pay_credentails)).get("razorpay_webhook_secret", None)
                if webhook_secret:
                    razorpay_webhook_secret = webhook_secret
            # Need to set RAZORPAY_WEBHOOK_SECRET in server to verify the authenticity
            razorpay_hash = lambda msg: hmac.new(bytes(razorpay_webhook_secret, 'utf-8'), msg, sha256)
            sha = await IOLoop.current().run_in_executor(None, razorpay_hash, raw_data)
            razorpay_gen_hash= sha.hexdigest()
            razorpay_get_hash = self.request.headers['X-Razorpay-Signature']
            dump_data += "\nrazorpay_gen_hash: %s, razorpay_get_hash: %s, matching_condition: %s" % (razorpay_gen_hash, razorpay_get_hash, razorpay_gen_hash == razorpay_get_hash)
            with open('webhook_data.log', 'a', encoding="utf-8") as f:
                f.write(dump_data)
            if razorpay_gen_hash == razorpay_gen_hash:
                # The code is for testing purpose, it will be removed after testing
                # Dump razor pay webhook to identify the format.
                dump_data = '\n%s' % (str(raw_data))
                with open('webhook_data.log', 'a', encoding="utf-8") as f:
                    f.write(dump_data)
                
                data = escape.json_decode(raw_data)

                paid_via_payment_link_or_smart_collect = data['event'] in ['payment_link.paid', 'virtual_account.credited', 'qr_code.credited']
                # Used to handle error improve conditions, notes may be None or {} hence we used to get node and the txn_id if notes exits
                notes = data.get('payload',{}).get('payment_link',{}).get('entity', {}).get("notes", {})
                if notes and notes.get('txn_id', None) and data['event'] == 'payment_link.paid':
                    status = data['payload']['payment_link']['entity']['status'] == 'paid'
                    gateway_txnid = data['payload']['payment_link']['entity']['id']
                    txnid = data['payload']['payment_link']['entity']['notes']['txn_id']
                    amount = float(data['payload']['payment_link']['entity']['amount'])/100
                    payment_mode = 'razor'
                elif notes and notes.get('txn_id', None) and data['event'] == 'virtual_account.credited':
                    status = True
                    gateway_txnid = data['payload']['virtual_account']['entity']['id']
                    txnid = data['payload']['virtual_account']['entity']['notes']['txn_id']
                    amount = float(data['payload']['virtual_account']['entity']['amount_paid'])/100
                    payment_mode = 'bank_account'
                elif notes and notes.get('txn_id', None) and data['event'] == 'qr_code.credited':
                    status = True
                    gateway_txnid = data['payload']['qr_code']['entity']['id']
                    txnid = data['payload']['qr_code']['entity']['notes']['txn_id']
                    amount = float(data['payload']['qr_code']['entity']['payments_amount_received'])/100
                    payment_mode = 'qr'
                else:
                    status = data['payload']['payment']['entity']['status'] == 'captured'
                    gateway_txnid = data['payload']['payment']['entity']['order_id']
                    amount = int(data['payload']['payment']['entity']['amount'])/100
                    if 'base_amount' in data['payload']['payment']['entity']:
                        amount_received_in_inr = int(data['payload']['payment']['entity']['base_amount'])/100

                if not status:
                    return self.write_api_response("", code=204)
            else:
                return self.write_api_response("", code=204)

        elif gateway_type == 'paytm':
            # Webhook Docs:- https://developer.paytm.com/docs/payment-success-webhook/
            status = self.get_body_argument('STATUS')
            checksumhash = self.get_body_argument('CHECKSUMHASH')
            gateway_txnid = await self.sanitize_input(self.get_body_argument('ORDERID'))
            amount = float(self.get_body_argument('TXNAMOUNT'))
            if status == 'TXN_SUCCESS':
                data = dict()
                data['MID'] = os.getenv('PAYTM_MERCHANT_ID')
                data['ORDERID'] = gateway_txnid
                data['CHECKSUMHASH'] = checksumhash
                headers = {
                    'content-type': 'application/json'
                }
                # Check the authencity of the transaction
                async with aiohttp.ClientSession() as session:
                    res = await session.post(os.getenv('PAYTM_PAYMENT_VERIFY_URL'), data=escape.json_encode(data), headers=headers)
                if res:
                    res_data = await res.json()
                    if res_data['STATUS'] != 'TXN_SUCCESS':
                        return
                else:
                    return
            else:
                return

        elif gateway_type == 'mobik':
            # Webhook Doc:- https://github.com/Mobikwik/Integration-Documents/blob/master/PG-Integration-Document/Mobikwik%20Payment%20Gateway%20Push%20Notifications%20Document.pdf
            txn_data = self.get_body_argument('txnData')
            received_checksum = self.get_body_argument('checksum')

            generated_checksum = await IOLoop.current().run_in_executor(None, generateChecksumHashForMobikwik, txn_data, os.getenv('MOBIKWIK_SECRET_KEY'))
            if received_checksum != generated_checksum:
                return

            txn_data = escape.json_decode(txn_data)
            if txn_data['merchantIdentifier'] != os.getenv('MOBIKWIK_MERCHANT_IDENTIFIER'):
                return

            gateway_txnid = txn_data['txns'][0]['orderId']
            amount = txn_data['txns'][0]['amount']
            amount = int(amount)/100
        
        elif gateway_type == 'paypl':
            raw_data = escape.json_decode(self.request.body.decode("utf-8"))
            request_header = self.request.headers
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id = $2;"
                ft_custom_paypal_json = await connection.fetchval(q, 'ft_custom_paypal_json', self.eg_hosttable_prefix)
            
            custom_paypal_json = escape.json_decode(ft_custom_paypal_json)
            PAYPAL_CLIENT, PAYPAL_SECRET, WEBHOOK_ID = custom_paypal_json['client_id'], custom_paypal_json['client_secret'], custom_paypal_json['webhook_id']
            
            basicAuth = b64encode(('%s:%s' % (PAYPAL_CLIENT, PAYPAL_SECRET)).encode('utf-8'))
            headers = {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Authorization': 'Basic %s' % basicAuth.decode('utf-8')
            }
            auth_data = 'grant_type=client_credentials'
            async with aiohttp.ClientSession() as session:
                auth = await session.post(os.getenv('PAYPAL_OAUTH_API'), data=auth_data, headers=headers)
            if auth.status != 200:
                return
            
            auth_response = await auth.json()
            headers = {
                'Authorization': 'Bearer %s' % auth_response['access_token'],
                'Content-Type': 'application/json'
            }          
            webhook_data = {
                "transmission_id": request_header["Paypal-Transmission-Id"],
                "transmission_time": request_header["Paypal-Transmission-Time"],
                "cert_url": request_header["Paypal-Cert-Url"],
                "auth_algo": request_header["Paypal-Auth-Algo"],
                "transmission_sig": request_header["Paypal-Transmission-Sig"],
                "webhook_id": WEBHOOK_ID,
                "webhook_event": raw_data,
            }
            async with aiohttp.ClientSession() as session:
                verified_webhook = await session.post(os.getenv('PAYPAL_VERIFY_API'), data=escape.json_encode(webhook_data), headers=headers)
            
            if verified_webhook.status != 200:
                return
            response = await verified_webhook.json()
            if response['verification_status'] == 'FAILURE':
                return
            
            gateway_txnid = raw_data['resource']['id']
            amount = float(raw_data['resource']['purchase_units'][0]['amount']['value'])            

        elif gateway_type == 'phonepe':
            data = escape.json_decode(self.request.body.decode('UTF-8'))
            decoded_response = escape.json_decode(b64decode(data['response']).decode('UTF-8'))
            if decoded_response["code"] == "PAYMENT_SUCCESS":
                gateway_txnid = decoded_response['data']['merchantTransactionId']
                amount = int(decoded_response['data']['amount'])/100
            else:
                return                

        elif gateway_type == 'ybl_psa':
            return self.write_api_response(1)

        async with self.settings['pool'].acquire() as connection:
            # Get "origin_wl_id"
            if paid_via_payment_link_or_smart_collect:
                q = "SELECT COUNT(1) FROM eg_client_post_sales_transactions WHERE txn_id = $1;"
                if await connection.fetchval(q, txnid) ==  0:
                    return self.write_api_response("", code=204)
                target_user = "post_sales_client"
                origin_wl_id = self.settings['whitelabel_priviledge_client_id']
            else:
                q = "SELECT origin_wl_id FROM eg_payment_webhook_temp_session WHERE gateway_txnid = $1;"
                origin_wl_id = await connection.fetchval(q, gateway_txnid)
                target_user = "user"
                if origin_wl_id is None:
                    q = "SELECT origin_wl_id FROM eg_coupon_group_payment_temp_session WHERE gateway_txnid = $1;"
                    origin_wl_id = await connection.fetchval(q, gateway_txnid)
                    target_user = "admin"
                    if origin_wl_id is None:
                        return self.write_api_response("", code=204)

        # Create a self replica to be used by "genPaySuccessAttrs()" to create proper variables.
        # "genPaySuccessAttrs()" was created to prevent filter out the required variables from a real "self" (instance of BaseHandler).
        # This was done to prevent setting wrong expectation by not directly passing "self", as other attributes might not belong to the choosen "origin_wl_id"
        self_replica = lambda: None
        setattr(self_replica, "settings", {'pool': self.settings['pool']})
        setattr(self_replica, "eg_hosttable_prefix", origin_wl_id)
        setattr(self_replica, "x_device_auth_mech", None)
        setattr(self_replica, "write_api_response", self.write_api_response)
        setattr(self_replica, "redirect", self.redirect)
        if target_user == "user":
            await awaitPaymentSuccess(**genPaySuccessAttrs(self_replica, gateway_txnid, amount, called_by_webhook=True, amount_received_in_inr=amount_received_in_inr))
        elif target_user == "admin":
            await awaitCouponGroupPaymentSuccess(self, gateway_txnid)
        elif target_user == "post_sales_client":
            await awaitPostSalesPaymentSuccess(self, payment_mode, txnid, gateway_txnid, amount)


async def awaitPaymentSuccess(pool, eg_hosttable_prefix, x_device_auth_mech, handler_api_response, handler_redirect, gateway_txnid, amount, called_by_webhook=False, amount_received_in_inr=None, combined_pack=False):
    '''
    Argument details:
        • pool                  - DB connection pool key found in dictionary for "settings" attribute of "BaseHandler" instance defined in "handlers/base.py"
        • eg_hosttable_prefix   - Unique client id attribute of "BaseHandler" instance defined in "handlers/base.py"
        • x_device_auth_mech    - Device specific authentication mode attribute of "BaseHandler" instance defined in "handlers/base.py"
        • handler_api_response  - A refernce to handler "write_api_response()" for "BaseHandler" instance defined in "handlers/base.py"
        • handler_redirect      - A refernce to handler "redirect()" for "BaseHandler" instance defined in "handlers/base.py"
        • gateway_txnid         - Payment gateway transaction id that may be required for any verification purpose
        • amount                - Amount of transaction
        • called_by_webhook     - Boolean flag indication whether it was called by Webhook integration or not
        • amount_received_in_inr- For the transaction with international currency, the value of amount_received_in_inr will be evaluation of that currency in INR. It will be None for INR.
    To easily obtain arguments all the arguments from "self", use the function "genPaySuccessAttrs()" defined in settings.py

    Once the post-paymnet request is successfully verified, this function is triggered.
    It can be called by our own web/android client or via configured webhooks. Its designed such that payment flow is uniformly dealt via single function.
    As it can be called multiple times by the integrations like our-client and web-hooks, there are few differences, based on order of call.
    Depending on who calls this function first:
        1. Only first call will lead to moving data from "eg_payment_temp_session" to "eg_payment_transactions" with coupon data update
        2. Only first call will lead to an email confirmation sent by our servers to users, admin, affiliates, etc.
    Subsequent calls will at-least ignore the above 2 steps.

    Note: To distinguish between first and subsequent calls we are using the variable: "payment_already_completed"

    In general below is algorithm of this function:
        1. Delete and obtain the transaction record using "gateway_txnid" that was saved temporarily in "eg_payment_temp_session"
            • It may happen that the transaction record is not present in "eg_payment_temp_session".
            • It signifies that the payment was already approved.
            • In such cases we obtain the full payment details from "eg_payment_transactions" to continue with the remainign parts of this function
        2. If the the transaction record was found in "eg_payment_temp_session":
            • we approve the payment by updating it into table "eg_payment_transactions"
            • if coupon was also used, we update its usage count in table "eg_coupons"
        3. If called by webhook, delete the webhook entry in table "eg_payment_webhook_temp_session"
        4. Send email notifications to related parties based on the use case
        5. Update "eg_user_id_package_map" so that user can access the tests of the package
        6. Send response based on the payment gateways
    '''
    ############################################### TRANSACTION ########################################################
    ts_package_id, txnid, book_id, pi_package_id, vdco_id, ebco_id, lcco_id, erpsf_id = None, None, None, None, None, None, None, None
    gateway_type, transaction_id, client_earning_initiated_by_edugorilla = None, None, None
    payment_already_completed = False
    user_id = None

    async with pool.acquire() as connection:
        async with connection.transaction():
            # Complete transaction and update value of variables "gateway_type", "transaction_id", "payment_already_completed"
            q = "DELETE FROM eg_%s_payment_temp_session WHERE gateway_txnid=$1 RETURNING *;" % eg_hosttable_prefix
            temp_session = await connection.fetchrow(q, gateway_txnid)
            if temp_session:
                ts_package_id, txnid, book_id, pi_package_id, vdco_id, ebco_id, lcco_id, user_id, initiated_client_earning, date_created = temp_session['package_id'], temp_session['txnid'], temp_session['book_id'], temp_session['pi_package_id'], temp_session['video_course_id'], temp_session['ebook_course_id'], temp_session['live_class_course_id'], temp_session['user_id'], temp_session['client_earning'], temp_session['date_created']
                if 'erpsf_id' in temp_session:
                    erpsf_id = temp_session['erpsf_id']
                # Obtain gateway type
                gateway_type = temp_session['gateway_type']
                # Obtain extra order data
                extra_order_data = temp_session['extra_order_data']
                # Updaing eg_payment_transactions
                q = '''
                    INSERT INTO eg_%s_payment_transactions
                        (user_id, package_id, pi_package_id, book_id, video_course_id, ebook_course_id, live_class_course_id, extra_order_data, coupon_id, txnid, gateway_txnid, gateway_type, amount, client_earning, client_earning_relationship_id, xda_device_id, android_app_package_version_id, ref_user_id, amount_received_in_inr, date_created)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
                    RETURNING ID;
                    ''' % eg_hosttable_prefix
                transaction_id = await connection.fetchval(q, temp_session['user_id'], temp_session['package_id'], temp_session['pi_package_id'], temp_session['book_id'], temp_session['video_course_id'], temp_session['ebook_course_id'], temp_session['live_class_course_id'], temp_session['extra_order_data'], temp_session['coupon_id'], temp_session['txnid'], temp_session['gateway_txnid'], gateway_type, amount, temp_session['client_earning'], temp_session['client_earning_relationship_id'], temp_session['xda_device_id'], temp_session['android_app_package_version_id'], temp_session['ref_user_id'], amount_received_in_inr, date_created)
                if erpsf_id:
                    q = "UPDATE eg_%s_payment_transactions SET erpsf_id = $1 WHERE ID = $2;" % eg_hosttable_prefix
                    await connection.execute(q, erpsf_id, transaction_id)

                if initiated_client_earning:
                    # We check before converting it into float, because if the T+2 is not enabled, then this can be None
                    # Also there is a reason we are calling "client_earning_initiated_by_edugorilla" instead of "client_earning" because there is a
                    # service charge levied on this amount, and the actual "client_earning" will be less than it.
                    # Also we convert in into float as by default it would be of type "Decimal"
                    client_earning_initiated_by_edugorilla = float(initiated_client_earning)
                # Update coupon used count
                q = "UPDATE eg_%s_coupons SET activation_count = activation_count+1 WHERE ID=$1;" % eg_hosttable_prefix
                await connection.execute(q, temp_session['coupon_id'])
                # Update "eg_user_id_package_map" only if the purchased package was for Testseries.
                # There can be cases when instead of that the purchased package can be for PI or Book.
                if temp_session['package_id'] is not None:
                    # Updating eg_user_id_package_map
                    # This is a sort of duplication, but serves a purpose of quick lookup. Read description in "util/createTables.py" under table "eg_user_id_package_map"
                    q = "INSERT INTO eg_%s_user_id_package_map (user_id, package_id, transaction_id) VALUES ($1, $2, $3);" % eg_hosttable_prefix
                    await connection.execute(q, temp_session['user_id'], temp_session['package_id'], transaction_id)
            else:
                # Check whether payment is already completed. Otherwise return control from this point as the "gateway_txnid" is invalid
                q = "SELECT gateway_type, ID, txnid, package_id, user_id, video_course_id, live_class_course_id, ebook_course_id, extra_order_data, client_earning  FROM eg_%s_payment_transactions WHERE gateway_txnid=$1;" % eg_hosttable_prefix
                result = await connection.fetchrow(q, gateway_txnid)
                if result:
                    ts_package_id, txnid, vdco_id, ebco_id, lcco_id, user_id, extra_order_data, initiated_client_earning = result['package_id'], result['txnid'], result['video_course_id'], result['live_class_course_id'], result['ebook_course_id'], result['user_id'], result['extra_order_data'], result['client_earning']
                    payment_already_completed = True
                    gateway_type, transaction_id = result['gateway_type'], result['id']
                else:
                    # Return control as "gateway_txnid" is invalid
                    return handler_api_response("", msg="Invalid transaction", code=204)

            # Delete the temp reference saved in webhook table
            if called_by_webhook:
                q = "DELETE FROM eg_payment_webhook_temp_session WHERE gateway_txnid=$1;"
                await connection.execute(q, gateway_txnid)
    ####################################################################################################################

    # If ERP package was purchased, trigger ERP server to register it as well.
    if not payment_already_completed and erpsf_id:
        async with pool.acquire() as connection:
            # Get ERP config variables
            q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_erp';"
            db_result_ft_allow_erp = await connection.fetchval(q, eg_hosttable_prefix)
            # Get transaction details
            q = '''
                SELECT EU.user_email, SF.wp_product_id, PT.amount, PT.date_created
                FROM eg_%s_payment_transactions AS PT
                INNER JOIN eg_%s_users AS EU ON PT.user_id = EU.ID
                INNER JOIN eg_school_fees AS SF ON SF.ID = PT.erpsf_id AND SF.origin_wl_id = $2
                WHERE PT.ID = $1;
                ''' % (eg_hosttable_prefix, eg_hosttable_prefix)
            db_result_erp_transaction = await connection.fetchrow(q, transaction_id, eg_hosttable_prefix)
        if db_result_erp_transaction:
            # Update ERP server
            ft_allow_erp = escape.json_decode(db_result_ft_allow_erp)
            async with aiohttp.ClientSession() as session:
                erp_req_headers = {"Authorization": "Bearer %s" % ft_allow_erp['api_auth_token']}
                erp_req_url = "%s/wp-json/eg_shaman/v1/trigger_fee_payment_capture_changes" % ft_allow_erp['base_url']
                erp_req_body = {
                    'user_email': db_result_erp_transaction['user_email'],
                    'product_id': db_result_erp_transaction['wp_product_id'],
                    'eg_transaction_id': transaction_id,
                    'eg_transaction_amount': db_result_erp_transaction['amount'],
                    'eg_transaction_date': db_result_erp_transaction['date_created']
                }
                async with session.post(erp_req_url, data=erp_req_body, headers=erp_req_headers) as _:
                    pass
    ############################################## Update Transaction and Revenue Earnings ############################
    if temp_session:
        await updateTransactioAndRevenueEarning(pool, eg_hosttable_prefix, transaction_id, gateway_type, amount, extra_order_data, ts_package_id, initiated_client_earning, amount_received_in_inr)

    ############################################## NOTIFICATION ########################################################
    if not payment_already_completed and (ts_package_id or combined_pack or vdco_id or ebco_id or lcco_id):
        
        # The below notitiation only make sense when the purchased package is of Testseries type, and is designed to work only for that.
        # Hence we do an extra check for "ts_package_id", so that when its None (can happen when PI or Book is purchased)

        # Send notification to user
        if combined_pack:
            async with pool.acquire() as connection:
                # Fetching generic mail access key
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'generic_mail_access_key';"
                generic_mail_access_key = await connection.fetchval(q)

                video_course_name, live_class_course_name, ebook_course_name = None, None, None
                package_details = []
                course_names_list = []
                mock_test_and_course_string_list = []
                package_details_html, video_course_html, live_class_course_html, ebook_course_html, package_validity_access_string_html = "", "", "", "", ""
                if vdco_id or lcco_id or ebco_id:
                    mock_test_and_course_string_list.append('courses')
                if ts_package_id:
                    q = '''
                        SELECT EPWC.pack_name::TEXT, EP.validity::INT FROM eg_%s_exam_package_wl_client AS EPWC
                        INNER JOIN eg_exam_packages AS EP ON EP.ID = EPWC.ID
                        WHERE EPWC.id = $1;
                        ''' % eg_hosttable_prefix
                    db_result_package_details =  await connection.fetch(q, ts_package_id)
                    for _ in db_result_package_details:
                        package_details.append(_['pack_name'])
                        package_details.append(_['validity'])
                    mock_test_and_course_string_list.append('mock tests')
                    package_details_html = '''
                                            <tr>
                                                <td align="right" valign="top" style="color: #282829; font-weight: 600; font-size: 14px; width: 45%;">
                                                    Testseries <br>Package Name & Validity:
                                                </td>
                                                <td style="color: #282829; padding-left: 10px; font-size: 14px; vertical-align: middle;">{0} {1} Days</td>
                                            </tr>
                                            '''.format(package_details[0], package_details[1])

                    package_validity_access_string_html = '''
                                                        <tr>
                                                            <td  style="color: #282829; font-size: 14px; font-weight: 400; line-height:1.5">
                                                                and attempt all mock tests available in
                                                            </td>
                                                        </tr>
                                                        <tr>
                                                            <td  style="color: #282829; font-size: 14px; font-weight: 400; line-height:1.5">
                                                                you <span style="font-weight: 600;">{0}</span> package
                                                            </td>
                                                        </tr>
                                                        <tr>
                                                            <td  style="color: #282829; font-size: 14px; font-weight: 400; line-height:1.5">
                                                                for<span style="font-weight: 600;"> next {1} Days.</span> 
                                                            </td>
                                                        </tr>
                                                        '''.format(package_details[0], package_details[1])

                if vdco_id:
                    q = "SELECT course_name FROM eg_video_courses WHERE id = $1"
                    video_course_name =  await connection.fetchval(q, vdco_id)
                    video_course_html = '''
                        <tr>
                            <td align="right" valign="top" style="color: #282829; font-weight: 600; font-size: 14px; width: 45%;">
                                Video Course Name:
                            </td>
                            <td style="color: #282829; padding-left: 10px; font-size: 14px">
                                {0}
                            </td>
                        </tr>'''.format(video_course_name) 
                    course_names_list.append(video_course_name)
                if lcco_id:
                    q = "SELECT course_name FROM eg_live_class_courses WHERE id = $1"
                    live_class_course_name =  await connection.fetchval(q, lcco_id)
                    live_class_course_html = '''
                        <tr>
                            <td align="right" valign="top" style="color: #282829; font-weight: 600; font-size: 14px; width: 45%;">
                                Live Course Name:
                            </td>
                            <td style="color: #282829; padding-left: 10px; font-size: 14px">
                                {0}
                            </td>
                        </tr> '''.format(live_class_course_name)
                    course_names_list.append(live_class_course_name)
                if ebco_id:
                    q = "SELECT course_name FROM eg_ebook_courses WHERE id = $1"
                    ebook_course_name =  await connection.fetchval(q, ebco_id)
                    ebook_course_html = '''
                        <tr>
                            <td align="right" valign="top" style="color: #282829; font-weight: 600; font-size: 14px; width: 45%;">
                                E-Book Course Name:
                            </td>
                            <td style="color: #282829; padding-left: 10px; font-size: 14px">
                                {0}
                            </td>
                        </tr> '''.format(ebook_course_name)
                    course_names_list.append(ebook_course_name)

                q = "SELECT user_name, user_phone, user_email FROM eg_%s_users WHERE ID=$1;" % eg_hosttable_prefix
                user_details = await connection.fetchrow(q, user_id)
        
                # Get company basic details
                meta_keys = ['name_brand', 'contact_email', 'logo_header', 'url_facebook', 'url_twitter', 'url_youtube', 'url_linkedin']
                q = "SELECT meta_key, meta_value FROM eg_whitelabel_client_meta WHERE client_id=$1 AND meta_key=ANY($2::text[]);"
                # Get comapny's fqdn to get absolute path of image logo url
                fqdn = await connection.fetchval("SELECT fqdn FROM eg_whitelabel_clients WHERE ID=$1", eg_hosttable_prefix)
                meta_values = {_['meta_key']: _['meta_value'] for _ in  await connection.fetch(q, eg_hosttable_prefix, meta_keys)}
                DS = {
                    'company_name': meta_values['name_brand'],
                    'company_email': meta_values['contact_email'],
                    'company_logo_header_url': fqdn+meta_values['logo_header'],
                    'company_website_url': fqdn,
                    'company_facebook_url': meta_values['url_facebook'],
                    'company_twitter_url': meta_values['url_twitter'],
                    'company_youtube_url': meta_values['url_youtube'],
                    'company_linkedin_url': meta_values['url_linkedin']
                }
            
            mail_css = '''
                        <style type="text/css">
                            @media only screen and (min-width: 620px) {
                            .u-row {
                                width: 600px !important;
                            }
                            .u-row .u-col {
                                vertical-align: top;
                            }

                            .u-row .u-col-100 {
                                width: 600px !important;
                            }

                            }

                            @media (max-width: 620px) {
                            .u-row-container {
                                max-width: 100% !important;
                                padding-left: 0px !important;
                                padding-right: 0px !important;
                            }
                            .u-row .u-col {
                                min-width: 320px !important;
                                max-width: 100% !important;
                                display: block !important;
                            }
                            .u-row {
                                width: 100% !important;
                            }
                            .u-col {
                                width: 100% !important;
                            }
                            .u-col > div {
                                margin: 0 auto;
                            }
                            }
                            body {
                            margin: 0;
                            padding: 0;
                            }

                            table,
                            tr,
                            td {
                            vertical-align: top;
                            border-collapse: collapse;
                            }

                            .ie-container table,
                            .mso-container table {
                            table-layout: fixed;
                            }

                            * {
                            line-height: inherit;
                            }

                            a[x-apple-data-detectors='true'] {
                            color: inherit !important;
                            text-decoration: none !important;
                            }

                            table, td { color: #000000; } #u_body a { color: #0000ee; text-decoration: underline; }
                        </style>
                        '''
            
            with open('static/email_template.html', 'r') as file:
                file_content = file.read()
            mail_body = file_content.format(mail_css, DS['company_logo_header_url'], user_details['user_name'], '%s package%s' % (package_details[0], ', ' if course_names_list else '') if package_details else '', ', '.join(course_names_list[0:-1]) + ' and ' + course_names_list[-1] if len(course_names_list) > 1 else course_names_list[0] if course_names_list else '', " and ".join(mock_test_and_course_string_list) if len(mock_test_and_course_string_list) > 1 else mock_test_and_course_string_list[0], DS['company_website_url'],  user_details['user_email'],  " and ".join(mock_test_and_course_string_list) if len(mock_test_and_course_string_list) > 1 else mock_test_and_course_string_list[0],  package_details_html,  video_course_html,  live_class_course_html,  ebook_course_html,  paymentGatewayTypeReadable(gateway_type),  txnid,  DS['company_name'],  DS['company_website_url'], user_details['user_email'], user_details['user_email'], DS['company_twitter_url'], DS['company_facebook_url'], DS['company_youtube_url'], DS['company_linkedin_url'])

            json_data = {
                'action': 'send_generic_mail_notification',
                'user_ids': escape.json_encode([user_id]),
                'client_id': eg_hosttable_prefix,
                'generic_mail_access_key': generic_mail_access_key,
                'generic_mail_subject': '%s, your payment for package was successful. Start Practicing Now!' % (user_details['user_name']),
                'generic_mail_body': mail_body,
                'combined_pack' : combined_pack
            }
            url = '%s/api/v1/generic_handler' % os.getenv('HOME_URL')
            async with aiohttp.ClientSession() as session:
                await session.put(url, data=json_data)
        else:
            await sendMailNotification(pool, eg_hosttable_prefix, "PACK_PURCHASE", "USER", transaction_id)
        '''
        Send notification to admin only if T+2 is enabled. This is because we have updated the template for
        event "PACK_PURCHASE" and "COMPANY_ADMIN". This new template is intended to let the client know about his
        earnings. And therefore it has the shortcode for it in the template. Going ahead, we can do this
        assumption that only those client can avail the max services who have the T+2 enabled.
        '''
        if client_earning_initiated_by_edugorilla:
            await sendMailNotification(pool, eg_hosttable_prefix, "PACK_PURCHASE", "COMPANY_ADMIN", transaction_id)

            # Get "client's phone number" and "client's earning" for sending the message
            meta_keys = ['contact_no', 'json_owner_details']
            async with pool.acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = $1 AND meta_key = ANY($2::text[]);
                    '''
                db_result = await connection.fetch(q, eg_hosttable_prefix, meta_keys)
            db_result = {row['meta_key']: row['meta_value'] for row in db_result}

            # While evaluating, give preference to the keys of owner. When not available, fallback to the website contact number
            owner_contact_no = None
            if db_result.get('json_owner_details', "").strip():
                json_owner_details = escape.json_decode(db_result.get('json_owner_details', "{}"))
                if "numbers" in json_owner_details and json_owner_details["numbers"][0].strip():
                    owner_contact_no = json_owner_details["numbers"][0].strip()
            if not owner_contact_no and db_result.get('contact_no', '').strip():
                owner_contact_no = db_result['contact_no']

            if owner_contact_no:
                # There is reason we are not saving actual client earning in the database, as the service commission by Razorpay is
                # bound to change. Hence by default in DB we save the actual amount initiated by EduGorilla.
                # As of now the way we arrive at this value is as below = 0.25% + 18% of 0.25%
                # Also we are using "round" 2 times, to re-create the way razorpay calculates on their end
                service_charge_gst = round(client_earning_initiated_by_edugorilla*0.00295, 2)
                client_earning = round(client_earning_initiated_by_edugorilla - service_charge_gst, 2)
                msg_args_ds = {"client_earning": client_earning, 'name_brand': "Edugorilla"}
                await sendSMS(pool, owner_contact_no, m_type=3, eg_hosttable_prefix=eg_hosttable_prefix, msg_args_ds=msg_args_ds)
        if float(amount) > 0:
            # Send notification to affiliate only if amount is greater than 0
            await sendMailNotification(pool, eg_hosttable_prefix, "PACK_PURCHASE", "AFFILIATE", transaction_id)
    ####################################################################################################################

    ############################################## RESPONSE ############################################################
    # If its called by webhook then just create a default response and return control.
    # Its done because no genuine client is waiting based on "x_device_auth_mech" waiting for a response
    if called_by_webhook:
        return handler_api_response(1)

    # Write proper resposne to be sent to the client for non-webhook cases
    if gateway_type is not None:
        # Extra data in success_uri_data needs to be sent when testseries package is purchased.
        db_result_ts_pack_data, db_result_book_data, pi_pack_price = None, None, 0
        ########################################################################################################
        async with pool.acquire() as connection:
            # Purpose of this query is to satisfy the need of package_name and validity for google e-commerce analytics tacking and mo engage tracking (because the old query written below will not generalize for other type of packages).
            # TODO: Make the below query appropriate for other types of package purchases
            if ts_package_id is not None:
                q = '''
                    SELECT EEPWC.pack_name, EEPWC.pack_curr_price, EP.validity, L0.ID AS l0_id
                    FROM eg_%s_exam_package_wl_client AS EEPWC
                    INNER JOIN eg_exam_packages AS EP ON EEPWC.id = EP.id
                    INNER JOIN eg_l3_id_package_map AS LIPM ON LIPM.package_id=EP.ID
                    INNER JOIN eg_sections AS L3 ON L3.ID=LIPM.l3_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID=L1.parent_id
                    WHERE EEPWC.id = $1
                    GROUP BY (EEPWC.pack_name, EEPWC.pack_curr_price, EP.validity, L0.ID);
                    ''' % eg_hosttable_prefix
                db_result_ts_pack_data = await connection.fetchrow(q, ts_package_id)
            if book_id is not None:
                q = 'SELECT book_title, book_subtitle, curr_price::FLOAT FROM eg_book_details WHERE ID = $1'
                db_result_book_data = await connection.fetchrow(q, book_id)
            if pi_package_id is not None:
                q = 'SELECT curr_price FROM eg_personal_interview_packages WHERE ID = $1'
                pi_pack_price = await connection.fetchval(q, pi_package_id)

        bought_ts_package_name = db_result_ts_pack_data['pack_name'] if ts_package_id else ''
        bought_ts_package_current_price = db_result_ts_pack_data['pack_curr_price'] if ts_package_id else ''
        bought_ts_package_validity = db_result_ts_pack_data['validity'] if ts_package_id else ''
        bought_ts_package_category_id = db_result_ts_pack_data['l0_id'] if ts_package_id else ''

        bought_book_name = "%s %s" % (db_result_book_data['book_title'], db_result_book_data['book_subtitle']) if book_id else ''
        bought_book_current_price = db_result_book_data['curr_price'] if book_id else ''

        success_uri_data = b64encode(("%s+%s+%s+%s+%s+%s+%s+%s+%s+%s+%s+%s+%s+%s+%s" % (
            amount,
            getCurrentTime().timestamp(),
            txnid,
            ts_package_id,
            urllib.parse.quote(bought_ts_package_name),
            bought_ts_package_validity,
            gateway_type,
            bought_ts_package_category_id,
            bought_ts_package_current_price,
            book_id,
            urllib.parse.quote(bought_book_name),
            bought_book_current_price,
            pi_package_id,
            pi_pack_price,
            erpsf_id
        )).encode()).decode()
        # bought_ts_package_name is url encoded as the package name can have plus (+) sign which can break the logic, similar case can arise if we change the separator in front end logic.
        ########################################################################################################

        if gateway_type in ['payu', 'paytm', 'mobik', 'phonepe']:
            if x_device_auth_mech == 'header_based':
                handler_api_response(1)
            else:
                handler_redirect("/payment/success?q=%s" % success_uri_data)
        elif gateway_type in ['razor', 'paypl', 'googl', 'apple', 'edwar', 'stripe']:
            if x_device_auth_mech == 'header_based':
                handler_api_response(1)
            else:
                handler_api_response({'status': 1, 'uri': success_uri_data})
        elif gateway_type == 'COD':
            # Control comes here from wl_admin.py by explicitly calling this function. As of now it doesn't needs any explicitlt response
            pass
        elif gateway_type == '-':
            if x_device_auth_mech == 'header_based':
                handler_api_response(1)
            else:
                handler_redirect("/payment/success?q=%s" % success_uri_data)
        else:
            handler_api_response("", False, "Inavlid gateway type: %s" % gateway_type)
    else:
        handler_api_response("", False, "No matching gateway_txnid found in database: %s" % gateway_txnid)
    ####################################################################################################################


async def awaitCouponGroupPaymentSuccess(self, gateway_txnid):
    '''
    Post success handler for coupon paymnet. Also responsible for alloting coupons via `generateType3Coupons()`
    '''
    async with self.settings['pool'].acquire() as connection:
        async with connection.transaction():
            q = "DELETE FROM eg_coupon_group_payment_temp_session WHERE gateway_txnid=$1 RETURNING *;"
            temp_session = await connection.fetchrow(q, gateway_txnid)
            self.settings['log'].info(" ## DB_CALL: Deleted the row for transaction id %s in table eg_payment_temp_session" % gateway_txnid)
            if temp_session:
                # Updaing eg_coupon_group_payments 
                q = "INSERT INTO eg_coupon_group_payments(origin_wl_id, user_id, coupongroup_id, txnid, gateway_txnid, gateway_type, quantity, amount) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *;"
                result = await connection.fetchrow(q, temp_session['origin_wl_id'], self.current_user, temp_session['coupongroup_id'], temp_session['txnid'], gateway_txnid, temp_session['gateway_type'], temp_session['quantity'], temp_session['amount'])
                # Get the coupon group code to be used in coupon name
                q = "SELECT group_code FROM eg_coupon_groups WHERE id=$1;"
                group_code = await connection.fetchval(q, result['coupongroup_id'])
                # Get batch_id which is sum of last batch_id and length of last batch size
                q = '''
                    SELECT batch_id, COUNT(1) AS coupon_count
                    FROM eg_%s_coupons
                    WHERE batch_id IS NOT NULL
                    GROUP BY batch_id
                    ORDER BY batch_id DESC
                    LIMIT 1;
                    ''' % self.eg_hosttable_prefix
                coupon_batch_data = await connection.fetchrow(q)
                batch_id = coupon_batch_data['batch_id'] + coupon_batch_data['coupon_count'] if coupon_batch_data else 1
                # Allocate new coupons
                date_created = await generateType3Coupons(connection, self.eg_hosttable_prefix, result['coupongroup_id'], group_code, result['quantity'], batch_id)
            else:
                raise Exception

    # Send mail notification. This is outside the previous connection, as generated coupons won't be commited to table before connection close
    ds_couponpurchase = {'user_id': self.current_user, 'date_created': date_created}
    await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "DASHBOARD_COUPONPURCHASE", "COMPANY_ADMIN", ds_couponpurchase)

    # Update the coupon pop-up JSON
    async with self.settings['pool'].acquire() as connection:
        async with connection.transaction():
            await updateCouponPopupJSON(connection, self.eg_hosttable_prefix)
    return self.write_api_response(1)


async def awaitPostSalesPaymentSuccess(self, payment_mode, txnid, gateway_id, amount):
    async def cancelPaymentLink(razor_pay_credentials_psa, payment_link_id):
        headers = {'Content-type': 'application/json'}
        url = 'https://%s:%s@%s/v1/payment_links/%s/cancel' % (razor_pay_credentials_psa['razor_pay_credentials_psa_key'], razor_pay_credentials_psa['razor_pay_credentials_psa_secret'], os.getenv('RAZORPAY_API_DOMAIN'), payment_link_id)
        async with aiohttp.ClientSession() as session:
            await session.post(url, headers=headers)

    async def closeQrCode(razor_pay_credentials_psa, qr_code_id):
        headers = {'Content-type': 'application/json'}
        url = 'https://%s:%s@%s/v1/payments/qr_codes/%s/close' % (razor_pay_credentials_psa['razor_pay_credentials_psa_key'], razor_pay_credentials_psa['razor_pay_credentials_psa_secret'], os.getenv('RAZORPAY_API_DOMAIN'), qr_code_id)
        async with aiohttp.ClientSession() as session:
            await session.post(url, headers=headers)

    async def closeBankAccount(razor_pay_credentials_psa, bank_account_id):
        headers = {'Content-type': 'application/json'}
        url = 'https://%s:%s@%s/v1/virtual_accounts/%s/close' % (razor_pay_credentials_psa['razor_pay_credentials_psa_key'], razor_pay_credentials_psa['razor_pay_credentials_psa_secret'], os.getenv('RAZORPAY_API_DOMAIN'), bank_account_id)
        async with aiohttp.ClientSession() as session:
            await session.post(url, headers=headers)

    async with self.settings['pool'].acquire() as connection:
        # If the transaction is already paid, then return 1
        q = """
            SELECT is_paid
            FROM eg_client_post_sales_transactions
            WHERE txn_id = $1 AND amount_received = $2;
            """
        is_paid = await connection.fetchval(q, txnid, str(amount))
        if is_paid:
            return self.write_api_response(1)

        async with connection.transaction():
            q = '''
                UPDATE eg_client_post_sales_transactions
                SET payment_mode = $1, gateway_id = $2, is_paid = TRUE, payment_received_date = NOW() AT TIME ZONE 'UTC'
                WHERE txn_id = $3 AND amount_received = $4
                RETURNING all_payment_mode_details, global_user_raised_by, name, email_id, mobile, client_deal_id, payment_received_date;
                '''
            db_result_txn_details = await connection.fetchrow(q, payment_mode, gateway_id, txnid, str(amount))
        if not db_result_txn_details:
            return self.write_api_response("", code=204)
        q = "SELECT user_name, user_email FROM eg_global_users WHERE ID = $1;"
        db_result_bda_details = await connection.fetchrow(q, db_result_txn_details['global_user_raised_by'])

        q = '''
            SELECT CPS.lead_squared_id, CPS.total_deal_amount, CPS.total_deal_amount - SUM(CPST.amount_received) AS due_payment, CPS.deal_data, CPS.gst_exclusive_amount, CPS.gst_exclusive_amount - SUM(CPST.gst_exclusive_amount) AS gst_exclusive_due_payment
            FROM eg_client_deals_for_post_sales AS CPS
            INNER JOIN eg_client_post_sales_transactions AS CPST ON CPST.client_deal_id = CPS.ID  
            WHERE CPST.is_paid and CPS.ID = $1 
            GROUP BY CPS.ID;
            '''
        db_result_client_id_and_amounts = await connection.fetchrow(q, db_result_txn_details['client_deal_id'])

        q = '''
            SELECT meta_key, meta_value
            FROM eg_general_configurations_data
            WHERE meta_key IN ('razor_pay_credentials_psa_key', 'razor_pay_credentials_psa_secret');
            '''
        db_result_razorpay_credentials = await connection.fetch(q)
        if not db_result_razorpay_credentials:
            return self.write_api_response("", code=204)
        razor_pay_credentials_psa = {row['meta_key']: row['meta_value'] for row in db_result_razorpay_credentials}

    client_name = db_result_txn_details['name']
    client_email_id = db_result_txn_details['email_id']
    client_mobile = db_result_txn_details['mobile']
    bda_name = db_result_bda_details['user_name']
    bda_email_id = db_result_bda_details['user_email']
    all_payment_mode_details       = escape.json_decode(db_result_txn_details['all_payment_mode_details'])
    payment_received_datetime      = db_result_txn_details['payment_received_date'].strftime("%Y-%m-%d %H:%M:%S")
    deal_data                      = escape.json_decode(db_result_client_id_and_amounts['deal_data'])
    deal_gst_exclusive_amount      = db_result_client_id_and_amounts['gst_exclusive_amount']
    deal_gst_exclusive_due_payment = db_result_client_id_and_amounts['gst_exclusive_due_payment']
    deal_pending_amount            = db_result_client_id_and_amounts['due_payment']
    lead_squared_id                = db_result_client_id_and_amounts['lead_squared_id']

    del all_payment_mode_details[payment_mode]

    for payment_mode, mode_details in all_payment_mode_details.items():
        if payment_mode == 'razor':
            await cancelPaymentLink(razor_pay_credentials_psa, mode_details['gateway_id'])
        elif payment_mode == 'bank_account':
            await closeBankAccount(razor_pay_credentials_psa, mode_details['gateway_id'])
        elif payment_mode == 'qr':
            await closeQrCode(razor_pay_credentials_psa, mode_details['gateway_id'])

    email_body = '''
        <p>Dear %s,<br/><br/></p>
        <p>We are pleased to inform you that %s has successfully completed the payment. Below are their contact details:<br/><br/></p>
        <p>
            <table border="1" cellspacing="0" align="center" cellpadding="5">
                <tr><th><b>Customer ID:</b></th><td>%s</td></tr>
                <tr><th><b>Name:</b></th><td>%s</td></tr>
                <tr><th><b>Email ID:</b></th><td>%s</td></tr>
                <tr><th><b>Phone Number:</b></th><td>%s</td></tr>
                <tr><th><b>Transaction ID:</b></th><td>%s</td></tr>
                <tr><th><b>Deal Amount:</b></th><td>₹%s</td></tr>
                <tr><th><b>Amount:</b></th><td>₹%s</td></tr>
                <tr><th><b>Due Amount:</b></th><td>₹%s</td></tr>
            </table>
        </p>
        <br/><br/>
        <p>If you need any further information or assistance, you can check from Global User.</p>
        ''' % (bda_name, client_name, lead_squared_id, client_name, client_email_id, client_mobile, txnid, "{:,}".format(db_result_client_id_and_amounts['total_deal_amount']), "{:,}".format(amount), "{:,}".format(deal_pending_amount))

    email_ds = {
        'generic_mail_subject': 'Transaction Confirmation: %s Payment Successful of ₹%s' % (client_name, "{:,}".format(amount)),
        'generic_mail_body': email_body,
        'user_email': bda_email_id,
        'user_name': bda_name,
        'company_logo_header_url': '%s%s' % (self.settings['whitelabel_clientlist'][self.request.host]['fqdn'], self.settings['whitelabel_clientlist'][self.request.host]['logo_header'])
    }
    if self.request.host == 'testseries.edugorilla.com':
        # During testing we don't intend to send mails to other teams
        email_ds['cc_user_emails'] = [
            'gibbonaccounts@edugorilla.com',    # Accounts Team
            'meenakshi@edugorilla.org'        # Support Team
        ]

        ################### Send email to the deal owner's reporting manager too ###################

        leadsquared_user_hierarchy_flattened_file_path = "util/generate/leadsquared_user_hierarchy_flattened.json"
        with open(leadsquared_user_hierarchy_flattened_file_path, "r", encoding="utf-8") as f:
            leadsquared_user_hierarchy_flattened = escape.json_decode((f.read()))

        reporting_manager_email = leadsquared_user_hierarchy_flattened.get(bda_email_id)
        if reporting_manager_email:
            email_ds["cc_user_emails"].append(reporting_manager_email)

        #############################################################################################
    await sendMailNotification(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], "GENERIC_MAIL", "USER", email_ds)

    email_body = '''
        <p>Dear %s,<br/><br/></p>
        <p>We hope you're doing well.<br/><br/></p>
        <p>We are delighted to confirm that your recent payment has been successfully processed. Your ongoing trust and support mean the world to us, as we are fully dedicated to delivering top-notch services to you.<br/><br/></p>
        <p>Below are the payment details for your records:<br/><br/></p>
        <p>
            <table border="1" cellspacing="0" align="center" cellpadding="5">
                <tr><th><b>Customer ID:</b></th><td>%s</td></tr>
                <tr><th><b>Transaction ID:</b></th><td>%s</td></tr>
                <tr><th><b>Deal Amount:</b></th><td>₹%s</td></tr>
                <tr><th><b>Amount:</b></th><td>₹%s</td></tr>
                <tr><th><b>Due Amount:</b></th><td>₹%s</td></tr>
            </table>
        </p>
        <br/><br/>
        <p>Please keep these details handy for your records.<br/><br/></p>
        <p>For any questions, feel free to reach out to our customer support team at Customer Support Number: <a href="tel:+0522-3514751">0522-3514751</a> or WhatsApp Number: <a href="https://wa.me/+916393209453">+91-6393209453</a>, or via email at <a href="mailto:support@edugorilla.com" target="_blank">support@edugorilla.com</a><br/><br/></p>
        <p>Thank you for choosing EduGorilla. We eagerly anticipate the opportunity to serve you again in the future.</p>
        ''' % (client_name, lead_squared_id, txnid, "{:,}".format(db_result_client_id_and_amounts['total_deal_amount']), "{:,}".format(amount), "{:,}".format(deal_pending_amount))

    email_ds = {
        'generic_mail_subject': 'Payment Confirmation: Payment Successful of ₹%s' % ("{:,}".format(amount)),
        'generic_mail_body': email_body,
        'user_email': client_email_id,
        'user_name': client_name,
        'company_logo_header_url': '%s%s' % (self.settings['whitelabel_clientlist'][self.request.host]['fqdn'], self.settings['whitelabel_clientlist'][self.request.host]['logo_header'])
    }
    await sendMailNotification(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], "GENERIC_MAIL", "USER", email_ds)

    #####################################################################
    # Create a sales activity on leadsquare for the current transaction #
    #####################################################################

    # Get the leadsquared keys
    async with self.settings['pool'].acquire() as connection:
        q = '''
            SELECT key_name, key_value
            FROM eg_cached_data_per_portal
            WHERE origin_wl_id = $1 AND key_name = ANY($2::TEXT[]);
            '''
        db_result_leadsquared_data = await connection.fetch(q, 1, ['leadsquared_access_key', 'leadsquared_secret_key'])
        leadsqured_keys = {
            res['key_name']: res['key_value'] for res in db_result_leadsquared_data
        }

        q = '''
            SELECT bda_sales_amount
            FROM eg_client_post_sales_transactions
            WHERE txn_id = $1;
            '''
        txn_cur_bda_sales_amount = await connection.fetchval(q, txnid)

    # Read the flattened JSON of the products
    post_sales_products_json_flattended_path = 'util/generate/post_sales_products_json_flattended.json'
    with open(post_sales_products_json_flattended_path, 'r', encoding='utf-8') as file:
        post_sales_products_json_flattended = escape.json_decode(file.read())

    # Get the product description
    product_description = ''
    for prod_id_or_name, prod_details in deal_data['sold_products'].items():
        prod_name = post_sales_products_json_flattended.get(prod_id_or_name, {}).get('name', '')
        if prod_id_or_name == 'gibboncombo':
            prod_name = 'Combo Price - Essential Addons'
        # Add all the products being sold in the deal
        product_description += '%s %s |' % (prod_name, 'X %s' % prod_details['units'] if 'units' in prod_details else '')

    # Leadsquared currently has 1 req/sec rate limit and therefore chances are high for failure. That is why we are doing via "while" loop.
    # Set the headers and params common for both the requests
    headers = {'Content-Type': 'application/json'}
    params = {
        'accessKey': leadsqured_keys['leadsquared_access_key'],
        'secretKey': leadsqured_keys['leadsquared_secret_key']
    }
    prospect_id = None
    while prospect_id is None:
        async with aiohttp.ClientSession() as session:
            # Get ProspectID for the current customer
            url = 'https://api-in21.leadsquared.com/v2/LeadManagement.svc/Leads.Get'
            data = {
                'Parameter': {
                    'LookupName': 'ProspectAutoId',
                    'LookupValue': int(lead_squared_id),
                    'SqlOperator': '='
                },
                'Columns': {
                    'Include_CSV': 'ProspectAutoId, ProspectID'
                }
            }
            resp = await session.post(url, headers=headers, params=params, json=data)
            if resp.status != 200:
                await asyncio.sleep(2)
            else:
                resp_json = await resp.json()
                prospect_id = resp_json[0]['ProspectID']

    # Leadsquared currently has 1 req/sec rate limit and therefore chances are high for failure. That is why we are doing via "while" loop.
    sales_activity_marked = False
    while not sales_activity_marked:
        async with aiohttp.ClientSession() as session:
            # Create the sales activity
            url = 'https://api-in21.leadsquared.com/v2/SalesActivity.svc/Create'
            data = {
                'ProspectId': prospect_id,
                'Status': 'Won',
                'ProductSku': '13',
                'Revenue': float(txn_cur_bda_sales_amount),
                'SalesOwnerEmail': bda_email_id,
                'mx_Custom_13': product_description,
                'mx_Custom_9': float(deal_gst_exclusive_amount),
                'mx_Custom_10': float(deal_gst_exclusive_due_payment),
                'SalesDate': payment_received_datetime,
                'mx_Custom_12': txnid
            }
            resp = await session.post(url, headers=headers, params=params, json=data)
            if resp.status != 200:
                await asyncio.sleep(2)
            else:
                sales_activity_marked = True

    return self.write_api_response(1)


# Ajax Exam Name Search
class ExamNameAjaxSearch(BaseHandler):
    async def post(self):
        '''
        This is our serach API which searches for exam names using 2 tables: "eg_exams" and "eg_exams_tag_name"
        The serach on "eg_exams" is case in-sensitive as its more schema is more content oriented. This aspect can definitely be improved ones it becomes the bottleneck.
        However the search on "eg_exams_tag_name" is case sensitive as it was designed for setrach improvement from its inception.

        Note: you will also find a variable "IDS_TO_SKIP". These are the ids which have no exams at L5 level. And thus shouldn't appear in search.
        Currently as there is no provision to hide L2's, we are hardcoding their values here.
        TODO: Create a mechanism to efficiently find it dynamically
        '''
        IDS_TO_SKIP = [314]
        response_ds = []
        data = escape.json_decode(self.request.body)
        primary_search_keyword = data.get('keyword')
        if primary_search_keyword:
            # Sanitize input as it will be directly used in database
            primary_search_keyword = await self.sanitize_input(primary_search_keyword)
            # We need to lower the original name because the tags search name are always stored in lower casing for serach optimization.
            # However we don't necessarily do that for "primary_search_keyword" as its serach is made directly on "eg_exams" which is more
            # content oriented than having a seach orientation purpose like "eg_exams_tag_name" table
            primary_search_keyword = '%{0}%'.format(primary_search_keyword)
            tag_search_keyword = primary_search_keyword.lower()

            async with self.settings['pool'].acquire() as connection:
                # In the query below "ORDER BY EE.level DESC" is exteremely important so that we can make the assumption that all the L2s
                # are encountered before L1. This assumption is used to give preference to an L2 when there exists an L1 with the same name.
                # This property is exploited using the variable "selected_l2_name" also described below.
                # we have used regexp_replace to remove special characters in search
                q = '''
                    SELECT * FROM
                        (SELECT DISTINCT ON (display_exam_name) EE.ID, COALESCE(EES.exam_name, EE.exam_name) AS display_exam_name, EE.level, CASE WHEN EES.exam_name IS NULL THEN ETN.display_name END AS display_name, COALESCE(EES.image_url, EE.image_url) AS image_url
                        FROM eg_exams AS EE
                        INNER JOIN eg_%s_exam_subscription AS EES ON EE.ID = EES.ID
                        LEFT JOIN eg_exams_tag_name_mapping AS ETNM ON ETNM.exam_id = EE.ID
                        LEFT JOIN eg_exams_tag_name AS ETN ON ETN.ID = ETNM.tag_id
                        WHERE EE.ID != ALL($1::int[]) AND (regexp_replace(COALESCE(EES.exam_name, EE.exam_name), '[^\w\s]', '', 'g') ILIKE $2 OR regexp_replace(ETN.search_name, '[^\w\s]', '', 'g') LIKE $3)) AS SR
                    ORDER BY SR.level DESC, SR.display_exam_name ASC;
                    ''' % (self.eg_hosttable_prefix)
                search_results = await connection.fetch(q, IDS_TO_SKIP, primary_search_keyword, tag_search_keyword)
            '''
            The utility of some used variables is described below:
                • selected_l2_name
                    This variable stores the set of "l2_name" added to "response_ds".
                    Its utility is to quickly ignore the given "l1_name" when a "l2_name" name exists having the same name.
                    This happens when an L1 has only 1 L2 child and its created such both have the same name.

            Also "l2_name" repetition is not checked because same L2 name is never allowed to be created within the same L1.
            Hence if 2 "l2_name" is similar, this implies that they come from different L1 and are thus genuine.
            '''
            selected_l2_names = set()

            for row in search_results:
                exam_name, url, image_url = row['display_exam_name'], "", row['image_url']
                if image_url is None:
                    image_url = '/static/images/default_exam.png'
                if row['display_name'] is not None:
                    # Append search tag display name
                    exam_name += " (%s)" % row['display_name']

                if row['level'] == 0:
                    # Generate URL
                    url = '/exams/%s/%s' % (seo_transform(exam_name), row['id'])
                elif row['level'] == 1:
                    # Uniqueness check
                    if exam_name in selected_l2_names:
                        continue
                    # Generate URL
                    url = '/ecatalog/%s/%s' % (row['id'], seo_transform(exam_name))
                elif row['level'] == 2:
                    # Generate URL
                    url = '/tests/%s/%s' % (row['id'], seo_transform(exam_name))
                    # Update uniqueness check variables
                    selected_l2_names.add(exam_name)

                response_ds.append({
                    'name': exam_name,
                    'url': url,
                    'image_url': image_url
                })
        self.write_api_response(response_ds)


# Take Feedback from users
class TakeFeedBack_FromUsers(BaseHandler):
    @authenticated
    async def post(self):
        '''
        There are 4 query types coming from android app which are used to distinguish the user query in Freshdesk:
            • Question
            • Problem
            • Feedback
            • Other
        '''
        DS = dict()
        data = escape.json_decode(self.request.body)
        sub, desc, query_type = data.get('sub'), data.get('desc'), data.get('type')
        if sub and desc:
            async with self.settings['pool'].acquire() as connection:
                # Fetch user data
                q = "SELECT user_name, user_email, user_phone FROM eg_%s_users WHERE id=$1;" % self.eg_hosttable_prefix
                user_result = await connection.fetchrow(q, self.current_user)
            if user_result:
                url = os.getenv('FRESHDESK_URL')+"/api/v2/tickets"
                headers = {'Content-Type':'application/json'}
                if self.isMobile() == 'android':
                    subject = "Android ('%s')" % sub
                if self.isMobile() == 'ios':
                    subject = "iOS ('%s')" % sub
                ticket = {
                    'subject': subject,
                    'description': desc,
                    'name': user_result['user_name'],
                    'email': user_result['user_email'],
                    'phone': user_result['user_phone'],
                    'type': query_type,
                    'priority': 1,
                    'status': 2
                }
                # Calling FRESHDESK api to create ticket
                async with aiohttp.ClientSession() as session:
                    await session.post(url, auth = aiohttp.helpers.BasicAuth(os.getenv('FRESHDESK_API_KEY'), 'x'), headers = headers, data = escape.json_encode(ticket))
                DS['msg'] = 'success'
            else:
                DS['msg'] = 'failed'
        else:
            DS['msg'] = 'Incomplete details'
        self.write_api_response(DS)


# Leads form submit
class LeadsForm1Submit(BaseHandler):
    @authenticated
    async def post(self):
        '''
        Current android lead form submit logic is that when a user signs up, automatically his data will be sent to LeadGen Project.
        Next when the user completes the form, we notify the LeadGen service to update the user details.

        If the request body is not empty, then the below keys are mandatory
        For android below keys can be submitted:
            course_category     :   Array
            query               :   Array
            study_type          :   String
            location            :   Array
        '''

        if self.x_device_auth_mech != 'header_based':
            return self.write_api_response("", False, "Device not supported")

        form_data, is_auto_submit_on_signup = dict(), True
        request_post_data = self.request.body.decode(encoding='utf-8').strip()
        if request_post_data:
            # Below implies it was submitted with user intent
            is_auto_submit_on_signup = False
            # Handle exception in case of invalid JSON
            try:
                form_data = escape.json_decode(request_post_data)
            except ValueError:
                return self.write_api_response("", False, "Invalid JSON")
            # Keys verification
            mandatory_keys = {'course_category', 'query', 'study_type', 'location'}
            # Ensure that manadatory keys are present
            if not all(map(lambda x: x in mandatory_keys, form_data.keys())):
                return self.write_api_response("", False, "Mandatory arguments not present")
            # Ensure datatype of incoming keys is correct
            if not all(map(lambda x: isinstance(form_data[x], list), ['course_category', 'query', 'location'])):
                return self.write_api_response("", False, "Invalid argument datatype")
            if not all(map(lambda x: isinstance(form_data[x], str), ['study_type'])):
                return self.write_api_response("", False, "Invalid argument datatype")
            # Ensure that the values are not empty
            if not all(map(lambda x: bool(x), form_data.values())):
                return self.write_api_response("", False, "Arguments value cannot be empty")

        async with self.settings['pool'].acquire() as connection:
            q = '''
                SELECT U.ID, U.user_name, U.user_pass, U.user_email, U.user_phone, U.access_level, U.date_created, XDA.device_name, AP.package_name
                FROM eg_%s_users AS U
                INNER JOIN eg_xda_devices AS XDA ON XDA.ID=U.xda_device_id
                LEFT JOIN eg_android_app_package_versions AS APV ON U.android_app_package_version_id=APV.ID
                LEFT JOIN  eg_android_app_packages AS AP ON AP.ID=APV.app_package_id
                WHERE U.ID=$1;
                ''' % self.eg_hosttable_prefix
            user_data = await connection.fetchrow(q, self.current_user)

        xda_device_primary_names_mapping = {                                                               # Friendly names mapping as expected by the Leadgen Team
            'web_mobile': 'mobile',
            'web_desktop': 'desktop',
            'android': 'android'
        }
        xda_device_primary_name = user_data['device_name']                                                 # Ensure that only the primary name signifying the device is present
        device = xda_device_primary_names_mapping.get(xda_device_primary_name, xda_device_primary_name)
        source = "eg_testseries"
        signup_date = user_data['date_created'].strftime("%Y-%m-%d %H:%M:%S")

        # Below are Header Based Device Keys. Its behavious is bound to change when xda_device changes.
        # Because later this can be extended to form submit from Webpages.
        submit_url = self.eg_hosttable_meta['fqdn']         # Make this the URL of webpage when submission is made by web lead form
        user_agent = ''                                     # Make this the browser user agent when submission is made by web lead form
        if user_data['package_name'] is not None:
            user_agent = user_data['package_name']          # Put the android package name as user_agent. Otherwise in case of Web use the browser agent name.
        verified = True                                     # Might be changed if the autheticated decorator is removed

        leadgen_data = {
            # Bound to be present in all cases
            'name': user_data['user_name'],
            'number': user_data['user_phone'],
            'email': user_data['user_email'],
            'date_time': signup_date,
            'leadform_filled': not is_auto_submit_on_signup,
            'device': device,
            'source': source,
            'verified': verified,
            # XDA Device Specific headers
            'url': submit_url,
            'user_agent': user_agent,
            # When lead form is submitted exclusively
            'category': form_data.get('course_category', ''),
            'location': form_data.get('location', ''),
            'query': form_data.get('query', ''),
            'study_type': form_data.get('study_type', '')
        }

        # Submit to server in a non-blocking way to return response immediately.
        # Also the below request is supposed to timeout in 10 sec, to avoid accumulating connections, in case edugorilla serever is down.
        async def slave():
            async with aiohttp.ClientSession() as session:
                await session.post(os.getenv('LEADGEN_FORMSUBMIT_URL'), json=leadgen_data, timeout=10)
        asyncio.ensure_future(slave())

        # Return response
        self.write_api_response(1)

class UpdatePhoneWithWithoutVerifyOTP(BaseHandler):
    '''
    This handler was built to handle add phone no of those users whose were signuped using social login.
    It does three jobs and those are distinguised using the query string 'action'. Listed below are those operations.
        • send_otp                      : send OTP to the user's new phone no
        • verify_otp                    : verify OTP and save the new phone no
        • update_phone_no_without_otp   : update the phone no without verifying the OTP
    '''
    @authenticated
    async def post(self):
        action = self.get_argument('action')
        data = escape.json_decode(self.request.body)
        # Sanitize the phone no
        phone_no = await sanitizePhoneNo(data['phone_no'])

        if phone_no:
            # Check if the account is phone_verified or not
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_%s_users WHERE ID=$1 AND phone_verified;" % self.eg_hosttable_prefix
                res = await connection.fetchval(q, self.current_user)
            if res > 0:
                return self.write_api_response("", False, "You have already added phone no")

        else:
            return self.write_api_response("", False, "Invalid phone number!")

        if action == 'send_otp':
            # Use to send OTP to the user
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchval(q, phone_no)
                    # Check if the phone_no already exists or not in the database
                    if res == 0:
                        q = "SELECT user_name, user_email, user_pass FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
                        res = await connection.fetchrow(q, self.current_user)
                        q = "SELECT otp, token FROM eg_%s_signup_temp_session WHERE user_phone=$1;" % self.eg_hosttable_prefix
                        user_temp_data = await connection.fetchrow(q, phone_no)
                        if user_temp_data:
                            otp = user_temp_data['otp']
                            token = user_temp_data['token']
                        else:
                            token = uuid4().hex
                            otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)
                            xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                            q = "INSERT INTO eg_%s_signup_temp_session (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);" % self.eg_hosttable_prefix
                            await connection.execute(q, token, otp, res['user_name'], res['user_pass'], res['user_email'], phone_no, xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
                    else:
                        return self.write_api_response("", False, "Phone number already registered!")
            # Set token for authentication
            self.auth_data_set(self.current_user, token, mode=2)
            # Send OTP
            msg_args_ds = {'otp': otp, 'name_brand': self.eg_hosttable_meta['name_brand']}
            # m_type should be set to 4 (edugorilla SMS provider) when client is not using custom otp_delivery_method which is 1
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key='otp_delivery_method' AND client_id=$1;"
                otp_delivery_method = await connection.fetchval(q, self.eg_hosttable_prefix)
            m_type = 1 if (otp_delivery_method and otp_delivery_method == '1') else 4
            await sendSMS(self.settings['pool'], phone_no, m_type=m_type, eg_hosttable_prefix=self.eg_hosttable_prefix, msg_args_ds=msg_args_ds)
            return self.write_api_response(1)

        elif action == 'verify_otp':
            # Update the new phone no if the OTP is valid
            otp = int(data['otp'])
            # Get the token data
            auth_data = self.auth_data_get(mode=2)
            if not auth_data:
                self.settings['log'].info(" >> No cookie data available in the browser.")
                return self.write_api_response("", False, "No cookie data available in the browser")
            token = auth_data[1]
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchval(q, phone_no)
                    # Check if the phone_no already exists or not
                    if res == 0:
                        q = "SELECT user_email, otp FROM eg_%s_signup_temp_session WHERE token=$1;" % self.eg_hosttable_prefix
                        res = await connection.fetchrow(q, token)
                        if res:
                            # Check the OTP
                            if res['otp'] == otp:
                                # Update phone no
                                q = "UPDATE eg_%s_users SET user_phone=$1, phone_verified=$2 WHERE user_email=$3;" % self.eg_hosttable_prefix
                                await connection.execute(q, phone_no, True, res['user_email'])
                                # Delete row from eg_signup_temp_session which was used for OTP verification
                                q = "DELETE FROM eg_%s_signup_temp_session WHERE token=$1;" % self.eg_hosttable_prefix
                                await connection.execute(q, token)
                                # Delete token data
                                self.auth_data_delete(mode=2)
                                return self.write_api_response(1)
                            else:
                                return self.write_api_response("", False, "Invalid OTP!")
                        else:
                            return self.write_api_response("", False, "Corrupt data!")
                    else:
                        return self.write_api_response("", False, "Phone no already registered!")

        elif action == 'update_phone_no_without_otp':
            country_code = data['country_code'] if data.get('country_code') else None
            # Update user's phone no without verifying otp
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT COUNT(1) FROM eg_%s_users WHERE user_phone=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchval(q, phone_no)
                    if res == 0:
                        # Update user's phone no
                        if country_code:
                            q = '''
                                UPDATE eg_%s_users
                                SET user_phone = $1, phone_country_code = $2
                                WHERE ID = $3;
                                ''' % self.eg_hosttable_prefix
                            await connection.execute(q, phone_no, country_code, self.current_user)
                        else:
                            q = '''
                                UPDATE eg_%s_users
                                SET user_phone = $1
                                WHERE ID = $2;
                                ''' % self.eg_hosttable_prefix
                            await connection.execute(q, phone_no, self.current_user)
                        return self.write_api_response(1)
                    else:
                        return self.write_api_response("", False, "Phone no already registered!")

        else:
            return self.write_api_response("", False, "Invalid request!")


class UpdateEmailWithVerifyOTP(BaseHandler):
    @authenticated
    async def post(self):
        action = self.get_argument('action')
        data = escape.json_decode(self.request.body)
        email = data['email'].lower()
        if email:
            # Check if email already exist
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT ID FROM eg_%s_users WHERE user_email=$1" % self.eg_hosttable_prefix
                res = await connection.fetchval(q, email)
            if res:
                return self.write_api_response("", False, "Email Already Exist")

        if action == 'send_otp':
            # Use to send OTP to the user
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "SELECT user_name, user_email, user_pass, user_phone FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
                    res = await connection.fetchrow(q, self.current_user)
                    q = "SELECT ID, otp, token FROM eg_%s_signup_temp_session WHERE user_email=$1;" % self.eg_hosttable_prefix
                    user_temp_data = await connection.fetchrow(q, email)
                    if user_temp_data:
                        session_id = user_temp_data['id']
                        otp = user_temp_data['otp']
                        token = user_temp_data['token']
                    else:
                        token = uuid4().hex
                        otp = await IOLoop.current().run_in_executor(None, random.randint, 100000, 999999)
                        xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
                        q = "INSERT INTO eg_%s_signup_temp_session (token, otp, user_name, user_pass, user_email, user_phone, xda_device_id, android_app_package_version_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ID;" % self.eg_hosttable_prefix
                        session_id = await connection.fetchval(q, token, otp, res['user_name'], res['user_pass'], email, res['user_phone'], xda_device_ids_ds['xda_device_id'], xda_device_ids_ds['android_app_package_version_id'])
            # Send OTP
            await sendMailNotification(self.settings['pool'], self.eg_hosttable_prefix, "SIGNUP_EMAIL_SEND_OTP", "USER", session_id)
            return self.write_api_response(1)

        elif action == 'verify_otp':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT * FROM eg_%s_signup_temp_session WHERE user_email = $1 AND otp = $2;" % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, email, int(data['otp']))
                if not res:
                    return self.write_api_response("", False, "Invalid auth data.")
                else:
                    q = "UPDATE eg_%s_users SET user_email = $1 where ID = $2" % self.eg_hosttable_prefix
                    await connection.execute(q, email, self.current_user)

            return self.write_api_response(1)
        

class SocialSigninCredentials(BaseHandler):
    '''
    Get social signin credientials to dynamically implement social signin feature in all apps.
    The different crediential is used for each app.
    '''
    async def get(self):
        response_ds = dict()
        async with self.settings['pool'].acquire() as connection:
            # Get the xda_device_ids_ds from request header
            xda_device_ids_ds = await getDeviceIdsUsingXDAHeaders(connection, self.eg_hosttable_prefix, self.request.headers, self.isMobile())
            android_package_version_id = xda_device_ids_ds['android_app_package_version_id']

            # If the device is recognized get the social login credentials registered with it
            if android_package_version_id is not None:
                q = '''
                    SELECT social_signin_credentials
                    FROM eg_android_app_packages AS EAAP
                    INNER JOIN eg_android_app_package_versions AS EAAPV ON EAAPV.app_package_id = EAAP.ID
                    WHERE EAAPV.ID=$1
                    '''
                social_signin_credentials = await connection.fetchval(q, android_package_version_id)
                if social_signin_credentials:
                    social_signin_credentials = escape.json_decode(social_signin_credentials)

                    # The idea of "response_ds" is very critical with following idea and should be ensured.
                    # If the value of the key is "None" / empty, then the key shouldn't be sent to the app
                    if social_signin_credentials and social_signin_credentials.get('google_client_id'):
                        response_ds['google_client_id'] = social_signin_credentials['google_client_id']
                    if social_signin_credentials and social_signin_credentials.get('fb_app_id'):
                        response_ds['fb_app_id'] = social_signin_credentials['fb_app_id']

        return self.write_api_response(response_ds)

class GenLeadsquaredLead(BaseHandler):
    '''
    Class having APIs to create various tickets for leadsquared
    '''
    async def post(self):
        action = self.get_body_argument('action', None)

        if action == 'whitelabel_enquiry':
            name = self.get_body_argument("name")
            email = self.get_body_argument("email")
            phone = self.get_body_argument("phone")
            city = self.get_body_argument("city")
            do_you_have_a_coaching_centre = self.get_body_argument("do_you_have_a_coaching_centre")
            ins_name = self.get_body_argument("ins_name")
            Number_of_Students = self.get_body_argument("Number_of_Students")
            remarks = self.get_body_argument("remarks")
            utm_medium = self.get_body_argument("utm_medium")
            utm_source = self.get_body_argument("utm_source")
            utm_campaign = self.get_body_argument("utm_campaign")
            mx_Source_URL = self.get_body_argument("mx_Source_URL")

            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT key_name, key_value FROM eg_cached_data_per_portal WHERE origin_wl_id = $1 AND key_name = ANY($2::TEXT[]);'
                result = await connection.fetch(q, self.eg_hosttable_prefix, ['leadsquared_access_key', 'leadsquared_secret_key'])

            leadsqured_keys = dict()
            for res in result :
                leadsqured_keys[res['key_name']] = res['key_value']

            url = "https://api-in21.leadsquared.com/v2/LeadManagement.svc/Lead.Capture?accessKey=%s&secretKey=%s" % (leadsqured_keys['leadsquared_access_key'], leadsqured_keys['leadsquared_secret_key'])
            data = [{
                    "Attribute": "FirstName",
                    "Value": name
                }, {
                    "Attribute": "EmailAddress",
                    "Value": email
                }, {
                    "Attribute": "Mobile",
                    "Value": phone
                }, {
                    "Attribute": "mx_City",
                    "Value": city
                }, {
                    "Attribute": "mx_Do_You_Have_a_Coaching_Centre",
                    "Value": do_you_have_a_coaching_centre
                }, {
                    "Attribute": "Company",
                    "Value": ins_name
                }, {
                    "Attribute": "mx_Number_of_Students",
                    "Value": Number_of_Students
                }, {
                    "Attribute": "Notes",
                    "Value": remarks
                }, {
                    "Attribute": "SourceMedium",
                    "Value": utm_medium
                }, {
                    "Attribute": "Source",
                    "Value": utm_source
                }, {
                    "Attribute": "SourceCampaign",
                    "Value": utm_campaign
                }, {
                    "Attribute": "ProspectID",
                    "Value": None
                }, {
                    "Attribute": "mx_Source_URL",
                    "Value": mx_Source_URL
                }
            ]
            headers = {
                "Content-Type": "application/json"
            }

            async with aiohttp.ClientSession() as session:
                resp = await session.post(url, headers = headers, data = escape.json_encode(data))
                if resp.status != 200:
                    # Error handling documentation reference: https://apidocs.leadsquared.com/error-handling/
                    resp_json = await resp.json()
                    return self.write_api_response("", False, resp_json['ExceptionMessage'])
            return self.write_api_response(1)

        elif action == 'gibbon_ppc_landing_page':
            # Setting CORS header as API request will come from another domain
            ALLOWED_ORIGINS = [
                "https://gibbon.edugorilla.com",
                "https://in.gibbon.edugorilla.com"
            ]
            origin = self.request.headers.get('Origin')
            if origin in ALLOWED_ORIGINS:
                self.set_header("Access-Control-Allow-Origin", origin)

            # Accumulate data from request body
            try:
                source = self.get_body_argument("Source")
                request_data = {
                    "Source": source,
                    "SourceCampaign": self.get_body_argument("SourceCampaign"),
                    "SourceMedium": self.get_body_argument("SourceMedium"),
                    "mx_Source_URL": self.get_body_argument("mx_Source_URL"),
                    "FirstName": self.get_body_argument("FirstName"),
                    "EmailAddress": self.get_body_argument("EmailAddress"),
                    "Mobile": self.get_body_argument("Mobile"),
                    "JobTitle": self.get_body_argument("JobTitle"),
                    "mx_City": self.get_body_argument("mx_City"),
                    "mx_Do_You_Have_a_Coaching_Centre": self.get_body_argument("mx_Do_You_Have_a_Coaching_Centre"),
                    "mx_Number_of_students": self.get_body_argument("mx_Number_of_students"),
                    "mx_InterestedIn": self.get_body_argument("mx_InterestedIn"),
                    "mx_Affiliate": self.get_body_argument("mx_Affiliate"),
                    "Note": self.get_body_argument("Note")
                }
                if source == 'Gibbon For School':
                    request_data['mx_Role_in_the_School'] = self.get_body_argument("mx_Role_in_the_School")
                    request_data['mx_Name_of_your_School'] = self.get_body_argument("mx_Name_of_your_School")
            except Exception:
                return self.write_api_response("", False, "Required form keys missing")

            # Get leadsquared API keys data from DB to later make server calls
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT key_name, key_value
                    FROM eg_cached_data_per_portal
                    WHERE origin_wl_id = $1 AND key_name = ANY($2::TEXT[]);
                    '''
                db_result_leadsqured_server_keys = await connection.fetch(q, self.eg_hosttable_prefix, ['leadsquared_access_key', 'leadsquared_secret_key'])
            leadsqured_server_keys = dict()
            for db_row in db_result_leadsqured_server_keys :
                leadsqured_server_keys[db_row['key_name']] = db_row['key_value']

            # Prepare and send data to leadsquared
            url = "https://api-in21.leadsquared.com/v2/LeadManagement.svc/Lead.Capture?accessKey=%s&secretKey=%s" % (leadsqured_server_keys['leadsquared_access_key'], leadsqured_server_keys['leadsquared_secret_key'])
            leadsquared_req_data = [
                {
                    "Attribute": key,
                    "Value": value
                }
                for key, value in request_data.items()
            ]
            headers = {
                "Content-Type": "application/json"
            }
            async with aiohttp.ClientSession() as session:
                resp = await session.post(url, headers = headers, data = escape.json_encode(leadsquared_req_data))
                if resp.status != 200:
                    # Error handling documentation reference: https://apidocs.leadsquared.com/error-handling/
                    resp_json = await resp.json()
                    return self.write_api_response("", False, resp_json['ExceptionMessage'])
            return self.write_api_response(1)

        else:
            return self.write_api_response("", False, "Invalid request!")


# Create ticket in freshdesk
class GenFreshdeskTicket(BaseHandler):
    # This def is used to call send the Data to Freshdesk
    async def freshdeskApiCall(self, subject, description, name, email, phone, ticket_code):
        freshdesk_type_map = {
            1 : 'Whitelabel Enquiry',
            2 : 'Live Class Enquiry',
            3 : 'Book Query'
        }
        url = "%s/api/v2/tickets" % os.getenv('FRESHDESK_URL')
        headers = {'Content-Type':'application/json'}
        ticket = {
            'subject': subject,
            'description': description,
            'name': name,
            'email': email,
            'phone': phone,
            'type': freshdesk_type_map[ticket_code],
            'priority': 1,
            'status': 2
        }
        # Calling FRESHDESK api to create ticket
        async with aiohttp.ClientSession() as session:
            await session.post(url, auth = aiohttp.helpers.BasicAuth(os.getenv('FRESHDESK_API_KEY'), 'x'), headers = headers, data = escape.json_encode(ticket))

    async def post(self):
        action = self.get_argument('action', None)
        
        name = self.get_body_argument("name")
        email = self.get_body_argument("email")
        phone = self.get_body_argument("phone")
        if name and email and phone:
            if action == 'whitelable_enquiry':
                ins_name = self.get_body_argument("ins_name")
                msg = self.get_body_argument("msg")
                ticket_code = int(self.get_body_argument("ticket_code"))
                if ins_name and msg:
                    await self.freshdeskApiCall('Whitelabel enquiry by %s' %(ins_name), msg, name, email, phone, ticket_code)
                    self.write_api_response("Success")
                else:
                    self.write_api_response("", False, "Failed")
                    
            elif action == 'live_class_enquiry':
                alternate_phone = self.get_body_argument("alternate_phone")
                if alternate_phone == '':
                    alternate_phone = 'N/A'
                l2_name = self.get_body_argument("l2_name")
                msg = "Name: %s <br/> Email: %s <br/> Phone No.: %s <br/> Alternate phone no.: %s <br/> Exam Name: <a href='%s/tests/%s/%s' target='_blank'>%s</a>" %(name, email, phone, alternate_phone, self.eg_hosttable_meta['fqdn'], self.get_body_argument("l2_id"), seo_transform(l2_name), l2_name)
                ticket_code = int(self.get_body_argument("ticket_code"))
                await self.freshdeskApiCall('Live Class Booking Request', msg, name, email, phone, ticket_code)
                self.write_api_response("Success")
                
            elif action == 'book_reward':
                review_screenshot = self.request.files.get('review_screenshot')

                if review_screenshot:
                    #check the file type
                    img_mime = lambda data: imghdr.what('', data)
                    img_type = await IOLoop.current().run_in_executor(None, img_mime, review_screenshot[0]['body'])
                    if img_type not in ['jpeg', 'png']:
                        return self.write_api_response("", False, "Invalid Image.")
                    #check the file size. If file size > 2 MB then return
                    if sys.getsizeof(review_screenshot[0]['body']) > 2000000:
                        return self.write_api_response("", False, "Image size is more than 2 MB.")

                    review_screenshot_path = saveImageFileUsingFileHandle("book_quary", self.eg_hosttable_prefix, review_screenshot[0])
                    self.settings['log'].info(" >> Saved new file at location: %s" %review_screenshot_path)
                    review_screenshot_image_url = self.eg_hosttable_meta['fqdn'] + review_screenshot_path
                else:
                    self.write_api_response("", False, "Screenshot Not available!")
                
                review_link_li_tag_html = "<li> <b> Review Link: </b> <a href='%s' target='_blank'> Review Link </a> </li>" % self.get_body_argument('review_link') if self.get_body_argument('review_link') else ""

                msg = "<ul> <li> <b> Book Id: </b> %s </li> <li> <b> Book Name: </b> %s </li> <li> <b> Name: </b> %s </li> <li> <b> Email: </b> %s </li> <li> <b> Phone No.: </b> %s </li> <li> <b> Ecommerce Platform: </b> %s </li> %s <li> <b> Review Screenshot: </b> <a href='%s' target='_blank'> Review Screenshot </a> </li> </ul>" % (self.get_body_argument('book_id'), self.get_body_argument('book_name'), name, email, phone, self.get_body_argument('ecommerce_platform'), review_link_li_tag_html, review_screenshot_image_url)
                ticket_code = 3
                await self.freshdeskApiCall('Book Reward Request', msg, name, email, phone, ticket_code)
                self.write_api_response("Success")
  
            elif action == 'book_query':
                book_title = self.get_body_argument("book_title")
                book_subtitle = self.get_body_argument("book_subtitle")
                chapter_name = self.get_body_argument("chapter_name")
                question_numbers = self.get_body_argument("question_numbers")
                test_id = self.get_body_argument("test_id")
                sec_id = self.get_body_argument("sec_id")
                q_id = self.get_body_argument("q_id")
                description = self.get_body_argument("description")
                book_query_evidence_img = self.request.files.get('book_query_evidence_img')

                if book_query_evidence_img:
                    # Check the file type
                    img_mime = lambda data: imghdr.what('', data)
                    img_type = await IOLoop.current().run_in_executor(None, img_mime, book_query_evidence_img[0]['body'])
                    if img_type not in ['jpeg', 'png']:
                        return self.write_api_response("", False, "Invalid Image.")
                    # Check the file size. If file size > 2 MB then return
                    if sys.getsizeof(book_query_evidence_img[0]['body']) > 2000000:
                        return self.write_api_response("", False, "Image size is more than 2 MB.")

                    book_query_evidence_img_path = saveImageFileUsingFileHandle("book_quary", self.eg_hosttable_prefix, book_query_evidence_img[0])
                    self.settings['log'].info(" >> Saved new file at location: %s" %book_query_evidence_img_path)
                    book_query_evidence_img_image_url = self.eg_hosttable_meta['fqdn'] + book_query_evidence_img_path
                else:
                    return self.write_api_response("", False, "Book query evidence image is not vailable!")

                msg = '''
                    <ul>
                        <li> <b>Name:</b> %s </li>
                        <li> <b>Email:</b> %s </li>
                        <li> <b>Phone No.:</b> %s </li>
                        <li> <b>Book Name:</b> %s %s </li>
                        <li> <b> Chapter Name:</b> %s </li>
                        <li> <b>Question Number:</b> <a href="https://testseries.edugorilla.com/admin/freshdesk_get_question_details?test_id=%s&sec_id=%s&qid=%s">%s</a> </li>
                        <li> <b>Description:</b> %s</li>
                        <li> <b> Review Screenshot: </b> <a href='%s' target='_blank'> Review Screenshot </a> </li>
                    </ul>
                    ''' % (name, email, phone, book_title, book_subtitle, chapter_name, test_id, sec_id, q_id, question_numbers, description, book_query_evidence_img_image_url)

                ticket_code = 3
                await self.freshdeskApiCall('Raised Book Query', msg, name, email, phone, ticket_code)
                self.write_api_response("Success")

        else:
            self.write_api_response("", False, "Failed")


class LiveStatsHandler(BaseHandler):
    '''
    API Handler to fetch Live Stats of the site.
        page    :  stores the information of the requesting page.
        keys    :  Array to store the key names to be queried.
    '''
    async def get(self):
        page = self.get_argument('p', None)
        keys = []

        async with self.settings['pool'].acquire() as connection:
            q_alt = 'SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE meta_key = $1 AND client_id=$2;'
            ft_hide_popular_exams = await connection.fetchval(q_alt, 'ft_hide_popular_exams', self.eg_hosttable_prefix)

        q = '''
            SELECT key_name, key_value
            FROM eg_cached_data_per_portal
            WHERE key_name = ANY($1::TEXT[]) AND origin_wl_id=$2
            '''
        if page == 'homepage_stats':
            keys = ['total_exams']
        elif page == 'user_profile_stats':
            keys = ['total_exams', 'total_tests', 'total_question_attempted']
            if not ft_hide_popular_exams:
                keys.append('trending_l2s')
        elif page == 'homepage_popular_exams':
            keys = ['trending_l2s']
            if ft_hide_popular_exams:
                return self.write_api_response('', False, 'Popular exams has been disabled!')
        else:
            return self.write_api_response("", False, "Invalid Query")
        
        async with self.settings['pool'].acquire() as connection:
            response_ds = dict(await connection.fetch(q, keys, self.eg_hosttable_prefix))
            response_ds['total_tests'] = sum(escape.json_decode(response_ds['total_tests']).values()) if response_ds.get('total_tests') else 0
        return self.write_api_response(response_ds)


class CurrentAffairs(BaseHandler):
    async def get(self):
        action = self.get_argument('action', None)

        if action == 'get_all_current_affairs':
            page_num = self.get_argument('page', 1)
            if not page_num:
                return self.write_api_response("", False, "Provided page number is invalid.")
            page = int(page_num)
            max_row_per_page = 10
            offset = (page - 1) * max_row_per_page
            response_ds = {
                'total_count': 0,
                'data': []
            }

            async with self.settings['pool'].acquire() as connection:
                wl_client_ids = [self.settings['whitelabel_priviledge_client_id']]
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE client_id = $1 AND meta_key = $2;
                        '''
                    client_preference_result = await connection.fetchval(q, self.eg_hosttable_prefix, 'current_affair_preference')
                    if client_preference_result == '1':
                        wl_client_ids = [self.eg_hosttable_prefix]
                    elif client_preference_result == '2':
                        wl_client_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
                q = '''
                    SELECT COUNT(1) OVER() AS total_count, ID, title_1, date_created::TEXT, target_date::TEXT
                    FROM eg_current_affairs 
                    WHERE origin_wl_id = ANY($1::INT[]) 
                    ORDER BY target_date DESC 
                    OFFSET $2 LIMIT $3;
                    '''
                res = await connection.fetch(q, wl_client_ids, offset, max_row_per_page)
            if res:
                response_ds['total_count'] = res[0]['total_count']
                response_ds['data'] = [ [_['id'], _['title_1'], _['date_created'], _['target_date']] for _ in res ]

            return self.write_api_response(response_ds)

        elif action == 'get_single_current_affair_by_id':
            current_affair_id = int(self.get_argument('id'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT title_1 AS title, content_1 AS content, date_created::TEXT 
                    FROM eg_current_affairs 
                    WHERE ID = $1;
                    '''
                res = await connection.fetchrow(q, current_affair_id)
            if res:
                response_ds = dict(res)
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Invalid current affair id!")

        else:
            return self.write_api_response("", False, "Invalid request!")


class CurrentNews(BaseHandler):
    async def get(self):
        action = self.get_argument('action', None)

        if action == 'get_all_current_news_categories':
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT ID, category FROM eg_current_news_categories ORDER BY ID;'
                res = await connection.fetch(q)
            response_ds = [[_['id'], _['category']] for _ in res]
            return self.write_api_response(response_ds)

        elif action == 'get_all_current_news':
            page_num = self.get_argument('page', 1)
            if not page_num:
                return self.write_api_response("", False, "Provided page number is invalid.")
            page = int(page_num)
            max_row_per_page = 10
            offset = (page - 1) * max_row_per_page
            response_ds = {
                'total_count': 0,
                'data': []
            }

            async with self.settings['pool'].acquire() as connection:
                wl_client_ids = [self.settings['whitelabel_priviledge_client_id']]
                if self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']:
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_features
                        WHERE client_id = $1 AND meta_key = $2;
                        '''
                    client_preference_result = await connection.fetchval(q, self.eg_hosttable_prefix, 'daily_news_preference')
                    if client_preference_result == '1':
                        wl_client_ids = [self.eg_hosttable_prefix]
                    elif client_preference_result == '2':
                        wl_client_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
                        
                q = '''
                    SELECT COUNT(1) OVER() AS total_count, ECN.ID, ECN.title, ECN.content, ECN.image, ECN.date_created::TEXT
                    FROM eg_current_news AS ECN
                    WHERE ECN.origin_wl_id = ANY($1::INT[])
                    ORDER BY ECN.date_created DESC
                    OFFSET %s LIMIT %s;
                    ''' % (offset, max_row_per_page)
                res = await connection.fetch(q, wl_client_ids)

            if res:
                response_ds['total_count'] = res[0]['total_count']
                response_ds['data'] = [[_['id'], _['title'], _['content'], _['date_created'], _['image']] for _ in res]

            return self.write_api_response(response_ds)

        elif action == 'get_single_current_news_by_id':
            current_news_id = self.get_argument('id', None)
            if current_news_id:
                current_news_id = int(current_news_id)
            else:
                return self.write_api_response("", False, "Current news id is missing!")

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ECN.title, ECN.content, ECN.image, ECN.date_created::TEXT, ECNC.category, ECNM.full_article_source
                    FROM eg_current_news AS ECN
                    INNER JOIN eg_current_news_meta AS ECNM ON ECNM.ID=ECN.ID
                    INNER JOIN eg_current_news_categories AS ECNC ON ECNC.ID=ECNM.category_id
                    INNER JOIN eg_current_news_l0_id_map AS ECNLM ON ECNLM.current_news_id=ECN.ID
                    WHERE ECN.ID=$1;
                    '''
                res = await connection.fetchrow(q, current_news_id)
            if res:
                response_ds = dict(res)
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "Invalid current news id!")

        else:
            return self.write_api_response("", False, "Invalid request!")


class InsertStudentLead(BaseHandler):
    '''
    This handler is used for inserting lead from college_duniya. It also checks whether the inserted lead is new_lead or not.
    If it already exists in eg_1_users then he is Old Lead otherwise New Lead.
    '''
    async def post(self):
        AUTHORIZATION_KEY = self.get_body_argument('authorization_key')
        if AUTHORIZATION_KEY != os.getenv('STUDENT_LEAD_AUTHORIZATION_KEY'):
            return self.write_api_response("", False, "Invalid Authorization key!")

        user_name = await self.sanitize_input(self.get_body_argument('name'))
        user_email = await self.sanitize_input(self.get_body_argument('email'))
        user_phone = await sanitizePhoneNo(self.get_body_argument('phone_no'))
        city = await self.sanitize_input(self.get_body_argument('city'))
        exam_name = await self.sanitize_input(self.get_body_argument('exam_name'))

        async with self.settings['pool'].acquire() as connection:
            q = 'SELECT COUNT(1) FROM eg_tracking_student_leads WHERE user_email = $1 OR user_phone = $2;'
            res = await connection.fetchval(q, user_email, user_phone)

        if res:
            return self.write_api_response("", False, "This lead already exists")

        async with self.settings['pool'].acquire() as connection:
            q = 'SELECT COUNT(1) FROM eg_1_users WHERE user_email = $1 OR user_phone = $2;'
            res = await connection.fetchval(q, user_email, user_phone)

        new_lead = True
        if res:
            # If user_email or user_phone already exists in eg_1_users then he's old user therefore new_lead = False
            new_lead = False

        async with self.settings['pool'].acquire() as connection:
            async with connection.transaction():
                q = "INSERT INTO eg_tracking_student_leads(user_name, user_email, user_phone, city, exam_name, new_lead, source) VALUES($1, $2, $3, $4, $5, $6, $7)"
                await connection.execute(q, user_name, user_email, user_phone, city, exam_name, new_lead, 'college_dunia')

        if new_lead:
            msg = "New Lead Inserted Successfully"
        else:
            msg = "Old Lead Inserted Successfully"

        return self.write_api_response("", True, msg)


class CryptCBCLogin(BaseHandler):
    async def get(self):
        def decrypt(data_private_key, data_formatted_req):
            iv, ct = b64decode(data_formatted_req['iv']), b64decode(data_formatted_req['ct'])
            cipher = AES.new(data_private_key, AES.MODE_CBC, iv=iv)
            msg_string = Padding.unpad(cipher.decrypt(ct), 16)
            return escape.json_decode(msg_string.decode())

        # Extract required arguments
        logged_in_user_token = self.get_argument('user_token', None)
        wlc_iv = self.get_argument('iv', None)
        wlc_ct = self.get_argument('ct', None)
        redirect_url = self.get_argument('r_url', None)
        if wlc_iv is None or wlc_ct is None:
            return self.write_api_response("", False, "Missing required query arguments")

        if logged_in_user_token is None:
            # Read private key data, if available
            private_key_name = "private_key"
            private_key_path = "%s/%s" % (getWhitelabelClientMediaLocation('crypt_cbc_private_key', self.eg_hosttable_prefix), private_key_name)
            if not os.path.exists(private_key_path):
                return self.write_api_response("", False, "The private key is not setup. Contact EduGorilla technical support")

        # Decrypt data and try to auto-login/signup
        try:
            if logged_in_user_token:
                data_private_key = logged_in_user_token.encode('utf-8')
            else:
                with open(private_key_path, "rb") as f:
                    data_private_key = f.read()
            data_formatted_req = {
                # The client didn't URL encode the Base64 string, and until they fix the code at their end, we are fixing the 3 problematic characters of base64 string (+, /, and =)
                # The impact of '/' and '=' hasn't created any issue yet for tornado URL routing or query argument processing. There was only the case of '+' which was creating an extra space.
                # Hence we are fixing it for the time-being until fixed on client's end
                'iv': wlc_iv.replace(' ', '+'),
                'ct': wlc_ct.replace(' ', '+')
            }
            decrypted_json = await IOLoop.current().run_in_executor(None, decrypt, data_private_key, data_formatted_req)
            # Sanitize the data
            user_name = await self.sanitize_input(decrypted_json['name'])
            user_email = await self.sanitize_input(decrypted_json['email'])
            user_phone = decrypted_json['mobile']

            # Skip phone number sanitization if it is randomly generated (starts with 000 convention).
            # If we sanitize a randomly generated number it will create issue in auto-login,
            # because overall number will get trimmed by "sanitizePhoneNo" and will later end up with error "Invalid phone number" due to length getting less than 10
            if user_phone[:3] != '000':
                user_phone = await sanitizePhoneNo(decrypted_json['mobile'])

            is_android_webview_testengine = (redirect_url.startswith("/testapp") or redirect_url.startswith("/?app_homepage=1")) and logged_in_user_token is not None

            if logged_in_user_token:
                async with self.settings['pool'].acquire() as connection:
                    # Skip access level check if the test engine is being accessed by Android.
                    # In such cases things should be based on the "logged_in_user_token", and other checks are not relevant.
                    if not is_android_webview_testengine:
                        q = "SELECT access_level FROM eg_%s_users WHERE user_email = $1;" % self.eg_hosttable_prefix
                        access_level = await connection.fetchval(q, user_email)
                        # This condition is for checking if the client is privilege client, then give access to only Live Class Instructor. Else we can give to anyone with access level != 9.
                        if (self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id'] and access_level != 10) or (access_level == 9 and self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id']):
                            return self.write_api_response("", False, "Unauthorized Access", 400)
                    q = "SELECT COUNT(1) FROM eg_%s_login_session WHERE token = $1;" % self.eg_hosttable_prefix
                    user_with_token_count = await connection.fetchval(q, logged_in_user_token)
                    if user_with_token_count != 1:
                        return self.write_api_response("", False, "Login Session Expired", 400)

            # VLE id & VLE session is only available in eDwaar
            vle_id = decrypted_json.get('vle_id')
            vle_session = decrypted_json.get('vle_session')
            # Check the client is edwaar or not
            isEdwaar = True if self.eg_hosttable_prefix == 515 else False

            # Skip phone number check if the test engine is being accessed by Android.
            # In such cases things should be based on the "logged_in_user_token", and other checks are not relevant.
            if not is_android_webview_testengine:
                # Sometimes user exists, but the phone number is not set. For such cases its important to check "user_phone" data-type
                if user_phone and len(user_phone) != 10:
                    # "sanitizePhoneNo" doesn't make sure that number is of 10 digit. Hence we are additionally making that check here.
                    user_phone = None
                if not user_phone:
                    return self.write_api_response("", False, "Invalid phone number")

            user_details = {
                'user_name': user_name,
                'user_email': user_email,
                'user_phone': user_phone,
                # As of now we aren't taking picture from the client. But that is a required parameter for "autoLoginSignupSSO"
                'picture': ''
            }
            if isEdwaar:
                if vle_id and vle_session:
                    self.set_header("Access-Control-Allow-Origin", "https://edwaar.com")                        # This line is added to allow CORS requirement for eDwaar as they needed to make an API call from their front-end homepage which is outisde the testseries authorized domain
                    user_details['vle_id'] = await self.sanitize_input(vle_id)
                    vle_session = await self.sanitize_input(vle_session)
                    self.set_cookie("vle_session", vle_session, domain=self.eg_hosttable_meta['cookie_domain'], expires_days=7)

                    # Set a cookie to identify the users who has logged in through encrypted link
                    buy_package_url = '/agent_dashboard?action=vle_buy_package'
                    encoded_buy_package_url = urlsafe_b64encode(buy_package_url.encode()).decode('utf-8')
                    self.set_cookie("vle_buy_package", encoded_buy_package_url, domain=self.eg_hosttable_meta['cookie_domain'], expires_days=3)
                else:
                    return self.write_api_response("", False, "VLE id or session missing!")
        except Exception:
            error_traceback = traceback.format_exc()                                                            # Extract error traceback
            signature = "Date: %s\nURL: %s\nHost: %s" % (getCurrentTime(), self.request.uri, self.request.host) # Add a signature containing timestamp, and URL for later debugging
            lines = "%s%s\n%s\n\n" % (error_traceback, signature, '-'*100)                                      # Little salt sprinkle for beautification
            with open('error_crypt_cbc.log', 'a') as f:                                                         # Write data to file
                f.write(lines)
            return self.write_api_response("", False, "Invalid data")

        # The idea of "logged_in_user_token" is to allow simultaneous login of same user on another system, without logging-out from the current system. You can find more about it by looking into its usage in "base.py" function "set_current_user".
        # When "logged_in_user_token" is avaiable in the ciphertext, the only difference its creating is to prevent logging out existing user, and everything else remains the same.
        # Currently as its an experimental feature, its usage inside the ciphertext "ct" is not published in any of the SSO documentation. Its only being used by EduGorilla's android apps.
        # Check the user is already not logged in then call the sso function
        if not self.current_user:
            # Auto login or signup the user
            await autoLoginSignupSSO(self, user_details, logged_in_user_token=logged_in_user_token)
        else:
            # Check if the already logged in user and the currently logging in user are the same or not.
            # If they are not the same, then auto login the new user
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT user_email FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
                already_logged_user_email = await connection.fetchval(q, self.current_user)
            if already_logged_user_email != user_details['user_email']:
                await autoLoginSignupSSO(self, user_details, logged_in_user_token=logged_in_user_token)

        # If the "redirect_url" was not passed, then open the homepage of the client
        if redirect_url is None:
            redirect_url = self.eg_hosttable_meta['fqdn']
        return self.redirect(redirect_url)


class GramHaatUseCase(BaseHandler):
    async def get(self):
        def decrypt(share_data):
            iv, ct = b64decode(share_data['iv']), b64decode(share_data['ct'])
            cipher = AES.new(self.settings['grm_haat_secret_key'], AES.MODE_CBC, iv=iv)
            msg_string = Padding.unpad(cipher.decrypt(ct), 16)
            return escape.json_decode(msg_string.decode())

        # Theis handler only for gram-haat
        if self.eg_hosttable_prefix != 282:
            return self.settings['default_handler_class'].get(self)

        gram_haat_page_main_url = '/api/v1/gram_haat/user_login'
        gram_haat_page_urls = {
            'buy_package': '%s?action=buy_package' % gram_haat_page_main_url,
            'create_user': '%s?action=create_new_user' % gram_haat_page_main_url
        }

        action = self.get_argument('action', None)

        if action is None:
            try:
                share_data = {
                    # The client didn't URL encode the Base64 string, and until they fix the code at their end, we are fixing the 3 problematic characters of base64 string (+, /, and =)
                    # The impact of '/' and '=' hasn't created any issue yet for tornado URL routing or query argument processing. There was only the case of '+' which was creating an extra space.
                    # Hence we are fixing it for the time-being until fixed on client's end
                    'iv': self.get_argument('iv').replace(' ', '+'),
                    'ct': self.get_argument('ct').replace(' ', '+')
                }
                decrypted_json = await IOLoop.current().run_in_executor(None, decrypt, share_data)
                # Sanitize the data
                user_name = await self.sanitize_input(decrypted_json['name'])
                user_email = await self.sanitize_input(decrypted_json['email'])
                user_phone = await sanitizePhoneNo(decrypted_json['mobile'])
                if not user_phone:
                    return self.write_api_response("", False, "Invalid phone no!")

                user_details = {
                    'user_name': user_name,
                    'user_email': user_email,
                    'user_phone': user_phone,
                    # As of now we aren't taking picture from the client. But that is a required parameter for "autoLoginSignupSSO"
                    'picture': ''
                }
            except:
                return self.write_api_response("", False, "Invalid data")
            # Check the user is already not logged in then call the sso function
            if not self.current_user:
                # Auto login or signup the user
                await autoLoginSignupSSO(self, user_details)
            else:
                # Check if the already logged in user and the currently logging in user are the same or not.
                # If they are not the same, then auto login the new user
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT user_email FROM eg_%s_users WHERE ID=$1;" % self.eg_hosttable_prefix
                    already_logged_user_email = await connection.fetchval(q, self.current_user)
                if already_logged_user_email != user_details['user_email']:
                    await autoLoginSignupSSO(self, user_details)
            
            # Set a cookie to identify the users who has logged in through encrypted link
            buy_package_url = '/api/v1/gram_haat/user_login?action=buy_package'
            encoded_buy_package_url = urlsafe_b64encode(buy_package_url.encode()).decode('utf-8')
            self.set_cookie("gram_hatt_special_user", encoded_buy_package_url, domain=self.eg_hosttable_meta['cookie_domain'], expires_days=3)
            
            return self.render('vle_page.html', page_type='homepage', page_urls=gram_haat_page_urls)

        elif action == 'buy_package':
            return self.render('vle_page.html', page_type='buy_package', page_urls=gram_haat_page_urls)
        
        elif action == 'create_new_user':
            return self.render('vle_page.html', page_type='create_new_user', page_urls=gram_haat_page_urls)

    @authenticated
    async def post(self):
        action = self.get_argument('action', None)

        if action == 'fetch_package_details':
            package_id = int(self.get_body_argument('package_id'))
            async with self.settings['pool'].acquire() as connection:
                # Get package details
                q = '''
                    SELECT EP.ID, EPWL.pack_name, EPWL.pack_curr_price::FLOAT AS pack_price, EP.validity::INTEGER
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    WHERE EP.ID=$1;
                    ''' % self.eg_hosttable_prefix
                res = await connection.fetchrow(q, package_id)
            response_ds = dict(res) if res else dict()
            return self.write_api_response(response_ds)

        elif action == 'fetch_user_details':
            search_text = self.get_argument('search_text')
            if search_text.isdigit():
                search_column = 'user_phone'
            else:
                search_column = 'user_email'
                search_text = await self.sanitize_input(search_text)

            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT id, user_name, user_email, user_phone FROM eg_%s_users WHERE %s=$1 ORDER BY id;' % (self.eg_hosttable_prefix, search_column)
                res = await connection.fetchrow(q, search_text)
            response_ds = dict(res) if res else dict()
            return self.write_api_response(response_ds)

        elif action == 'create_new_user':
            user_name = await self.sanitize_input(self.get_body_argument('user_name'))
            user_email = await self.sanitize_input(self.get_body_argument('user_email'))
            user_phone = await sanitizePhoneNo(self.get_body_argument('user_phone'))
            user_pasword = self.get_body_argument('user_password')

            if user_name and user_email and user_phone:
                user_details = {
                    'user_name': user_name,
                    'user_email': user_email,
                    'user_phone': user_phone,
                    'user_password': user_pasword,
                    # As of now we aren't taking picture from the client. But that is a required parameter for "autoLoginSignupSSO"
                    'picture': ''
                }
                await autoLoginSignupSSO(self, user_details, just_get_user_id=True)
                self.write_api_response(1)


class GenericHandler(BaseHandler):
    '''
    This handler is for some specific distinct tasks.
    '''
    async def get(self, version):
        action = self.get_argument('action', None)
        sub_action = self.get_argument('sub_action', None)
        
        if action == 'get_exam_menu_json_url':
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT meta_value FROM eg_whitelabel_client_features WHERE meta_key=$1 AND client_id=$2;'
                show_exam_menu = await connection.fetchval(q, 'show_exam_menu', self.eg_hosttable_prefix)
            if not show_exam_menu:
                return self.write_api_response('', False, 'Exam menu is not available!')
            
            exam_menu_url = '%s/main_menu.json' % getWhitelabelClientMediaLocation('emam_menu', self.eg_hosttable_prefix)
            response_ds = {
                'exam_menu_url': exam_menu_url
            }
            return self.write_api_response(response_ds)

        elif action == 'exam_image_url':
            exam_id = self.get_argument('exam_id', None)
            if not exam_id:
                return self.write_api_response('', False, 'Invalid Exam ID!')
            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT image_url FROM eg_exams WHERE ID = $1;'
                exam_image_url = await connection.fetchval(q, int(exam_id))
            return self.write_api_response(exam_image_url)

        elif action == 'get_package_category_details':
            package_id = int(self.get_argument('package_id'))
            exam_id = self.get_argument('exam_id', None)

            optional_q = ''; optional_q_args = []
            if exam_id:
                exam_id = int(exam_id)
                optional_q = 'AND L2.ID=$2'
                optional_q_args.append(exam_id)

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT L0.ID AS l0_id, L0.exam_name AS l0_name, L1.ID AS l1_id, L1.exam_name AS l1_name, L2.ID AS l2_id, L2.exam_name AS l2_name
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWC ON EPWC.ID=EP.ID
                    INNER JOIN eg_l3_id_package_map AS LIPM ON LIPM.package_id=EP.ID
                    INNER JOIN eg_sections AS L3 ON L3.ID=LIPM.l3_id
                    INNER JOIN eg_exams AS L2 ON L2.ID=L3.exam_id
                    INNER JOIN eg_exams AS L1 ON L1.ID=L2.parent_id
                    INNER JOIN eg_exams AS L0 ON L0.ID=L1.parent_id
                    WHERE EP.ID=$1 %s;
                    ''' % (self.eg_hosttable_prefix, optional_q)
                res = await connection.fetchrow(q, package_id, *optional_q_args)
            if not res:
                return self.write_api_response("", False, "Invalid Package Id")
            
            response_ds = dict(res)
            return self.write_api_response(response_ds)

        elif action == 'get_website_features_status':
            response_ds = {
                'ft_test_security_mechanisms': False,
                'ft_allow_live_classes': False,
                'ft_allow_live_class_recording': False,
                'ft_allow_video_course': False,
                'ft_disable_signup': False,
                'ft_allow_e_library': False,
                'ft_exam_calendar': False,
                'ft_show_news_and_current_affairs': False,
                'ft_allow_erp': False,
                'ft_active_creator_mode': False
            }

            meta_keys = ['ft_test_security_mechanisms', 'ft_allow_live_classes', 'ft_allow_live_class_recording', 'ft_allow_video_course', 'ft_disable_signup', 'ft_allow_e_library', 'ft_exam_calendar', 'ft_show_news_and_current_affairs', 'ft_allow_international_currency', 'ft_allow_erp', 'ft_ios_app_created', 'url_telegram', 'client_type', 'ft_allow_homepage_customization', 'ft_allow_test_report_pdf', 'ft_hide_packages', 'ft_active_creator_mode', 'ft_allow_DIY_kit', 'ft_allow_certificate_generation']
            
            if self.current_user:
                meta_keys.append('ft_allow_chatgpt')

            if sub_action == 'get_admin_features':
                meta_keys.append('ft_allow_app_theme_customisation')
            
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT COUNT(1)
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = $1 AND meta_key = $2 AND meta_value = $3;
                    '''
                response_ds['show_whatsapp_contact'] = await connection.fetchval(q, self.eg_hosttable_prefix, 'show_whatsapp_contact', '1') == 1
                
                q = "SELECT ft_allow_sso FROM eg_whitelabel_clients WHERE ID = $1;"
                ft_allow_sso = await connection.fetchval(q, self.eg_hosttable_prefix)
                if ft_allow_sso:
                    response_ds['ft_allow_sso'] = True

                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_features
                    WHERE client_id=$1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result_rows_client_features = await connection.fetch(q, self.eg_hosttable_prefix, meta_keys)
                for row in db_result_rows_client_features:
                    # We are directly making the valie "True" because the design assumption of table "eg_whitelabel_client_features" is such that
                    # the key is only present when the feature is enabled
                    if row['meta_key'] == 'ft_allow_international_currency':
                        supported_currency = await getCurrencyDetailsByCurrencyId(connection, row['meta_value'])
                        response_ds['currency_symbol'] = supported_currency['symbol']
                    elif row['meta_key'] == 'ft_allow_erp':
                        response_ds[row['meta_key']] = escape.json_decode(row['meta_value'])['base_url']
                    elif row['meta_key'] == 'client_type':
                        response_ds[row['meta_key']] = row['meta_value']
                    elif row['meta_key'] == 'ft_ios_app_created':
                        ft_ios_app_json_data = escape.json_decode(row['meta_value'])
                        if 'ios_main_app_url' in ft_ios_app_json_data:
                            response_ds[row['meta_key']] = ft_ios_app_json_data.get('ios_main_app_url')
                    elif row['meta_key'] in ['url_telegram', 'ft_allow_homepage_customization', 'ft_allow_test_report_pdf']:
                        response_ds[row['meta_key']] = row['meta_value']
                    elif row['meta_key'] == 'ft_allow_chatgpt':
                        # Function to pad the plain text to a multiple of 16 bytes
                        def pad(text):
                            pad_len = block_size - len(text) % block_size
                            return text + chr(pad_len) * pad_len

                        # Function to encrypt plain text using AES-128 (ECB mode) and return base64 string
                        def encrypt(plain_text):
                            cipher = AES.new(secret_key, AES.MODE_ECB)
                            padded = pad(plain_text)
                            encrypted_bytes = cipher.encrypt(padded.encode('utf-8'))
                            return b64encode(encrypted_bytes).decode('utf-8')
                        
                        block_size = 16  # AES block size (16 bytes for AES-128)
                        if row['meta_value'] == "1":
                            response_ds[row['meta_key']] = row['meta_value']
                        else:
                            # Fetch the ChatGPT API key (meta_value) for the given client_id
                            q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = 'chatgpt_secret_key';"
                            secret_key = await connection.fetchval(q)
                            
                            # Load the secret key from environment and convert to bytes
                            secret_key = secret_key.encode('utf-8')
                            
                            # Encrypt the API key and send it in the response
                            chat_gpt_key = encrypt(row['meta_value'])
                            response_ds[row['meta_key']] = chat_gpt_key
                    else:
                        response_ds[row['meta_key']] = True
                
                q = "SELECT COUNT(1) FROM eg_%s_exam_subscription WHERE level=2;" % self.eg_hosttable_prefix
                exam_count = await connection.fetchval(q)
                if exam_count <= 1:
                    response_ds['hide_search_bar'] = True      
            if sub_action == 'get_admin_features':
                if not self.current_user or self.access_level == 9:
                    return self.write_api_response("", False, "User not authenticated")
                
                # Keeping it True by default since it will be True in most of the cases
                response_ds['ft_allow_test_series'] = True
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT key_value
                        FROM eg_cached_data_per_portal
                        WHERE key_name = 'total_tests' AND origin_wl_id = $1;
                        '''
                    total_tests = await connection.fetchval(q, self.eg_hosttable_prefix)
                if total_tests:
                    total_tests = escape.json_decode(total_tests)
                    total_tests_sum = sum(total_tests.values())
                    if total_tests_sum == 0:
                        response_ds['ft_allow_test_series'] = False
                else:
                    response_ds['ft_allow_test_series'] = False

                urls_keys_list = ['handlers.wl_admin.%s' % url_key for url_key in USER_ROLES[self.access_level]['allowed_modules']['handlers.wl_admin']]
                urls_list = [list(filter(lambda x:url_key in str(x), self.application.settings['routes']))[0][0] for url_key in urls_keys_list]
                if self.access_level == 7:
                    urls_list.remove("/wl_admin/customize_website/customize_web_pages")
                response_ds['allowed_urls'] = urls_list

            return self.write_api_response(response_ds)

        elif action == 'get_client_meta':
            response_ds = []
            cookies_data = {
                'homepage_masthead': None,
                'android_main_app_url' : None,
                'url_advertise_with_us' : None,
            }
            local_storage_data = {
                'logo_footer': None,
                'url_about_us': None,
                'url_contact_us': None,
                'url_blog': None,
                'url_facebook' : None,
                'url_twitter' : None,
                'url_youtube' : None,
                'url_linkedin' : None,
                'url_instagram' : None,
                'header_footer_color_data': None,
                'url_refund_policy': None,
                'header_logo_redirect_url': None,
                'url_sitemap': None,
                'url_privacy_policy': None,
                'url_terms_and_conditions': None,
                'url_disclaimer': None,
                'support_time' : None,
                'allowed_languages' : None
            }
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE client_id = $1 AND meta_key = ANY($2::TEXT[]);
                    '''
                db_result_rows_client_features = await connection.fetch(q, self.eg_hosttable_prefix, [*cookies_data.keys(), *local_storage_data.keys()])
                for row in db_result_rows_client_features:
                    if row['meta_key'] in cookies_data:
                        cookies_data[row['meta_key']] = row['meta_value']
                    else:
                        local_storage_data[row['meta_key']] = row['meta_value']
            if local_storage_data['header_footer_color_data']:
                header_footer_color_data = escape.json_decode(local_storage_data['header_footer_color_data'])
                if header_footer_color_data[0] == '#ffffff':
                    header_footer_color_data[0] = None
                local_storage_data['header_footer_color_data'] = escape.json_encode(header_footer_color_data)
            if local_storage_data['allowed_languages'] is None or (local_storage_data['allowed_languages'] and not escape.json_decode(local_storage_data['allowed_languages'])):
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = $1;
                        '''
                    local_storage_data['allowed_languages'] = await connection.fetchval(q, 'default_languages_for_footer')
            response_ds = {"local_storage_data":local_storage_data, "cookies_data":cookies_data}
            return self.write_api_response(response_ds)

        elif action == 'get_support_team_working_hours':
            lang_code = self.get_argument('lang_code')
            time_open = '10:00'
            time_close = '19:00'

            def getFormattedTimeString(t_str):
                return datetime.strptime(t_str, '%H:%M').strftime('%I:%M %p')
            
            default_message = 'Our support team is available from %s to %s. Your call is important to us, and we request you to call us during our working hours.' % (getFormattedTimeString(time_open), getFormattedTimeString(time_close))
            if version == '2':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_value
                        FROM eg_whitelabel_client_meta
                        WHERE client_id = $1 AND meta_key = $2; 
                        '''
                    support_time = await connection.fetchval(q, self.eg_hosttable_prefix,'support_time')
                if support_time:
                    time_open, time_close = support_time.split(' - ')[0], support_time.split(' - ')[1]
                else:
                    time_open = '04:30' # UTC time of IST 10:00
                    time_close = '13:30' # UTC time of IST 19:00
                default_message = 'Your call is important to us, and we request you to call us during our working hours.'

            response_ds = {
                'time_open': time_open,
                'time_close': time_close,
                'msg': ''
            }

            current_language_message = ""
            if lang_code == '1':
                # English
                current_language_message = default_message
            if version == '2':
                if lang_code == '2':
                    # Hindi
                    current_language_message = 'हम आपसे अनुरोध करते हैं कि आप हमारे काम के घंटों के दौरान हमें कॉल करें।'
                elif lang_code == '8':
                    # Gujrati
                    current_language_message = 'તમારો ક callલ અમારા માટે મહત્વપૂર્ણ છે, અને અમે તમને અમારા કામના સમય દરમિયાન ક callલ કરવા વિનંતી કરીએ છીએ.'
                elif lang_code == '9':
                    # Kannada
                    current_language_message = 'ನಿಮ್ಮ ಕರೆ ನಮಗೆ ಮುಖ್ಯವಾಗಿದೆ ಮತ್ತು ನಮ್ಮ ಕೆಲಸದ ಸಮಯದಲ್ಲಿ ನಮಗೆ ಕರೆ ಮಾಡಲು ನಾವು ವಿನಂತಿಸುತ್ತೇವೆ.'
                else:
                    current_language_message = default_message
                response_ds['msg'] = current_language_message
            else:
                if lang_code == '2':
                    # Hindi
                    current_language_message = 'हमारी सहायता टीम %s से %s तक उपलब्ध है। आपका कॉल हमारे लिए महत्वपूर्ण है, और हम आपसे अनुरोध करते हैं कि आप हमारे काम के घंटों के दौरान हमें कॉल करें।'
                elif lang_code == '8':
                    # Gujrati
                    current_language_message = 'અમારી સપોર્ટ ટીમ %s થી %s સુધી ઉપલબ્ધ છે. તમારો ક callલ અમારા માટે મહત્વપૂર્ણ છે, અને અમે તમને અમારા કામના સમય દરમિયાન ક callલ કરવા વિનંતી કરીએ છીએ.'
                elif lang_code == '9':
                    # Kannada
                    current_language_message = 'ನಮ್ಮ ಬೆಂಬಲ ತಂಡ %s ರಿಂದ %s ರವರೆಗೆ ಲಭ್ಯವಿದೆ. ನಿಮ್ಮ ಕರೆ ನಮಗೆ ಮುಖ್ಯವಾಗಿದೆ ಮತ್ತು ನಮ್ಮ ಕೆಲಸದ ಸಮಯದಲ್ಲಿ ನಮಗೆ ಕರೆ ಮಾಡಲು ನಾವು ವಿನಂತಿಸುತ್ತೇವೆ.'
                else:
                    current_language_message = default_message
                response_ds['msg'] = current_language_message

            return self.write_api_response(response_ds) 

        elif action == 'wlc_xcelit':
            api_key = self.get_argument('api_key', None)
            if api_key:
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT api_key
                        FROM eg_whitelabel_clients
                        WHERE ID = $1;
                        '''
                    db_client_api_key = await connection.fetchval(q, self.eg_hosttable_prefix)
                if api_key != db_client_api_key:
                    return self.write_api_response("", False, "The API key authentication has failed due to an incorrect API key.")
            elif not self.current_user:
                return self.write_api_response("", False, "Authentication data not provided in the request")

            sub_action = self.get_argument('sub_action', None)
            if sub_action == 'get_attempted_tests':
                # User authentication data required to get user attempted test details
                if not self.current_user:
                    return self.write_api_response("", False, "User authentication data not provided in the request")
                
                page_no = self.get_argument('page', '1')
                if not page_no.isdigit():
                    return self.write_api_response("", False, "Invalid page number")

                page_no, max_row_per_page = int(page_no), 10
                offset = (page_no - 1) * max_row_per_page
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT L5.ID AS test_id, (LL5.test_name, L5.test_name) AS test_name, L5.sect_data, L5.duration, UR.ID AS report_id, UR.date_submitted
                        FROM eg_tests AS L5
                        LEFT JOIN eg_%s_test_subscription AS LL5 ON LL5.ID = L5.ID
                        INNER JOIN eg_%s_user_report AS UR ON UR.test_id = L5.ID
                        WHERE UR.user_id = $1
                        ORDER BY UR.date_submitted DESC LIMIT 10 OFFSET $2;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    db_result_user_attempted_tests = await connection.fetch(q,self.current_user,offset)
                # Form tests attempted DS: [test_name, total_questions, test_duartion, report_page_link, test_submitted_date]
                attemped_test_ds = []
                for test in db_result_user_attempted_tests:
                    sect_data = escape.json_decode(test['sect_data'])
                    questions, marks = 0, 0
                    for val in sect_data.values():
                        questions += val.get('mx_que_attempt') or val['q_count']
                        marks += val['max_marks']
                    attemped_test_ds.append([test['test_name'], questions, marks, test['duration'], '/my_report/%s/%s' % (self.current_user, test['report_id']), str(test['date_submitted'])])
                return self.write_api_response(attemped_test_ds)

            elif sub_action == 'get_l3':
                l2_id = self.get_argument('l2_id', None)
                if l2_id is None or not l2_id.isdigit():
                    return self.write_api_response("", False, "Invalid l2_id")

                l2_id = int(l2_id)
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT L3.ID, COALESCE(LL3.section_name, L3.section_name) AS l3_name
                        FROM eg_sections AS L3
                        INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                        INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.ID
                        INNER JOIN eg_tests AS L5 ON L4.ID = L5.section_id
                        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                        WHERE L3.exam_id = $1 AND L3.level = 3 AND ETM.visibility = 9 AND ETM.origin_wl_id = ANY($2::INT[])
                        GROUP BY L3.ID, L3.section_name, LL3.section_name
                        ORDER BY ID;
                        ''' % self.eg_hosttable_prefix
                    db_result_l3_data = await connection.fetch(q, l2_id, [self.eg_hosttable_prefix, 1])
                response_ds = [[_['id'], _['l3_name']] for _ in db_result_l3_data]
                return self.write_api_response(response_ds)

            elif sub_action == 'get_l4_l5':
                l3_id = self.get_argument('l3_id', None)
                if l3_id is None or not l3_id.isdigit():
                    return self.write_api_response("", False, "Invalid l3_id")
                l3_id = int(l3_id)
                response_ds = await L4Details(self, l3_id)
                return self.write_api_response(response_ds)

            elif sub_action == 'get_L0':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT DISTINCT(LL0.ID), COALESCE(LL0.exam_name, L0.exam_name) AS exam_name, COALESCE(LL0.image_url, L0.image_url) AS image_url, LL0.popularity
                        FROM eg_exams AS L0
                        INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE LL0.level = 0
                        ORDER BY LL0.popularity;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    db_result_l0_data = await connection.fetch(q)
                    l0_data_list = [[_['id'], _['exam_name'], _['image_url']] for _ in db_result_l0_data]
                    return self.write_api_response(l0_data_list)

            elif sub_action == 'get_L1':
                L0_id = int(self.get_argument('L0_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT L1.ID, COALESCE(LL1.exam_name, L1.exam_name) AS exam_name
                        FROM eg_exams AS L1
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE L1.level = 1 AND L1.parent_id = $1
                        GROUP BY L1.ID, LL1.ID
                        ORDER BY LL1.popularity, L1.exam_name;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    db_result_L1_data = await connection.fetch(q, L0_id)
                if db_result_L1_data:
                    L1_data_list = [[_['id'], _['exam_name']]for _ in db_result_L1_data]
                    return self.write_api_response(L1_data_list)
                else:
                    return self.write_api_response('', False, 'No data found against this L0.')
            
            elif sub_action == 'get_L2':
                L1_id = int(self.get_argument('L1_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = 'SELECT ID, exam_name FROM eg_exams WHERE level=2 AND parent_id=$1;'
                    L2_ids_list = [x['id'] for x in await connection.fetch(q, L1_id)]
                    if L2_ids_list:
                        q = '''
                            SELECT L2.ID, COALESCE(LL2.exam_name, L2.exam_name) AS exam_name, COALESCE(LL2.image_url, L2.image_url) AS image_url
                            FROM eg_exams AS L2
                            INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                            WHERE L2.ID = ANY($1::INT[])
                            GROUP BY L2.ID, LL2.ID
                            ORDER BY LL2.popularity;
                            ''' % (self.eg_hosttable_prefix)
                        db_result_L2_ids = await connection.fetch(q, L2_ids_list)
                        L2_data_list = [[_['id'], _['exam_name'], _['image_url']] for _ in db_result_L2_ids]
                        return self.write_api_response(L2_data_list)
                    else:
                        return self.write_api_response('', False, 'No data found against this L1.')
            else:
                return self.write_api_response('', False, 'Invalid Request')

        elif action == 'get_client_meta_and_feature_for_homepage':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_key, meta_value FROM eg_whitelabel_client_features
                    WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;
                    '''
                db_result_ft_allowed = await connection.fetch(q, ['ft_show_news_and_current_affairs', 'ft_homepage_exam_vertical_data', 'ft_disable_signup', 'ft_hide_homepage_stats'], self.eg_hosttable_prefix)
                q = '''
                    SELECT meta_key, meta_value 
                    FROM eg_whitelabel_client_meta
                    WHERE meta_key = ANY($1::TEXT[]) AND client_id = $2;
                    '''
                db_result_client_meta = await connection.fetch(q, ['homepage_title', 'name_brand', 'homepage_masthead', 'homepage_slider', 'homepage_banner', 'logo_header', 'logo_favicon'], self.eg_hosttable_prefix)

            response_ds = dict()
            for _ in db_result_ft_allowed:
                response_ds[_['meta_key']] = True if _['meta_value'] else False
            for _ in db_result_client_meta:
                response_ds[_['meta_key']] = _['meta_value']
            return self.write_api_response(response_ds)

        elif action == 'download_users_report':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_%s_usermeta WHERE user_id = $1 AND meta_key = $2" % self.eg_hosttable_prefix
                db_res_college_admin = await connection.fetchval(q, self.current_user, 'college_admin')

            if not self.current_user or not db_res_college_admin:
                return self.write_api_response("", False, "User not authenticated")
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_%s_usermeta WHERE user_id = $1 AND meta_key = $2" % self.eg_hosttable_prefix
                db_res_college_admin = await connection.fetchval(q, self.current_user, 'college_admin')

            if db_res_college_admin:
                return self.render('user_report_download.html',  r_data=self.eg_hosttable_meta)
            else:
                return self.write_api_response("", False, "User has no right to access this page")

        elif action == 'get_user_report_deatils':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_%s_usermeta WHERE user_id = $1 AND meta_key = $2" % self.eg_hosttable_prefix
                db_res_college_admin = await connection.fetchval(q, self.current_user, 'college_admin')

            if not self.current_user or not db_res_college_admin:
                return self.write_api_response("", False, "User not authenticated")

            test_ids = escape.json_decode(self.get_argument('test_ids'))
            test_ids = list(map(int, test_ids))
            from_date = self.get_argument('from_date')
            to_date = self.get_argument('to_date')
            report_download_assoc_with_college = self.get_argument('user_test_report_download', None)

            datetime_from = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            datetime_to = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            response_ds = await getTestsReportDetailsWithCollegeAssoc(self.settings['pool'], self.eg_hosttable_prefix, self.current_user, test_ids, datetime_from, datetime_to, report_download_assoc_with_college=report_download_assoc_with_college)
            return self.write_api_response(response_ds)

        elif action == 'get_test_ids_between_date':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_%s_usermeta WHERE user_id = $1 AND meta_key = $2" % self.eg_hosttable_prefix
                db_res_college_admin = await connection.fetchval(q, self.current_user, 'college_admin')

            if not self.current_user or not db_res_college_admin:
                return self.write_api_response("", False, "User not authenticated")

            from_date = self.get_argument('from_date')
            to_date = self.get_argument('to_date')
            report_download_assoc_with_college = self.get_argument('user_test_report_download', None)

            datetime_from = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
            datetime_to = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
            test_ids = await getTestIdsBetweenDateWithCollegeAssoc(self.settings['pool'], self.eg_hosttable_prefix, self.current_user, datetime_from, datetime_to, report_download_assoc_with_college=report_download_assoc_with_college)

            if not test_ids:
                return self.write_api_response("", False, "No test available between date")
            return self.write_api_response(test_ids)

        elif action == 'get_package_details_using_exam_id':
            category_id = int(self.get_argument('category_id'))
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE meta_key = 'ft_hide_packages' AND client_id = $1;"
                db_result = await connection.fetchval(q, self.eg_hosttable_prefix)
                if db_result:
                    return self.write_api_response("", False, "No packages available")

                q = '''
                    SELECT L.level
                    FROM eg_exams AS L
                    INNER JOIN eg_%s_exam_subscription AS LL ON LL.ID = L.ID
                    WHERE L.ID = $1;
                    ''' % self.eg_hosttable_prefix
                category_level = await connection.fetchval(q, category_id)
                if category_level is None:
                    return self.write_api_response("", False, "Exam not found for given category id")
                required_exam_ids = [category_id]
                if category_level in [1, 2]:
                    q = '''
                        SELECT L0.ID
                        FROM eg_exams AS L0
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        WHERE L%s.ID = $1
                        LIMIT 1;
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, category_level)
                    l0_id = await connection.fetchval(q, category_id)
                    required_exam_ids.append(l0_id)

                q = '''
                    SELECT EP.ID, EPWL.pack_name, EP.bundle_id, EP.pack_type, EPWL.pack_orig_price::FLOAT, EPWL.pack_curr_price::FLOAT, EP.validity::INTEGER, EPWL.l5_test_count, EPWL.pack_descr AS description
                    FROM eg_exam_packages AS EP
                    INNER JOIN eg_%s_exam_package_wl_client AS EPWL ON EPWL.ID = EP.ID
                    WHERE EP.ID IN (
                        SELECT LIPM.package_id
                        FROM eg_l3_id_package_map AS LIPM
                        INNER JOIN eg_sections AS L3 ON L3.ID = LIPM.l3_id
                        INNER JOIN eg_examid_package_map_theoretical AS EPMT ON EPMT.package_id = LIPM.package_id
                        WHERE EPMT.exam_id = ANY($1::INT[])
                    ) AND EP.visibility = 9
                    ORDER BY EPWL.pack_name, EP.validity;
                    ''' % self.eg_hosttable_prefix
                db_result_ts_packages = await connection.fetch(q, required_exam_ids)
                self.settings['log'].info(" ## DB_CALL: Getting Pakage information for tagged for L2_id %s." % category_id)

            response_ds = dict()
            if db_result_ts_packages:
                response_ds = {
                    'meta': dict(),     # Following keys are present: name, desc
                    'data': []          # [pack_curr_price, pack_orig_price, validity, purchase_url, popular, bundle_id],
                }
                max_element = [0, db_result_ts_packages[0]['pack_curr_price']]
                for idx_pack, pack in enumerate(db_result_ts_packages):
                    info = [pack['pack_curr_price'], pack['pack_orig_price'], pack['validity'], "/cart/exam_package/%s" % pack['id'], False, pack['bundle_id']]
                    # Description is unique to package type. Clubbing it into "bundle_id" key to reduce request size
                    if pack['bundle_id'] not in response_ds['meta']:
                        response_ds['meta'][pack['bundle_id']] = {
                            'name': pack['pack_name'],
                            'desc': pack['description']
                        }

                    response_ds['data'].append(info)
                    if info[0] > max_element[1]:
                        max_element = [idx_pack, pack['pack_curr_price']]
                # Set the max price package as the most popular
                response_ds['data'][max_element[0]][4] = True

            if db_result_ts_packages:
                return self.write_api_response(response_ds)
            else:
                return self.write_api_response("", False, "No packages available.")

        elif action == 'get_login_singup_image_url':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                db_result_background_image = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_login_signup_img_path')
                if db_result_background_image is not None:
                    return self.write_api_response(db_result_background_image)
                return self.write_api_response('', False, "Background image is not added!")

        elif action == 'refer_and_earn_feature_status':
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = $2;"
                db_result_refer_and_earn = await connection.fetchval(q, self.eg_hosttable_prefix, 'ft_refer_and_earn')
                return self.write_api_response(db_result_refer_and_earn)

        elif action == "live_class":
            if not self.current_user:
                return self.write_api_response("", False, "User not authenticated")

            sub_action = self.get_argument('sub_action')
            if sub_action == "host_live_class":
                # Adding the below headers is important to enable "cross-origin isolation" so that zoom web client can use
                # "SharedArrayBuffer" feature in Google chrome. Otherwise not adding them leads to host video not being visible to the host.
                # Reference: https://developers.zoom.us/docs/meeting-sdk/web/gallery-view/
                self.set_header("Cross-Origin-Resource-Policy", "*")
                self.set_header("Cross-Origin-Embedder-Policy", "credentialless")
                self.set_header("Cross-Origin-Opener-Policy", "same-origin")
                return self.render('wl_admin/host_live_class.html', rdata=self.eg_hosttable_meta)

            elif sub_action == "zoom_live_session_iframe":
                # Adding the below headers is important to enable "cross-origin isolation" so that zoom web client can use
                # "SharedArrayBuffer" feature in Google chrome. Otherwise not adding them leads to host video not being visible to the host.
                # Reference: https://developers.zoom.us/docs/meeting-sdk/web/gallery-view/
                self.set_header("Cross-Origin-Resource-Policy", "*")
                self.set_header("Cross-Origin-Embedder-Policy", "credentialless")
                self.set_header("Cross-Origin-Opener-Policy", "same-origin")
                return self.render('wl_admin/zoom_live_session_iframe.html')

            elif sub_action == "zoom_close_page_iframe":
                # Adding the below headers is important to enable "cross-origin isolation" so that zoom web client can use
                # "SharedArrayBuffer" feature in Google chrome. Otherwise not adding them leads to host video not being visible to the host.
                # Reference: https://developers.zoom.us/docs/meeting-sdk/web/gallery-view/
                self.set_header("Cross-Origin-Resource-Policy", "*")
                self.set_header("Cross-Origin-Embedder-Policy", "require-corp")
                self.set_header("Cross-Origin-Opener-Policy", "same-origin")
                return self.render('wl_admin/zoom_close_page_iframe.html')

            elif sub_action == "zoom_whiteboard_iframe":
                # Adding the below headers is important to enable "cross-origin isolation" so that zoom web client can use
                # "SharedArrayBuffer" feature in Google chrome. Otherwise not adding them leads to host video not being visible to the host.
                # Reference: https://developers.zoom.us/docs/meeting-sdk/web/gallery-view/
                self.set_header("Cross-Origin-Resource-Policy", "*")
                self.set_header("Cross-Origin-Embedder-Policy", "credentialless")
                self.set_header("Cross-Origin-Opener-Policy", "same-origin")
                return self.render('wl_admin/whiteboard.html')

        elif action == "fetch_questions_by_questions_topic_id":
            l2_id = int(self.get_argument('l2_id'))
            l3_id = int(self.get_argument('l3_id'))
            tag_id = int(self.get_argument('tag_id'))
            question_from_selected_l2_ids = escape.json_decode(self.get_argument('selected_l2_exams'))
            question_from_selected_l3_ids = escape.json_decode(self.get_argument('selected_l3_exams'))
            question_from_selected_l4_ids = escape.json_decode(self.get_argument('selected_l4_exams'))
            que_template = escape.json_decode(self.get_argument('que_template'))
            difficulty_level = self.get_argument('difficulty_level', None)
            limit = int(self.get_argument('limit', 0))
            if difficulty_level is not None:
                difficulty_level = int(difficulty_level) if difficulty_level.isdigit() else difficulty_level
            lang_supported = list(map(int, escape.json_decode(self.get_argument('lang_supported'))))
            allowed_total_max_option = self.get_argument('allowed_total_max_option')
            if allowed_total_max_option:
                allowed_total_max_option = int(allowed_total_max_option)

            db_result_questions_data = await fetchQuestionsByQuestionsTopicId(self.settings['pool'], l2_id, l3_id, difficulty_level, question_from_selected_l2_ids, question_from_selected_l3_ids, question_from_selected_l4_ids, tag_id, lang_supported, que_template, allowed_total_max_option, self.eg_hosttable_prefix, self.settings['whitelabel_priviledge_client_id'], limit=limit) # pass count = 0 as we need the question details
            return self.write_api_response(db_result_questions_data)

        elif action == "get_android_app_url":
            
            async def getAndroidMainAppUrl(connection):
                q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id = $1 AND meta_key = 'android_main_app_url';"
                return await connection.fetchval(q, self.eg_hosttable_prefix)

            l2_id = self.get_argument('l2_id', None)
            async with self.settings['pool'].acquire() as connection:
                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    if l2_id is not None:
                        q = 'SELECT package_name FROM eg_android_app_packages WHERE origin_wl_id = $1 AND l2_id = $2 AND unpublished IS NOT TRUE;'
                        l2_based_privileged_app_package = await connection.fetchval(q, self.eg_hosttable_prefix, int(l2_id))
                        if l2_based_privileged_app_package is not None:
                            android_app_url = 'https://play.google.com/store/apps/details?id=%s' % l2_based_privileged_app_package
                        else:
                            android_app_url = await getAndroidMainAppUrl(connection)
                    else:
                        android_app_url = await getAndroidMainAppUrl(connection)
                else:
                    android_app_url = await getAndroidMainAppUrl(connection)
            if android_app_url:
                return self.write_api_response(android_app_url)
            else:
                return self.write_api_response("", False, "Playstore app URL not set")
        
        elif action == "get_ios_app_url":
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_ios_app_created';"
                ft_ios_app_created_result = await connection.fetchval(q, self.eg_hosttable_prefix)
            if ft_ios_app_created_result:
                ft_ios_app_created_json = escape.json_decode(ft_ios_app_created_result)
                ios_main_app_url = ft_ios_app_created_json.get('ios_main_app_url')
                if ios_main_app_url:
                    return self.write_api_response(ios_main_app_url)
            return self.write_api_response("", False, "IOS app URL not set")

        elif action == 'multiple_video_quality_service':
            sub_action = self.get_argument('sub_action')
            access_key = self.get_argument("access_key", None)
            from_live_class = self.get_argument('from_live_class', False) == 'True'
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'multi_video_quality_helper_service_config'
                    '''
                multi_video_config = escape.json_decode(await connection.fetchval(q))
            if access_key != multi_video_config['access_key']:
                return self.write_api_response("", False, "Invalid key")

            if sub_action == 'update_uploaded_video_data':
                video_id = int(self.get_argument('video_id'))
                video_qualities_ds = self.get_argument("video_qualities_ds")
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        if from_live_class is True: # Update relevant tables depending on the value of the variable 'from_live_class'
                            q = '''
                                UPDATE eg_zoom_scheduled_live_classes
                                SET multi_quality_data = $1
                                WHERE ID = $2
                                RETURNING lecture_name, scheduler_user_id;
                                '''
                        else: 
                            q = '''
                                UPDATE eg_video_courses_dropbox_videos
                                SET multi_quality_data = $1
                                WHERE ID = $2
                                RETURNING video_name, user_id, origin_wl_id;
                                '''
                        db_result_data = await connection.fetchrow(q, video_qualities_ds, video_id)
                    if from_live_class is True:
                        q = '''
                            SELECT LCC.origin_wl_id
                            FROM eg_zoom_scheduled_live_classes AS SLC
                            INNER JOIN eg_live_class_courses AS LCC ON SLC.course_id = LCC.ID
                            WHERE SLC.ID = $1;
                            '''
                        origin_wl_id = await connection.fetchval(q, video_id)
                        video_course_or_live_class_name, user_id = db_result_data['lecture_name'], db_result_data['scheduler_user_id']
                    else:
                        video_course_or_live_class_name, user_id, origin_wl_id = db_result_data['video_name'], db_result_data['user_id'], db_result_data['origin_wl_id']

                    # Get Email of the user to whom the email notification is to be sent
                    q = '''
                        SELECT user_name
                        FROM eg_%s_users
                        WHERE ID = $1;
                        ''' % origin_wl_id
                    target_user_name = await connection.fetchval(q, user_id)
                # Send conversion completion notification via mail to the end user
                email_body = '''
                    Dear %s,<br/><br/>
                    This is to inform you that your %s named %s has been successfully converted to multiple resolutions for easy streaming by users.<br/><br/>
                    Thank you for your continued support of EduGorilla.<br/><br/>
                    Sincerely,<br/>
                    The EduGorilla Team
                ''' % (target_user_name, 'Live Class' if from_live_class else 'Video Course', video_course_or_live_class_name)
                email = {
                        'user_id': user_id,
                        'generic_mail_subject': "Conversion of %s named %s to Multiple Resolutions is complete." % ('Live Class' if from_live_class else 'Video Course', video_course_or_live_class_name),
                        'generic_mail_body': email_body
                    }
                await sendMailNotification(self.settings['pool'], origin_wl_id, "GENERIC_MAIL", "USER", email)
                return self.write_api_response(1)
 
            elif sub_action == 'get_access_token_for_upload':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = 'dropbox_move_data_from_temp_to_live_video_folder_access_token';
                        '''
                    dropbox_move_data_from_temp_to_live_video_folder_access_token = await connection.fetchval(q)
                return self.write_api_response(dropbox_move_data_from_temp_to_live_video_folder_access_token)

            elif sub_action == 'log_error':
                error_msg = self.get_argument("error_msg")
                utc_timestamp   = datetime.utcnow()
                error_msg = "%s\n%s\n\n" % (error_msg, utc_timestamp)
                with open('multiple_video_quality_service_error.log', 'a', encoding="utf-8") as f:
                    f.write(error_msg)

            elif sub_action == 'update_webm_to_mp4_video_data':
                uploaded_file_id = self.get_argument('uploaded_file_id')
                target_path_relative = self.get_argument('target_path_relative')
                video_id = int(self.get_argument('video_id'))

                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        if from_live_class is True:
                            q = '''
                                UPDATE eg_zoom_scheduled_live_classes
                                SET dropbox_recorded_video_path = $1, dropbox_recorded_video_id = $2
                                WHERE ID = $3;
                                '''
                        else: 
                            q = '''
                                UPDATE eg_video_courses_dropbox_videos
                                SET dropbox_video_path = $1, dropbox_video_file_id = $2
                                WHERE ID = $3;
                                '''
                        await connection.execute(q, target_path_relative, uploaded_file_id, video_id)
                return self.write_api_response(1)

            elif sub_action == 'get_videos_for_conversion':
                # The cutoff date signifies the last date starting from which, all the tasks for multi quality server get started.
                cutoff_date = datetime.strptime("11-03-2024 +0530", "%d-%m-%Y %z")
                only_update_last_ping = self.get_argument('only_update_last_ping', None)

                async def getLiveCoursesVideosForConversion(connection, clent_ids, cutoff_date, ignore_live_class_ids=[]):
                    # Get all live course's videos for the above clients whose multi-quality conversion is not done and are after a cut-off date
                    q = '''
                        SELECT SLC.ID AS ID, SLC.dropbox_recorded_video_path AS dropbox_recorded_video_path, SLC.dropbox_recorded_video_id AS dropbox_recorded_video_id, SLC.last_ping_from_host
                        FROM eg_zoom_scheduled_live_classes as SLC
                        INNER JOIN eg_live_class_courses AS LCC ON SLC.course_id = LCC.ID 
                        WHERE LCC.origin_wl_id = ANY($1::INT[]) AND SLC.date_created > $2 AND SLC.ID != ALL($3::INT[]) AND
                              SLC.dropbox_recorded_video_path IS NOT NULL AND SLC.multi_quality_data IS NULL;
                        '''
                    return await connection.fetch(q, clent_ids, cutoff_date, ignore_live_class_ids)

                async def getVideoCoursesVideosForConversion(connection, clent_ids, cutoff_date, ignore_video_ids=[]):
                    # Get all video course's videos for the above clients whose multi-quality conversion is not done and are after a cut-off date
                    q = '''
                        SELECT ID, dropbox_video_path, dropbox_video_file_id, date_created
                        FROM eg_video_courses_dropbox_videos
                        WHERE origin_wl_id = ANY($1::INT[]) AND date_created > $2 AND ID != ALL($3::INT[]) AND multi_quality_data IS NULL;
                        '''
                    return await connection.fetch(q, clent_ids, cutoff_date, ignore_video_ids)

                async def getLiveClassMissedRecordingData(connection, cutoff_date):
                    q = '''
                        SELECT SLC.ID, SLC.zoom_meeting_id, ZAP.zoom_s2s_oauth_access_token, LCC.origin_wl_id, SLC.last_ping_from_host + INTERVAL '4 HOURS' AS auto_pull_date_created_shaman
                        FROM eg_zoom_scheduled_live_classes AS SLC 
                        INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.account_email = SLC.zoom_meeting_host_email
                        INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.Course_id
                        WHERE SLC.dropbox_recorded_video_path IS NULL AND SLC.recording_enabled IS TRUE AND SLC.zoom_account_id IS NULL AND SLC.last_ping_from_host IS NOT NULL 
                        AND SLC.meeting_scheduled_date > $1 AND SLC.last_ping_from_host < NOW() - INTERVAL '4 HOURS' AND ZAP.is_account_paid;
                        '''
                    return await connection.fetch(q, cutoff_date)
                
                # Set last ping from multi quality server
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            INSERT INTO eg_general_configurations_data(meta_key, meta_value)
                            VALUES($1, $2)
                            ON CONFLICT(meta_key) DO UPDATE
                            SET meta_value=$2
                            '''
                        await connection.execute(q, 'last_ping_multi_quality_server', str(datetime.utcnow().replace(tzinfo=timezone.utc)))

                    if only_update_last_ping:
                        return self.write_api_response(1)

                    # Get clients with multi-res feature enabled for them
                    q = '''
                        SELECT ARRAY_AGG(client_id)
                        FROM eg_whitelabel_client_features
                        WHERE meta_key = 'ft_allow_multi_res_video';
                        '''
                    clients_ids_with_multi_res_enabled = await connection.fetchval(q)
                    # Get clients with iOS apps enabled for them and ignore clients that are already covered in "clients_ids_with_multi_res_enabled"
                    q = '''
                        SELECT ARRAY_AGG(client_id)
                        FROM eg_whitelabel_client_features
                        WHERE meta_key = 'ft_ios_app_created';
                        '''
                    clients_ids_with_ios_apps = await connection.fetchval(q)

                    # Get videos for conversion for "clients_with_multi_res_enabled"
                    db_result_video_course_multi_res = await getVideoCoursesVideosForConversion(connection, clients_ids_with_multi_res_enabled, cutoff_date)
                    db_result_live_class_multi_res = await getLiveCoursesVideosForConversion(connection, clients_ids_with_multi_res_enabled, cutoff_date)

                    # Get videos for conversion for "clients_ids_with_ios_apps"
                    db_result_video_course_ios = await getVideoCoursesVideosForConversion(connection, clients_ids_with_ios_apps, cutoff_date, [_['id'] for _ in db_result_video_course_multi_res])
                    db_result_live_class_ios = await getLiveCoursesVideosForConversion(connection, clients_ids_with_ios_apps, cutoff_date, [_['id'] for _ in db_result_live_class_multi_res])

                    # Get live class data for download missed recording from zoom
                    db_result_missed_live_class_recording = await getLiveClassMissedRecordingData(connection, cutoff_date)

                # Prepare DS for key "video_list_for_multi_quality"
                video_list_for_multi_quality = []
                for video_detail_row in db_result_video_course_multi_res:
                    video_list_for_multi_quality.append([video_detail_row['id'], video_detail_row['dropbox_video_path'], video_detail_row['dropbox_video_file_id'], 'False', str(video_detail_row['date_created'])])
                for video_detail_row in db_result_live_class_multi_res:
                    video_list_for_multi_quality.append([video_detail_row['id'], video_detail_row['dropbox_recorded_video_path'], video_detail_row['dropbox_recorded_video_id'], 'True', str(video_detail_row['last_ping_from_host'])])

                # Prepare DS for key "video_list_for_webm_to_mp4"
                video_list_for_webm_to_mp4 = []
                for video_detail_row in db_result_video_course_ios:
                    file_extension = os.path.splitext(os.path.basename(video_detail_row['dropbox_video_path']))[1]
                    if file_extension == '.webm':
                        video_list_for_webm_to_mp4.append([video_detail_row['id'], video_detail_row['dropbox_video_path'], video_detail_row['dropbox_video_file_id'], 'False', str(video_detail_row['date_created'])])
                for video_detail_row in db_result_live_class_ios:
                    file_extension = os.path.splitext(os.path.basename(video_detail_row['dropbox_recorded_video_path']))[1]
                    if file_extension == '.webm':
                        video_list_for_webm_to_mp4.append([video_detail_row['id'], video_detail_row['dropbox_recorded_video_path'], video_detail_row['dropbox_recorded_video_id'], 'True', str(video_detail_row['last_ping_from_host'])])

                # Prepared DS for zoom missed recording data to recover
                live_class_missed_recording_download_credentials_list = [
                    (
                        zoom_credential['id'],
                        zoom_credential['zoom_meeting_id'],
                        getWhitelabelClientMediaLocation('dropbox_live_class_video', zoom_credential['origin_wl_id']),
                        str(zoom_credential['auto_pull_date_created_shaman'])
                    ) for zoom_credential in db_result_missed_live_class_recording
                ]

                dropbox_apps_base_paths = await getDropboxAppsBasePaths(self.settings['pool'])
                response_ds = {
                    'dropbox_base_path_live_folder': dropbox_apps_base_paths['dropbox_base_path_live_folder'],
                    'video_list_for_multi_quality': video_list_for_multi_quality,
                    'video_list_for_webm_to_mp4': video_list_for_webm_to_mp4,
                    'live_class_missed_recording_download_credentials_list': live_class_missed_recording_download_credentials_list
                }
                return self.write_api_response(response_ds)
            
            elif sub_action == 'get_zoom_oauth_access_token':
                live_class_id = int(self.get_argument('live_class_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT ZAP.zoom_s2s_oauth_access_token
                        FROM eg_zoom_scheduled_live_classes AS SLC 
                        INNER JOIN eg_zoom_accounts_pool AS ZAP ON ZAP.account_email = SLC.zoom_meeting_host_email
                        WHERE SLC.ID = $1;
                        '''
                    zoom_access_token = await connection.fetchval(q, live_class_id)
                return self.write_api_response(zoom_access_token)
            
            elif sub_action == 'get_zoom_meeting_id':
                live_class_id = int(self.get_argument('live_class_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT zoom_meeting_id
                        FROM eg_zoom_scheduled_live_classes
                        WHERE ID = $1;
                        '''
                    zoom_meeting_id = await connection.fetchval(q, live_class_id)
                return self.write_api_response(zoom_meeting_id)
            
            elif sub_action == 'update_zoom_auto_pulled_recording_path':
                live_class_id = int(self.get_argument('live_class_id'))
                dropbox_file_id = self.get_argument('dropbox_file_id')
                dropbox_file_path = self.get_argument('dropbox_file_path')
                dropbox_file_size = self.get_argument('dropbox_file_size', None)
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_zoom_scheduled_live_classes AS SLC
                            SET dropbox_recorded_video_path = $1, dropbox_recorded_video_id = $2, dropbox_file_size = $4
                            FROM eg_live_class_courses AS LCC
                            WHERE LCC.ID = SLC.course_id AND SLC.ID = $3
                            RETURNING SLC.lecture_name, SLC.scheduler_user_id, LCC.origin_wl_id, LCC.course_name;
                            '''
                        db_result_live_class_data = await connection.fetchrow(q, dropbox_file_path, dropbox_file_id, live_class_id, dropbox_file_size)

                    # Get Email of the live class scheduler user to sent the email notification
                    q = '''
                        SELECT user_name
                        FROM eg_%s_users
                        WHERE ID = $1;
                        ''' % db_result_live_class_data['origin_wl_id']
                    target_user_name = await connection.fetchval(q, db_result_live_class_data['scheduler_user_id'])
                # Send email notification to live class scheduler user that live class recording is auto pulled successfully.
                email_body = '''
                    Dear %s,<br/><br/>
                    This is to inform you that the recording of your Live Class named <b>%s</b> for the Course named <b>%s</b> is now available.<br/><br/>
                    Thank you for your continued support of EduGorilla.<br/><br/>
                    Sincerely,<br/>
                    The EduGorilla Team
                ''' % (target_user_name, db_result_live_class_data['lecture_name'], db_result_live_class_data['course_name'])
                email = {
                        'user_id': db_result_live_class_data['scheduler_user_id'],
                        'generic_mail_subject': "Recording for the Live Class named %s is now available" % db_result_live_class_data['lecture_name'],
                        'generic_mail_body': email_body
                    }
                await sendMailNotification(self.settings['pool'], db_result_live_class_data['origin_wl_id'], "GENERIC_MAIL", "USER", email)
                return self.write_api_response(1)

            else:
                return self.write_api_response('', False, 'Invalid Request')

        elif action == 'dropbox_video_course_data_optimization':
            sub_action = self.get_argument('sub_action')
            access_key = self.get_argument("access_key", None)
            client_id = self.get_argument('client_id', None)
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_general_configurations_data
                    WHERE meta_key = 'multi_video_quality_helper_service_config'
                    '''
                multi_video_config = escape.json_decode(await connection.fetchval(q))
            if access_key != multi_video_config['access_key']:
                return self.write_api_response("", False, "Invalid key")
            
            elif sub_action == 'get_access_token_and_path_for_upload':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT meta_key, meta_value
                        FROM eg_general_configurations_data
                        WHERE meta_key = ANY($1::TEXT[]);
                        '''
                    db_result_dropbox_config = await connection.fetch(q, ['dropbox_base_path_live_folder', 'dropbox_move_data_from_temp_to_live_video_folder_access_token', 'dropbox_live_class_video_upload_access_token'])
                    dropbox_config = {row['meta_key']: row['meta_value'] for row in db_result_dropbox_config}
                return self.write_api_response(dropbox_config)
            
            elif sub_action == 'get_videos_for_reducing_bitrate':
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT ID, dropbox_video_path
                        FROM eg_video_courses_dropbox_videos
                        WHERE
                            origin_wl_id = $1
                            AND dropbox_video_path IS NOT NULL
                            AND (
                                dropbox_file_size IS NULL
                                OR dropbox_file_size = 0
                                OR (
                                    duration > 0
                                    AND ((dropbox_file_size * 1024 * 1024 * 8) / duration) / 1000 > 5300
                                )
                            )
                        ORDER BY ID;
                        '''
                    total_video_course_to_optimize = await connection.fetch(q, int(client_id))
                    result_video_data = [dict(r) for r in total_video_course_to_optimize]
                return self.write_api_response(result_video_data)
                    
            elif sub_action == 'update_video_course_optimized_data':
                uploaded_file_id = self.get_argument('uploaded_file_id')
                tuploaded_file_path_relative = self.get_argument('uploaded_file_path')
                uploaded_file_size = self.get_argument('uploaded_file_size')
                video_id = int(self.get_argument('video_id'))
                async with self.settings['pool'].acquire() as connection:
                    async with connection.transaction():
                        q = '''
                            UPDATE eg_video_courses_dropbox_videos
                            SET dropbox_video_path = $1, dropbox_video_file_id = $2, dropbox_file_size = $3
                            WHERE ID = $4;
                            '''
                        await connection.execute(q, tuploaded_file_path_relative, uploaded_file_id, uploaded_file_size, video_id)
                return self.write_api_response(1)
            
        elif action == 'get_taxonomy_data':
            if self.access_level != 9:
                L5_id = self.get_argument('L5_id', None)
                if not L5_id:
                    return self.write_api_response('', False, 'L5 id is required')
                allowed_origin_ids = [self.settings['whitelabel_priviledge_client_id'], self.eg_hosttable_prefix]
                async with self.settings['pool'].acquire() as connection:
                    q = '''
                        SELECT L0.ID AS l0_id, COALESCE(LL0.exam_name, L0.exam_name) AS l0_name, L1.ID AS l1_id, COALESCE(LL1.exam_name, L1.exam_name) AS l1_name, L2.ID AS l2_id, COALESCE(LL2.exam_name, L2.exam_name) AS l2_name, L3.ID AS l3_id, COALESCE(LL3.section_name, L3.section_name) AS l3_name,
                        L4.ID AS l4_id, COALESCE(LL4.section_name, L4.section_name) AS l4_name, L5.ID AS l5_id, L5.test_name AS l5_name 
                        FROM eg_exams AS L0
                        INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.id
                        INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.id
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                        INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                        INNER JOIN eg_sections AS L4 ON L4.parent_id = L3.id
                        INNER JOIN eg_%s_section_subscription AS LL4 ON LL4.ID = L4.ID
                        INNER JOIN eg_tests AS L5 ON L5.section_id = L4.ID
                        INNER JOIN eg_test_meta AS ETM ON ETM.ID = L5.ID
                        WHERE L5.ID = $1 AND ETM.visibility != ALL($2::INT[]) AND ETM.origin_wl_id = ANY($3::int[]);
                        ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                    db_result_taxonomy_data = await connection.fetchrow(q, int(L5_id), [0, 4], allowed_origin_ids)
                
                taxonomy_data = dict()
                if db_result_taxonomy_data:
                    taxonomy_data = {
                        '/admin/updateAjaxL0' : [[db_result_taxonomy_data['l0_id'], db_result_taxonomy_data['l0_name']]], 
                        '/admin/updateAjaxL1?L0_id=%s' % db_result_taxonomy_data['l0_id'] : [[db_result_taxonomy_data['l1_id'], db_result_taxonomy_data['l1_name']]],
                        '/admin/updateAjaxL2?L1_id=%s' % db_result_taxonomy_data['l1_id'] : [[db_result_taxonomy_data['l2_id'], db_result_taxonomy_data['l2_name']]],
                        '/admin/updateAjaxL3?L2_id=%s' % db_result_taxonomy_data['l2_id'] : [[db_result_taxonomy_data['l3_id'], db_result_taxonomy_data['l3_name']]],
                        '/admin/updateAjaxL4?L3_id=%s' % db_result_taxonomy_data['l3_id'] : [[db_result_taxonomy_data['l4_id'], db_result_taxonomy_data['l4_name']]],
                        '/admin/updateAjaxL5?L4_id=%s' % db_result_taxonomy_data['l4_id'] : [[db_result_taxonomy_data['l5_id'], db_result_taxonomy_data['l5_name']]]
                        }
                return self.write_api_response(escape.json_encode(taxonomy_data))
            else:
               return self.write_api_response('', False, 'Unauthorised Request')

        elif action == 'get_v2_homepage_customized_json':
            template = self.get_argument('template', None)
            # Here we are not implementing the condition for checking the presence of key 'ft_allow_homepage_customization' because on disabling this feature, key 'homepage_template_2_json' will also be deleted.
            async with self.settings['pool'].acquire() as connection:
                if template is None:
                    q = "SELECT meta_value FROM eg_whitelabel_client_features WHERE client_id = $1 AND meta_key = 'ft_allow_homepage_customization';"
                    ft_allow_homepage_customization = await connection.fetchval(q, self.eg_hosttable_prefix)
                    if ft_allow_homepage_customization is not None:
                        template = escape.json_decode(ft_allow_homepage_customization)[0]
                q = "SELECT meta_value FROM eg_whitelabel_client_meta WHERE client_id = $1 AND meta_key = $2;"
                customized_homepage_json = await connection.fetchval(q, self.eg_hosttable_prefix, 'homepage_template_%s_json' % template)
                if customized_homepage_json is None:
                    q = "SELECT meta_value FROM eg_general_configurations_data WHERE  meta_key = $1;"
                    customized_homepage_json = await connection.fetchval(q, 'default_homepage_template_%s_json' % template)
            return self.write_api_response(customized_homepage_json if customized_homepage_json is not None else '[]')

        elif action == 'get_product_data_on_homepage':
            sub_action = self.get_argument('sub_action', None)
            optional_q_args = []
            if sub_action in ['get_live_class_data', 'get_video_course_data', 'get_ebook_data']:
                action_table_mapping = {
                    'get_live_class_data': ["eg_live_class_courses", "eg_zoom_scheduled_live_classes"],
                    'get_video_course_data': ["eg_video_courses", "eg_video_course_and_video_mapping", "eg_video_courses_dropbox_videos", "video_id"],
                    'get_ebook_data': ["eg_ebook_courses", "eg_ebook_course_and_ebook_mapping", "eg_ebook_courses_dropbox_ebooks", "ebook_id"]
                }

                optional_table_join_q = '''
                                        INNER JOIN %s AS EPT ON EPT.l2_id = L2.ID AND EPT.origin_wl_id = $1 AND EPT.active
                                        INNER JOIN %s AS CMT ON CMT.course_id = EPT.id
                                        ''' % (action_table_mapping[sub_action][0], action_table_mapping[sub_action][1])
                # For video course or E-Library, check only for active videos or ebooks
                if sub_action in ['get_video_course_data', 'get_ebook_data']:
                    optional_table_join_q += '''
                                            INNER JOIN %s AS DVT ON DVT.ID = CMT.%s AND DVT.active
                                            ''' % (action_table_mapping[sub_action][2], action_table_mapping[sub_action][3])
                optional_q_args.append(self.eg_hosttable_prefix)
            elif sub_action == 'get_test_series_data':
                optional_table_join_q = '''
                    INNER JOIN eg_sections AS L3 ON L3.exam_id = L2.ID
                    INNER JOIN eg_%s_section_subscription AS LL3 ON LL3.ID = L3.ID
                    ''' % (self.eg_hosttable_prefix)
            else:
                return self.write_api_response('', False, 'Invalid Request')

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT IN_Q.l0_id, IN_Q.l0_name, IN_Q.l0_img_url, ARRAY_AGG((IN_Q.l1_id, IN_Q.l1_name) ORDER BY IN_Q.l1_popularity) AS l1_data
                    FROM (
                        SELECT DISTINCT ON (LL1.ID)
                            COALESCE(LL0.ID, L0.ID) AS l0_id,
                            COALESCE(LL0.exam_name, L0.exam_name) AS l0_name,
                            COALESCE(LL0.image_url, L0.image_url, 'static/images/default_exam.png') AS l0_img_url,
                            COALESCE(LL1.ID, L1.ID) AS l1_id,
                            COALESCE(LL1.exam_name, L1.exam_name) AS l1_name,
                            LL1.popularity AS l1_popularity,
                            LL0.popularity AS l0_popularity
                        FROM eg_exams AS L0
                        INNER JOIN eg_%s_exam_subscription AS LL0 ON LL0.ID = L0.ID
                        INNER JOIN eg_exams AS L1 ON L1.parent_id = L0.ID
                        INNER JOIN eg_%s_exam_subscription AS LL1 ON LL1.ID = L1.ID
                        INNER JOIN eg_exams AS L2 ON L2.parent_id = L1.ID
                        INNER JOIN eg_%s_exam_subscription AS LL2 ON LL2.ID = L2.ID
                        %s
                    ) AS IN_Q
                    GROUP BY IN_Q.l0_name, IN_Q.l0_id, IN_Q.l0_img_url, IN_Q.l0_popularity
                    ORDER BY IN_Q.l0_popularity;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix, self.eg_hosttable_prefix, optional_table_join_q)
                db_result_product_data = await connection.fetch(q, *optional_q_args)
                response_ds = []
                '''
                Structure of this response_ds will be-
                    [
                        ['l0_id', "l0_name", "l0_image_url", [[l1_id, "l1_name"]]],
                    ]
                '''
                for row in db_result_product_data:
                    response_ds.append([row['l0_id'], row['l0_name'], row['l0_img_url'], row['l1_data']])
                self.write_api_response(response_ds)

        elif action == "ios_security_check":
            ip = self.get_argument("ip")
            ios_version_code = self.get_argument('ios_version_code')
            async with self.settings['pool'].acquire() as connection:
                is_apple, error_message = await isIpAddressOfApple(self, connection, ip, ios_version_code)
            if error_message:
                return self.write_api_response("", False, error_message)
            return self.write_api_response(is_apple)

        elif action == "get_test_report_certificate_download_status":
            report_id = self.get_argument("rid", None)
            if not report_id:
                return self.write_api_response("", False, "Report ID not provided")

            async with self.settings["pool"].acquire() as connection:
                # Verify if certificate generation feature is enabled for the client
                q = '''
                    SELECT meta_value::JSON ->> 'default_certificate_index'
                    FROM eg_whitelabel_client_features
                    WHERE client_id = $1 AND meta_key = 'ft_allow_certificate_generation';
                    '''
                is_feature_enabled = await connection.fetchval(q, self.eg_hosttable_prefix)
                if not is_feature_enabled:
                    return self.write_api_response("", False, "Certificate generation feature is not enabled for this client")

                # Verify if the report is associated with a test schedule belonging to a RESTRICTIVE user group
                # UG.is_open: NULL  => Users belong to a batch
                # UG.is_open: FALSE => Scheduled to all Users
                # UG.is_open: TRUE  => Open to all Users
                q = '''
                    SELECT COALESCE(MAX(ETS.sch_end) < NOW(), FALSE)
                    FROM eg_%s_user_report AS UR
                    INNER JOIN eg_%s_test_schedule_l5_map AS ETSM ON ETSM.l5_id = UR.test_id
                    INNER JOIN eg_%s_test_schedules AS ETS ON ETS.ID = ETSM.sch_id
                    INNER JOIN eg_%s_user_groups AS UG ON UG.ID = ETS.user_group_id
                    WHERE UR.ID = $1 AND UG.is_open IS NOT TRUE;
                    ''' % ((self.eg_hosttable_prefix,) * 4)
                is_schedule_expired = await connection.fetchval(q, int(report_id))
                if not is_schedule_expired:
                    return self.write_api_response("", False, "Test schedule has not expired yet")

            return self.write_api_response(1)

        elif action == "get_certificate_template_index_for_tests":
            async with self.settings["pool"].acquire() as connection:
                q = '''
                    SELECT meta_value::JSON ->> 'default_certificate_index'
                    FROM eg_whitelabel_client_features
                    WHERE meta_key = 'ft_allow_certificate_generation' AND client_id = $1;
                    '''
                certificate_feature_val = await connection.fetchval(q, self.eg_hosttable_prefix)
            return self.write_api_response(certificate_feature_val)
        
        elif action == 'get_certificate_field_structure':
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value FROM eg_general_configurations_data
                    WHERE meta_key = $1;
                    '''
                deafult_certificate_data = await connection.fetchval(q, 'default_certificate_data')
                
                q = '''
                    SELECT meta_value FROM eg_whitelabel_client_meta
                    WHERE meta_key = $1 AND client_id = $2;
                    '''
                certificate_data = await connection.fetchval(q, 'certificate_data', self.eg_hosttable_prefix)
            
            certificate_data_response = escape.json_decode(deafult_certificate_data)
            if certificate_data:
                certificate_data_response = [*certificate_data_response, *escape.json_decode(certificate_data)]
            return self.write_api_response(certificate_data_response)

        else:
            return self.write_api_response('', False, 'Invalid Request')

    async def put(self, version):
        action = self.get_body_argument('action', None)

        if action == 'send_generic_mail_notification':
            generic_mail_subject = self.get_body_argument('generic_mail_subject')
            generic_mail_body = self.get_body_argument('generic_mail_body')
            generic_mail_access_key = self.get_body_argument('generic_mail_access_key')
            user_ids = self.get_body_argument('user_ids', None)
            cc_user_emails = self.get_body_argument('cc_user_emails', None)
            cc_user_ids = self.get_body_argument('cc_user_ids', None)
            email_ds = self.get_body_argument('email_ds', None)
            client_id = int(self.get_body_argument('client_id'))
            combined_pack = self.get_body_argument('combined_pack', None)

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                get_generic_mail_access_key = await connection.fetchval(q, 'generic_mail_access_key')

            if get_generic_mail_access_key == generic_mail_access_key:
                if email_ds:
                    email_ds = escape.json_decode(email_ds)
                    for email in email_ds['emails']:
                        generic_mail_data = {
                            'generic_mail_subject': generic_mail_subject,
                            'generic_mail_body': generic_mail_body,
                            'user_email': email,
                            'user_name': email_ds['user_name'],
                            'company_logo_header_url': email_ds['company_logo_header_url'],
                            'combined_pack' : combined_pack
                        }
                        await sendMailNotification(self.settings['pool'], client_id, "GENERIC_MAIL", "USER", generic_mail_data)
                else:
                    user_ids = escape.json_decode(user_ids)
                    for user_id in user_ids:
                        generic_mail_data = {
                            'generic_mail_subject': generic_mail_subject,
                            'generic_mail_body': generic_mail_body,
                            'user_id': user_id,
                            'combined_pack' : combined_pack
                        }
                        if cc_user_ids:
                            generic_mail_data['cc_user_ids'] =  escape.json_decode(cc_user_ids)
                        if cc_user_emails:
                            generic_mail_data['cc_user_emails'] = escape.json_decode(cc_user_emails)
                        await sendMailNotification(self.settings['pool'], client_id, "GENERIC_MAIL", "USER", generic_mail_data)
                return self.write_api_response(1)
            else:
                return self.write_api_response("", False, "Invalid generic_mail_access_key")
        elif action == 'send_new_lead_mail_notification':
            data = escape.json_decode(self.get_body_argument('data'))
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT meta_value
                    FROM eg_whitelabel_client_meta
                    WHERE meta_key = 'json_owner_details' AND client_id = $1;
                    '''
                owner_details = await connection.fetchval(q, self.eg_hosttable_prefix)
                owner_details = escape.json_decode(owner_details)

            rest_form_fields = "".join([
                """
                    <li>
                        <strong>%s: </strong>
                        <span>%s</span>
                    </li>
                """ % (k.capitalize(), v) for k , v in data.items() if k not in ['name']
            ])

            html = """
                <div>
                    <p>Dear <span >%s</span>,</p>
                    <br>
                    <div>
                        This is an automated notification to inform you that a new lead has been added to the portal.
                        <br><br>
                        <strong>Lead Details:</strong>
                        <ul>
                           <li><strong>Name: </strong><span>%s</span></li>
                           %s
                        </ul>
                    </div>
                    <p>Please review the lead and take the necessary actions accordingly. For any further assistance or queries, kindly reach out to the support team.</p>
                </div>
                <br>
                Best Regards
                <br>
                The EduGorilla Team
            """ % (owner_details['name'], data.get('name'), rest_form_fields)

            email_ds = {
                'generic_mail_subject': "A New Lead Just Came in through your Portal!",
                'generic_mail_body': html,
                'user_email': owner_details['emails'][0],
                'user_name': owner_details['name'],
                'company_logo_header_url': '%s%s' % (self.settings['whitelabel_clientlist'][self.request.host]['fqdn'], self.settings['whitelabel_clientlist'][self.request.host]['logo_header'])
            }
            await sendMailNotification(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], "GENERIC_MAIL", "USER", email_ds)
            return self.write_api_response(1)
        else:
            return self.write_api_response('', False, 'Invalid Request')

    @authenticated
    async def post(self, version):
        async def deleteUserFromDB(connection, target_user_ids, sub_action, target_user_details_list=None):
            async with connection.transaction():
                q = "DELETE FROM eg_%s_question_input_analytics WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_test_session WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_ranker WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_user_report WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = '''
                    DELETE FROM eg_%s_quiz_ranker
                    WHERE report_id IN (
                        SELECT ID
                        FROM eg_%s_quiz_report
                        WHERE user_id = ANY($1::int[])
                    );
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_quiz_report WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_user_fcm_token_mapping WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_quiz_session WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_payment_temp_session WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_user_id_package_map WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                if sub_action == 'admin_request':
                    q = "UPDATE eg_%s_payment_transactions SET user_id = $1 WHERE user_id = ANY($2::int[]);" % self.eg_hosttable_prefix
                    await connection.execute(q, self.current_user, target_user_ids)
                else:
                    q = "DELETE FROM eg_%s_payment_transactions WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                    await connection.execute(q, target_user_ids)

                q = "UPDATE eg_%s_coupons SET alloted_user_id = NULL WHERE alloted_user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_report_question WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_group_user_map WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_login_session WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_usermeta WHERE user_id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                q = "DELETE FROM eg_%s_users WHERE id = ANY($1::int[]);" % self.eg_hosttable_prefix
                await connection.execute(q, target_user_ids)

                # Insert audit logs for each deleted user if details provided
                if target_user_details_list:
                    for target_user_details in target_user_details_list:
                        q = "INSERT INTO eg_generic_event_tracking(origin_wl_id, user_id, event_code, event_id, event_meta) VALUES ($1, $2, $3, $4, $5);"
                        await connection.execute(q, self.eg_hosttable_prefix, self.current_user, 4, target_user_details['id'], escape.json_encode({'user_name': target_user_details['user_name'],'user_email': target_user_details['user_email'], 'phone' : target_user_details['user_phone'], 'date_of_joining': datetime.strftime(target_user_details['date_created'], '%Y-%m-%d %H:%M:%S.%f%z'), 'action': 'admin_request' if sub_action == 'admin_request' else 'self_request'}))
        action = self.get_argument('action', None)

        if action == "save_book_shipping_info" :
            if not self.current_user:
                return self.write_api_response("", False, "User not authenticated")

            allowed_shipping_details_keys = ['alternate_phone', 'name', 'pincode', 'email', 'landmark', 'phone', 'address', 'city', 'state']    # Currently we allowed only these items for shipping details.
            gateway_txnid = self.get_body_argument('gateway_txnid')
            shipping_info = escape.json_decode(self.get_body_argument('shipping_info'))

            optional_q = list(); optional_q_args = list()
            optional_argument_start_idx = 2

            # Case access level
            if self.access_level == 9:
                q = 'user_id = $%s' % (len(optional_q) + optional_argument_start_idx)
                optional_q.append(q); optional_q_args.append(self.current_user)

            # Merge the cases
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "AND %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT extra_order_data FROM eg_1_payment_transactions WHERE gateway_txnid = $1 %s;" % mod_optional_q
                db_result_extra_order_data = await connection.fetchval(q, gateway_txnid, *optional_q_args)
            
            if not db_result_extra_order_data:
                return self.write_api_response('',False, "Invalid Order!")

            extra_order_data = escape.json_decode(db_result_extra_order_data) if db_result_extra_order_data else dict()
                
            if 'shipping_info' in extra_order_data:
                return self.write_api_response('',False, "Shipping Details already available!")

            extra_order_data['shipping_info'] = dict()
            for key in shipping_info:
                if key not in allowed_shipping_details_keys:
                    return self.write_api_response("", False, "Invalid Shipping Keys")
                extra_order_data['shipping_info'][key] = shipping_info[key]
            
            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = "UPDATE eg_1_payment_transactions SET extra_order_data = $2 WHERE gateway_txnid = $1;"
                    await connection.execute(q, gateway_txnid, escape.json_encode(extra_order_data))

            return self.write_api_response("Shipping Details updated Successfully")

        elif action == 'add_login_device_data':
            data = escape.json_decode(self.request.body)
            device_data = await self.sanitize_input(data['device_data'])
            if not device_data:
                return self.write_api_response('', False, 'Device data missing!')
            # Verify the json data
            device_log_key_name = 'login_android_device_data'

            async with self.settings['pool'].acquire() as connection:
                q = 'SELECT COUNT(1) FROM eg_%s_usermeta WHERE user_id=$1 AND meta_key=$2;' % self.eg_hosttable_prefix
                key_exists = await connection.fetchval(q, self.current_user, device_log_key_name)

                async with connection.transaction():
                    if key_exists:
                        q = 'UPDATE eg_%s_usermeta SET meta_value=$1 WHERE meta_key=$2 AND user_id=$3;' % self.eg_hosttable_prefix
                    else:
                        q = 'INSERT INTO eg_%s_usermeta(meta_value, meta_key, user_id) VALUES($1, $2, $3);' % self.eg_hosttable_prefix
                    await connection.execute(q, device_data, device_log_key_name, self.current_user)
            
            return self.write_api_response(1)

        elif action == 'save_user_fcm_token':
            # This handler is kept in "api.py" instead of "android_handlers.py" beacuse the FCM token can come from cross-platform devices
            current_fcm_token = self.get_body_argument('fcm_token')
            fcm_project_id = self.get_body_argument('fcm_project_id')
            ios_bundle_id = self.get_body_argument('ios_bundle_id', None)
            if ios_bundle_id:
                current_fcm_token = '%s;%s' % (current_fcm_token, ios_bundle_id)

            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT fcm_token
                    FROM eg_%s_user_fcm_token_mapping
                    WHERE user_id = $1;
                    ''' % self.eg_hosttable_prefix
                db_result_fcm_token = await connection.fetchval(q, self.current_user)
                # Check if the fcm_project_id exists in the mapping table
                q = '''
                    SELECT COUNT(1)
                    FROM eg_fcm_project_id_server_key_mapping
                    WHERE fcm_project_id = $1;
                    '''
                fcm_project_id_exists = await connection.fetchval(q, fcm_project_id)
                if not fcm_project_id_exists:
                    # This condition normally arises when android sends a project id which is not save in DB. It can happen
                    # when we registered a new firebase project, but didn't update it back in shaman DB
                    return self.write_api_response("", False, "Project id not stored in table 'eg_fcm_project_id_server_key_mapping'")
                if db_result_fcm_token is None:
                    async with connection.transaction():
                        q = "INSERT INTO eg_%s_user_fcm_token_mapping(user_id, fcm_token, fcm_project_id) VALUES($1, $2, $3);" % self.eg_hosttable_prefix
                        await connection.execute(q, self.current_user, current_fcm_token, fcm_project_id)
                    return self.write_api_response("New token added")
                elif current_fcm_token != db_result_fcm_token:
                    async with connection.transaction():
                        q = "UPDATE eg_%s_user_fcm_token_mapping SET fcm_token=$1, fcm_project_id=$2 WHERE user_id=$3;" % self.eg_hosttable_prefix
                        await connection.execute(q, current_fcm_token, fcm_project_id, self.current_user)
                    return self.write_api_response("Existing token updated")
                else:
                    return self.write_api_response("Token already exists")

        elif action == 'delete_user_fcm_token':
            # This handler is kept in "api.py" instead of "android_handlers.py" beacuse the FCM token can come from cross-platform devices
            current_fcm_token = self.get_body_argument('fcm_token')
            fcm_project_id = self.get_body_argument('fcm_project_id')
            if self.isMobile() == 'ios':
                ios_bundle_id = self.get_body_argument('ios_bundle_id')
                current_fcm_token = '%s;%s' % (current_fcm_token, ios_bundle_id)

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        DELETE FROM eg_%s_user_fcm_token_mapping
                        WHERE user_id = $1 AND fcm_token = $2 AND fcm_project_id = $3
                        RETURNING ID;
                        ''' % self.eg_hosttable_prefix
                    token_deleted = await connection.fetchval(q, self.current_user, current_fcm_token, fcm_project_id) is not None
                if token_deleted:
                    return self.write_api_response(1)
                else:
                    return self.write_api_response("", "False", "No token found for this user with the given configuration.")

        elif action == 'get_scheduled_live_classes_for_user':
            '''
            DB query requirements: Deciding whether a schedule should be considered active
            ------------------------------------------------------------------------------
            The query should return an attribute "is_schedule_active", which will affect the behaviour of applications consuming this API.
            A schedule kept in table "eg_zoom_scheduled_live_classes" is considered active only under 2 situations:
                1. If the value of table column "zoom_account_id" of that schedule in not NULL.
                    This situation implies that the a class is going on, and hence we can directly conclude that the schedule as active.

                2. If the value of table column "zoom_account_id" of that schedule in NULL, but the table column "meeting_scheduled_date" along with the "duration_minutes" of the meeting is greater than current time.
                    This situation implies that the schedule's last moment belongs to a future time which is yet to come.

            Note: Same logic has been used when schedules are being retuned in admin user in "wl_admin.py" class "LiveClasses" for action "get_scheduled_classes_data"
            '''

            # When "date" body argument is not passed in request, then default behaviour is to send schedules from today's date only.
            # Also do note that, all time calculations are done in context of IST (Indian Standard Time)
            schedule_date = self.get_body_argument("date", None)
            if schedule_date is None:
                schedule_date = getCurrentTime().astimezone(tz.gettz('Asia/Kolkata')).strftime("%Y-%m-%d")

            schedule_date_start = schedule_date + " 00:00:00 +0530"
            schedule_date_end   = schedule_date + " 23:59:59 +0530"
            schedule_date_start, schedule_date_end = datetime.strptime(schedule_date_start, "%Y-%m-%d %H:%M:%S %z"), datetime.strptime(schedule_date_end, "%Y-%m-%d %H:%M:%S %z")

            async with self.settings['pool'].acquire() as connection:
                # If Scheduler user is not exits, we will provide "Teacher" as scheduler user name
                # Allow access to users with an access level of 7 or below.
                q = '''
                    SELECT SLC.ID AS schedule_id, SLC.lecture_name, SLC.zoom_meeting_id, SLC.zoom_meeting_password, SLC.meeting_scheduled_date::TEXT, SLC.duration_minutes, SLC.live_stream_id,
                           (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.live_stream_id IS NOT NULL OR SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active,
                           SLC.dropbox_recorded_video_id IS NOT NULL AS dropbox_video_available,
                           COALESCE(EU.user_name, 'Teacher') AS scheduler_user_name, COUNT(SCAD.attendee_user_id) AS attendee_count
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    LEFT JOIN eg_%s_users AS EU ON EU.ID = SLC.scheduler_user_id
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $2
                    LEFT JOIN eg_zoom_scheduled_class_attendee_data AS SCAD ON SCAD.zoom_schedule_id = SLC.ID
                    WHERE LCC.origin_wl_id = $1 AND LCC.active AND SLC.meeting_scheduled_date BETWEEN $3 AND $4 AND (PT.user_id IS NOT NULL OR SLC.is_free OR $5 <= 7)
                    GROUP BY SLC.ID, EU.user_name
                    ORDER BY SLC.meeting_scheduled_date;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                db_result_data = await connection.fetch(q, self.eg_hosttable_prefix, self.current_user, schedule_date_start, schedule_date_end, self.access_level)
            response_ds = [
                [
                    _['lecture_name'],
                    _['zoom_meeting_id'],
                    _['zoom_meeting_password'],
                    _['meeting_scheduled_date'],
                    _['duration_minutes'],
                    _['schedule_id'],
                    _['is_schedule_active'] if not _['live_stream_id'] else (getLiveStreamURLFromId(_['live_stream_id'], _['meeting_scheduled_date'], self.eg_hosttable_meta['fqdn'], _['duration_minutes']))[1],
                    _['scheduler_user_name'],
                    _['attendee_count'],
                    _['dropbox_video_available'],
                    None if not _['live_stream_id'] else (getLiveStreamURLFromId(_['live_stream_id'], _['meeting_scheduled_date'], self.eg_hosttable_meta['fqdn'], _['duration_minutes']))[0]
                ] for _ in db_result_data
            ]
            return self.write_api_response(response_ds)

        elif action == 'get_scheduled_live_classes_count_between_date':
            schedule_date_start = self.get_body_argument("start_date") + " 00:00:00 +0530"
            schedule_date_end = self.get_body_argument("end_date") + " 23:59:59 +0530"
            schedule_date_start, schedule_date_end = datetime.strptime(schedule_date_start, "%Y-%m-%d %H:%M:%S %z"), datetime.strptime(schedule_date_end, "%Y-%m-%d %H:%M:%S %z")
            async with self.settings['pool'].acquire() as connection:
                # Allow access to users with an access level of 7 or below.
                q = '''
                    SELECT SLC.meeting_scheduled_date::TEXT, (SLC.host_explicitly_ended_meeting IS NULL AND (SLC.zoom_account_id IS NOT NULL OR (SLC.zoom_account_id IS NULL AND SLC.meeting_scheduled_date + (SLC.duration_minutes || 'MIN')::INTERVAL > NOW()))) AS is_schedule_active, COUNT(SLC.ID) AS meetings_count
                    FROM eg_zoom_scheduled_live_classes AS SLC
                    INNER JOIN eg_live_class_courses AS LCC ON LCC.ID = SLC.course_id
                    LEFT JOIN eg_%s_payment_transactions AS PT ON PT.live_class_course_id = LCC.ID AND PT.user_id = $2
                    WHERE LCC.origin_wl_id = $1 AND LCC.active AND SLC.meeting_scheduled_date BETWEEN $3 AND $4 AND (PT.user_id IS NOT NULL OR SLC.is_free OR $5 <= 7)
                    GROUP BY SLC.ID, SLC.meeting_scheduled_date
                    ORDER BY SLC.meeting_scheduled_date;
                    ''' % self.eg_hosttable_prefix
                db_result_data = await connection.fetch(q, self.eg_hosttable_prefix, self.current_user, schedule_date_start, schedule_date_end, self.access_level)
            response_ds = [
                [
                    _['meeting_scheduled_date'],
                    _['is_schedule_active'],
                    _['meetings_count']
                ] for _ in db_result_data
            ]
            return self.write_api_response(response_ds)

        elif action == 'erp':
            sub_action = self.get_argument('sub_action')
            if sub_action == "get_product_purchase_url":
                wp_product_id = int(self.get_body_argument('wp_product_id'))
                async with self.settings['pool'].acquire() as connection:
                    q = "SELECT ID FROM eg_school_fees WHERE origin_wl_id = $1 AND wp_product_id = $2;"
                    product_id = await connection.fetchval(q, self.eg_hosttable_prefix, wp_product_id)
                if product_id is None:
                    return self.write_api_response("", False, "Invalid product id")
                url = "/cart/exam_package/0?erpsf_id=%s" % product_id
                return self.write_api_response(url)
            else:
                return self.write_api_response("", False, "Invalid action")

        elif action == 'delete_user':
            sub_action = self.get_argument('sub_action', None)
            target_user_ids = [self.current_user]  # default to current user
            if sub_action == 'admin_request':
                if self.access_level > 4:
                    return self.write_api_response("", False, "You are not authorized to delete an account")
                else:
                    # Accept multiple IDs for bulk delete
                    target_user_ids = [int(uid) for uid in self.get_body_arguments('user_id[]')]
            # Currently its only being called from iPhone and is very limited in covering the number of tables. Its was created just to bypass the compliance regulations of the iphone in minimal way.
            # TODO: Handle payment table deletions properly to prevent accounting issues later.
            async with self.settings['pool'].acquire() as connection:
                # Fetch details for all target users
                q = '''
                    SELECT id, user_name, date_created, user_email, user_phone, access_level
                    FROM eg_%s_users
                    WHERE id = ANY($1::int[]);
                    '''% self.eg_hosttable_prefix
                target_user_details_list = await connection.fetch(q, target_user_ids)

                # Restrict delete if question_analytics exists (only if single-user mode applies)
                if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
                    q = '''
                        SELECT COUNT(1) 
                        FROM eg_%s_question_input_analytics 
                        WHERE user_id = ANY($1::int[]);
                        ''' % self.eg_hosttable_prefix
                    question_analytics = await connection.fetchval(q, target_user_ids)
                    if question_analytics:
                        return self.write_api_response("", False, "Some users can't be deleted because question input analytics table holds their data.")

                # Prevent deleting Admin accounts (bulk safe)
                if sub_action == 'admin_request' and target_user_details_list:
                    for details in target_user_details_list:
                        if details['access_level'] != 9:
                            return self.write_api_response("", False, "Admin account can't be deleted")

                await deleteUserFromDB(connection, target_user_ids, sub_action, target_user_details_list)
            return self.write_api_response(1)

        elif action == 'multi_test_creation_from_tibet':
            mode = self.get_body_argument('mode')
            test_name_list = self.get_body_arguments('test_name_list')
            l4_id_list = self.get_body_arguments('l4_id_list')
            if self.access_level > 8 or self.eg_hosttable_prefix != self.settings['whitelabel_priviledge_client_id'] or not len(test_name_list) or mode not in ['test_by_question_topic']:
                return self.write_api_response('', False, 'Invalid Request')

            async def createTests(pool, whitelabel_priviledge_client_id, user_id, form_data_dict, test_name_list, user_cookie, mode):
                async with aiohttp.ClientSession(cookies={'eg_user': user_cookie}) as session:
                    for idx_test, test_name in enumerate(test_name_list):
                        # Update form data as per current loop iteration
                        if 'create_blueprint_from_test_config' in form_data_dict and idx_test > 0:
                            form_data_dict.pop('create_blueprint_from_test_config')
                        form_data_dict['test_name'] = test_name
                        form_data_dict['L4'] = l4_id_list[idx_test]
                        # Do API call and create test
                        test_creation_url = '%s/wl_admin/content/add_test' % getenv('HOME_URL')
                        async with session.post(test_creation_url, data=form_data_dict) as resp:
                            if resp.status == 200:
                                ds_userdetails = {
                                    'generic_mail_subject': '%s (%s) Successfully Created!' % ('Blueprint' if mode == 'create_blueprint' else 'Test', test_name),
                                    'generic_mail_body': 'The %s Creation Process of %s has successfully completed' % ('Blueprint' if mode == 'create_blueprint' else 'Test', test_name),
                                    'user_id': user_id
                                }
                                await sendMailNotification(pool, whitelabel_priviledge_client_id, 'GENERIC_MAIL', 'USER', ds_userdetails)

            # Prepare data from the request
            form_data_dict = dict()
            for key, value in self.request.arguments.items():
                if key == 'action':
                    continue
                if len(value) == 1:
                    form_data_dict[key] = value[0].decode('utf-8')
                else:
                    form_data_dict[key] = [val.decode('utf-8') for val in value]

            # Asynchronous call for test creation by the API
            asyncio.ensure_future(createTests(self.settings['pool'], self.settings['whitelabel_priviledge_client_id'], self.current_user, form_data_dict, test_name_list, self.get_cookie('eg_user'), mode))

            self.redirect(self.request.headers['Referer'])  # Redirect user to page of origin using Referer header
        
        elif action == 'update_ios_app_id':
            api_key = self.get_body_argument('api_key')
            ios_app_id = self.get_body_argument('ios_app_id')
            client_id = int(self.get_body_argument('client_id'))

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                ios_app_id_updation_api_key = await connection.fetchval(q, 'ios_app_id_updation_api_key')

                q = "SELECT user_email FROM eg_%s_users WHERE id = $1;" % self.eg_hosttable_prefix
                user_email = await connection.fetchval(q, self.current_user)
                if user_email not in ['shalinisingh@edugorilla.org', 'shashwat@edugorilla.com'] or api_key != ios_app_id_updation_api_key:
                    return self.write_api_response('', False, 'Invalid credentials')

                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_whitelabel_client_features(client_id, meta_key, meta_value)
                        VALUES ($1, $2, $3)
                        ON CONFLICT(client_id, meta_key) DO UPDATE SET meta_value = $3;
                        '''
                    await connection.execute(q, client_id, 'ft_ios_app_created', escape.json_encode({"ios_main_app_url":"", "app_id" : ios_app_id}))
            return self.write_api_response("Success")
        
        elif action == 'register_ios_asset_link_file':
            api_key = self.get_body_argument('api_key')
            team_id = self.get_body_argument('team_id')
            bundle_id = self.get_body_argument('bundle_id')
            client_id = int(self.get_body_argument('client_id'))

            async with self.settings['pool'].acquire() as connection:
                q = "SELECT meta_value FROM eg_general_configurations_data WHERE meta_key = $1;"
                ios_app_id_updation_api_key = await connection.fetchval(q, 'ios_app_id_updation_api_key')

                q = "SELECT user_email FROM eg_%s_users WHERE id = $1;" % self.eg_hosttable_prefix
                user_email = await connection.fetchval(q, self.current_user)
                if user_email not in ['shalinisingh@edugorilla.org', 'shashwat@edugorilla.com'] or api_key != ios_app_id_updation_api_key:
                    return self.write_api_response('', False, 'Invalid credentials')

            app_id = "%s.%s" % (team_id, bundle_id)
            asset_link_json = {
                            "applinks": {
                                "details": [{
                                    "appIDs": [app_id],
                                    "components": [{
                                        "/": "/*",
                                        "comment": "Matches all URLs under the domain and opens them in the app."
                                    }]
                                }]
                            }
                        }
            assetlink_file_path = getWhitelabelClientMediaLocation('ios_asset_link_file', client_id) + '.json'
            with open(assetlink_file_path, 'w') as f:
                f.write(escape.json_encode(asset_link_json))
            return self.write_api_response("Asset link JSON file registered successfully")

        elif action == 'register_ios_app_version_live':
            api_key = self.get_body_argument('api_key')
            ios_version_code = self.get_body_argument('ios_version_code')
            client_id = int(self.get_body_argument('client_id'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    q = '''
                        INSERT INTO eg_apple_ios_app_live(origin_wl_id, version_code)
                        VALUES($1, $2)
                        ON CONFLICT(origin_wl_id, version_code)
                        DO NOTHING;
                        '''
                    await connection.execute(q, client_id, ios_version_code)
            return self.write_api_response(1)
        
        elif action == 'restore_ios_transactions':
            guest_user_email = self.get_body_argument('guest_user_email').lower()
            ios_version_code = self.get_body_argument('ios_version_code')
            async with self.settings['pool'].acquire() as connection:
                q = '''
                    SELECT ID FROM eg_apple_ios_app_live
                    WHERE origin_wl_id = $1 AND version_code = $2;
                    '''
                live_app_id = await connection.fetchval(q, self.eg_hosttable_prefix, ios_version_code)
                if live_app_id:
                    return self.write_api_response("", False, "This app is already live.")
                q = ''' 
                    SELECT EGPT.user_id
                    FROM eg_%s_payment_transactions AS EGPT
                    INNER JOIN eg_%s_users AS EU ON EU.ID = EGPT.user_id
                    WHERE EU.user_email = $1;
                    ''' % (self.eg_hosttable_prefix, self.eg_hosttable_prefix)
                guest_user_id = await connection.fetchval(q, guest_user_email)
                if not guest_user_id:
                    return self.write_api_response("", False, "No purchase has been made from this device.")
                # Passing 'admin_request' within the function ensures that the transactions from guest_user_id are transferred to the current user.
                await deleteUserFromDB(connection, [guest_user_id], 'admin_request')
            return self.write_api_response(1)

        else:
            return self.write_api_response('', False, 'Invalid Request')


class VLEOperations(BaseHandler):
    async def post(self):
        action = self.get_query_argument('action', None)
        if action is None:
            return self.write_api_response('', False, 'Invalid request!')
        
        # Resolve the header check
        header_response = {'status': False, 'msg': ''}
        # Check request authorization
        authorization_key = self.request.headers.get("Authorization")
        if not authorization_key:
            header_response['msg'] = "Unauthorized"
            self.set_status(401)
            return self.write(header_response)

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT COUNT(1) AS valid_key FROM eg_whitelabel_clients WHERE id=$1 AND api_key=$2"
            resp = await connection.fetchval(q, self.eg_hosttable_prefix, authorization_key)
        if not resp:
            header_response['msg'] = "Invalid Authorization"
            self.set_status(401)
            return self.write(header_response)

        # Json decode the payload
        data = escape.json_decode(self.request.body)
        
        if action == 'create_discount_coupon':
            percent_discount = float(data['percent_discount'])
            vle_id = await self.sanitize_input(data['vle_id'])

            # Check VLE id is valid or not
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT user_id FROM eg_%s_usermeta WHERE meta_key = $1 AND meta_value = $2" % self.eg_hosttable_prefix
                alloted_user_id = await connection.fetchval(q, "vle_id", vle_id)
            if not alloted_user_id:
                self.set_status(400)
                return self.write_api_response("", False, "The provided VLE Id does not exist in database")

            # Check Maximum discount percentage. It should be equal or less than 10%
            if not percent_discount or percent_discount > 10:
                self.set_status(400)
                return self.write_api_response("", False, "Invalid precentage discount")

            if not isinstance(data, dict):
                self.set_status(400)
                return self.write_api_response("", False, "Invalid JSON body")

            coupon_code = uuid4().hex[:10]              # Maximum Coupon Code length should be 10
            coupon_type = 1
            coupon_price = 0                            # Price paid to get this coupon. Irrelevant.
            total_issueable = 9999                      # Can be used this many times
            max_discount = 0                            # 0 implies not applicable
            per_user_count = 1                          # How many times a single user can use it
            expiry_date = "31/Dec/2026 11:59:59 PM"     # This is a random date from future. Ideally it is to be moved to front-end and must be choose by client. Currently its kept here to keep things simple.
            min_cart_value = 99

            # The coupon group which lists the packages on which the current coupon will be applicalble
            # '1008' is a special coupon group that represents all packages
            all_packages_coupon_group = '1008'

            expiry_date = datetime.strptime(expiry_date, "%d/%b/%Y %I:%M:%S %p").replace(tzinfo=tz.gettz('UTC'))

            async with self.settings['pool'].acquire() as connection:
                async with connection.transaction():
                    # Get coupon group id (ID) from coupon group code (group_code)
                    q = "SELECT ID FROM eg_coupon_groups WHERE group_code=$1;"
                    coupongroup_id = await connection.fetchval(q, all_packages_coupon_group)
                    # Get batch_id which is sum of last batch_id and length of last batch size
                    q = '''
                        SELECT batch_id, COUNT(1) AS coupon_count
                        FROM eg_%s_coupons
                        WHERE batch_id IS NOT NULL
                        GROUP BY batch_id
                        ORDER BY batch_id DESC
                        LIMIT 1;
                        ''' % self.eg_hosttable_prefix
                    coupon_batch_data = await connection.fetchrow(q)
                    batch_id = coupon_batch_data['batch_id'] + coupon_batch_data['coupon_count'] if coupon_batch_data else 1

                    q = '''
                        INSERT INTO eg_%s_coupons (coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, EXPIRY_DATE, batch_id, alloted_user_id)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                        RETURNING ID;
                        ''' % self.eg_hosttable_prefix
                    coupon_id = await connection.fetchval(q, coupongroup_id, coupon_type, coupon_code, coupon_price, max_discount, min_cart_value, total_issueable, per_user_count, percent_discount, expiry_date, batch_id, alloted_user_id)
            
            if coupon_id:
                response_ds = {
                    "coupon_code": coupon_code
                }
                return self.write_api_response(response_ds)
        
        elif action == 'check_vle_status':
            vle_id = await self.sanitize_input(data['vle_id'])

            # Check VLE id is valid or not
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT COUNT(1) FROM eg_%s_usermeta WHERE meta_key = $1 AND meta_value = $2" % self.eg_hosttable_prefix
                vle_count = await connection.fetchval(q, "vle_id", vle_id)
            if vle_count == 0:
                self.set_status(400)
                return self.write_api_response("", False, "The provided VLE Id does not exist in database")
            return self.write_api_response(1)

            
class ManageBookQuery(BaseHandler):
    async def get(self):
        action = self.get_argument("action", None)

        if action == "get_book_data":
            book_id = int(self.get_argument("book_id"))
            book_data = dict()
            async with self.settings['pool'].acquire() as connection:
                q = "SELECT book_title, book_subtitle, all_img_links FROM eg_book_details WHERE ID = $1;"
                db_result_book_details = await connection.fetchrow(q, book_id)
            
                q = "SELECT test_id, chapter_name FROM eg_book_data WHERE book_id = $1 ORDER BY chapter_serial;"
                db_result_book_chapters = await connection.fetch(q, book_id)

            all_image_links = escape.json_decode(db_result_book_details['all_img_links'])
            book_data = {
                "book_title": db_result_book_details['book_title'],
                "book_subtitle": db_result_book_details['book_subtitle'],
                "cover_page_minified_image_path": all_image_links["cover_page_image"]
            }

            book_data["chapter_name"] = [[_['test_id'], _['chapter_name']] for _ in db_result_book_chapters]
            return self.write_api_response(book_data)

        elif action == "search_question":
            book_id = int(self.get_argument('book_id'))
            question_number = int(self.get_argument('question_number')) - 1
            test_id = int(self.get_argument('test_id'))
            
            async with self.settings['pool'].acquire() as connection:

                q = '''
                    SELECT ET.qdata, EBD.supported_lang
                    FROM eg_book_data AS EBD
                    INNER JOIN eg_tests AS ET ON ET.ID = EBD.test_id
                    WHERE book_id = $1 AND test_id = $2;
                    '''
                db_result_q_data_and_supported_lang = await connection.fetchrow(q, book_id, test_id)

            sec_id, qid, question_string = '', '', ''
            qdata = db_result_q_data_and_supported_lang['qdata']
            supported_lang = str(db_result_q_data_and_supported_lang['supported_lang'])
            if qdata is not None:
                qdata = escape.json_decode(qdata)
                total_processed_qno = 0
                for sec_idx, sec_detail in enumerate(qdata['sec_details']):
                    curr_sec_q_count = len(sec_detail['sec_questions'])
                    total_processed_qno += curr_sec_q_count
                    if question_number <= total_processed_qno:
                        sec_id = sec_detail['sec_id']
                        que_idx = curr_sec_q_count - (total_processed_qno - question_number)
                        que_node = qdata['sec_details'][sec_idx]['sec_questions'][que_idx]
                        qid = que_node['qid']
                        question_string = que_node['que'][supported_lang]['q_string']
                        break

                return self.write_api_response([sec_id, qid, question_string])
        else:
            return self.write_api_response("", False, "Invalid action")


class EdugorillaClientsAPI(BaseHandler):
    async def post(self):
        #####################################################################
        # Check request authorization
        authorization_key = self.request.headers.get("Authorization")
        if not authorization_key:
            self.set_status(401)
            return self.write_api_response("", False, "Unauthorized")

        async with self.settings['pool'].acquire() as connection:
            q = "SELECT COUNT(1) FROM eg_whitelabel_clients WHERE ID = $1 AND api_key = $2;"
            resp = await connection.fetchval(q, self.eg_hosttable_prefix, authorization_key)
        if not resp:
            self.set_status(401)
            return self.write_api_response("", False, "Unauthorized")
        ###################################################

        action = self.get_body_argument('action', None)
        if action == "package_purchased_details":
            from_date = self.get_body_argument('from_date') 
            to_date = self.get_body_argument('to_date')
            page_no = int(self.get_body_argument('page', 1))

            optional_q, optional_q_args = [], []
            if from_date:
                q = 'PT.date_created >= $%s' % str(len(optional_q)+1)
                from_date = datetime.strptime(from_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(from_date)
            if to_date:
                q = 'PT.date_created <= $%s' % str(len(optional_q)+1)
                to_date = datetime.strptime(to_date, "%Y-%m-%d %H:%M:%S %z")
                optional_q.append(q); optional_q_args.append(to_date)
            optional_q = ' AND '.join(optional_q)
            mod_optional_q = "WHERE %s" % optional_q if optional_q else ""    # Additional modification to be done when its not empty
            ###################################################

            response_ds = await getStudentPackagePurchaseDetails(self, page_no, mod_optional_q, *optional_q_args)
            return self.write_api_response(response_ds)


class ZoomWebhook(BaseHandler):
    
    async def post(self):
        webhook_secret_token = self.get_argument('tk')
        
        headers = self.request.headers
        body = self.request.body
        signature = headers.get('x-zm-signature')
        timestamp = headers.get('x-zm-request-timestamp')
        # Generate the expected signature hash for webhook verification. Documentation: https://developers.zoom.us/docs/api/rest/webhook-reference/#validate-your-webhook-endpoint
        message = 'v0:%s:%s' % (timestamp, body.decode('utf-8'))
        hash_for_verify = hmac.new(webhook_secret_token.encode('utf-8'), message.encode('utf-8'), sha256).hexdigest()
        expected_signature = 'v0=%s' % hash_for_verify
        # Compare the generated signature with the received signature
        if signature == expected_signature:
            request_body = escape.json_decode(body.decode('utf-8'))
            # Handle the endpoint url validation verification request
            if request_body.get('event') == 'endpoint.url_validation':
                plain_token = request_body['payload']['plainToken']
                hash_for_validate = hmac.new(webhook_secret_token.encode('utf-8'), plain_token.encode('utf-8'), sha256).hexdigest()

                response_message = {
                    'plainToken': plain_token,
                    'encryptedToken': hash_for_validate
                }
                self.set_status(200)
                self.write(response_message)
            else:
                # Update the DB when recording completed webhook event is received
                if request_body.get('event') == 'recording.completed':
                    host_email = request_body['payload']['object']['host_email']
                    meeting_id = request_body['payload']['object']['id']
                    async with self.settings['pool'].acquire() as connection:
                        async with connection.transaction():
                            q = "UPDATE eg_zoom_scheduled_live_classes SET recording_enabled = True WHERE zoom_meeting_id = $1 AND zoom_meeting_host_email = $2;"
                            await connection.execute(q, str(meeting_id), host_email)

                response_message = {'message': 'Authorized request to Zoom Webhook.'}
                self.set_status(200)
                self.write(response_message)

        else:
            response_message = {'message': 'Unauthorized request to Zoom Webhook.'}
            self.set_status(401)
            self.write(response_message)


class AssetLinksHandlerIOS(BaseHandler):
    async def get(self):
        # Open and read the assetlinks.json file
        assetlink_file_path = getWhitelabelClientMediaLocation('ios_asset_link_file', self.eg_hosttable_prefix) + '.json'
        if not os.path.exists(assetlink_file_path):
            return self.write('Asset Link file is not registered')
        with open(assetlink_file_path, 'r') as f:
            assetlinks_content = f.read()
        # Set the content type to application/json
        self.set_header("Content-Type", "application/json")
        # Write the content of the assetlinks.json file
        self.write(assetlinks_content)


class AssetLinksHandlerAndroid(BaseHandler):
    async def get(self):
     # Open and read the assetlinks.json file
        assetlink_file_path = getWhitelabelClientMediaLocation('assetlinks', self.eg_hosttable_prefix) + '.json'
        if not os.path.exists(assetlink_file_path):
            return self.write('Asset Link file is not registered')
        with open(assetlink_file_path, 'r') as f:
            assetlinks_content = f.read()
        # Set the content type to application/json
        self.set_header("Content-Type", "application/json")
        # Write the content of the assetlinks.json file
        self.write(assetlinks_content)
    
    @userAccessByRole
    async def post(self):
        request_body = escape.json_decode(self.request.body.decode('utf-8'))
        assetlink_file_path = getWhitelabelClientMediaLocation('assetlinks', request_body['client_id']) + '.json'
        with open(assetlink_file_path, 'w', encoding="utf-8") as file:
            file.write(escape.json_encode(request_body['asset_json']))
        return self.write_api_response(1)
    

class RobotsTxtFileHandler(BaseHandler):
    async def get(self):
        # Common content for the robots.txt file
        txt_data = '''
User-agent: *
Allow: /
Disallow: /testapp/
Disallow: /wl_admin/
Disallow: /tests/113/accenture
Disallow: /admin/
'''
        # Append specific Disallow rules for privileged client
        if self.eg_hosttable_prefix == self.settings['whitelabel_priviledge_client_id']:
            txt_data += 'Disallow: /global_user/\n'
        
        # Add the sitemap location
        txt_data += '\n# Sitemap location\nsitemap: %s/sitemap.xml' % self.eg_hosttable_meta['fqdn']

        # Set the content type to text/plain
        self.set_header("Content-Type", "text/plain")
        # Write the content of the robots.txt file
        self.write(txt_data)